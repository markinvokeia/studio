<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# WhatsApp - Order Agent

- **id n8n:** `gASgEfWNhHNimcaT` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/WhatsApp - Order Agent.json`
- **módulo:** Integraciones externas (API _external, WhatsApp) (ola 10) · **nodos:** 152
- **actualizado en n8n:** 2026-12-01T13:30:09.685Z

## Entradas (8)

### subflujo: When Executed by Another Workflow

Complejidad **XL** · SQL 3 lee / 3 escribe · 10 code · flags: `VARIAS_ESCRITURAS` `HTTP_A_N8N` `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Build Agent Context | code | JS 908 chars | corta |
| 3 | Has Media? | if | decisión | corta |
| 4 | Expire Old Intakes | postgres | SQL (escribe): `UPDATE whatsapp_order_intakes SET status = 'abandoned'` | corta |
| 5 | Track Stalled Turn | postgres | SQL: `WITH cfg AS ( SELECT COALESCE((SELECT CASE WHEN trim(value) ~ '^[0-9]+$' THEN trim(value)::int END` | **sigue** |
| 6 | Get Or Create Intake | postgres | SQL (escribe): `WITH cfg AS ( SELECT COALESCE((SELECT value::int FROM system_configurations WHERE key = 'whatsapp_orders_intake_ttl_hours'), 24) AS ttl,` | corta |
| 7 | Too Many Reasks? | if | decisión | corta |
| 8 | Split Media Files | code | JS 462 chars | corta |
| 9 | Call Order Handoff (Stalled) | httpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 10 | Agent Input | code | JS 1447 chars | corta |
| 11 | Download Media | httpRequest | HTTP GET → URL dinámica | corta |
| 12 | Handoff Output (Stalled) | code | JS 368 chars | corta |
| 13 | Order Agent | agent | agente/cadena LLM | corta |
| 14 | Validate Media | code | JS 1895 chars | corta |
| 15 | OpenAI Chat Model (Orders) | lmChatOpenAi | modelo gpt-6-luna | corta |
| 16 | Chat Memory (Postgres) (Orders) | memoryPostgresChat |  | corta |
| 17 | get_order_intake | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 18 | answer_order_question | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 19 | list_order_sedes | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 20 | list_order_slots | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 21 | confirm_order_and_book | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 22 | handoff_order | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 23 | get_clinic_info | postgresTool |  | corta |
| 24 | list_sedes | postgresTool |  | corta |
| 25 | abandon_order | httpRequestTool | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 26 | Order Output | code | JS 193 chars | corta |
| 27 | Media OK? | if | decisión | corta |
| 28 | Call 'Attachements CRUD' (Order Original) | executeWorkflow | subflujo → **Attachements CRUD** | corta |
| 29 | Entry (rejected) | code | JS 540 chars | corta |
| 30 | Entry (stored) | code | JS 751 chars | corta |
| 31 | Append Media To Intake | postgres | SQL (escribe): `UPDATE whatsapp_order_intakes SET media = media \|\| $2::jsonb` | corta |
| 32 | Collapse Media Results | code | JS 218 chars | corta |
| 33 | Run Order Extraction | executeWorkflow | subflujo → **WhatsApp - Study Order Intake** | corta |
| 34 | Extraction Handoff? | if | decisión | corta |
| 35 | Call Order Handoff | httpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 36 | Handoff Output | code | JS 332 chars | corta |

