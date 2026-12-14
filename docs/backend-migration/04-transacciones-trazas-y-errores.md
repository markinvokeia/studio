# 04 · Transacciones, trazas y errores

## 1. Una operación, una transacción

> **Implementado en `f0-feat0.6`:** `core/db.py::UnitOfWork` (transacción, `SET LOCAL` de `app.request_id`, `app.tenant_id`, `app.current_user_id`, `app.current_session_id` y `app.current_ip_address` —solo los que tienen valor, porque el trigger de auditoría castea a `uuid`/`inet`—, `uow.outbox(...)` y despacho después del commit), `core/execution.py` (`flow`, `step`, `persist`, redacción de datos sensibles) y `core/errors.py` (RFC 9457). El middleware registra en `exec_runs` todo lo que entra por `/webhook` (`kind=proxy`) y `/v1` (`kind=http`), y el worker cada mensaje del outbox (`kind=job`).

Hoy cada nodo SQL de n8n es su propia transacción: si el paso 3 falla, los pasos 1 y 2 ya quedaron escritos (40 endpoints escriben en 2 o más pasos; ver la lista con el flag `VARIAS_ESCRITURAS` en [endpoints](inventario/endpoints.md)). En el backend nuevo:

```
request ──► UnitOfWork.begin()
              SET LOCAL app.current_user_id   = <usuario>
              SET LOCAL app.tenant_id         = <tenant>
              SET LOCAL app.current_ip_address = <ip>
              SET LOCAL app.current_session_id = <sid>
              SET LOCAL app.request_id        = <request_id>
            ├─ paso 1 (SQL)
            ├─ paso 2 (SQL o función de la base)
            ├─ paso 3 …           ── si algo lanza excepción ──► ROLLBACK: no queda nada escrito
            ▼
            COMMIT
            └─► recién ahora: outbox (eventos SSE, correos, WhatsApp, hooks async, jobs)
```

### Reglas

1. **El servicio no hace commit.** La dependencia de FastAPI (o el runner del job) abre la transacción y la cierra. Un servicio que llama a otro servicio comparte la misma transacción.
2. **Nada externo dentro de la transacción.** Un correo, un WhatsApp o un push SSE no se pueden deshacer. Se guardan en el **outbox** (una tabla de Postgres) dentro de la misma transacción, y el worker los despacha con Taskiq después del commit, con reintentos. Si la transacción hace rollback, nunca salen.
3. **Llamadas externas que el negocio necesita para decidir** (cotización del dólar, disponibilidad en Google Calendar, LLM) se hacen **antes** de abrir la transacción o en un paso de solo lectura, con timeout. Nunca se deja una transacción abierta esperando a un tercero.
4. **Las funciones de la base** (`perio_exam_save`, `lab_order_save`…) se llaman dentro de la misma transacción. Si hoy hacen `COMMIT` adentro (procedimientos), se revisan: no deben.
5. **Concurrencia:** las operaciones que hoy pueden pisarse (dos turnos en el mismo hueco, dos cierres de caja, numeración de facturas) usan bloqueo explícito: `SELECT … FOR UPDATE`, restricciones únicas o *exclusion constraints* (citas que se superponen), y `pg_advisory_xact_lock` para los jobs.
6. **Idempotencia:** los `POST` que crean (cobros, facturas, citas) aceptan una cabecera `Idempotency-Key`. Si se repite, se devuelve la misma respuesta sin duplicar. El front ya bloquea el doble clic (skill `ux-interaction-patterns`); esto cubre los reintentos por red y los timeouts.
7. **Errores que hoy se ignoran:** cada uno de los 526 nodos con *continue on fail* se revisa al migrar. Si el error es esperable y no importa (por ejemplo, registrar un log opcional), se hace en un *savepoint* (`session.begin_nested()`) o fuera de la transacción, y se registra. Si importa, corta el flujo. **La decisión queda escrita en la ficha del flujo.**

### Auditoría de cambios

