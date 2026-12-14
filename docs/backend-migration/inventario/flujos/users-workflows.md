<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Users Workflows

- **id n8n:** `IAZdLXOKWxm2sgj6` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Users Workflows.json`
- **módulo:** Usuarios, pacientes, roles y permisos (ola 3) · **nodos:** 169
- **actualizado en n8n:** 2026-12-03T18:44:07.098Z

## Notas del flujo

> ## Users

> ## CRUD  Users

> ## CRUD Roles de Usuarios

> ## CRUD Servicios de Usuarios

> ## Alta de paciente

> ## Imprimir resumen financiero de cliente

> ## Dependant data

> ## Doctor Agent

> ## User preferences

> ## Doctors

> ## Send Email

> ## User Quotes/Invoices

> ## Responsible

## Entradas (36)

### PUT `/users/activate`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /users/activate | webhook | PUT /users/activate · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Call 'Check security' | executeWorkflow | subflujo → **Check security** | corta |
| 3 | Update rows in a table | postgres | update en `users` | **sigue** |
| 4 | Success | set |  | corta |
| 5 | Error | set |  | corta |

### POST `/users/upsert`

Complejidad **L** · SQL 10 lee / 3 escribe · 2 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /users/upsert | webhook | POST /users/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | If2 | if | decisión | corta |
| 3 | Execute a SQL query2 | postgres | SQL: `WITH cfg AS ( SELECT COALESCE((` | corta |
| 4 | Execute a SQL query3 | postgres | SQL: `WITH cfg AS ( SELECT COALESCE((` | corta |
| 5 | Code in JavaScript2 | code | JS 4037 chars | corta |
| 6 | Code in JavaScript3 | code | JS 3794 chars | corta |
| 7 | If3 | if | decisión | corta |
| 8 | If | if | decisión | corta |
| 9 | Adopt? (update) | if | decisión | corta |
| 10 | Error8 | set |  | corta |
| 11 | Adopt? (create) | if | decisión | corta |
| 12 | Error9 | set |  | corta |
| 13 | Release contact (update) | postgres | SQL: `WITH input AS ( SELECT $2::text AS phone, $3::text AS email, NULLIF($4, '')::uuid AS actor_id` | corta |
| 14 | Update user | postgres | update en `users` | **sigue** |
| 15 | Release contact (create) | postgres | SQL: `WITH input AS ( SELECT $2::text AS phone, $3::text AS email, NULLIF($4, '')::uuid AS actor_id` | corta |
| 16 | Insert user | postgres | SQL: `` | **sigue** |
| 17 | Adopted? (update) | if | decisión | corta |
| 18 | Adopted on error? (update) | if | decisión | corta |
| 19 | Adopted? (create) | if | decisión | corta |
| 20 | Adopted on error? (create) | if | decisión | corta |
| 21 | Link dependents (update) | postgres | SQL: `WITH upd AS ( UPDATE public.users u` | **sigue** |
| 22 | Success2 | set |  | corta |
| 23 | Restore contact (update) | postgres | SQL: `WITH data AS ( SELECT * FROM json_to_recordset($1::json) AS x(id uuid, phone_number text, email text)` | corta |
| 24 | Error2 | set |  | corta |
| 25 | Link dependents (create) | postgres | SQL: `WITH upd AS ( UPDATE public.users u` | **sigue** |
| 26 | Insert default preferences | postgres | SQL (escribe): `INSERT INTO public.user_app_preferences (user_id, preferences) VALUES ($1::uuid, '{"alert_style":"toast"}'::jsonb)` | **sigue** |
| 27 | Restore contact (create) | postgres | SQL: `WITH data AS ( SELECT * FROM json_to_recordset($1::json) AS x(id uuid, phone_number text, email text)` | corta |
| 28 | Error3 | set |  | corta |
| 29 | Error adopt link (update) | set |  | corta |
| 30 | Error adopt (update) | set |  | corta |
| 31 | Undo create | postgres | SQL (escribe): `DELETE FROM public.users WHERE id = $1::uuid RETURNING id;` | **sigue** |
| 32 | Switch | switch | decisión | corta |
| 33 | Error adopt (create) | set |  | corta |
| 34 | Asignar role paciente | set |  | corta |
| 35 | Asignar role medico | set |  | corta |
| 36 | Success3 | set |  | corta |
| 37 | Asignar role operador | set |  | corta |
| 38 | Insert rows in users_role | postgres | SQL: `` | **sigue** |
| 39 | Error6 | set |  | corta |

### PATCH `/roles/assign`

Complejidad **S** · SQL 1 lee / 1 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | roles/assign | webhook | PATCH /roles/assign · auth=jwtAuth · respuesta=onReceived | corta |
| 2 | Delete table or rows1 | postgres | deleteTable en `user_roles` | corta |
| 3 | Code in JavaScript | code | JS 290 chars | corta |
| 4 | Insert rows in a table1 | postgres | SQL: `` | **sigue** |
| 5 | Success4 | set |  | corta |
| 6 | Error4 | set |  | corta |

### GET `/roles/user_roles`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | roles/user_roles | webhook | GET /roles/user_roles · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Execute a SQL query | postgres | SQL: `SELECT ur.user_id, ur.role_id, ur.is_active, r.name, r.description FROM public.user_roles ur` | **sigue** |
| 3 | Error4 | set |  | corta |

### PATCH `/services/assign`

Complejidad **S** · SQL 1 lee / 1 escribe · 1 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | services/assign | webhook | PATCH /services/assign · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete table or rows | postgres | deleteTable en `user_services` | corta |
| 3 | Code in JavaScript1 | code | JS 371 chars | corta |
| 4 | If1 | if | decisión | corta |
| 5 | Insert rows in a table2 | postgres | SQL: `` | **sigue** |
| 6 | Success5 | set |  | corta |
| 7 | Error5 | set |  | corta |

### GET `/services/user_services`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | services/user_services | webhook | GET /services/user_services · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Execute a SQL query1 | postgres | SQL: `SELECT us.user_id,` | **sigue** |
| 3 | Error5 | set |  | corta |

### GET `/users/doctors`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users/doctors | webhook | GET /users/doctors · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Get Doctors | postgres | SQL: `SELECT u.id, u.name, u.email, u.phone_number, u.is_active FROM users u` | **sigue** |
| 3 | Error4 | set |  | corta |

### GET `/users/patients`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users/patients | webhook | GET /users/patients · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Get Patients | postgres | SQL: `SELECT u.id, u.name FROM users u INNER JOIN user_roles ur on ur.user_id = u.id and ur.role_id='1' and ur.is_active = true;` | **sigue** |
| 3 | Error4 | set |  | corta |

### GET `/user_invoices`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_invoices | webhook | GET /user_invoices · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Invoices of User | postgres | SQL: `SELECT i.*, o.doc_no as order_doc_no, q.doc_no as quote_doc_no, u.name as user_name FROM public.invoices i` | corta |

### GET `/user_payments`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_payments | webhook | GET /user_payments · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Payments of User | postgres | SQL: `WITH all_transactions AS ( SELECT` | corta |

### GET `/users`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users | webhook | GET /users · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select USERS | postgres | SQL: `SELECT * FROM get_users_filtered($1, $2, $3, $4, $5, $6, $7, $8, $9);` | corta |
| 3 | Code | code | JS 576 chars | corta |

### GET `/user_roles`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_roles | webhook | GET /user_roles · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Roles of User | postgres | SQL: `select r.* from user_roles ur join roles r on ur.role_id = r.id` | corta |

### GET `/user_services`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_services | webhook | GET /user_services · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Services of User | postgres | SQL: `SELECT sc.* FROM user_services s INNER JOIN service_catalog sc ON s.service_id = sc.id` | corta |

### GET `/user_quotes`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_quotes | webhook | GET /user_quotes · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Quotes of User | postgres | SQL: `WITH quote_financials AS ( SELECT` | corta |

### GET `/user_logs`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_logs | webhook | GET /user_logs · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Access logs of User | postgres | SQL: `SELECT * FROM access_logs WHERE user_id = '{{ $json.query.user_id }}'` | corta |

### GET `/user_orders`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_orders | webhook | GET /user_orders · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Orders of User | postgres | SQL: `SELECT o.*, q.doc_no as quote_doc_no FROM orders as o LEFT JOIN public.quotes q ON o.quote_id = q.id` | corta |

### GET `/debtors`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | debtors | webhook | GET /debtors · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select Debtors | postgres | SQL: `SELECT u.id AS user_id,` | corta |
| 3 | OK: List of debtors | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/patient/discharge`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /patient/discharge | webhook | POST /patient/discharge · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Update appointment field | postgres | update en `users` | **sigue** |
| 3 | OK | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/patient/discharge/cancel`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /patient/discharge/cancel | webhook | POST /patient/discharge/cancel · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Update appointment field1 | postgres | update en `users` | **sigue** |
| 3 | OK | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/patient/discharge`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /patient/discharge | webhook | POST /patient/discharge · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Update appointment field | postgres | update en `users` | **sigue** |
| 3 | OK | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/user_financial`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_financial | webhook | GET /user_financial · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get user financial summary1 | postgres | SQL: `WITH all_movements AS ( SELECT` | **sigue** |
| 3 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error10 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/users_services`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users_services | webhook | GET /users_services · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Services of users | postgres | SQL: `SELECT s.user_id,` | corta |

### GET `/users/doctors_noauth`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SIN_AUTH` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users/doctors_noauth | webhook | GET /users/doctors_noauth · auth=none · respuesta=lastNode/allEntries | corta |
| 2 | Get Doctors | postgres | SQL: `SELECT u.id, u.name, u.email, u.phone_number, u.is_active FROM users u` | **sigue** |
| 3 | Error4 | set |  | corta |

### GET `/users/patients_noauth`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SIN_AUTH` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users/patients_noauth | webhook | GET /users/patients_noauth · auth=none · respuesta=lastNode/allEntries | corta |
| 2 | Get Patients | postgres | SQL: `SELECT u.id, u.name FROM users u INNER JOIN user_roles ur on ur.user_id = u.id and ur.role_id='1' and ur.is_active = true;` | **sigue** |
| 3 | Error4 | set |  | corta |

### GET `/user_dependant`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_dependant | webhook | GET /user_dependant · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select dependant contact | postgres | SQL: `SELECT d.id, d.name, d.address, d.email, d.phone_number FROM public.users u LEFT JOIN public.users d ON d.id = u.responsible_contact_id` | corta |

### POST `/ai/doctor/query`

Complejidad **L** · SQL 5 lee / 0 escribe · 2 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | ai/doctor/query | webhook | POST /ai/doctor/query · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get User Data | executeWorkflow | subflujo → **Get User Data** | corta |
| 3 | Format data | code | JS 141 chars | corta |
| 4 | Manager | agent | agente/cadena LLM | **sigue** |
| 5 | Postgres Chat Memory | memoryPostgresChat |  | corta |
| 6 | Patient anamnesis | postgresTool |  | corta |
| 7 | Patient clinic sessions | postgresTool |  | corta |
| 8 | Patient personal information | postgresTool |  | corta |
| 9 | Patient appointment | postgresTool |  | corta |
| 10 | Patient treatment plans | postgresTool |  | corta |
| 11 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 12 | Format output | code | JS 525 chars | corta |
| 13 | Error11 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 14 | OK2 | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/users/preferences`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /users/preferences | webhook | POST /users/preferences · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Update user preferences | postgres | SQL (escribe): `INSERT INTO public.user_app_preferences (user_id, preferences) VALUES ($1, $2::jsonb)` | **sigue** |
| 3 | OK3 | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
| 4 | Error12 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/users/preferences`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /users/preferences | webhook | POST /users/preferences · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Update user preferences | postgres | SQL (escribe): `INSERT INTO public.user_app_preferences (user_id, preferences) VALUES ($1, $2::jsonb)` | **sigue** |
| 3 | OK3 | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
| 4 | Error12 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/user`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET user | webhook | GET /user · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Get user by ID | postgres | SQL: `SELECT id, email, phone_number, name, created_at, updated_at, is_active, identity_document, identity_document_type, color, birthday, appointment_date, notes, dr` | corta |

### GET `/user/financial-summary/print`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /user/financial-summary/print | webhook | GET /user/financial-summary/print · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get user financial summary | postgres | SQL: `WITH service_agg AS ( SELECT` | corta |
| 3 | Call 'Build PDF' | executeWorkflow | subflujo → **Build PDF** | corta |
| 4 | If4 | if | decisión | corta |
| 5 | OK: File | respondToWebhook | responde binary · HTTP 200 | corta |
| 6 | Error7 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/users/send_email`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /users/send_email | webhook | POST /users/send_email · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get user email | postgres | SQL: `SELECT id, email, name FROM public.users WHERE id = $1;` | **sigue** |
| 3 | Has email? | if | decisión | corta |
| 4 | Error14 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 5 | Send Email | gmail | Gmail | corta |
| 6 | OK5 | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### GET `/user_quotes_invoices`

Complejidad **S** · SQL 2 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET user_quotes_invoices | webhook | GET /user_quotes_invoices · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select Quotes of User1 | postgres | SQL: `WITH quote_financials AS ( SELECT` | corta |
| 3 | Select Invoices of User1 | postgres | SQL: `SELECT i.*, o.doc_no as order_doc_no,` | corta |
| 4 | Code in JavaScript4 | code | JS 93 chars | corta |
| 5 | Code in JavaScript5 | code | JS 95 chars | corta |
| 6 | Merge | merge |  | corta |
| 7 | Respond to Webhook | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/user_contact`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /user_contact | webhook | POST /user_contact · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select contact info of users | postgres | SQL: `SELECT u.id, u.email, u.phone_number, u.alternative_phone, COALESCE(` | corta |

### POST `/user/notes`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /user/notes | webhook | POST /user/notes · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Update user notes | postgres | SQL (escribe): `UPDATE public.users SET notes = $2` | corta |

### GET `/users/dependents`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /users/dependents | webhook | GET /users/dependents · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Select dependents | postgres | SQL: `SELECT COALESCE(json_agg(json_build_object( 'id', d.id,` | corta |

### POST `/users/responsible`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /users/responsible | webhook | POST /users/responsible · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Set responsible contact | postgres | SQL: `WITH input AS ( SELECT $1::uuid AS user_id,` | corta |

## Nodos sin conexión a una entrada (8)

Código muerto o desconectado: confirmar antes de migrar.

- GET /patient/discharge (webhook)
- Get appointment field (postgres)
- GET /users/preferences (webhook)
- Get user preferences (postgres)
- GET /user/financial-summary/print1 (webhook)
- Get user financial summary2 (postgres)
- Error13 (respondToWebhook)
- OK4 (respondToWebhook)