### POST `/agent-tools/order-get-intake`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GetIntake: Webhook | webhook | POST /agent-tools/order-get-intake · auth=none · respuesta=responseNode | corta |
| 2 | GetIntake: Parse | code | JS 232 chars | corta |
| 3 | GetIntake: Phone OK? | if | decisión | corta |
| 4 | GetIntake: Load | postgres | SQL: `SELECT i.id::text AS id, i.phone, i.status, i.validation, i.slots_offered, i.study_order_id::text AS study_order_id, i.patient_id::text AS patient_id,` | corta |
| 5 | GetIntake: Respond Fail | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | GetIntake: Format | code | JS 1463 chars | corta |
| 7 | GetIntake: Respond | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/order-answer`

Complejidad **M** · SQL 1 lee / 0 escribe · 4 code · flags: `SIN_AUTH` `HTTP_A_N8N`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Answer: Webhook | webhook | POST /agent-tools/order-answer · auth=none · respuesta=responseNode | corta |
| 2 | Answer: Parse | code | JS 632 chars | corta |
| 3 | Answer: Input OK? | if | decisión | corta |
| 4 | Answer: Load | postgres | SQL: `SELECT i.id::text AS id, i.phone, i.status, i.validation, i.slots_offered, i.study_order_id::text AS study_order_id, i.patient_id::text AS patient_id,` | corta |
| 5 | Answer: Respond Fail | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Answer: Build Answers | code | JS 6031 chars | corta |
| 7 | Answer: Mapped OK? | if | decisión | corta |
| 8 | Answer: Run Intake Subflow | executeWorkflow | subflujo → **WhatsApp - Study Order Intake** | corta |
| 9 | Answer: Format | code | JS 1786 chars | corta |
| 10 | Answer: Handoff? | if | decisión | corta |
| 11 | Answer: Call Handoff | httpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 12 | Answer: Respond | respondToWebhook | responde json · HTTP 200 | corta |
| 13 | Answer: Handoff Result | code | JS 160 chars | corta |
| 14 | Answer: Respond Handoff | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/order-list-sedes`