El trigger `log_changes_function()` ya calcula qué cambió en cada fila (`audit_log.old_value` / `new_value`). Le faltaba saber **quién**: con `SET LOCAL app.current_user_id` en cada transacción, `changed_by` se llena en todas las tablas con trigger, no solo en las Tier 1. Además:

- El repositorio base completa `created_by`, `updated_by`, `created_at` y `updated_at`. `stamp_actor_columns()` sigue protegiendo `created_by`.
- `audit_log` gana `request_id` (desde `current_setting('app.request_id')`), para ir de un cambio al request y a la ejecución que lo hizo.
- Se extiende el trigger a las tablas que todavía no lo tienen, con una migración por módulo al migrarlo.
- Lecturas sensibles (historia clínica, archivos del paciente) se registran en una tabla de accesos, porque el trigger solo ve escrituras.

## 2. Registro de ejecución paso a paso

Lo que hoy da la lista de ejecuciones de n8n (qué flujo corrió, con qué datos, qué nodo falló y con qué error) se reproduce **mejor**: con usuario, tenant, request y paso, y sin tener que entrar a n8n de cada instancia.

### Modelo

```sql
-- Una fila por request HTTP, job, cron o mensaje de un canal
CREATE TABLE exec_runs (
  id            uuid PRIMARY KEY,              -- = request_id, viaja en la cabecera X-Request-Id
  tenant_id     ...,
  kind          text,                          -- http | job | cron | channel | hook
  entry         text,                          -- 'POST /appointments/upsert', 'cron reminders.materialize'
  flow          text,                          -- nombre del workflow de n8n que reemplaza
  n8n_workflow_id text,
  user_id       uuid,
  status        text,                          -- running | ok | error | rolled_back
  http_status   int,
  started_at    timestamptz, finished_at timestamptz, duration_ms int,
  input         jsonb,                         -- redactado
  output        jsonb,                         -- redactado y truncado
  error_code    text, error_message text, error_step text,
  parent_run_id uuid,                          -- job lanzado por un request, hook dentro de otro
  trace_id      text                           -- OpenTelemetry
);

-- Una fila por paso: el equivalente a un nodo de n8n
CREATE TABLE exec_steps (
  run_id        uuid REFERENCES exec_runs(id),
  seq           int,
  name          text,                          -- EXACTAMENTE el nombre del nodo original
  kind          text,                          -- sql | code | subflow | http | ai | decision | respond
  status        text,                          -- ok | error | skipped
  started_at    timestamptz, duration_ms int,
  rows          int,                           -- filas leídas o escritas
  detail        jsonb,                         -- resumen: rama tomada, ids afectados, tokens usados
  error_type    text, error_message text, stack text,
  PRIMARY KEY (run_id, seq)
);
```

### Cómo se escribe sin perderse en el rollback

Los pasos se acumulan **en memoria** durante el request y se guardan al final **con una conexión aparte** (fuera de la transacción del negocio). Así, si el negocio hace rollback, el registro de qué pasó y dónde falló igual queda. Si guardar el registro falla, se escribe en el log de la aplicación y no se tumba la respuesta.

### Cómo se usa en el código

```python
@flow("All Appointment Workflows", entry="POST /appointments/upsert")
async def upsert(self, data): 
    async with step("Check Overlap") as s:        # nombre del nodo de n8n
        overlap = await self.repo.find_overlap(data)
        s.detail(branch="overlap" if overlap else "free")
    if overlap:
        raise Conflict("appointment.overlap", details={"appointment_id": overlap.id})
    async with step("Upsert Appointment") as s:
        appt = await self.repo.upsert(data)
        s.rows(1).detail(appointment_id=appt.id)
```

- `@flow` abre el `exec_run`; `step` mide, captura la excepción con su stack y marca el paso.
- **El nombre del paso es el nombre del nodo** de la ficha del flujo (`inventario/flujos/…`). Al ver un error en producción se sabe exactamente a qué nodo del flujo original corresponde.
- Los pasos que agrupan varios nodos llevan los nombres unidos (`"Get Patient + Get Services"`). Un test compara los nombres de `step()` de cada flujo migrado con los nodos de la ficha y avisa si quedó alguno sin cubrir (salvo los marcados como «no aplica», por ejemplo los `respondToWebhook`).

