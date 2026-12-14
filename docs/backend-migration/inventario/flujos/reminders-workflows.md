<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reminders - workflows

- **id n8n:** `i2LDfprJuOdCX7jq` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reminders - workflows.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 34
- **actualizado en n8n:** 2026-09-15T05:48:08.545Z

## Notas del flujo

> ## → workflow: All Appointment Workflows
> 
> **POST** `/webhook/reminders/upsert`
> 
> Cambios:
> - `Validate Input`: acepta `visibility`, `is_all_day`, `recurrence` y `scope`. Normaliza en
>   el servidor las horas de los ítems de todo el día y les fuerza `raise_alert = false`.
> - `Upsert Reminder`: pasa a llamar a `reminders_save($1::jsonb, $2::uuid)`. Toda la lógica
>   (alta, edición, alcance de serie y guard de permisos) queda en SQL versionado.
> - `Check Ownership`: filtra por `row.id`. Con `alwaysOutputData` la fila bloqueada llega
>   como `{}`, así que el `rows.length === 0` de antes nunca daba true.
> - `Upsert Reminder` necesita **Always Output Data** activado.

> ## → workflow: All Appointment Workflows
> 
> **GET** `/webhook/reminders`
> 
> Cambios:
> - `Parse Query`: valida que el `userId` del JWT sea un UUID. Antes se interpolaba sin
>   chequear y un valor vacío reventaba el `::uuid` del WHERE en runtime.
> - **`Materialize Series` es un nodo NUEVO**, entre `Parse Query` y `Load Reminders`.
> - `Load Reminders`: filtro de visibilidad server-side, JOIN a `reminder_series` para
>   devolver la regla, y columnas `is_all_day`, `series_id`, `is_series_exception`.
>   Las referencias pasaron de `$json.x` a `$('Parse Query').first().json.x` porque
>   ahora hay un nodo en el medio.

> ## → workflow: All Appointment Workflows
> 
> **POST** `/webhook/reminders/delete`
> 
> Cambios:
> - `Parse Input3`: acepta `scope` (`occurrence` | `series`).
> - `Delete Reminder`: pasa a llamar a `reminders_delete_scoped($1,$2,$3)`. Deja de filtrar
>   por autoría y aplica la regla de alcance; distingue 404 de 403.
> - `Build Response3`: traduce `found`/`removed` a 200 / 403 / 404.
> - `Delete Reminder` necesita **Always Output Data** activado.
> - **`¿Se eliminó? (reminder)` es un nodo NUEVO**, entre `Delete Reminder` y el push. La
>   función devuelve una fila siempre, también cuando no borró nada, así que sin esta

> ## → workflow: Reminders
> 
> Cron de notificaciones, cada 1 minuto.
> 
> Cambio, en `Get reminders`:
> 
> ```sql
> AND type <> 'note'
> AND raise_alert = true
> ```
> 
> Sin eso el cron levantaba las notas y le mandaba una notificación a todo el staff, contra

> ## → workflow: Reminders Series Horizon (NUEVO)
> 
> Workflow **nuevo**. Cron diario que mantiene materializadas las ocurrencias de las
> series activas llamando a `reminders_materialize_all(now() + 90 días)`.
> 
> Es un piso: al guardar una serie ya se materializan 90 días, y el GET materializa hasta el
> fin de la ventana pedida. Este cron cubre la serie que nadie edita ni mira durante meses.
> 
> Crear un workflow propio con estos dos nodos; no va dentro de los otros.

## Entradas (5)

### POST `/reminders/upsert`

Complejidad **M** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook | webhook | POST /reminders/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validate Input | code | JS 6484 chars | corta |
| 3 | Upsert Reminder | postgres | SQL: `SELECT id::text AS id, type, calendar_id::text AS calendar_id, title, description,` | corta |
| 4 | Check Ownership | code | JS 562 chars | corta |
| 5 | Has Error? (Reminder Ownership) | if | decisión | corta |
| 6 | Respond 403 | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 7 | Respond 202 | respondToWebhook | responde json · HTTP 200 | corta |
| 8 | Push calendar_changed (reminder upsert) | executeWorkflow | subflujo → **Events** | corta |

### GET `/reminders`

Complejidad **S** · SQL 1 lee / 1 escribe · 1 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook2 | webhook | GET /reminders · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Query | code | JS 1409 chars | corta |
| 3 | Materialize Series | postgres | SQL (escribe): `SELECT public.reminders_materialize_all({{ $json.to_sql }}::timestamp) AS generated;` | corta |
| 4 | Load Reminders | postgres | SQL: `SELECT r.id::text AS id,` | corta |
| 5 | Respond 201 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/reminders/delete`

Complejidad **M** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook4 | webhook | POST /reminders/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input3 | code | JS 709 chars | corta |
| 3 | Delete Reminder | postgres | SQL: `SELECT out_found::int       AS found, out_removed::int     AS removed,` | corta |
| 4 | Build Response3 | code | JS 509 chars | corta |
| 5 | ¿Se eliminó? (reminder) | if | decisión | corta |
| 6 | Respond | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 7 | Push calendar_changed (reminder delete) | executeWorkflow | subflujo → **Events** | corta |

### cron: Every 1 minute

Complejidad **M** · SQL 1 lee / 2 escribe · 0 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Every 1 minute | scheduleTrigger | cron [{"field":"minutes","minutesInterval":1}] | corta |
| 2 | Get reminders | postgres | SQL: `SELECT * FROM public.reminders` | corta |
| 3 | Hay? | if | decisión | corta |
| 4 | ¿Es general? | if | decisión | corta |
| 5 | Insert Reminder Notification (Staff) | postgres | SQL (escribe): `INSERT INTO public.notifications ( user_id, type, status, priority, appointment_id, session_id, patient_id, reminder_id, metadata, created_at, read_at` | corta |
| 6 | Insert Reminder Notification | postgres | SQL (escribe): `INSERT INTO public.notifications ( user_id, type, status, priority, appointment_id, session_id, patient_id, reminder_id, metadata, created_at, read_at` | corta |
| 7 | Push event | executeWorkflow | subflujo → **Events** | corta |

### cron: Every day at 03:15

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Every day at 03:15 | scheduleTrigger | cron [{"triggerAtHour":3,"triggerAtMinute":15}] | corta |
| 2 | Materialize Horizon | postgres | SQL (escribe): `SELECT public.reminders_materialize_all((now() + interval '90 days')::timestamp) AS generated;` | corta |
