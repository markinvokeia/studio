<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# All Appointment Workflows

- **id n8n:** `9hVPdkBQBwLMKo9R` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/All Appointment Workflows.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 311
- **actualizado en n8n:** 2026-12-11T17:21:47.172Z

## Notas del flujo

> # GET Eventos de calendarios

> ## CRUD CLINIC SCHEDULES

> ## CRUD FERIADOS

> ## CRUD CALENDARIOS

> ## CRUD Appointments

> ## CRUD DISPONIBILIDAD

> ## CRUD EXCEPCIONES DE DISPONIBILIDAD

> ## CRUD Caledar Settings

> ## Appointments – Reschedule
> 
> **POST** `/webhook/appointments/reschedule`
> 
> Cancels the original appointment and creates a new one in a single
> transaction. Mirror of the `upsert` create payload plus the
> `original_appointment_id` field.
> 
> **No side-effects in v1**: does NOT touch Google Calendar, does
> NOT send notifications.
> 
> The link between the cancelled appointment and the new one is

> ## Appointments – Update Status
> 
> **POST** `/webhook/appointments/update_status`
> 
> Updates `appointments.status` and inserts an audit row in
> `appointment_status_log`. No transition gating — the user is free
> to move the appointment to any status. No side-effects (no Google
> Calendar / no notifications).
> 
> **Allowed status values:**
> - pending, scheduled, confirmed, arrived, in_progress,
>   completed, no_show, cancelled

> ## Reminders – Get
> 
> **GET** `/webhook/reminders`
> 
> Returns internal calendar reminders: the caller's own reminders (`created_by = jwt userId`) plus every `visibility = 'clinic'` reminder from any creator.
> 
> **Query params:**
> - `from`: optional ISO/local datetime lower bound for `start_datetime`
> - `to`: optional ISO/local datetime upper bound for `start_datetime`
> - `status`: optional status filter (`pending`, `done`, `dismissed`, `cancelled`)
> - `include_cancelled`: optional boolean; default false
> 

> ## Reminders – Delete
> 
> **POST** `/webhook/reminders/delete`
> 
> Deletes an internal reminder. Only the creator (`created_by`, from the JWT) may delete it — a reminder owned by someone else, or a nonexistent id, returns 403.
> 
> **Request body:**
> ```json
> { "id": "reminder-uuid" }
> ```
> 
> This workflow only deletes the `reminders` row. Alert generation/cleanup is intentionally handled by the alert workflows/rules.

> ## Masive actions

> ## GET user_cancelled_appointments_count

