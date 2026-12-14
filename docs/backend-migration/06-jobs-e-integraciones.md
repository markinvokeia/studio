# 06 · Jobs, eventos e integraciones

## 1. Trabajo en segundo plano

### Lo que corre hoy sin que nadie lo llame

| Workflow | Disparador | Qué hace | Destino |
| --- | --- | --- | --- |
| *Reminders - workflows* | cada 1 min | Lee recordatorios vencidos, crea notificaciones (staff y usuario) y empuja el evento SSE | `reminders.dispatch_due` cada minuto, con lock |
| *Reminders - workflows* | 03:15 | `reminders_materialize_all(now() + 90 días)` | `reminders.materialize` diario por tenant |
| *All Appointment Workflows* | cada 1 min | **Pull** de Google Calendar: lee eventos de cada calendario y crea o cancela citas | `calendar.pull` por calendario, con lock y cursor de sincronización (`syncToken`) en vez de releer todo |
| *All Appointment Workflows* | cada hora | **Backfill**: citas sin `google_event_id` → crea el evento | `calendar.backfill` |
| *All Appointment Workflows* | `LISTEN` de Postgres | **Push**: cuando cambia una cita, la manda a Google Calendar | Job encolado en la misma transacción que cambia la cita (sin `LISTEN`) |
| *Alert Instances* | cada 5 min | Si el scheduler está activo, calcula los días pendientes y llama a *Alert Scheduler* por día | `alerts.schedule` con lock; *Alert Scheduler*, *Alert Email/WhatsApp Auto-Send* y *Alert Staff Notify* como tareas encadenadas |
| *Whats App* | cada 15 min | Seguimiento: conversaciones sin respuesta → mensaje generado con LLM por YCloud | `whatsapp.followup` (ola 10) |
| *Whats App* | cada 15 min | Libera los traspasos a humano vencidos | `whatsapp.release_handoffs` |
| *BROU USD-UYU Exchange Rate* | 07:50 | Baja la página del BROU y extrae la cotización con un LLM | `exchange_rates.fetch` — **con parser HTML determinístico** (sin LLM); el LLM solo si el parser falla |
| *Clean logs schedule*, *Alert Clean Logs Scheduler* | diario | Limpieza de logs (con la condición invertida, ver hallazgo 17) | `maintenance.retention` con la política de [04](04-transacciones-trazas-y-errores.md#cómo-se-consulta) |
| *Sync Github Repository* | 06:00 | Copia de los workflows a GitHub | Desaparece con n8n |
| *Cron_Morning_Briefing*, *Cron_Proactive_Alerts*, *Cron_Appointment_Reminders* | inactivos | — | Se revisa si son pedidos vigentes antes de migrarlos |

### Motor de jobs: Taskiq + outbox en Postgres (decisión D7)

```
transacción del negocio ──► INSERT en outbox (mismo commit)
                                   │
relay (en el worker) ──────────────┘ lee lo pendiente (FOR UPDATE SKIP LOCKED)
        └─► Taskiq (Redis) ─► tarea: envía el correo / WhatsApp / evento / llamada a Google
                                └─► marca enviado; si falla, reintenta con espera creciente
```

- **Taskiq** sobre Redis: async como la API, misma sesión de SQLAlchemy, scheduler para los crons.
- **Outbox en Postgres:** el efecto externo se guarda en la misma transacción que el cambio de negocio. Si hay rollback, el efecto no existe; si la transacción se confirma, sale aunque el worker se reinicie. Cada fila lleva una clave de idempotencia para no enviar dos veces.
- **Un solo scheduler** activo (lock en Redis), para que dos réplicas del worker no disparen el mismo cron.
- Si Redis se cae, el outbox sigue acumulando en Postgres y el relay lo despacha cuando vuelve.
- **Implementación** (`f0-feat0.5`): `core/outbox.py` (`add` dentro de la transacción, `kick` después del commit, `process` con préstamo `locked_until`, espera creciente 30 s → 1 h, `dead` al agotar `OUTBOX_MAX_ATTEMPTS`; `PermanentError` no se reintenta), `worker.py` (tareas `outbox.process` y `outbox.sweep` cada minuto), handlers en `invokeia/handlers/` (`system.echo` para pruebas). Entrega **al menos una vez**: si un worker muere entre el envío y la marca, el mensaje se reintenta al vencer el préstamo, así que todo handler debe tolerar repetirse (usar `idempotency_key` con el proveedor).
- Detalle técnico: redis-py 8 trae 5 s de timeout de lectura por defecto y el `BRPOP` bloqueante de taskiq_redis lo superaba, tumbando al worker cuando estaba ocioso. El broker se crea con `socket_timeout=None` + keepalive.

### Reglas para los jobs

1. **Por tenant.** Cada corrida es de un tenant y setea el mismo contexto que un request (`app.tenant_id`, actor `ALERT_SYSTEM_USER_ID` o el usuario de sistema del tenant). En multitenant, un cron «cada minuto» encola una tarea por tenant activo.
2. **Zona horaria del tenant.** «A las 03:15» es en la zona del cliente, no la del servidor. Hoy está fijo en `America/Montevideo`.
3. **Sin superposición:** `queueing_lock` / `lock` de Taskiq o `pg_try_advisory_lock` por (job, tenant). Si la corrida anterior sigue, la nueva se saltea y se registra.
4. **Idempotentes:** volver a correr no duplica (claves únicas, `ON CONFLICT`, marcas de enviado).
5. **Reintentos con espera creciente** para errores de terceros; sin reintento para errores de datos. Lo que agota los reintentos queda como fallido, visible en `/system/errors` y con alerta.
6. **Mismo registro de ejecución** que los requests (`exec_runs` con `kind = job` o `cron`) y los pasos con el nombre de los nodos del cron original.
7. **Dueño único:** `job_ownership` decide si un cron lo corre n8n o Python, por tenant (ver [05](05-compatibilidad-con-n8n.md#3-convivencia-con-n8n-en-dev)).

## 2. Eventos en vivo

El subflujo *Events* (38 llamadas) hace `POST {EVENT_PUSHER_URL}/events/push` con `client_id`, `event_type`, `user_ids`, `channels` y `payload`. En Python:

- `EventPublisher.publish(event_type, user_ids=…, channels=…, payload=…)` lo anota en el outbox y **se manda después del commit**. Así el front nunca recibe «cita creada» de una cita que hizo rollback.
- Mismo servicio, misma API key, mismos tipos de evento: el front no cambia.
- Se registra cada envío (y su falla) en el paso correspondiente del `exec_run`.

## 3. Hooks

El *Hooks Dispatcher* permite que un cliente agregue lógica a eventos (`invoice.after_upsert` → *Recalcular descuentos*) con `hook_registry`, orden (`seq`), modo `sync`/`async`, `on_error` (`fail`/`continue`), guardas de recursión (`depth`, `hook_path`) y log en `hook_execution_log`. Se mantiene el diseño, en proceso:

- `hooks.dispatch(event_code, payload)` busca los hooks activos del tenant y del evento, en orden.
- `handler_type` admite `python` (una función registrada por nombre, por ejemplo `billing.recalculate_discounts`) y, durante la convivencia, `n8n` (llamada HTTP al workflow con token de servicio).
- Los `sync` corren **dentro de la transacción** (si `on_error = fail`, hacen rollback de todo). Los `async` se encolan como job y corren después del commit.
- El *patch* acumulado se aplica igual que hoy (cada hook ve el payload ya modificado por los anteriores).
- El log sigue en `hook_execution_log` y además como pasos del `exec_run` (`parent_run_id`).

## 4. Integraciones

Cada integración es un cliente en `integrations/` con timeout, reintentos, registro de cada llamada (sin secretos) y una interfaz que permite cambiar de proveedor o simularlo en tests.

| Integración | Uso hoy | En el backend |
| --- | --- | --- |
| **Gotenberg** (`$env.GOTENBERG_URL`) | HTML → PDF de presupuestos, facturas, pagos, documentos | `integrations/pdf`: mismo servicio. El HTML sale de las plantillas (*Build Email*, *Build PDF*, `print_templates`) migradas a Jinja2. Nota: el front ya imprime localmente varios documentos (`usePrintDocument`); confirmar qué PDFs del backend siguen en uso |
| **Gmail** (OAuth, 18 nodos) | Envío de correos y lectura (agente) | `integrations/email` con proveedor intercambiable: Gmail API hoy; SMTP o un servicio transaccional (SES, Postmark) para escalar en multitenant. Plantillas versionadas, registro de enviados y rebotes (ya existe `/api/public/patient-email-bounce`) |
| **Google Drive** | Carpetas por paciente, documentos y archivos | `integrations/storage` con interfaz `Storage` (Drive hoy; S3 o compatible como alternativa). En multitenant, la credencial es del tenant |
| **Google Calendar** | Push, pull y backfill de citas | `integrations/calendar` + jobs de la sección 1 |
| **Google Sheets** | Algunos agentes e importaciones | Se revisa caso por caso; probablemente sale |
| **WhatsApp Cloud**, **YCloud**, **Evolution API** | Mensajes, plantillas, audios, agente de pacientes | `integrations/whatsapp` con proveedor por tenant y verificación de firma de los webhooks entrantes |
| **Telegram** | Canal del agente interno | `integrations/telegram` (ola 11) |
| **ElevenLabs** | Llamadas salientes del agente | `integrations/voice` (ola 11) |
| **Tavily** | Búsqueda web del agente de investigación | Herramienta del agente (ola 11) |
| **BROU** | Cotización del dólar | Parser HTML + respaldo LLM (sección 1) |
| **Event Pusher** | SSE al front | Sección 2 |
| **GitHub** | Sync de workflows | Sale con n8n |
| **Airtable** | Agentes viejos | Se confirma si se usa; si no, sale |

### Importaciones

*Import Data General*, *Import Patients/Services/Invoices/Payments/Quotes/Appointments/Clinical Sessions/Mutual Societies* y las de **Odontosys** (manuales) pasan a un módulo `imports` con:

- **Subida → validación → vista previa → confirmación**, en un job (no en el request), con progreso visible.
- Todo el lote en una transacción, o por bloques con un registro de qué bloque entró, para poder retomar.
- Mapeo de ids externos (`external_id`) para no duplicar al reimportar.
- Las de Odontosys son, además, la base de la **migración de datos de clientes nuevos** en la fase de autoregistro.