### Cómo se consulta

- Las pantallas que ya existen en el front, **`/system/execution-history`** y **`/system/errors`**, pasan a leer `exec_runs` y `exec_steps`: listado filtrable (flujo, usuario, estado, fecha) y detalle con la línea de tiempo de pasos, como en n8n.
- Cada respuesta de error incluye el `request_id`. Soporte lo pega en el buscador y llega a la ejecución, al paso y al stack.
- **Retención:** 30 días de detalle de pasos y 180 de `exec_runs` (configurable), con particiones por mes para borrar barato. Reemplaza a los crons *Clean logs schedule* y *Alert Clean Logs Scheduler*.
- **Alertas:** errores 5xx o una tasa de error por flujo que supera un umbral avisan por el canal que se defina (correo, Telegram o Slack).

### Logs y trazas

Además del registro en la base:

- **Logs JSON** (structlog) con `request_id`, `tenant`, `user`, `flow`, `step`, nivel y duración, a la salida estándar del contenedor (y de ahí a Loki o al colector que se use).
- **OpenTelemetry** con un span por request, por paso, por consulta SQL y por llamada externa. Sirve para ver en qué se va el tiempo; no es imprescindible para empezar.
- **Sentry** para los errores no esperados, con el `request_id` como tag.

## 3. Errores: jerarquía y respuesta

### Jerarquía en el código

```
AppError
├── ValidationError        422  datos inválidos (cuerpo, query o reglas simples de formato)
├── AuthenticationError    401  sin token, vencido, revocado, PERMISSIONS_CHANGED
├── PermissionDenied       403
├── NotFound               404
├── Conflict               409  superposición, versión vieja, ya existe, caja cerrada
├── BusinessRuleError      422  regla de negocio (no se puede facturar una cita cancelada…)
├── RateLimited            429
├── ExternalServiceError   502  Gotenberg, Gmail, WhatsApp, LLM caídos o con error
└── (cualquier otra)       500  inesperado: se registra con stack y va a Sentry
```

Cada error tiene un **código estable** (`appointment.overlap`, `cash_session.not_open`, `auth.invalid_credentials`) además del mensaje. El código sirve para traducir en el front y para filtrar en el registro.

### Forma de la respuesta: RFC 9457 (decisión D10)

```http
HTTP/1.1 409 Conflict
Content-Type: application/problem+json

{
  "type": "https://api.invokeia.com/problems/appointment.overlap",
  "title": "Horario ocupado",
  "status": 409,
  "detail": "El horario se superpone con otra cita",
  "instance": "/v1/appointments",
  "code": "appointment.overlap",
  "request_id": "3f1c…",
  "errors": [{ "field": "start_at", "message": "Se superpone con la cita 1234" }]
}
```

- `errors[]` solo en los 422, con un renglón por campo.
- `detail` se traduce con el idioma del usuario (`Accept-Language` o el del perfil).
- **En el front**, `api.ts` lee `detail` (y `title`) además de `message`/`error`, en un solo cambio central. Los adaptadores de rutas viejas ([05](05-compatibilidad-con-n8n.md#2-las-páginas-no-se-tocan-adaptadores)) convierten el error a la forma que esa página ya maneja.
- **Nunca** se devuelven al cliente el stack, el SQL ni detalles internos. Eso queda en `exec_steps`.

## 4. Checklist por endpoint migrado

- [ ] Toda la operación corre en una transacción; lo externo va por outbox o job.
- [ ] Cada nodo con *continue on fail* tiene una decisión escrita (cortar, savepoint o fuera de la transacción).
- [ ] `step()` con el nombre de cada nodo de la ficha.
- [ ] `created_by` / `updated_by` y `audit_log.changed_by` llenos (test).
- [ ] Errores RFC 9457 con código estable; el adaptador del front los entrega como la página espera.
- [ ] Un test de falla a mitad de camino: se fuerza un error en el último paso y se verifica que no quedó nada escrito y que `exec_steps` marca ese paso.
