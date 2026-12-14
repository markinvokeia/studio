# 02 · Arquitectura objetivo

## 1. Monorepo

Un solo repositorio con el front, el backend, la base y las herramientas, para que un cambio de contrato (ruta, tipo, permiso) se haga en un solo PR y se pruebe de punta a punta.

```
invokeia/
├── apps/
│   ├── web/                  # El Next.js actual (este repo, movido tal cual)
│   └── api/                  # Backend Python: API, worker y scheduler (un paquete, tres entradas)
├── packages/
│   ├── permissions/          # Catálogo único de permisos (JSON) → genera TS y Python
│   ├── contracts/            # Tipos TS generados desde el OpenAPI del backend
│   └── help-catalog/         # Mapa del producto (hoy src/generated + knowledge/), lo leen web y api
├── database/                 # legacy/: Liquibase y SQL numerado (historia). Las migraciones nuevas son de Alembic, en apps/api
├── legacy/
│   ├── n8n-workflows/        # Workflows editados en DEV (hoy n8n-workflows/)
│   └── n8n-sync/             # Copia diaria (hoy sync_workflows_invokeia), solo lectura, como submódulo
├── tools/
│   ├── migration/            # Inventario, grabador de respuestas doradas, comparador de shadow
│   └── …                     # Los scripts actuales (knowledge, i18n, n8n, videos)
├── docs/
├── deploy/                   # docker-compose, Ansible y manifiestos (hoy en n8n_invokeia_deploy)
├── pnpm-workspace.yaml       # Workspaces JS
└── pyproject.toml            # Workspace uv (Python)
```

**Herramientas.** pnpm workspaces para JS y **uv** (con workspace) para Python. Una tarea común (`make` o `just`) para `dev`, `test`, `lint` y `typecheck` de todo. La CI de GitHub Actions corre por carpeta cambiada (filtros de ruta) y, además, siempre corre los tests de contrato cuando cambia `apps/api` o `packages/contracts`.

**Cómo se arma sin romper nada.**

1. Se crea el repo nuevo **con el historial de este** (este repo pasa a `apps/web` con `git filter-repo --to-subdirectory-filter`), para no perder `git blame`.
2. Se ajustan rutas de scripts, hooks de Git (`.githooks/`), Dockerfile y CI. El front se sigue construyendo y desplegando igual.
3. Se agregan `apps/api` vacío, `packages/permissions` y `database/` (este último ya está acá).
4. `n8n_invokeia_deploy` se incorpora como `deploy/` cuando el backend nuevo tenga su contenedor.

| A favor del monorepo | En contra (y cómo se mitiga) |
| --- | --- |
| Un PR cambia ruta, backend, tipos y front juntos | Más tiempo de CI → filtros por ruta y caché de uv/pnpm |
| Un solo catálogo de permisos para front y backend | Dos ecosistemas (Node y Python) → `just` unifica los comandos |
| Tests E2E contra el backend nuevo en la misma rama | El repo crece → `legacy/n8n-sync` como submódulo, no copiado |
| La documentación y el inventario viven al lado del código | — |

