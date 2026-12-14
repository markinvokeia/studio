<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Whats App

- **id n8n:** `197tga7f8BTtlaNC` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Whats App.json`
- **módulo:** Integraciones externas (API _external, WhatsApp) (ola 10) · **nodos:** 250
- **actualizado en n8n:** 2026-12-10T20:58:29.724Z

## Notas del flujo

> ## Ruteo al asistente del sitio (solo desarrollo)
> Con `system_configurations.whatsapp_landing_agent_enabled = true` **y** el modo testing activo, los numeros que **no** estan en la whitelist van a **Asistente del sitio** (webhook del agente de la landing) en lugar de quedar en silencio. Los whitelisteados y los entornos sin la clave siguen con el agente de la clinica.
> 
> La respuesta se reenvia por WhatsApp tal cual la devuelve el agente de la landing. `sessionId = wa-<telefono>` mantiene la memoria por sesion. Fotos/audio no se procesan: se libera el lock sin responder.

## Entradas (14)

### POST `/patients/send_whatsapp_template`

Complejidad **L** · SQL 6 lee / 1 escribe · 8 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /patients/send_whatsapp_template | webhook | POST /patients/send_whatsapp_template · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get WhatsApp Templates Config | postgres | SQL: `SELECT COALESCE((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_templates_enabled')::boolean, true) AS whatsapp_templates_enabled;` | corta |
| 3 | Templates Enabled? | if | decisión | corta |
| 4 | Validate Input (Patient) | code | JS 1688 chars | corta |
| 5 | Respond Error (templates disabled) | respondToWebhook | responde json · HTTP 403 | corta |
| 6 | Get Patient | postgres | SQL: `SELECT u.id::text AS id, u.name, u.phone_number, u.email, u.is_dependant,` | corta |
| 7 | Patient Found? | if | decisión | corta |
| 8 | Get Communication Template | postgres | SQL: `SELECT code, provider_language, entity_type, variables_schema FROM communication_templates` | corta |
| 9 | Respond 404 Patient | respondToWebhook | responde json · HTTP 404 | corta |
| 10 | Template Found? | if | decisión | corta |
| 11 | Get Clinic Info | postgres | SQL: `SELECT * FROM public.clinic` | corta |
| 12 | Respond 404 Template | respondToWebhook | responde json · HTTP 404 | corta |
| 13 | Route By Entity Type | switch | decisión | corta |
| 14 | Resolve Fields - Patient | code | JS 810 chars | corta |
| 15 | Get Appointment | postgres | SQL: `SELECT a.id::text AS id,` | corta |
| 16 | Get Invoice | postgres | SQL: `SELECT id,` | corta |
| 17 | Map Variables via Schema | code | JS 797 chars | corta |
| 18 | Appointment Found? | if | decisión | corta |
| 19 | Invoice Found? | if | decisión | corta |
| 20 | Prepare Send Payload | code | JS 230 chars | corta |
| 21 | Resolve Fields - Appointment | code | JS 1270 chars | corta |
| 22 | Respond 404 Appointment | respondToWebhook | responde json · HTTP 404 | corta |
| 23 | Resolve Fields - Invoice | code | JS 1276 chars | corta |
| 24 | Respond 404 Invoice | respondToWebhook | responde json · HTTP 404 | corta |
| 25 | Get Templates (YCloud) | ycloud | YCloud | corta |
| 26 | Validate Template & Params | code | JS 3398 chars | corta |
| 27 | Has Error? (Template) | if | decisión | corta |
| 28 | Respond Error | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 29 | Send via YCloud1 | httpRequest | HTTP POST → api.ycloud.com | corta |
| 30 | Check YCloud Response | code | JS 948 chars | corta |
| 31 | Has Error? (YCloud) | if | decisión | corta |
| 32 | Has Alert Instance? | if | decisión | corta |
| 33 | Insert Alert Action | postgres | SQL (escribe): `INSERT INTO alert_actions (alert_instance_id, action_type, action_data, result_status, performed_by) VALUES ($1::integer, 'SEND_WHATSAPP', $2::jsonb, 'SUCCESS',` | corta |
| 34 | Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/cancel-appointment`

Complejidad **M** · SQL 2 lee / 1 escribe · 2 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST agent-tools/cancel-appointment1 | webhook | POST /agent-tools/cancel-appointment · auth=none · respuesta=responseNode | corta |
| 2 | Get Feature Mode (Cancel) | postgres | SQL: `SELECT COALESCE(substring((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_agent_features') from '"cancel"\s*:\s*"(agent\|human\|off)"'), 'ag` | corta |
| 3 | Parse Cancel Appointment Input1 | code | JS 1193 chars | corta |
| 4 | Has Error? (Cancel Appointment Input)1 | if | decisión | corta |
| 5 | Respond Cancel Appointment Error1 | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 6 | Load Appointment To Cancel1 | postgres | SQL: `SELECT id::text AS id, patient_id::text AS patient_id, status, start_datetime::text AS start_datetime FROM appointments` | corta |
| 7 | Validate Cancel Eligibility1 | code | JS 744 chars | corta |
| 8 | Has Error? (Cancel Eligibility)1 | if | decisión | corta |
| 9 | Respond Cancel Eligibility Error1 | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 10 | Cancel Appointment + Log1 | postgres | SQL (escribe): `WITH cancelled AS ( UPDATE appointments` | corta |
| 11 | Respond Appointment Cancelled1 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/update-appointment`

Complejidad **L** · SQL 4 lee / 1 escribe · 4 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST agent-tools/update-appointment1 | webhook | POST /agent-tools/update-appointment · auth=none · respuesta=responseNode | corta |
| 2 | Get Feature Mode (Reschedule) | postgres | SQL: `SELECT COALESCE(substring((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_agent_features') from '"reschedule"\s*:\s*"(agent\|human\|off)"'),` | corta |
| 3 | Parse Update Appointment Input1 | code | JS 1378 chars | corta |
| 4 | Has Error? (Update Appointment Input)1 | if | decisión | corta |
| 5 | Respond Update Appointment Error1 | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 6 | Load Original Appointment1 | postgres | SQL: `SELECT id::text AS id, patient_id::text AS patient_id, assignee_id::text AS assignee_id, calendar_source_id::text AS calendar_source_id,` | corta |
| 7 | Validate Reschedule Eligibility1 | code | JS 1082 chars | corta |
| 8 | Has Error? (Reschedule Eligibility)1 | if | decisión | corta |
| 9 | Respond Reschedule Eligibility Error1 | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 10 | Get Sede Calendars (Reschedule)1 | postgres | SQL: `SELECT string_agg(cs2.id::text, ',') AS calendar_source_ids FROM calendar_sources cs1` | corta |
| 11 | Sede Has Calendars? (Reschedule)1 | if | decisión | corta |
| 12 | Get WhatsApp Test Config (Reschedule) | postgres | SQL: `SELECT COALESCE((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_test_mode_enabled')::boolean, false) AS whatsapp_test_mode_enabled,` | corta |
| 13 | Respond No Calendars For Sede (Reschedule)1 | respondToWebhook | responde json · HTTP 404 | corta |
| 14 | Build Availability Request (Reschedule)1 | code | JS 889 chars | corta |
| 15 | Execute Agent_Availability2 (Reschedule)1 | executeWorkflow | subflujo → **Agent_Availability2** | corta |
| 16 | Check Reschedule Availability1 | code | JS 1935 chars | corta |
| 17 | Is Reschedule Available?1 | if | decisión | corta |
| 18 | Apply Reschedule1 | postgres | SQL (escribe): `WITH new_appt AS ( INSERT INTO appointments (` | corta |
| 19 | Respond Reschedule Not Available1 | respondToWebhook | responde json · HTTP 409 | corta |
| 20 | Respond Appointment Rescheduled1 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/get-upcoming-appointments`

Complejidad **S** · SQL 2 lee / 0 escribe · 1 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST agent-tools/get-upcoming-appointments1 | webhook | POST /agent-tools/get-upcoming-appointments · auth=none · respuesta=responseNode | corta |
| 2 | Resolve Patient By Phone (Upcoming) | postgres | SQL: `WITH norm AS ( SELECT u.id, u.name, COALESCE(u.is_active, true) AS active,` | corta |
| 3 | Require Patient ID (Upcoming)1 | code | JS 419 chars | corta |
| 4 | Has Patient ID? (Upcoming)1 | if | decisión | corta |
| 5 | Get Upcoming Appointments1 | postgres | SQL: `SELECT a.id,` | corta |
| 6 | Respond Forbidden (Upcoming)1 | respondToWebhook | responde json · HTTP 403 | corta |
| 7 | Respond Upcoming Appointments1 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/get-account-status`

Complejidad **M** · SQL 4 lee / 0 escribe · 2 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST agent-tools/get-account-status1 | webhook | POST /agent-tools/get-account-status · auth=none · respuesta=responseNode | corta |
| 2 | Get Feature Mode (Account) | postgres | SQL: `SELECT COALESCE(substring((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_agent_features') from '"account_status"\s*:\s*"(agent\|human\|off)` | corta |
| 3 | Require Patient ID (Account)1 | code | JS 831 chars | corta |
| 4 | Has Patient ID? (Account)1 | if | decisión | corta |
| 5 | Get Account Summary1 | postgres | SQL: `WITH invoice_totals AS ( SELECT` | corta |
| 6 | Respond Forbidden (Account)1 | respondToWebhook | responde json · HTTP 403 | corta |
| 7 | Get Account Detail1 | postgres | SQL: `SELECT doc_no,` | corta |
| 8 | Get Account Quotes1 | postgres | SQL: `WITH quote_financials AS ( SELECT` | corta |
| 9 | Format Account Status1 | code | JS 399 chars | corta |
| 10 | Respond Account Status1 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/wa-message-received`

Complejidad **XL** · SQL 10 lee / 14 escribe · 11 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `HTTP_A_N8N` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST wa-message-received | webhook | POST /wa-message-received · auth=none · respuesta=responseNode | corta |
| 2 | Get WhatsApp Agent Config | postgres | SQL: `SELECT COALESCE((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_agent_enabled')::boolean, true) AS whatsapp_agent_enabled,` | corta |
| 3 | Agent Enabled? | if | decisión | corta |
| 4 | Filter & Extract Inbound Message | code | JS 1360 chars | corta |
| 5 | Respond Ack (agent disabled) | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Is Processable Message? | if | decisión | corta |
| 7 | Get WhatsApp Test Config | postgres | SQL: `SELECT COALESCE((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_test_mode_enabled')::boolean, false) AS whatsapp_test_mode_enabled,` | corta |
| 8 | Respond Ack (non-text/other event) | respondToWebhook | responde json · HTTP 200 | corta |
| 9 | Check Test Whitelist | code | JS 1178 chars | corta |
| 10 | Allowed To Proceed? (Test Mode) | if | decisión | corta |
| 11 | Dedupe Check | postgres | SQL (escribe): `INSERT INTO whatsapp_conversation_messages (phone, sender, message_text, wamid) VALUES ($1, 'patient', $2, $3)` | corta |
| 12 | Respond Ack (test mode - not whitelisted) | respondToWebhook | responde json · HTTP 200 | corta |
| 13 | Not A Duplicate? | if | decisión | corta |
| 14 | Is Audio? | if | decisión | corta |
| 15 | Respond Ack (duplicate) | respondToWebhook | responde json · HTTP 200 | corta |
| 16 | Download Audio | httpRequest | HTTP GET → URL dinámica | **sigue** |
| 17 | Buffer Inbound Message | postgres | SQL (escribe): `INSERT INTO whatsapp_inbound_buffer (phone, wamid, message_text) VALUES ($1, $2, $3)` | corta |
| 18 | Transcribe Audio | openAi |  | **sigue** |
| 19 | Respond Ack (buffered) | respondToWebhook | responde json · HTTP 200 | corta |
| 20 | Build Audio Text | code | JS 457 chars | corta |
| 21 | Wait (debounce) | wait |  | corta |
| 22 | Update Audio Log | postgres | SQL (escribe): `UPDATE whatsapp_conversation_messages SET message_text = $2,` | corta |
| 23 | Claim Batch If Latest | postgres | SQL: `WITH claimed AS ( UPDATE whatsapp_inbound_buffer b` | corta |
| 24 | Combine Buffered Messages | code | JS 620 chars | corta |
| 25 | Resolve Patient Identity | postgres | SQL: `WITH norm AS ( SELECT u.id, u.name, COALESCE(u.is_active, true) AS active,` | corta |
| 26 | Build Agent Context | code | JS 35383 chars | corta |
| 27 | Track Inbound Activity | postgres | SQL (escribe): `INSERT INTO whatsapp_conversation_activity (phone, last_message_at, last_sender) VALUES ($1, NOW(), 'patient')` | corta |
| 28 | Get Conversation Control | postgres | SQL: `SELECT COALESCE(agent_paused, false) AS agent_paused, COALESCE(paused_reason, '') AS paused_reason` | corta |
| 29 | Agent Paused? | if | decisión | corta |
| 30 | Insert Patient Message Into Memory (Paused) | postgres | SQL (escribe): `INSERT INTO whatsapp_agent_chat_memory (session_id, message) VALUES ($1, $2::jsonb);` | corta |
| 31 | Check Agent Hours | code | JS 2764 chars | corta |
| 32 | Respond Ack (human handling) | respondToWebhook | responde json · HTTP 200 | corta |
| 33 | Within Agent Hours? | if | decisión | corta |
| 34 | Init Lock Retry | code | JS 76 chars | corta |
| 35 | Insert Patient Message Into Memory (Off Hours) | postgres | SQL (escribe): `INSERT INTO whatsapp_agent_chat_memory (session_id, message) VALUES ($1, $2::jsonb);` | corta |
| 36 | Try Acquire Agent Lock | postgres | SQL (escribe): `WITH lock_attempt AS ( UPDATE whatsapp_conversation_activity` | corta |
| 37 | Respond Ack (outside agent hours) | respondToWebhook | responde json · HTTP 200 | corta |
| 38 | Lock Acquired? | if | decisión | corta |
| 39 | Agent Paused? (After Lock) | if | decisión | corta |
| 40 | Retry Limit Reached? | if | decisión | corta |
| 41 | Insert Patient Message Into Memory (Paused After Lock) | postgres | SQL (escribe): `INSERT INTO whatsapp_agent_chat_memory (session_id, message) VALUES ($1, $2::jsonb);` | **sigue** |
| 42 | ¿Agente landing? | if | decisión | corta |
| 43 | Insert Patient Message Into Memory (Busy) | postgres | SQL (escribe): `INSERT INTO whatsapp_agent_chat_memory (session_id, message) VALUES ($1, $2::jsonb);` | **sigue** |
| 44 | Bump Lock Retry | code | JS 115 chars | corta |
| 45 | Release Agent Lock | postgres | SQL (escribe): `UPDATE whatsapp_conversation_activity SET processing_started_at = NULL` | corta |
| 46 | Asistente del sitio | httpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | **sigue** |
| 47 | Whatsapp Agent1 | agent | agente/cadena LLM | **sigue** |
| 48 | Notify Team (Busy) | httpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | **sigue** |
| 49 | Wait Lock Retry | wait |  | corta |
| 50 | Respond 202 | respondToWebhook | responde json · HTTP 200 | corta |
| 51 | Preparar respuesta landing | code | JS 761 chars | **sigue** |
| 52 | cancel_appointment | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 53 | update_appointment | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 54 | Chat Memory (Postgres) | memoryPostgresChat |  | corta |
| 55 | get_clinic_info | postgresTool |  | corta |
| 56 | list_sedes | postgresTool |  | corta |
| 57 | list_services | postgresTool |  | corta |
| 58 | check_availability | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 59 | get_upcoming_appointments | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 60 | create_appointment | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 61 | get_account_status | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 62 | get_schedules | postgresTool |  | corta |
| 63 | register_patient | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 64 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 65 | handoff_to_human | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 66 | Agent Replied? | if | decisión | corta |
| 67 | Insert Patient Message Into Memory (Error) | postgres | SQL (escribe): `INSERT INTO whatsapp_agent_chat_memory (session_id, message) VALUES ($1, $2::jsonb);` | **sigue** |
| 68 | Respond Ack (agent busy) | respondToWebhook | responde json · HTTP 200 | corta |
| 69 | Format output | code | JS 1839 chars | corta |
| 70 | Notify Team (Error) | httpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | **sigue** |
| 71 | Check Staff Takeover | postgres | SQL: `SELECT EXISTS ( SELECT 1 FROM public.whatsapp_conversation_activity` | **sigue** |
| 72 | Build Error Reply | code | JS 344 chars | corta |
| 73 | Staff Took Over? | if | decisión | corta |
| 74 | Remove Unsent Reply From Memory | postgres | SQL (escribe): `DELETE FROM whatsapp_agent_chat_memory WHERE id = (SELECT id FROM whatsapp_agent_chat_memory` | **sigue** |
| 75 | Send Reply | ycloud | YCloud message | **sigue** |
| 76 | Track Outbound Activity | postgres | SQL (escribe): `INSERT INTO whatsapp_conversation_activity (phone, last_message_at, last_sender, pending) VALUES ($1, NOW(), 'bot', $2)` | corta |
| 77 | Notify Team (Send Failed) | httpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | **sigue** |
| 78 | Log Outbound Message | postgres | SQL (escribe): `INSERT INTO whatsapp_conversation_messages (phone, sender, message_text) VALUES ($1, 'bot', $2);` | corta |

### POST `/agent-tools/check-availability`

Complejidad **M** · SQL 5 lee / 0 escribe · 3 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST agent-tools/check-availability | webhook | POST /agent-tools/check-availability · auth=none · respuesta=responseNode | corta |
| 2 | Resolve Patient By Phone (Check) | postgres | SQL: `WITH norm AS ( SELECT u.id, u.name, COALESCE(u.is_active, true) AS active,` | corta |
| 3 | Resolve Service & Window | code | JS 1529 chars | corta |
| 4 | Has Error? (Check Availability Input) | if | decisión | corta |
| 5 | Respond Check Availability Error | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 6 | Find Service | postgres | SQL: `WITH price_cfg AS ( SELECT COALESCE(substring((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_agent_hide_prices')` | corta |
| 7 | Service Found? | if | decisión | corta |
| 8 | Find Preferred Doctor | postgres | SQL: `SELECT id::text AS id, name FROM users` | corta |
| 9 | Respond Service Not Found | respondToWebhook | responde json · HTTP 404 | corta |
| 10 | Get Sede Calendars | postgres | SQL: `SELECT string_agg(cs.id::text, ',') AS calendar_source_ids,` | corta |
| 11 | Sede Has Calendars? | if | decisión | corta |
| 12 | Get WhatsApp Test Config (Check) | postgres | SQL: `SELECT COALESCE((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_test_mode_enabled')::boolean, false) AS whatsapp_test_mode_enabled,` | corta |
| 13 | Respond No Calendars For Sede | respondToWebhook | responde json · HTTP 404 | corta |
| 14 | Build Availability Request | code | JS 1909 chars | corta |
| 15 | Execute Agent_Availability2 (Check) | executeWorkflow | subflujo → **Agent_Availability2** | corta |
| 16 | Format Availability | code | JS 3068 chars | corta |
| 17 | Respond Availability | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/create-appointment`

Complejidad **L** · SQL 5 lee / 1 escribe · 4 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST agent-tools/create-appointment | webhook | POST /agent-tools/create-appointment · auth=none · respuesta=responseNode | corta |
| 2 | Resolve Patient By Phone (Create) | postgres | SQL: `WITH norm AS ( SELECT u.id, u.name, COALESCE(u.is_active, true) AS active,` | corta |
| 3 | Parse Create Appointment Input | code | JS 1526 chars | corta |
| 4 | Has Error? (Create Appointment Input) | if | decisión | corta |
| 5 | Respond Create Appointment Error | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 6 | Find Service (Create Appointment) | postgres | SQL: `SELECT id, name, duration_minutes FROM service_catalog` | corta |
| 7 | Compute Datetime Range | code | JS 487 chars | corta |
| 8 | Get Assignee Info | postgres | SQL: `SELECT u.id::text AS id, u.name, u.calendar_source_id, cs.name AS calendar_name FROM users u` | corta |
| 9 | Get WhatsApp Test Config (Create) | postgres | SQL: `SELECT COALESCE((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_test_mode_enabled')::boolean, false) AS whatsapp_test_mode_enabled,` | corta |
| 10 | Build Availability Request (Confirm) | code | JS 789 chars | corta |
| 11 | Execute Agent_Availability2 (Confirm) | executeWorkflow | subflujo → **Agent_Availability2** | corta |
| 12 | Check Still Available | code | JS 651 chars | corta |
| 13 | Still Available? | if | decisión | corta |
| 14 | Insert Appointment | postgres | SQL (escribe): `WITH patient AS ( SELECT name FROM users WHERE id = $1::uuid` | corta |
| 15 | Respond No Longer Available | respondToWebhook | responde json · HTTP 409 | corta |
| 16 | Respond Appointment Confirmed | respondToWebhook | responde json · HTTP 200 | corta |
| 17 | Get appointment data1 | postgres | SQL: `SELECT p.*,` | corta |
| 18 | Call 'Create Bulk Notification' | executeWorkflow | subflujo → **Create Bulk Notification** | corta |

### GET `/whatsapp-templates`

Complejidad **S** · SQL 0 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /whatsapp-templates | webhook | GET /whatsapp-templates · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get Templates (YCloud)1 | ycloud | YCloud | corta |
| 3 | Code in JavaScript | code | JS 122 chars | corta |
| 4 | Respond 2001 | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/agent-tools/register-patient`

Complejidad **M** · SQL 1 lee / 2 escribe · 2 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST agent-tools/register-patient | webhook | POST /agent-tools/register-patient · auth=none · respuesta=responseNode | corta |
| 2 | Get Feature Mode (Register) | postgres | SQL: `SELECT COALESCE(substring((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_agent_features') from '"register_patients"\s*:\s*"(agent\|human\|o` | corta |
| 3 | Parse Register Patient Input | code | JS 1336 chars | corta |
| 4 | Has Error? (Register Patient Input) | if | decisión | corta |
| 5 | Respond Register Patient Error | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 6 | Upsert Patient | postgres | SQL (escribe): `WITH ins AS ( INSERT INTO users (name, phone_number, email, is_active, is_sales)` | corta |
| 7 | Was Created? (Register Patient) | if | decisión | corta |
| 8 | Assign Patient Role | postgres | SQL (escribe): `INSERT INTO user_roles (user_id, role_id) SELECT $1::uuid, r.id FROM roles r WHERE r.name = 'paciente'` | corta |
| 9 | Format Register Patient Response | code | JS 252 chars | corta |
| 10 | Respond Register Patient | respondToWebhook | responde json · HTTP 200 | corta |

### cron: Schedule Trigger

Complejidad **L** · SQL 3 lee / 3 escribe · 1 code · flags: `VARIAS_ESCRITURAS` `IA` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Schedule Trigger | scheduleTrigger | cron [{"field":"minutes","minutesInterval":15}] | corta |
| 2 | Get Followup Config | postgres | SQL: `SELECT COALESCE((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_followup_enabled')::boolean, true) AS whatsapp_followup_enabled,` | corta |
| 3 | Build Followup Rules | code | JS 2443 chars | corta |
| 4 | Followup Enabled? | if | decisión | corta |
| 5 | Find Due Conversations | postgres | SQL: `WITH due AS ( SELECT phone` | corta |
| 6 | If | if | decisión | corta |
| 7 | Loop Over Conversations | splitInBatches |  | corta |
| 8 | Recheck Followup | postgres | SQL: `SELECT phone, $2::text AS transcript FROM public.whatsapp_conversation_activity` | corta |
| 9 | Followup Still Due? | if | decisión | corta |
| 10 | Basic LLM Chain | chainLlm | agente/cadena LLM | **sigue** |
| 11 | OpenAI Chat Model1 | lmChatOpenAi | modelo gpt-5.6-luna | corta |
| 12 | Send Followup Message | ycloud | YCloud message | **sigue** |
| 13 | Insert Followup Into Memory | postgres | SQL (escribe): `INSERT INTO whatsapp_agent_chat_memory (session_id, message) VALUES ($1, $2::jsonb);` | corta |
| 14 | Mark Followup Sent | postgres | SQL (escribe): `UPDATE whatsapp_conversation_activity SET last_message_at = NOW(),` | corta |
| 15 | Log Followup Message | postgres | SQL (escribe): `INSERT INTO whatsapp_conversation_messages (phone, sender, message_text) VALUES ($1, 'bot', $2);` | corta |

### POST `/agent-tools/handoff`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST agent-tools/handoff | webhook | POST /agent-tools/handoff · auth=none · respuesta=responseNode | corta |
| 2 | Parse Handoff Input | code | JS 597 chars | corta |
| 3 | Has Error? (Handoff Input) | if | decisión | corta |
| 4 | Respond Handoff Error | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
| 5 | Set Conversation Paused | postgres | SQL (escribe): `UPDATE public.whatsapp_conversation_activity SET agent_paused = true,` | corta |
| 6 | Newly Paused? | if | decisión | corta |
| 7 | Build Handoff Notification Payload | code | JS 261 chars | corta |
| 8 | Respond Handoff OK | respondToWebhook | responde json · HTTP 200 | corta |
| 9 | Call 'Create Bulk Notification' (Handoff) | executeWorkflow | subflujo → **Create Bulk Notification** | corta |

### cron: Handoff Auto-Return Trigger

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Handoff Auto-Return Trigger | scheduleTrigger | cron [{"field":"minutes","minutesInterval":15}] | corta |
| 2 | Auto-Release Expired Handoffs | postgres | SQL (escribe): `UPDATE public.whatsapp_conversation_activity SET agent_paused = false,` | corta |

### POST `/wa-message-sent`

Complejidad **L** · SQL 1 lee / 3 escribe · 2 code · flags: `SIN_AUTH` `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST wa-message-sent | webhook | POST /wa-message-sent · auth=none · respuesta=responseNode | corta |
| 2 | Parse Outbound Echo | code | JS 2250 chars | corta |
| 3 | Is Human Text Message? | if | decisión | corta |
| 4 | Track Human Message + Pause | postgres | SQL (escribe): `INSERT INTO whatsapp_conversation_activity (phone, last_message_at, last_sender, pending, agent_paused, paused_reason, paused_at) VALUES ($1, NOW(), 'human', fa` | corta |
| 5 | Respond Ack (non-text/other event)1 | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Is Staff Audio? | if | decisión | corta |
| 7 | Get Audio Transcription Flag (Echo) | postgres | SQL: `SELECT (COALESCE((SELECT lower(trim(value)) FROM public.system_configurations WHERE key = 'whatsapp_audio_transcription_enabled'), 'false') = 'true'` | corta |
| 8 | Log Human Message | postgres | SQL (escribe): `{{ $('Build Audio Text (Echo)').isExecuted ? `-- Audio del equipo transcrito (whatsapp_audio_transcription_enabled): se marca como audio.` | corta |
| 9 | Transcription Enabled? (Echo) | if | decisión | corta |
| 10 | Insert Human Message Into Agent Memory | postgres | SQL (escribe): `INSERT INTO whatsapp_agent_chat_memory (session_id, message) VALUES ($1, $2::jsonb);` | corta |
| 11 | Download Audio (Echo) | httpRequest | HTTP GET → URL dinámica | **sigue** |
| 12 | Respond Ack (human message tracked) | respondToWebhook | responde json · HTTP 200 | corta |
| 13 | Transcribe Audio (Echo) | openAi |  | **sigue** |
| 14 | Build Audio Text (Echo) | code | JS 457 chars | corta |