> ## Reminders – Upsert
> 
> **POST** `/webhook/reminders/upsert`
> 
> Creates or updates a note or reminder. PostgreSQL receives every dynamic value through prepared-statement parameters; no request value is interpolated into SQL.
> 
> **Request body:**
> ```json
> {
>   "id": "optional-uuid",
>   "type": "note | reminder",
>   "calendar_id": "42 | null",

> ## Integración con Google Calendar
> Gobernada por `system_configurations.google_calendar_sync_mode` (Configuración → Calendarios):
> - `none` (default): no sincroniza nada.
> - `to_google`: app → Google (trigger de Postgres + relleno horario).
> - `from_google`: Google → app (cada minuto importa eventos nuevos y cancelaciones).
> - `both`: ambas direcciones.
> Cada trigger lee el modo y termina enseguida si su dirección está apagada.

> ## Calendar Status Display — Matriz de colores de estado
> 
> Configuración → Colores de Calendario. Fila por (clinic_id, calendar_id, status);
> `calendar_id` NULL = matriz GENERAL de la clínica, no-NULL = override de ese
> calendario (`calendar_sources.id`). Instalación single-tenant: no hay clinic_id
> en el JWT, así que `clinic_id` se resuelve con `(SELECT id FROM public.clinic LIMIT 1)`.
> 
> **GET** `/webhook/calendar_status_display/search`
> Devuelve todas las filas de la clínica (general + overrides).
> ```json
> [{ "calendar_id": null, "status": "scheduled", "color": "#a78bfa", "calendar_mode": "always", "badge_style": "solid" }, …]
> ```

> ## Calendar Color Source — Origen del color de las citas
> 
> Configuración → Colores de Calendario → Origen del color. Define qué niveles de la
> cadena de color cuentan al pintar una cita: etiqueta propia > servicio > doctor >
> calendario. La etiqueta propia siempre gana y no se configura; los otros tres se
> activan/desactivan. Además guarda `view_highlight` (off | subtle | strong | full): cuánto refleja la vista del calendario el color del calendario visible (franja superior / marco + etiqueta / toda la vista teñida). Fila por (clinic_id, calendar_id); `calendar_id` NULL = configuración
> GENERAL de la clínica, no-NULL = override de ese calendario (`calendar_sources.id`) que
> REEMPLAZA por completo a la general. Instalación single-tenant: `clinic_id` se resuelve con
> `(SELECT id FROM public.clinic LIMIT 1)`.
> 
> **GET** `/webhook/calendar_color_source/search`
> Devuelve todas las filas de la clínica (general + overrides).

## Entradas (38)

### POST `/clinicschedules/upsert`

Complejidad **M** · SQL 0 lee / 2 escribe · 0 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | clinicschedules/upsert | webhook | POST /clinicschedules/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If15 | if | decisión | corta |
| 3 | Update rows in a table12 | postgres | update en `clinic_schedules` | **sigue** |
| 4 | Insert rows in a table13 | postgres | SQL (escribe): `WITH v AS (SELECT $1::jsonb AS j), d AS (` | **sigue** |
| 5 | Push availability_changed (schedule upsert) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 6 | Error39 | set |  | corta |
| 7 | Success31 | set |  | corta |

### DELETE `/clinicschedules/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | clinicschedules/delete | webhook | DELETE /clinicschedules/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table6 | postgres | deleteTable en `clinic_schedules` | **sigue** |
| 3 | Push availability_changed (schedule delete) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 4 | Error40 | set |  | corta |
| 5 | Success32 | set |  | corta |

### POST `/feriados/upsert`

Complejidad **M** · SQL 2 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | feriados/upsert | webhook | POST /feriados/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | Check holidays permission (upsert) | postgres | SQL: `SELECT EXISTS ( SELECT 1` | **sigue** |
| 3 | Holidays permission OK (upsert) | if | decisión | corta |
| 4 | Holidays permission check failed (upsert) | set |  | corta |
| 5 | If16 | if | decisión | corta |
| 6 | Holidays permission denied (upsert) | set |  | corta |
| 7 | Update rows in a table13 | postgres | SQL: `WITH v AS ( SELECT j, COALESCE(NULLIF(j->>'recurrence', ''), 'once') AS recurrence` | **sigue** |
| 8 | Insert rows in a table14 | postgres | SQL (escribe): `WITH v AS ( SELECT j, COALESCE(NULLIF(j->>'recurrence', ''), 'once') AS recurrence` | **sigue** |
| 9 | Push availability_changed (exception upsert) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 10 | Error41 | set |  | corta |
| 11 | Success33 | set |  | corta |

### DELETE `/feriados/delete`

Complejidad **M** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | feriados/delete | webhook | DELETE /feriados/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Check holidays permission (delete) | postgres | SQL: `SELECT EXISTS ( SELECT 1` | **sigue** |
| 3 | Holidays permission OK (delete) | if | decisión | corta |
| 4 | Holidays permission check failed (delete) | set |  | corta |
| 5 | Delete rows in a table7 | postgres | deleteTable en `clinic_exceptions` | **sigue** |
| 6 | Holidays permission denied (delete) | set |  | corta |
| 7 | Push availability_changed (exception delete) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 8 | Error42 | set |  | corta |
| 9 | Success34 | set |  | corta |

### POST `/calendarios/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendarios/upsert | webhook | POST /calendarios/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If | if | decisión | corta |
| 3 | update rows in a calendar_sources | postgres | update en `calendar_sources` | **sigue** |
| 4 | Insert rows in a table2 | postgres | SQL: `` | **sigue** |
| 5 | Success35 | set |  | corta |
| 6 | Error43 | set |  | corta |

### DELETE `/calendarios/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendarios/delete | webhook | DELETE /calendarios/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table9 | postgres | deleteTable en `calendar_sources` | **sigue** |
| 3 | Success36 | set |  | corta |
| 4 | Error44 | set |  | corta |

### GET `/appointments_availability`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments_availability | webhook | GET /appointments_availability · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Call_Get_Availability_Calendar1 | executeWorkflow | subflujo → **Agent_Availability2** | corta |

### POST `/availability_rules/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | availability_rules/upsert | webhook | POST /availability_rules/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If24 | if | decisión | corta |
| 3 | Update rows in a table19 | postgres | SQL: `WITH v AS ( SELECT j, COALESCE(NULLIF(j->>'recurrence', ''), 'weekly') AS raw_recurrence` | **sigue** |
| 4 | Insert rows in a table20 | postgres | SQL (escribe): `WITH v AS ( SELECT j, COALESCE(NULLIF(j->>'recurrence', ''), 'weekly') AS raw_recurrence` | **sigue** |
| 5 | Success47 | set |  | corta |
| 6 | Error57 | set |  | corta |

### DELETE `/availability_rules/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | availability_rules/delete | webhook | DELETE /availability_rules/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table17 | postgres | deleteTable en `availability_rules` | **sigue** |
| 3 | Success50 | set |  | corta |
| 4 | Error58 | set |  | corta |

### GET `/availability_rules/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | availability_rules/search | webhook | GET /availability_rules/search · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select availability_rules | postgres | SQL: `SELECT a.id,` | corta |
| 3 | Code31 | code | JS 576 chars | corta |

### POST `/availability_exceptions/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | availability_exceptions/upsert1 | webhook | POST /availability_exceptions/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If25 | if | decisión | corta |
| 3 | Update rows in a table20 | postgres | SQL: `WITH v AS (SELECT $1::jsonb AS j), p AS (` | **sigue** |
| 4 | Insert rows in a table21 | postgres | SQL (escribe): `WITH v AS (SELECT $1::jsonb AS j), p AS (` | **sigue** |
| 5 | Success51 | set |  | corta |
| 6 | Error1 | set |  | corta |

### DELETE `/availability_exceptions/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | availability_exceptions/delete1 | webhook | DELETE /availability_exceptions/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table18 | postgres | deleteTable en `availability_exceptions` | **sigue** |
| 3 | Success52 | set |  | corta |
| 4 | Error59 | set |  | corta |

### GET `/availability_exceptions/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | availability_exceptions/search1 | webhook | GET /availability_exceptions/search · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select availability_exceptions | postgres | SQL: `SELECT a.id,` | corta |
| 3 | Code32 | code | JS 576 chars | corta |

### GET `/users_appointments`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users_appointments | webhook | GET /users_appointments · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get_Appointments | postgres | SQL: `SELECT a.id AS appointment_id, a.summary,` | **sigue** |
| 3 | Respond to Webhook1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error: Information incorrect1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/appointments/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/delete | webhook | DELETE /appointments/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Cancel_Patient_Appointment | postgres | update en `appointments` | **sigue** |
| 3 | Respond to Webhook2 | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Push calendar_changed (cancel) | executeWorkflow | subflujo → **Events** | corta |
| 5 | Error: Information incorrect2 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/appointments/update_color`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/update_color | webhook | POST /appointments/update_color · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Update_Appointment_Color | postgres | update en `appointments` | **sigue** |
| 3 | Respond to Webhook3 | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Push calendar_changed (color) | executeWorkflow | subflujo → **Events** | corta |
| 5 | Error: Information incorrect3 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/appointments/upsert`

Complejidad **XL** · SQL 7 lee / 8 escribe · 2 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/upsert | webhook | POST /appointments/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Check Booking Window | postgres | SQL: `WITH caller AS ( SELECT COUNT(*) > 0` | corta |
| 3 | Within Booking Window? | if | decisión | corta |
| 4 | Execute a SQL query | postgres | SQL: `SELECT key, value FROM public.system_configurations` | corta |
| 5 | Booking Window Exceeded Message | set |  | corta |
| 6 | Check Availability | if | decisión | corta |
| 7 | Respond 422 Booking Window Exceeded | respondToWebhook | responde allIncomingItems · HTTP 422 | corta |
| 8 | Call_Get_Availability_Calendar | executeWorkflow | subflujo → **Agent_Availability2** | corta |
| 9 | If a existing event1 | if | decisión | corta |
| 10 | Is Available1 | if | decisión | corta |
| 11 | Delete table or rows | postgres | deleteTable en `appointment_service_catalog` | corta |
| 12 | Insert_Appointment | postgres | SQL: `` | **sigue** |
| 13 | Error: Information incorrect5 | respondToWebhook | responde text · HTTP 400 | corta |
| 14 | Find_Appointment | postgres | SQL: `SELECT a.id, a.calendar_source_id, a.google_event_id, a.status, a.is_walk_in` | corta |
| 15 | Tiene_servicios | if | decisión | corta |
| 16 | Get appointment data1 | postgres | SQL: `SELECT p.*,` | corta |
| 17 | Error: Information incorrect | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 18 | If_Same_Calendar | if | decisión | corta |
| 19 | prepare_services_data | code | JS 305 chars | corta |
| 20 | Format output | code | JS 130 chars | corta |
| 21 | Insert Create Notification | postgres | SQL (escribe): `INSERT INTO public.notifications ( user_id, type, status, priority, appointment_id, session_id, patient_id, metadata, created_at, read_at` | corta |
| 22 | Push calendar_changed (create) | executeWorkflow | subflujo → **Events** | corta |
| 23 | Update rows in a appointments | postgres | update en `appointments` | **sigue** |
| 24 | Cancel_appointment | postgres | update en `appointments` | **sigue** |
| 25 | Insert rows in a table1 | postgres | SQL: `` | **sigue** |
| 26 | Respond to Webhook | respondToWebhook | responde json · HTTP 200 | corta |
| 27 | IF: ¿Tiene quote_id?1 | if | decisión | corta |
| 28 | IF: ¿Notificación creada? (create) | if | decisión | corta |
| 29 | Get Edit Appointment Data | postgres | SQL: `SELECT p.*,` | corta |
| 30 | Push calendar_changed (move-old) | executeWorkflow | subflujo → **Events** | corta |
| 31 | Confirmar Quote1 | postgres | SQL (escribe): `UPDATE quotes SET status = 'confirmed', updated_at = NOW() WHERE id = $1 AND status NOT IN ('confirmed', 'rejected')` | corta |
| 32 | Push event1 | executeWorkflow | subflujo → **Events** | corta |
| 33 | Insert Edit Notification | postgres | SQL (escribe): `INSERT INTO public.notifications ( user_id, type, status, priority, appointment_id, session_id, patient_id, metadata, created_at, read_at` | corta |
| 34 | Push calendar_changed (edit) | executeWorkflow | subflujo → **Events** | corta |
| 35 | Crear Orden | postgres | SQL (escribe): `WITH existing AS ( SELECT id, quote_id, user_id, status FROM orders WHERE quote_id = $1` | corta |
| 36 | IF: ¿Notificación creada? (edit) | if | decisión | corta |
| 37 | Crear Order Items | postgres | SQL (escribe): `INSERT INTO order_items (order_id, quote_item_id, status, scheduled_date) SELECT $1, qi.id, 'scheduled', $2::timestamptz` | corta |
| 38 | Push Edit Event | executeWorkflow | subflujo → **Events** | corta |

### GET `/users_appointments_noauth`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users_appointments_noauth | webhook | GET /users_appointments_noauth · auth=none · respuesta=responseNode | corta |
| 2 | Get_Appointments | postgres | SQL: `SELECT a.id AS appointment_id, a.summary,` | **sigue** |
| 3 | Respond to Webhook1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error: Information incorrect1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/appointments_availability_noauth`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `SIN_AUTH` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments_availability_noauth | webhook | GET /appointments_availability_noauth · auth=none · respuesta=lastNode/allEntries | corta |
| 2 | Call_Get_Availability_Calendar1 | executeWorkflow | subflujo → **Agent_Availability2** | corta |

### DELETE `/appointments/delete_noauth`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/delete_noauth | webhook | DELETE /appointments/delete_noauth · auth=none · respuesta=responseNode | corta |
| 2 | Cancel_Patient_Appointment | postgres | update en `appointments` | **sigue** |
| 3 | Respond to Webhook2 | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Push calendar_changed (cancel) | executeWorkflow | subflujo → **Events** | corta |
| 5 | Error: Information incorrect2 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/appointments/upsert_noauth`

Complejidad **L** · SQL 6 lee / 6 escribe · 2 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/upsert_noauth | webhook | POST /appointments/upsert_noauth · auth=none · respuesta=responseNode | corta |
| 2 | Check Online Booking Enabled | postgres | SQL: `SELECT COALESCE(patient_portal_online_booking, TRUE) AS online_booking_enabled FROM public.clinic` | corta |
| 3 | Online Booking Enabled? | if | decisión | corta |
| 4 | Check Booking Window (noauth) | postgres | SQL: `WITH req AS ( SELECT public.patient_portal_booking_limit_date() AS limit_date,` | corta |
| 5 | Online Booking Disabled Message | set |  | corta |
| 6 | Within Booking Window? (noauth) | if | decisión | corta |
| 7 | Respond 403 Online Booking Disabled | respondToWebhook | responde allIncomingItems · HTTP 403 | corta |
| 8 | Execute a SQL query1 | postgres | SQL: `SELECT key, value FROM public.system_configurations` | corta |
| 9 | Booking Window Exceeded Message (noauth) | set |  | corta |
| 10 | Check Availability1 | if | decisión | corta |
| 11 | Respond 422 Booking Window Exceeded (noauth) | respondToWebhook | responde allIncomingItems · HTTP 422 | corta |
| 12 | Call_Get_Availability_Upsert2 | executeWorkflow | subflujo → **Agent_Availability2** | corta |
| 13 | If a existing event2 | if | decisión | corta |
| 14 | Is Available2 | if | decisión | corta |
| 15 | Delete table or rows1 | postgres | deleteTable en `appointment_service_catalog` | corta |
| 16 | Insert_Appointment1 | postgres | SQL: `` | **sigue** |
| 17 | availability_error2 | set |  | corta |
| 18 | Find_Appointment1 | postgres | SQL: `SELECT a.id, a.google_calendar_id, a.google_event_id` | corta |
| 19 | Tiene_servicios1 | if | decisión | corta |
| 20 | Error: Information incorrect4 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 21 | If_Same_Calendar1 | if | decisión | corta |
| 22 | prepare_services_data1 | code | JS 312 chars | corta |
| 23 | Format output1 | code | JS 132 chars | corta |
| 24 | Update rows in a appointments1 | postgres | update en `appointments` | **sigue** |
| 25 | Cancel_appointment1 | postgres | update en `appointments` | **sigue** |
| 26 | Insert rows in a table | postgres | SQL: `` | **sigue** |
| 27 | Respond to Webhook4 | respondToWebhook | responde json · HTTP 200 | corta |
| 28 | IF: ¿Tiene quote_id? | if | decisión | corta |
| 29 | Push calendar_changed (move-old-noauth) | executeWorkflow | subflujo → **Events** | corta |
| 30 | Confirmar Quote | postgres | SQL (escribe): `UPDATE quotes SET status = 'confirmed', updated_at = NOW() WHERE id = $1 AND status NOT IN ('confirmed', 'rejected')` | corta |
| 31 | Crear Orden1 | postgres | SQL (escribe): `WITH existing AS ( SELECT id, quote_id, user_id, status FROM orders WHERE quote_id = $1` | corta |
| 32 | Crear Order Items1 | postgres | SQL (escribe): `INSERT INTO order_items (order_id, quote_item_id, status, scheduled_date) SELECT $1, qi.id, 'scheduled', $2::timestamptz` | corta |

### POST `/calendar_settings/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendar_settings/upsert | webhook | POST /calendar_settings/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | If26 | if | decisión | corta |
| 3 | Update calendar_settings | postgres | update en `calendar_settings` | **sigue** |
| 4 | Insert calendar_settings | postgres | SQL: `` | **sigue** |
| 5 | Success | set |  | corta |
| 6 | Error | set |  | corta |

### GET `/calendar_settings/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendar_settings/search | webhook | GET /calendar_settings/search · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select calendar_settings | postgres | SQL: `SELECT c.id,` | **sigue** |
| 3 | Respond to Webhook5 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error: Information incorrect6 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/appointments/filter-ids`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET appointments/filter-ids | webhook | POST /appointments/filter-ids · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Code in JavaScript1 | code | JS 286 chars | corta |
| 3 | Get appointments ids | postgres | SQL: `SELECT id FROM public.appointments` | corta |
| 4 | Format output2 | code | JS 100 chars | corta |

### POST `/appointments/bulk-reassign-doctor`

Complejidad **M** · SQL 1 lee / 2 escribe · 2 code · flags: `VARIAS_ESCRITURAS` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET appointments/bulk-reassign-doctor | webhook | POST /appointments/bulk-reassign-doctor · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Code in JavaScript2 | code | JS 180 chars | corta |
| 3 | Update appointments | postgres | SQL (escribe): `UPDATE public.appointments SET` | corta |
| 4 | Format output3 | code | JS 209 chars | corta |
| 5 | Get Reassign Appointment Data | postgres | SQL: `SELECT p.*,` | corta |
| 6 | Insert Reassign Notification | postgres | SQL (escribe): `INSERT INTO public.notifications ( user_id, type, status, priority, appointment_id, session_id, patient_id, metadata, created_at, read_at` | corta |
| 7 | Push calendar_changed (reassign) | executeWorkflow | subflujo → **Events** | corta |
| 8 | IF: ¿Notificación creada? (reassign) | if | decisión | corta |
| 9 | Push Reassign Event | executeWorkflow | subflujo → **Events** | corta |

### POST `/appointments/update_status`

Complejidad **L** · SQL 2 lee / 2 escribe · 3 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST appointments/update_status | webhook | POST /appointments/update_status · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input | code | JS 2156 chars | corta |
| 3 | Load Current Appointment | postgres | SQL: `SELECT a.id::text AS id, a.status,` | corta |
| 4 | Check Current Status | code | JS 1444 chars | corta |
| 5 | Has Error? | if | decisión | corta |
| 6 | Respond Error | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 7 | Apply Update + Log | postgres | SQL (escribe): `WITH p AS ( SELECT $1::jsonb AS b` | corta |
| 8 | Build Response | code | JS 403 chars | corta |
| 9 | Get appointment data | postgres | SQL: `SELECT p.*,` | corta |
| 10 | Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |
| 11 | Insert Update Notification | postgres | SQL (escribe): `INSERT INTO public.notifications ( user_id, type, status, priority, appointment_id, session_id, patient_id, metadata, created_at, read_at` | corta |
| 12 | Push calendar_changed (status) | executeWorkflow | subflujo → **Events** | corta |
| 13 | IF: ¿Notificación creada? (status) | if | decisión | corta |
| 14 | Push event | executeWorkflow | subflujo → **Events** | corta |

### GET `/user_cancelled_appointments_count`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET user_cancelled_appointments_count | webhook | GET /user_cancelled_appointments_count · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Count cancelled appointments | postgres | SQL: `SELECT COUNT(1) AS cancelled_count FROM public.appointments` | corta |
| 3 | Respond1 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/appointments/reschedule`

Complejidad **L** · SQL 2 lee / 2 escribe · 4 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook1 | webhook | POST /appointments/reschedule · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input1 | code | JS 1095 chars | corta |
| 3 | Load Original | postgres | SQL: `SELECT id::text AS id, status FROM appointments WHERE id::text = $1 LIMIT 1;` | corta |
| 4 | Validate Eligibility | code | JS 582 chars | corta |
| 5 | Has Error?1 | if | decisión | corta |
| 6 | Respond Error1 | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 7 | Apply Reschedule | postgres | SQL (escribe): `WITH new_appt AS ( INSERT INTO appointments (` | corta |
| 8 | Build Response1 | code | JS 280 chars | corta |
| 9 | Get Reschedule Appointment Data | postgres | SQL: `SELECT p.*,` | corta |
| 10 | Respond  | respondToWebhook | responde json · HTTP 200 | corta |
| 11 | Merge Reschedule Context | code | JS 105 chars | corta |
| 12 | Push calendar_changed (reschedule) | executeWorkflow | subflujo → **Events** | corta |
| 13 | Insert Reschedule Notification | postgres | SQL (escribe): `INSERT INTO public.notifications ( user_id, type, status, priority, appointment_id, session_id, patient_id, metadata, created_at, read_at` | corta |
| 14 | IF: ¿Notificación creada? (reschedule) | if | decisión | corta |
| 15 | Push Reschedule Event | executeWorkflow | subflujo → **Events** | corta |

### cron: Every hour

Complejidad **S** · SQL 2 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Every hour | scheduleTrigger | cron [{"field":"hours"}] | corta |
| 2 | GCal Sync Mode (backfill) | postgres | SQL: `SELECT COALESCE( (SELECT LOWER(BTRIM(sc.value)) FROM public.system_configurations sc` | corta |
| 3 | Sync backfill enabled? | if | decisión | corta |
| 4 | Find appointments without GCal ID | postgres | SQL: `SELECT a.id,` | corta |
| 5 | Create GCal Event1 | googleCalendar | Google Calendar | corta |
| 6 | Save GCal ID to DB1 | postgres | SQL (escribe): `UPDATE public.appointments SET google_event_id = $1` | corta |

### postgres: Postgres Trigger1

Complejidad **M** · SQL 3 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Postgres Trigger1 | postgresTrigger |  | corta |
| 2 | GCal Sync Mode (push) | postgres | SQL: `SELECT COALESCE( (SELECT LOWER(BTRIM(sc.value)) FROM public.system_configurations sc` | corta |
| 3 | Sync push enabled? | if | decisión | corta |
| 4 | Fetch_Appointment_Data1 | postgres | SQL: `SELECT a.id, TO_CHAR(a.start_datetime, 'YYYY-MM-DD HH24:MI:SS') as start_datetime,` | corta |
| 5 | Get_calendar_data1 | postgres | SQL: `SELECT id, name, google_calendar_id, is_active FROM public.calendar_sources` | corta |
| 6 | If2 | if | decisión | corta |
| 7 | Is Canceled?1 | if | decisión | corta |
| 8 | Has Gcal Event?1 | if | decisión | corta |
| 9 | Is Google Event ID empty?1 | if | decisión | corta |
| 10 | Delete GCal Event1 | googleCalendar | Google Calendar delete | **sigue** |
| 11 | Create GCal Event2 | googleCalendar | Google Calendar | corta |
| 12 | Update GCal Event1 | googleCalendar | Google Calendar update | corta |
| 13 | Save GCal ID to DB2 | postgres | SQL (escribe): `UPDATE appointments SET google_event_id = $1 WHERE id = $2;` | corta |

### cron: Schedule Trigger1

Complejidad **M** · SQL 2 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Schedule Trigger1 | scheduleTrigger | cron [{"field":"minutes","minutesInterval":1}] | corta |
| 2 | GCal Sync Mode (pull) | postgres | SQL: `SELECT COALESCE( (SELECT LOWER(BTRIM(sc.value)) FROM public.system_configurations sc` | corta |
| 3 | Sync pull enabled? | if | decisión | corta |
| 4 | Get_Active_Calendars1 | postgres | SQL: `SELECT id, google_calendar_id FROM public.calendar_sources` | reintenta |
| 5 | Loop_Calendars1 | splitInBatches |  | corta |
| 6 | Get_Calendar_Events1 | googleCalendar | Google Calendar getAll | **sigue** |
| 7 | Map_Events1 | code | JS 1754 chars | corta |
| 8 | Insert_If_Missing1 | postgres | SQL (escribe): `WITH cancel_existing AS ( UPDATE public.appointments` | **sigue** |

### GET `/appointments/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/search | webhook | GET /appointments/search · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Search_Appointments | postgres | SQL: `SELECT a.id AS appointment_id, a.summary,` | **sigue** |
| 3 | Respond to Webhook (Search) | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error: Search invalid | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/calendar_status_display/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendar_status_display/search | webhook | GET /calendar_status_display/search · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select calendar_status_display | postgres | SQL: `SELECT c.calendar_id::text AS calendar_id,` | **sigue** |
| 3 | Respond calendar_status_display search | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error calendar_status_display search | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/calendar_status_display/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendar_status_display/upsert | webhook | POST /calendar_status_display/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Upsert calendar_status_display | postgres | SQL (escribe): `WITH input_rows AS ( SELECT *` | **sigue** |
| 3 | Success calendar_status_display upsert | set |  | corta |
| 4 | Error calendar_status_display upsert | set |  | corta |
| 5 | Respond calendar_status_display upsert | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Respond calendar_status_display upsert error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/calendar_status_display/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendar_status_display/delete | webhook | POST /calendar_status_display/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete calendar_status_display | postgres | SQL (escribe): `DELETE FROM public.calendar_status_display WHERE clinic_id = (SELECT id FROM public.clinic ORDER BY id LIMIT 1)` | **sigue** |
| 3 | Success calendar_status_display delete | set |  | corta |
| 4 | Error calendar_status_display delete | set |  | corta |
| 5 | Respond calendar_status_display delete | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Respond calendar_status_display delete error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/calendar_color_source/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendar_color_source/search | webhook | GET /calendar_color_source/search · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select calendar_color_source | postgres | SQL: `SELECT c.calendar_id::text AS calendar_id,` | **sigue** |
| 3 | Respond calendar_color_source search | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error calendar_color_source search | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/calendar_color_source/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendar_color_source/upsert | webhook | POST /calendar_color_source/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Upsert calendar_color_source | postgres | SQL (escribe): `WITH input_row AS ( SELECT $1::text AS calendar_id, $2::boolean AS use_service, $3::boolean AS use_doctor, $4::boolean AS use_calendar, $5::text AS view_highlig` | **sigue** |
| 3 | Success calendar_color_source upsert | set |  | corta |
| 4 | Error calendar_color_source upsert | set |  | corta |
| 5 | Respond calendar_color_source upsert | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Respond calendar_color_source upsert error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/calendar_color_source/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendar_color_source/delete | webhook | POST /calendar_color_source/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete calendar_color_source | postgres | SQL (escribe): `DELETE FROM public.calendar_color_source WHERE clinic_id = (SELECT id FROM public.clinic ORDER BY id LIMIT 1)` | **sigue** |
| 3 | Success calendar_color_source delete | set |  | corta |
| 4 | Error calendar_color_source delete | set |  | corta |
| 5 | Respond calendar_color_source delete | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Respond calendar_color_source delete error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

## Nodos sin conexión a una entrada (18)

Código muerto o desconectado: confirmar antes de migrar.

- Parse Query (code)
- Load Reminders (postgres)
- Webhook2 (webhook)
- Respond 201 (respondToWebhook)
- Delete Reminder (postgres)
- Push calendar_changed (reminder delete) (executeWorkflow)
- Respond (respondToWebhook)
- Webhook4 (webhook)
- Parse Input3 (code)
- Build Response3 (code)
- Webhook (webhook)
- Validate Input (code)
- Upsert Reminder (postgres)
- Check Ownership (code)
- Has Error? (Reminder Ownership) (if)
- Push calendar_changed (reminder upsert) (executeWorkflow)
- Respond 403 (respondToWebhook)
- Respond 202 (respondToWebhook)
