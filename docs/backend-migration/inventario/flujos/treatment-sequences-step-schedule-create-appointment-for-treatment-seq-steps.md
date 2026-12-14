<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps)

- **id n8n:** `EXKB8p-jkYt0ozHXMKdxE` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Treatment Sequences - Step Schedule (Create Appointment for treatment_seq_steps).json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 98
- **actualizado en n8n:** 2026-05-06T00:21:45.417Z

## Notas del flujo

> ## Validate Treatment Plan Availability
> 
> **POST** `/webhook/treatment-plans/validate-availability`
> 
> **Request body:**
> ```json
> {
>   "service_id": 1,
>   "doctor_id": "uuid",
>   "steps": [
>     {
>       "step_id": "step_1",

> ## Validate Plan

> ## Create Treatment Plan
> 
> **POST** `/webhook/treatment-plans/create`
> 
> **Request body:**
> ```json
> {
>   "patient_id": "uuid",
>   "service_id": 1,
>   "service_name": "Implante Dental",
>   "service_color": "#6366f1",
>   "doctor_id": "uuid",

> ## Treatment Sequences – Step Upsert
> 
> **POST** `/webhook/treatment-plans/sequences/upsert`
> 
> Creates or updates a `treatment_seq_steps` row.
> Does NOT touch `appointments` — scheduling is done via the `/schedule` endpoint.
> 
> **Request body:**
> ```json
> {
>   "seq_step_id": 5,          // omit to INSERT
>   "sequence_id": 1,

> ## Treatment Sequences – Step Status
> 
> **POST** `/webhook/treatment-plans/sequences/status`
> 
> Updates `milestone_status` on the `treatment_seq_steps` row.
> Optionally also updates the linked `appointments.status`.
> 
> **milestone_status values:**
> - `pending`  → initial state (no date yet)
> - `waiting`  → step is scheduled/upcoming
> - `done`     → step completed
> - `alert`    → step was missed / patient didn't show

> ## Treatment Sequences – Step Delete
> 
> **DELETE** `/webhook/treatment-plans/sequences/delete`
> 
> Deletes a `treatment_seq_steps` row (hard delete).
> Optionally cancels the linked appointment.
> 
> **Request body:**
> ```json
> {
>   "seq_step_id": 5,
>   "sequence_id": 1,

> ## Treatment Sequences – Abandon Check
> 
> **GET** `/webhook/treatment-plans/sequences/abandon-check`
> 
> Query params:
> - `patient_id` (optional) — filter for one patient
> - `days_overdue` (optional, default 3) — flag steps overdue by at least N days
> - `auto_mark_missed` (optional, default false) — UPDATE overdue steps to milestone_status='alert'
> 
> **Response 200:**
> ```json
> {

> ## Get Treatment Plans by Patient
> 
> **GET** `/webhook/treatment-plans/patient?patient_id=uuid`
> 
> **Response:** Array of TreatmentSequence
> ```json
> [
>   {
>     "id": "42",
>     "service_id": "5",
>     "service_name": "Implante Dental Estándar",
>     "service_color": "#6366f1",

> ## Treatment Sequences – Step Schedule
> 
> **POST** `/webhook/treatment-plans/sequences/schedule`
> 
> Creates a calendar `appointments` row for a `treatment_seq_steps` row
> that has no appointment yet, then links them.
> 
> **Request body:**
> ```json
> {
>   "seq_step_id": 5,
>   "patient_id": "uuid",

> ## Treatment Sequences – Attach Clinic Session to the step
> 
> **POST** `/webhook/treatment-plans/sequences/add-session

## Entradas (9)

### POST `/treatment-plans/validate-availability`

Complejidad **M** · SQL 1 lee / 0 escribe · 3 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | treatment-plans/validate-availability | webhook | POST /treatment-plans/validate-availability · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input | code | JS 827 chars | **sigue** |
| 3 | Has Calendar Steps? | if | decisión | corta |
| 4 | Respond Error | respondToWebhook | responde json · HTTP 500 | corta |
| 5 | Build SQL | code | JS 1085 chars | corta |
| 6 | Respond All Manual | respondToWebhook | responde json · HTTP 200 | corta |
| 7 | Query Appointments | postgres | SQL: `{{ $json.conflictSQL }}` | **sigue** |
| 8 | Build Response | code | JS 2049 chars | corta |
| 9 | Respond to Webhook | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/treatment-plans/create`

Complejidad **L** · SQL 5 lee / 1 escribe · 5 code · flags: `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | treatment-plans/create | webhook | POST /treatment-plans/create · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input1 | code | JS 1652 chars | **sigue** |
| 3 | Insert Treatment Sequence | postgres | SQL (escribe): `INSERT INTO treatment_sequences ( patient_id, service_id, started_by, status, started_at, expected_end_at, notes` | **sigue** |
| 4 | Respond Error2 | respondToWebhook | responde json · HTTP 500 | corta |
| 5 | Build Steps SQL | code | JS 850 chars | corta |
| 6 | Insert All Steps | postgres | SQL: `{{ $json.insertStepsSQL }}` | **sigue** |
| 7 | Map Step IDs | code | JS 1427 chars | corta |
| 8 | Link Step 1 to Appointment | postgres | SQL: `{{ $json.linkStep1SQL }}` | **sigue** |
| 9 | Has Calendar Steps 2+? | if | decisión | corta |
| 10 | Get Patient | postgres | select en `users` | corta |
| 11 | Fetch All Steps | postgres | SQL: `SELECT s.id::text             AS id,` | **sigue** |
| 12 | Build Appointments SQL | code | JS 1941 chars | corta |
| 13 | Build Response1 | code | JS 1036 chars | corta |
| 14 | Insert Later Appointments | postgres | SQL: `{{ $json.insertSQL }}` | **sigue** |
| 15 | Respond 201 | respondToWebhook | responde json · HTTP 201 | corta |

### POST `/treatment-plans/sequences/upsert`

Complejidad **M** · SQL 2 lee / 2 escribe · 4 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | treatment-plans/sequences/upsert | webhook | POST /treatment-plans/sequences/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input2 | code | JS 1118 chars | **sigue** |
| 3 | Update or Insert? | if | decisión | corta |
| 4 | Respond Error1 | respondToWebhook | responde json · HTTP 500 | corta |
| 5 | Build Update SQL | code | JS 711 chars | corta |
| 6 | Build Insert SQL | code | JS 658 chars | corta |
| 7 | Update Step | postgres | SQL: `{{ $json.updateSQL }}` | **sigue** |
| 8 | Insert Step | postgres | SQL: `{{ $json.insertSQL }}` | **sigue** |
| 9 | Do Cascade? | if | decisión | corta |
| 10 | Cascade Steps | postgres | SQL (escribe): `UPDATE treatment_seq_steps SET` | **sigue** |
| 11 | Fetch All Steps1 | postgres | SQL (escribe): `UPDATE treatment_sequences SET status = 'completed'` | **sigue** |
| 12 | Build Response2 | code | JS 703 chars | corta |
| 13 | Respond  | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/treatment-plans/sequences/status`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | treatment-plans/sequences/status | webhook | POST /treatment-plans/sequences/status · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input3 | code | JS 806 chars | **sigue** |
| 3 | Update Status | postgres | SQL (escribe): `UPDATE treatment_seq_steps SET milestone_status = '{{ $json.milestone_status }}', updated_at = NOW()` | **sigue** |
| 4 | Respond Error3 | respondToWebhook | responde json · HTTP 500 | corta |
| 5 | Fetch Updated Step | postgres | SQL: `SELECT s.id::text             AS id,` | **sigue** |
| 6 | Build Response3 | code | JS 730 chars | corta |
| 7 | Respond 202 | respondToWebhook | responde json · HTTP 200 | corta |

### DELETE `/treatment-plans/sequences/delete`

Complejidad **M** · SQL 0 lee / 4 escribe · 3 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | treatment-plans/sequences/delete | webhook | DELETE /treatment-plans/sequences/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input5 | code | JS 720 chars | **sigue** |
| 3 | Cancel Appt + Get Position | postgres | SQL (escribe): `DO $$ DECLARE v_appt_id UUID;` | **sigue** |
| 4 | Respond Error5 | respondToWebhook | responde json · HTTP 500 | corta |
| 5 | Extract Position | code | JS 237 chars | corta |
| 6 | Delete Step | postgres | SQL (escribe): `DELETE FROM treatment_seq_steps WHERE id = {{ $json.seq_step_id }}` | **sigue** |
| 7 | Do Cascade?1 | if | decisión | corta |
| 8 | Cascade Steps1 | postgres | SQL (escribe): `UPDATE treatment_seq_steps SET` | **sigue** |
| 9 | Fetch Remaining Steps | postgres | SQL (escribe): `UPDATE treatment_sequences SET status = 'completed'` | **sigue** |
| 10 | Build Response5 | code | JS 703 chars | corta |
| 11 | Respond 204 | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/treatment-plans/sequences/abandon-check`

Complejidad **M** · SQL 1 lee / 0 escribe · 3 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | treatment-plans/sequences/abandon-check | webhook | GET /treatment-plans/sequences/abandon-check · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input6 | code | JS 315 chars | **sigue** |
| 3 | Build SQL1 | code | JS 1751 chars | corta |
| 4 | Respond Error6 | respondToWebhook | responde json · HTTP 500 | corta |
| 5 | Query Overdue Steps | postgres | SQL: `{{ $json.markMissedSQL + $json.querySQL }}` | **sigue** |
| 6 | Build Response6 | code | JS 609 chars | corta |
| 7 | Respond 205 | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/treatment-plans/patient`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | treatment-plans/patient | webhook | GET /treatment-plans/patient · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Treatment Plans | postgres | SQL: `SELECT COALESCE( json_agg(` | **sigue** |
| 3 | Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Respond Error7 | respondToWebhook | responde json · HTTP 500 | corta |

### POST `/treatment-plans/sequences/schedule`

Complejidad **M** · SQL 3 lee / 1 escribe · 4 code · flags: `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | treatment-plans/sequences/schedule | webhook | POST /treatment-plans/sequences/schedule · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Input4 | code | JS 1079 chars | **sigue** |
| 3 | Fetch Step | postgres | SQL: `SELECT s.id,` | **sigue** |
| 4 | Respond Error4 | respondToWebhook | responde json · HTTP 500 | corta |
| 5 | Validate + Build Data | code | JS 1183 chars | corta |
| 6 | Get Calendar Source | postgres | SQL: `{{ $json.calendarSourceSQL }}` | **sigue** |
| 7 | Build Insert SQL1 | code | JS 815 chars | corta |
| 8 | Insert Appointment | postgres | SQL: `{{ $json.insertSQL }}` | **sigue** |
| 9 | Link Appointment to Step | postgres | SQL (escribe): `UPDATE treatment_seq_steps SET` | **sigue** |
| 10 | Build Response4 | code | JS 528 chars | corta |
| 11 | Respond 203 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/treatment-plans/sequences/add-session`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /treatment-plans/sequences/add-session | webhook | POST /treatment-plans/sequences/add-session · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Update Seq Step Session ID | postgres | update en `treatment_seq_steps` | **sigue** |
| 3 | Respond 206 | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Respond Error8 | respondToWebhook | responde json · HTTP 500 | corta |