## 2. Backend: stack

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Lenguaje | Python 3.13 | Pedido; buen ecosistema de IA |
| API | **FastAPI** + Pydantic v2 | Validación tipada, dependencias (auth, permisos, tenant, transacción) y OpenAPI para generar los tipos del front |
| Servidor | Uvicorn (o Granian) detrás del Nginx actual | — |
| Acceso a datos | **SQLAlchemy 2.0 async** + asyncpg | ORM para el CRUD y `text()` para SQL nativo (reportes, funciones de la base) con la misma sesión y la misma transacción |
| Esquema | **Alembic** (D5) | Reemplaza a Liquibase y al SQL numerado de `database/scripts`. Revisión baseline = esquema actual de DEV. Modelos generados con `sqlacodegen` y curados a mano; un test compara modelo contra base |
| Jobs y crons | **Taskiq** sobre Redis + **outbox en Postgres** (D7) | Async como la API. El outbox se escribe en la misma transacción del negocio y un relay lo pasa a Taskiq: si hay rollback, el efecto no existe. Ver [06](06-jobs-e-integraciones.md) |
| Caché, límites, idempotencia | **Redis 7** (o Valkey) (D6) | Caché de catálogos, configuración y permisos; límite de pedidos (slowapi); claves de idempotencia; pub/sub. *Fail open* si se cae |
| Logs | structlog (JSON) | Un renglón por evento con `request_id`, `tenant`, `user`, `flow` y `step` |
| Trazas | OpenTelemetry (spans por paso) → Grafana Tempo o Jaeger | Opcional al principio; el registro de ejecución en la base cubre lo que da n8n hoy |
| Errores | Sentry (o GlitchTip autoalojado) | Agrupa errores con stack y contexto |
| IA | Capa propia `ai/` sobre **PydanticAI**, con **perfiles por tarea** (D9) | El código pide un perfil (`whatsapp_agent`, `clinical_text`…) y el perfil decide proveedor y modelo. Ver [07](07-ia-y-agentes.md) |
| Contrato | OpenAPI de FastAPI → cliente TS generado (`openapi-typescript` + `openapi-fetch`); Schemathesis en la CI | D1, ver [05](05-compatibilidad-con-n8n.md) |
| Errores | RFC 9457 (`problem+json`) | D10 |
| Integraciones | Interfaces (puertos) en `core/ports`, un adaptador por proveedor en `integrations/<proveedor>`, elegido por tenant en `tenant_integrations` | Cambiar de proveedor de WhatsApp, correo o IA no toca el negocio |
| HTTP saliente | httpx con timeouts y reintentos (tenacity) | — |
| Seguridad | argon2-cffi, PyJWT | Ver [03](03-seguridad.md) |
| Tests | pytest, pytest-asyncio, testcontainers (Postgres y Redis), polyfactory, respx, Schemathesis | Ver [08](08-plan-de-fases-y-pruebas.md#5-estrategia-de-pruebas) |
| Calidad | ruff (lint y formato, con `S608` y `DTZ`), mypy estricto | Igual que el `strict` de TypeScript del front (D13) |

## 3. Capas y carpetas

```
apps/api/src/invokeia/
├── main.py                    # crea la app FastAPI, monta routers, middlewares y el gateway
├── worker.py                  # entrada del worker de jobs
├── settings.py                # configuración (pydantic-settings); nada lee os.environ fuera de acá
├── core/                      # transversal, sin lógica de negocio
│   ├── context.py             # RequestContext: request_id, tenant, user, permisos, idioma, zona horaria
│   ├── db.py                  # engine, sesión, UnitOfWork, SET LOCAL de actor y tenant
│   ├── errors.py              # jerarquía de errores de dominio → respuesta HTTP compatible
│   ├── execution/             # registro de ejecución: Flow, @step, persistencia autónoma
│   ├── security/              # tokens, contraseñas, dependencias require(...), API keys, firmas
│   ├── permissions.py         # enum Perm generado desde packages/permissions
│   ├── events.py              # EventPublisher → Event Pusher (SSE), despachado después del commit
│   ├── hooks/                 # registry + dispatcher en proceso (reemplaza a Hooks Dispatcher)
│   ├── ports/                 # interfaces: mensajería, LLM, transcripción, email, calendario, PDF, archivos
│   ├── outbox.py              # efectos externos guardados en la transacción y despachados por el worker
│   ├── dates/                 # modelo de fechas (doc 12) y legacy_columns.py mientras dure la convivencia
│   └── pagination.py, money.py, i18n.py …
├── modules/                   # un paquete por módulo de negocio
│   ├── appointments/
│   │   ├── router.py          # rutas HTTP: solo parsea, exige permiso y llama al servicio
│   │   ├── schemas.py         # modelos Pydantic de entrada y salida (el contrato)
│   │   ├── service.py         # casos de uso: un método por operación, cada paso es un @step
│   │   ├── repository.py      # acceso a datos (ORM o SQL nativo)
│   │   ├── models.py          # modelos SQLAlchemy de sus tablas
│   │   ├── policies.py        # reglas de acceso a nivel de fila (sede, doctor, paciente)
│   │   ├── jobs.py            # tareas y crons del módulo
│   │   └── n8n_map.py         # trazabilidad: endpoint ↔ workflow y nodos originales
│   ├── billing/ clinical/ users/ config/ reports/ alerts/ payroll/ portal/ …
├── migrations/                # Alembic (baseline = esquema de DEV; revisiones con su inversa)
├── integrations/              # adaptadores por proveedor (implementan los puertos de core/ports)
│   ├── email/ storage/ pdf/ whatsapp/ telegram/ calendar/ exchange_rates/ event_pusher/
├── ai/                        # capa de LLM: proveedores, agentes, herramientas, memoria, consumo
└── gateway/                   # solo en DEV: reenvío a n8n de las rutas todavía no migradas (ver 05)
```

**Regla de dependencias** (la valida un test con `import-linter`): `router → service → repository → models`. `core` no importa de `modules`. Un módulo usa a otro **solo por su `service`**, nunca por su repositorio. `integrations` no conoce a `modules`.

## 4. Código reutilizable: clases base

Lo que n8n repite nodo a nodo pasa a clases base y utilidades, una sola vez.

```python
# core/db.py — la sesión y la transacción las maneja la dependencia, no el servicio
class UnitOfWork:
    """Una transacción por request o por job. Setea actor y tenant para los triggers de auditoría
    (SET LOCAL app.current_user_id / app.tenant_id / app.current_ip_address / app.current_session_id),
    confirma al final y, recién después del commit, despacha el outbox (eventos, correos, hooks async)."""

# modules/_base/repository.py
class Repository[M]:
    """CRUD tipado sobre un modelo: get, get_or_404, list (filtros, orden, paginación con la forma
    que ya usa el front), add, update (setea updated_by), soft_delete donde exista, y helpers para
    SQL nativo con parámetros (nunca interpolación). Siempre filtra por tenant."""

# modules/_base/service.py
class Service:
    """Recibe UnitOfWork y RequestContext. Expone casos de uso. No hace commit."""

# core/execution/flow.py
class Flow:
    """Un caso de uso trazado. Cada paso se declara con el nombre del nodo de n8n que reemplaza."""
```

Ejemplo de cómo queda un endpoint. Es **ilustrativo**: los nombres de paso salen siempre de la ficha real del flujo (`inventario/flujos/all-sales-quote-endpoints.md`), nodo por nodo.

```python
# modules/billing/router.py
@router.post("/v1/quotes", response_model=QuoteOut, status_code=201)
async def create_quote(
    body: QuoteCreateIn,
    ctx: RequestContext = Depends(require(Perm.SALES_QUOTES_CREATE, Perm.SALES_QUOTES_UPDATE, mode="any")),
    svc: QuoteService = Depends(QuoteService.dep),
):
    return await svc.upsert(body)

# modules/billing/service.py
class QuoteService(Service):
    @flow("All Sales Quote endpoints", entry="POST /quotes/upsert")
    async def upsert(self, data: QuoteUpsertIn) -> QuoteUpsertOut:
        async with step("Validate cash session"):           # subflujo «Is Cash session active workflow»
            await self.cashier.require_open_session(self.ctx.user_id)
        async with step("Upsert quote header"):              # nodo(s) de la ficha
            quote = await self.quotes.upsert_header(data)
        async with step("Replace quote items"):              # nodo(s) de la ficha
            await self.quotes.replace_items(quote.id, data.items)
        async with step("Dispatch hooks quote.after_upsert"):
            await self.hooks.dispatch("quote.after_upsert", quote)
        self.events.publish("quote.updated", quote_id=quote.id)  # sale después del commit
        return QuoteUpsertOut.from_model(quote)
```

Si un paso falla, la excepción corta el flujo, la transacción hace rollback y el registro de ejecución guarda **qué paso falló y por qué** (ver [04](04-transacciones-trazas-y-errores.md)).

### Utilidades comunes (de los nodos Code que se repiten)

El inventario muestra patrones de JS repetidos en muchos nodos Code. Cada uno pasa a una utilidad con tests:

| Utilidad | Reemplaza |
| --- | --- |
| `src/services/legacy-adapters/` (front) | La forma de respuesta de n8n que esperan las páginas (`allEntries`, `firstEntryJson`, `{}` vacío, números como texto) |
| `core/pagination.py` | Los `LIMIT/OFFSET` + `count(*)` en una sola llamada, con la forma `{ items, total, page, page_size }` |
| `core/dates.py` | Conversión de fechas con la zona del cliente y el formato que espera el front (skill `date-formatting`) |
| `core/money.py` | Montos con moneda, tipo de cambio del día y redondeo (hoy repartido entre caja, facturas y pagos) |
| `core/phone.py`, `core/text.py` | Normalización de teléfonos (WhatsApp), `unaccent`, búsqueda sin acentos |
| `core/sequences.py` | `generate_sequence_value` (numeración de facturas y recibos) |
| `integrations/email/templates.py` | *Build Email* (28 k caracteres de JS) |
| `integrations/pdf/` | *Build PDF* + Gotenberg |
| `core/files.py` | Subidas, binarios, `Content-Type` y `Content-Disposition` (logo, firma, imágenes, PDFs) |

## 5. Multitenant desde el día uno

Decisión D11: la prioridad es multitenant. **Todo el código recibe el tenant en el contexto** (`ctx.tenant_id`), los repositorios filtran por él, la base lo refuerza con RLS y los jobs corren por tenant. En DEV hay un solo tenant (el de DEV); en el corte cada cliente se carga en la base multitenant. Ver [09](09-multitenant.md).

## 6. Despliegue

**En DEV, durante la migración** (local o servidor de DEV):

```
front ─► api (FastAPI) ─┬─► /v1/*      Python → Postgres de DEV (+ Redis)
                         └─► /webhook/* gateway → n8n de DEV (lo no migrado)
         worker (Taskiq: jobs, crons y outbox de lo migrado)
```

El front cambia **una sola variable**: `NEXT_PUBLIC_API_URL`. Las páginas siguen llamando a sus rutas de siempre; `api.ts` manda a `/v1` las que ya tienen adaptador ([05](05-compatibilidad-con-n8n.md#2-las-páginas-no-se-tocan-adaptadores)) y el resto a `/webhook`.

**En producción, después del corte** (D4, D11): una instalación multitenant para todos los clientes:

```
Nginx ─► web (Next.js, una imagen)  ─► api (varias réplicas) ─► Postgres multitenant (+ réplica de lectura)
                                      worker (Taskiq)            Redis
                                      Gotenberg compartido
```

Sin n8n ni pgAdmin por cliente. Los **clientes grandes con servidor propio** (D12) usan la misma composición con su rama.