Complejidad **M** · SQL 1 lee / 1 escribe · 3 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Sedes: Webhook | webhook | POST /agent-tools/order-list-sedes · auth=none · respuesta=responseNode | corta |
| 2 | Sedes: Parse | code | JS 232 chars | corta |
| 3 | Sedes: Phone OK? | if | decisión | corta |
| 4 | Sedes: Load | postgres | SQL: `WITH cfg AS ( SELECT COALESCE((SELECT value FROM system_configurations WHERE key = 'whatsapp_orders_calendar_ids'), '') AS ids` | corta |
| 5 | Sedes: Respond Fail | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Sedes: Number | code | JS 578 chars | corta |
| 7 | Sedes: Ready? | if | decisión | corta |
| 8 | Sedes: Save Offered | postgres | SQL (escribe): `UPDATE whatsapp_order_intakes SET slots_offered = jsonb_build_object('sedes', $2::jsonb, 'slots', '[]'::jsonb, 'chosen_sede_id', NULL)` | corta |
| 9 | Sedes: Format | code | JS 338 chars | corta |
| 10 | Sedes: Respond | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/order-list-slots`

Complejidad **M** · SQL 2 lee / 1 escribe · 4 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Slots: Webhook | webhook | POST /agent-tools/order-list-slots · auth=none · respuesta=responseNode | corta |
| 2 | Slots: Parse | code | JS 858 chars | corta |
| 3 | Slots: Input OK? | if | decisión | corta |
| 4 | Slots: Load Intake | postgres | SQL: `SELECT i.id::text AS id, i.phone, i.status, i.validation, i.slots_offered, i.study_order_id::text AS study_order_id, i.patient_id::text AS patient_id,` | corta |
| 5 | Slots: Respond Fail | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Slots: Resolve Sede | code | JS 856 chars | corta |
| 7 | Slots: Sede OK? | if | decisión | corta |
| 8 | Slots: Load Calendar Data | postgres | SQL: `WITH cfg AS ( SELECT COALESCE((SELECT value FROM system_configurations WHERE key = 'whatsapp_orders_calendar_ids'), '') AS ids` | corta |
| 9 | Slots: Compute | code | JS 7646 chars | corta |
| 10 | Slots: Save Offered | postgres | SQL (escribe): `UPDATE whatsapp_order_intakes SET chosen_sede_id = $2::int,` | corta |
| 11 | Slots: Format | code | JS 516 chars | corta |
| 12 | Slots: Respond | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/order-confirm-and-book`

Complejidad **XL** · SQL 3 lee / 13 escribe · 15 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Book: Webhook | webhook | POST /agent-tools/order-confirm-and-book · auth=none · respuesta=responseNode | corta |
| 2 | Book: Parse | code | JS 435 chars | corta |
| 3 | Book: Input OK? | if | decisión | corta |
| 4 | Book: Load | postgres | SQL: `SELECT i.id::text AS id, i.phone, i.status, i.validation, i.slots_offered, i.study_order_id::text AS study_order_id, i.patient_id::text AS patient_id,` | corta |
| 5 | Book: Respond Fail | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Book: Check State | code | JS 2588 chars | corta |
| 7 | Book: State OK? | if | decisión | corta |
| 8 | Book: Ensure Patient | postgres | SQL (escribe): `WITH input AS ( SELECT $1::text AS kind, NULLIF($2, '')::uuid AS pid, $3::text AS name, $4::text AS phone,` | corta |
| 9 | Book: Count Attempt? | if | decisión | corta |
| 10 | Book: Patient Ready | code | JS 283 chars | corta |
| 11 | Book: Bump Attempts | postgres | SQL (escribe): `UPDATE whatsapp_order_intakes SET booking_attempts = booking_attempts + 1 WHERE phone = $1 AND status IN ('extracting', 'needs_input', 'awaiting_confirmation', ` | corta |
| 12 | Book: Patient OK? | if | decisión | corta |
| 13 | Book: Attach Attempts | code | JS 304 chars | corta |
| 14 | Book: Order Exists? | if | decisión | corta |
| 15 | Book: Order Ready | code | JS 416 chars | corta |
| 16 | Book: Build Order Payload | code | JS 2071 chars | corta |
| 17 | Book: Recheck Slot | postgres | SQL: `SELECT NOT EXISTS ( SELECT 1 FROM appointments a` | corta |
| 18 | Book: Upsert Order | postgres | SQL (escribe): `WITH perms AS (` | **sigue** |
| 19 | Book: Check Slot | code | JS 345 chars | corta |
| 20 | Book: Check Upsert | code | JS 433 chars | corta |
| 21 | Book: Slot Free? | if | decisión | corta |
| 22 | Book: Upsert OK? | if | decisión | corta |
| 23 | Book: Make Token | code | JS 1185 chars | corta |
| 24 | Book: Save Draft Id | postgres | SQL (escribe): `UPDATE whatsapp_order_intakes SET study_order_id = $2::uuid, patient_id = $3::uuid` | **sigue** |
| 25 | Book: Booking Token | postgres | SQL (escribe): `WITH perms AS (` | **sigue** |
| 26 | Book: Submit Order | postgres | SQL (escribe): `WITH perms AS (` | **sigue** |
| 27 | Book: Check Token | code | JS 428 chars | corta |
| 28 | Book: Check Submit | code | JS 393 chars | corta |
| 29 | Book: Token OK? | if | decisión | corta |
| 30 | Book: Submit OK? | if | decisión | corta |
| 31 | Book: Public Book | postgres | SQL (escribe): `WITH b AS ( SELECT $2::jsonb AS body` | **sigue** |
| 32 | Book: New Order Events | code | JS 348 chars | corta |
| 33 | Book: Save Review Items | postgres | SQL: `WITH incoming AS ( SELECT DISTINCT ON (item ->> 'id') item, ord` | **sigue** |
| 34 | Book: Save Order | postgres | SQL (escribe): `UPDATE whatsapp_order_intakes SET study_order_id = $2::uuid, patient_id = $3::uuid, status = 'order_created', chosen_sede_id = $4::int` | corta |
| 35 | Book: Check Booking | code | JS 385 chars | corta |
| 36 | Book: Log New Order | postgres | SQL (escribe): `INSERT INTO public.study_order_events (study_order_id, event_type, actor_id, actor_kind, appointment_id, metadata)` | **sigue** |
| 37 | Book: Notify New Order | postgres | SQL (escribe): `INSERT INTO public.notifications (user_id, type, status, priority, patient_id, metadata, created_at)` | **sigue** |
| 38 | Book: Booked OK? | if | decisión | corta |
| 39 | Book: New Order Recipient? | if | decisión | corta |
| 40 | Book: Booking Events | code | JS 262 chars | corta |
| 41 | Book: Save Booking | postgres | SQL (escribe): `UPDATE whatsapp_order_intakes SET status = 'booked', appointment_id = $2::int, booking_attempts = 0` | corta |
| 42 | Book: Push New Order | executeWorkflow | subflujo → **Events** | **sigue** |
| 43 | Book: Log Booking | postgres | SQL (escribe): `INSERT INTO public.study_order_events (study_order_id, event_type, actor_id, actor_kind, appointment_id, metadata)` | **sigue** |
| 44 | Book: Notify Booking | postgres | SQL (escribe): `INSERT INTO public.notifications (user_id, type, status, priority, patient_id, metadata, created_at)` | **sigue** |
| 45 | Book: Format | code | JS 671 chars | corta |
| 46 | Book: Booking Recipient? | if | decisión | corta |
| 47 | Book: Respond | respondToWebhook | responde json · HTTP 200 | corta |
| 48 | Book: Push Booking | executeWorkflow | subflujo → **Events** | **sigue** |

### POST `/agent-tools/order-handoff`

Complejidad **L** · SQL 1 lee / 3 escribe · 5 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `HTTP_A_N8N`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Handoff: Webhook | webhook | POST /agent-tools/order-handoff · auth=none · respuesta=responseNode | corta |
| 2 | Handoff: Parse | code | JS 967 chars | corta |
| 3 | Handoff: Input OK? | if | decisión | corta |
| 4 | Handoff: Mark Intake | postgres | SQL (escribe): `WITH upd AS ( UPDATE whatsapp_order_intakes` | corta |
| 5 | Handoff: Respond Fail | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Handoff: Build Draft | code | JS 4038 chars | corta |
| 7 | Handoff: Create Draft? | if | decisión | corta |
| 8 | Handoff: Upsert Draft | postgres | SQL (escribe): `WITH perms AS (` | **sigue** |
| 9 | Handoff: Attach To Order? | if | decisión | corta |
| 10 | Handoff: Draft Created? | if | decisión | corta |
| 11 | Handoff: Target Order | code | JS 366 chars | corta |
| 12 | Handoff: Build Request | code | JS 1405 chars | corta |
| 13 | Handoff: Save Review Items | postgres | SQL: `WITH incoming AS ( SELECT DISTINCT ON (item ->> 'id') item, ord` | **sigue** |
| 14 | Handoff: Call Existing Handoff | httpRequest | HTTP POST → n8n→n8n (HTTP a sí mismo) | corta |
| 15 | Handoff: Was Created? | if | decisión | corta |
| 16 | Handoff: Format | code | JS 139 chars | corta |
| 17 | Handoff: Log Draft | postgres | SQL (escribe): `INSERT INTO public.study_order_events (study_order_id, event_type, actor_id, actor_kind, appointment_id, metadata)` | **sigue** |
| 18 | Handoff: Respond | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/agent-tools/order-abandon`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Abandon: Webhook | webhook | POST /agent-tools/order-abandon · auth=none · respuesta=responseNode | corta |
| 2 | Abandon: Parse | code | JS 285 chars | corta |
| 3 | Abandon: Input OK? | if | decisión | corta |
| 4 | Abandon: Mark Intake | postgres | SQL: `WITH cur AS ( SELECT id, status` | corta |
| 5 | Abandon: Respond Fail | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Abandon: Format | code | JS 685 chars | corta |
| 7 | Abandon: Respond | respondToWebhook | responde json · HTTP 200 | corta |
