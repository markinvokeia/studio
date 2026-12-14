<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Laborarte - Brackets Up · services_external

- **id n8n:** `TW4YRw3iQSW9zvCg` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Laborarte - Brackets Up · services_external.json`
- **módulo:** Integraciones externas (API _external, WhatsApp) (ola 10) · **nodos:** 139
- **actualizado en n8n:** 2026-12-08T18:58:38.569Z

## Notas del flujo

> # GET Eventos de calendarios

> # GET sedes_external
> Sedes activas con sus consultorios. Solo con la API key de Laborarte; cada petición queda en `external_api_log`.

> # GET doctors_external
> Profesionales activos y sus servicios agendables en línea. Filtros: `search`, `service_id`. Solo con la API key de Laborarte; cada petición queda en `external_api_log`.

> # GET services_external
> Servicios agendables en línea; precio en null si la clínica no muestra precios. Solo con la API key de Laborarte; cada petición queda en `external_api_log`.

> # GET patients/search_external
> Pacientes activos por teléfono (últimos 8 dígitos), también los dependientes cuyo responsable tiene ese teléfono (`matched_by = responsible_phone`). Devuelve un array; `[]` = no hay. Solo con la API key de Laborarte (`x-api-key`); cada petición queda en `external_api_log`. Fechas de salida ISO 8601 con offset real. Errores `{ "error", "message" }`.

> # POST patients_external
> Alta de paciente: 201 nuevo; 200 si el teléfono ya existe (no pisa sus datos). Idempotente por `external_ref` (users.internal_id). Queda a nombre del usuario «Laborarte (API)». Solo con la API key de Laborarte (`x-api-key`); cada petición queda en `external_api_log`. Fechas de salida ISO 8601 con offset real. Errores `{ "error", "message" }`.

> # GET appointments/availability_external
> Horarios libres de un servicio (hasta 7 días) con la regla de la agenda (`get_available_users`): horario de la sede, feriados, agenda y excepciones del profesional, citas del profesional, del consultorio y del paciente. Con `time`: ese horario o hasta 8 `suggestions`. Solo con la API key de Laborarte (`x-api-key`); cada petición queda en `external_api_log`. Fechas de salida ISO 8601 con offset real. Errores `{ "error", "message" }`.

> # POST appointments_external
> Alta de cita: valida (404/422), idempotencia por `external_ref` (appointments.external_id), recalcula la disponibilidad del horario, elige profesional y consultorio y guarda volviendo a verificar que siga libre (409 `slot_unavailable` con `suggestions`). Historial y push a la agenda a nombre de «Laborarte (API)». Solo con la API key de Laborarte (`x-api-key`); cada petición queda en `external_api_log`. Fechas de salida ISO 8601 con offset real. Errores `{ "error", "message" }`.

> # POST appointments/cancel_external
> Pasa la cita a `cancelled` con el motivo del paciente. `reason_code` in_time / late / other; si no viene se calcula con `system_configurations.appointment_cancellation_min_notice_hours` (24 h si no está). 403 si no es del paciente; 409 si ya está cancelada, atendida, ausente o ya pasó. Solo con la API key de Laborarte (`x-api-key`); cada petición queda en `external_api_log`. Fechas de salida ISO 8601 con offset real. Errores `{ "error", "message" }`.

> # POST appointments/confirm_external
> `scheduled` / `pending` → `confirmed`. Confirmar dos veces devuelve 200 con `already_confirmed: true`. 403 si no es del paciente; 409 si está cancelada, atendida, en curso o ya pasó. Solo con la API key de Laborarte (`x-api-key`); cada petición queda en `external_api_log`. Fechas de salida ISO 8601 con offset real. Errores `{ "error", "message" }`.

> # POST appointments/reschedule_external
> Como la agenda: crea una cita nueva (`scheduled`, mismos servicios, duración y observaciones) y cancela la original con `cancellation_reason = reschedule`. 403 si la cita no es del paciente; 409 `invalid_status` / `slot_unavailable`; 422 fuera de la ventana. Solo con la API key de Laborarte (`x-api-key`); cada petición queda en `external_api_log`. Fechas de salida ISO 8601 con offset real. Errores `{ "error", "message" }`.

## Entradas (11)

### GET `/users_appointments_external`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users_appointments_external | webhook | GET /users_appointments_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate API key (external)1 | code | JS 4311 chars | corta |
| 3 | Route external auth1 | switch | decisión | corta |
| 4 | Get_Appointments1 | postgres | SQL: `SELECT a.id AS appointment_id, a.summary,` | **sigue** |
| 5 | Error: 401 Unauthorized1 | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error: 400 Bad request (external)1 | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Respond to Webhook | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 8 | Error: Information incorrect | respondToWebhook | responde json · HTTP 400 | corta |
| 9 | Build access log | code | JS 1964 chars | corta |
| 10 | Save access log | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |

### GET `/sedes_external`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /sedes_external | webhook | GET /sedes_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate API key (sedes) | code | JS 1605 chars | corta |
| 3 | Route auth (sedes) | switch | decisión | corta |
| 4 | Select sedes | postgres | SQL: `SELECT COALESCE(jsonb_agg(x.sede ORDER BY x.sede_id), '[]'::jsonb) AS sedes FROM (` | **sigue** |
| 5 | Error 401 (sedes) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Respond 200 (sedes) | respondToWebhook | responde json · HTTP 200 | corta |
| 7 | Error 500 (sedes) | respondToWebhook | responde json · HTTP 500 | corta |
| 8 | Build access log (sedes) | code | JS 1849 chars | corta |
| 9 | Save access log (sedes) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |

### GET `/doctors_external`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | doctors_external | webhook | GET /doctors_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate API key (doctors) | code | JS 2270 chars | corta |
| 3 | Route auth (doctors) | switch | decisión | corta |
| 4 | Get Doctors | postgres | SQL: `WITH d AS ( SELECT u.id,` | **sigue** |
| 5 | Error 401 (doctors) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error 400 (doctors) | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Respond 200 (doctors) | respondToWebhook | responde json · HTTP 200 | corta |
| 8 | Error 500 (doctors) | respondToWebhook | responde json · HTTP 500 | corta |
| 9 | Build access log (doctors) | code | JS 1863 chars | corta |
| 10 | Save access log (doctors) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |

### GET `/services_external`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | services_external | webhook | GET /services_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate API key (services) | code | JS 1608 chars | corta |
| 3 | Route auth (services) | switch | decisión | corta |
| 4 | Select services | postgres | SQL: `WITH cfg AS ( SELECT COALESCE((` | **sigue** |
| 5 | Error 401 (services) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Respond 200 (services) | respondToWebhook | responde json · HTTP 200 | corta |
| 7 | Error 500 (services) | respondToWebhook | responde json · HTTP 500 | corta |
| 8 | Build access log (services) | code | JS 1871 chars | corta |
| 9 | Save access log (services) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |

### GET `/patients/search_external`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | patients/search_external | webhook | GET /patients/search_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate (patients search) | code | JS 3440 chars | corta |
| 3 | Route auth (patients search) | switch | decisión | corta |
| 4 | Search patients | postgres | SQL: `WITH p AS ( SELECT right(regexp_replace(COALESCE(b->>'phone', ''), '\D', '', 'g'), 8) AS k,` | **sigue** |
| 5 | Error 401 (patients search) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error 400 (patients search) | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Respond (patients search) | respondToWebhook | responde json · HTTP ={{ $json.http_status }} | corta |
| 8 | Error 500 (patients search) | respondToWebhook | responde json · HTTP 500 | corta |
| 9 | Build access log (patients search) | code | JS 2192 chars | corta |
| 10 | Save access log (patients search) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |

### POST `/patients_external`

Complejidad **M** · SQL 0 lee / 2 escribe · 2 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | patients_external | webhook | POST /patients_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate (patients create) | code | JS 5437 chars | corta |
| 3 | Route auth (patients create) | switch | decisión | corta |
| 4 | Create patient | postgres | SQL (escribe): `WITH p AS ( SELECT b->>'name' AS name,` | **sigue** |
| 5 | Error 401 (patients create) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error 400 (patients create) | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Respond (patients create) | respondToWebhook | responde json · HTTP ={{ $json.http_status }} | corta |
| 8 | Error 500 (patients create) | respondToWebhook | responde json · HTTP 500 | corta |
| 9 | Build access log (patients create) | code | JS 2185 chars | corta |
| 10 | Save access log (patients create) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |

### GET `/appointments/availability_external`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/availability_external | webhook | GET /appointments/availability_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate (availability) | code | JS 4518 chars | corta |
| 3 | Route auth (availability) | switch | decisión | corta |
| 4 | Get availability | postgres | SQL: `WITH p AS ( SELECT NULLIF(b->>'service_id', '')::int AS service_id,` | **sigue** |
| 5 | Error 401 (availability) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error 400 (availability) | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Respond (availability) | respondToWebhook | responde json · HTTP ={{ $json.http_status }} | corta |
| 8 | Error 500 (availability) | respondToWebhook | responde json · HTTP 500 | corta |
| 9 | Build access log (availability) | code | JS 2199 chars | corta |
| 10 | Save access log (availability) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |

### POST `/appointments_external`

Complejidad **L** · SQL 2 lee / 2 escribe · 5 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments_external | webhook | POST /appointments_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate (appointments create) | code | JS 4984 chars | corta |
| 3 | Route auth (appointments create) | switch | decisión | corta |
| 4 | Prepare (appointments create) | postgres | SQL: `WITH p AS ( SELECT (b->>'patient_id')::uuid AS patient_id,` | **sigue** |
| 5 | Error 401 (appointments create) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error 400 (appointments create) | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Route prepare (appointments create) | switch | decisión | corta |
| 8 | Error 500 (appointments create) | respondToWebhook | responde json · HTTP 500 | corta |
| 9 | Build access log (appointments create) | code | JS 2193 chars | corta |
| 10 | Check availability (appointments create) | postgres | SQL: `WITH p AS ( SELECT NULLIF(b->>'service_id', '')::int AS service_id,` | **sigue** |
| 11 | Respond (appointments create) | respondToWebhook | responde json · HTTP ={{ $json.http_status }} | corta |
| 12 | Save access log (appointments create) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |
| 13 | Pick slot (appointments create) | code | JS 2099 chars | **sigue** |
| 14 | Expand pushes (appointments create) | code | JS 240 chars | corta |
| 15 | Route pick (appointments create) | switch | decisión | corta |
| 16 | Push events (appointments create) | executeWorkflow | subflujo → **Events** | **sigue** |
| 17 | Insert appointment | postgres | SQL (escribe): `WITH p AS ( SELECT (b->>'patient_id')::uuid AS patient_id,` | **sigue** |
| 18 | Finalize (appointments create) | code | JS 380 chars | **sigue** |

### POST `/appointments/cancel_external`

Complejidad **M** · SQL 0 lee / 2 escribe · 3 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/cancel_external | webhook | POST /appointments/cancel_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate (appointments cancel) | code | JS 3991 chars | corta |
| 3 | Route auth (appointments cancel) | switch | decisión | corta |
| 4 | Cancel appointment | postgres | SQL (escribe): `WITH p AS ( SELECT (b->>'appointment_id')::int AS appointment_id,` | **sigue** |
| 5 | Error 401 (appointments cancel) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error 400 (appointments cancel) | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Respond (appointments cancel) | respondToWebhook | responde json · HTTP ={{ $json.http_status }} | corta |
| 8 | Error 500 (appointments cancel) | respondToWebhook | responde json · HTTP 500 | corta |
| 9 | Build access log (appointments cancel) | code | JS 2200 chars | corta |
| 10 | Expand pushes (appointments cancel) | code | JS 240 chars | corta |
| 11 | Save access log (appointments cancel) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |
| 12 | Push events (appointments cancel) | executeWorkflow | subflujo → **Events** | **sigue** |

### POST `/appointments/confirm_external`

Complejidad **M** · SQL 0 lee / 2 escribe · 3 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/confirm_external | webhook | POST /appointments/confirm_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate (appointments confirm) | code | JS 3526 chars | corta |
| 3 | Route auth (appointments confirm) | switch | decisión | corta |
| 4 | Confirm appointment | postgres | SQL (escribe): `WITH p AS ( SELECT (b->>'appointment_id')::int AS appointment_id,` | **sigue** |
| 5 | Error 401 (appointments confirm) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error 400 (appointments confirm) | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Respond (appointments confirm) | respondToWebhook | responde json · HTTP ={{ $json.http_status }} | corta |
| 8 | Error 500 (appointments confirm) | respondToWebhook | responde json · HTTP 500 | corta |
| 9 | Build access log (appointments confirm) | code | JS 2202 chars | corta |
| 10 | Expand pushes (appointments confirm) | code | JS 240 chars | corta |
| 11 | Save access log (appointments confirm) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |
| 12 | Push events (appointments confirm) | executeWorkflow | subflujo → **Events** | **sigue** |

### POST `/appointments/reschedule_external`

Complejidad **L** · SQL 2 lee / 2 escribe · 5 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | appointments/reschedule_external | webhook | POST /appointments/reschedule_external · auth=none · respuesta=responseNode | corta |
| 2 | Validate (appointments reschedule) | code | JS 4494 chars | corta |
| 3 | Route auth (appointments reschedule) | switch | decisión | corta |
| 4 | Prepare (appointments reschedule) | postgres | SQL: `WITH p AS ( SELECT (b->>'appointment_id')::int AS appointment_id,` | **sigue** |
| 5 | Error 401 (appointments reschedule) | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Error 400 (appointments reschedule) | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Route prepare (appointments reschedule) | switch | decisión | corta |
| 8 | Error 500 (appointments reschedule) | respondToWebhook | responde json · HTTP 500 | corta |
| 9 | Build access log (appointments reschedule) | code | JS 2208 chars | corta |
| 10 | Check availability (appointments reschedule) | postgres | SQL: `WITH p AS ( SELECT NULLIF(b->>'service_id', '')::int AS service_id,` | **sigue** |
| 11 | Respond (appointments reschedule) | respondToWebhook | responde json · HTTP ={{ $json.http_status }} | corta |
| 12 | Save access log (appointments reschedule) | postgres | SQL (escribe): `INSERT INTO public.external_api_log (execution_id, endpoint, client, ip, user_agent, request_params, status_code, is_error,` | **sigue** |
| 13 | Pick slot (appointments reschedule) | code | JS 2432 chars | **sigue** |
| 14 | Expand pushes (appointments reschedule) | code | JS 240 chars | corta |
| 15 | Route pick (appointments reschedule) | switch | decisión | corta |
| 16 | Push events (appointments reschedule) | executeWorkflow | subflujo → **Events** | **sigue** |
| 17 | Reschedule appointment | postgres | SQL (escribe): `WITH p AS ( SELECT (b->>'appointment_id')::int AS orig_id,` | **sigue** |
| 18 | Finalize (appointments reschedule) | code | JS 384 chars | **sigue** |
