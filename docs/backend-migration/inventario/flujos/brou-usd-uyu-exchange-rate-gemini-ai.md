<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# BROU USD-UYU Exchange Rate (Gemini AI)

- **id n8n:** `r15SVik8ybCWb5pW` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/BROU USD-UYU Exchange Rate (Gemini AI).json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 124
- **actualizado en n8n:** 2026-12-01T13:33:27.120Z

## Notas del flujo

> ## Sesiones de Cajas

> ## CRUD Cajas

> ## Movimientos de una sesión de caja

> ## Estado de caja

> ## Scrapping de exchange rates de BROU

> # COTIZACIONES

> ## Declaración de caja

> ## Cash session print data

## Entradas (20)

### POST `/cash_points/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash_points/upsert | webhook | POST /cash_points/upsert · auth=jwtAuth · respuesta=responseNode | **sigue** |
| 2 | If exist cash_points | if | decisión | corta |
| 3 | Update rows in cash_points | postgres | update en `cash_points` | **sigue** |
| 4 | Insert rows in cash_points | postgres | SQL: `` | **sigue** |
| 5 | cash_points upsert success | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | cash_points upsert error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### DELETE `/cash_points/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash_points/delete | webhook | DELETE /cash_points/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete rows in cash_points | postgres | deleteTable en `cash_points` | **sigue** |
| 3 | cash_points delete success | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | cash_points delete error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/cash_points/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash_points/search | webhook | GET /cash_points/search · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select cash_points | postgres | SQL: `SELECT t1.*, s.name AS sede_name, COUNT(*) OVER() AS total FROM cash_points t1` | corta |
| 3 | Code2 | code | JS 576 chars | corta |

### GET `/cash-session/active`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/active | webhook | GET /cash-session/active · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Call Cash-session-active-workflow | executeWorkflow | subflujo → **Is Cash session active workflow** | corta |
| 3 | is_active | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/cash-session/close`

Complejidad **M** · SQL 3 lee / 2 escribe · 2 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/close | webhook | POST /cash-session/close · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Get Session with Openings | postgres | SQL: `SELECT s.id,` | corta |
| 3 | Has opened cash session? | if | decisión | corta |
| 4 | Get Movements Summary | postgres | SQL: `SELECT m.currency,` | corta |
| 5 | cash-session-error2 | set |  | corta |
| 6 | Code in JavaScript3 | code | JS 4550 chars | corta |
| 7 | Update currencies | postgres | SQL (escribe): `INSERT INTO public.cash_session_currencies ( cash_session_id,` | corta |
| 8 | Get Request Images1 | code | JS 571 chars | corta |
| 9 | Has images?1 | if | decisión | corta |
| 10 | Call 'Attachements CRUD' | executeWorkflow | subflujo → **Attachements CRUD** | corta |
| 11 | Close Cash Session | postgres | update en `cash_sessions` | **sigue** |
| 12 | Success? | if | decisión | corta |
| 13 | Execute a SQL query3 | postgres | SQL: `SELECT cs.*, u.name AS user_name, cp.name AS cash_point_name FROM public.cash_sessions cs` | corta |
| 14 | cash-session-error1 | set |  | corta |
| 15 | cash-session-success1 | set |  | corta |

### GET `/cash_points/status`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash_points/status | webhook | GET /cash_points/status · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Execute a SQL query | postgres | SQL: `SELECT cp.id AS cash_point_id,` | **sigue** |

### GET `/cash-session/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/search | webhook | GET /cash-session/search · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select cash-session | postgres | SQL: `WITH filtered_sessions AS ( SELECT` | corta |
| 3 | Code3 | code | JS 625 chars | corta |

### GET `/cash-session/movements`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/movements | webhook | GET /cash-session/movements · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Execute a SQL query1 | postgres | SQL: `SELECT m.id AS movement_id,` | **sigue** |

### GET `/cash-session/totales`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SIN_AUTH` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/totales | webhook | GET /cash-session/totales · auth=none · respuesta=lastNode/allEntries | corta |
| 2 | Get session movements1 | postgres | SQL: `SELECT m.payment_method_id,` | corta |
| 3 | Code | code | JS 81 chars | corta |

### GET `/cash-session/day-rates`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/day-rates | webhook | GET /cash-session/day-rates · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Execute a SQL query2 | postgres | SQL: `SELECT m.id AS movement_id,` | **sigue** |

### GET `/cotizaciones`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /cotizaciones | webhook | GET /cotizaciones · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Get last cotization | postgres | select en `log_cotizaciones_json` | corta |
| 3 | Format Response | code | JS 7787 chars | corta |

### GET `/cash-session/declare`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/declare | webhook | GET /cash-session/declare · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Get session declaration | postgres | SQL: `SELECT currency AS moneda,` | **sigue** |

### GET `/cash-session/prefill`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/prefill | webhook | GET /cash-session/prefill · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select last closed cash-session | postgres | SQL: `SELECT id,` | corta |
| 3 | Code in JavaScript2 | code | JS 1444 chars | corta |

### cron: Everyday @ 7:50 AM

Complejidad **M** · SQL 1 lee / 0 escribe · 0 code · flags: `IA`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Everyday @ 7:50 AM | scheduleTrigger | cron [{"triggerAtHour":7,"triggerAtMinute":50}] | corta |
| 2 | Fetch BROU Page | httpRequest | HTTP GET → www.brou.com.uy | corta |
| 3 | Extract Exchange Rates | informationExtractor |  | corta |
| 4 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 5 | Save cotization | postgres | SQL: `` | corta |

### GET `/cash-session/print`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/print | webhook | GET /cash-session/print · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get cash session details | postgres | SQL: `SELECT t1.id,` | corta |
| 3 | is open? | if | decisión | corta |
| 4 | Build Open Session | executeWorkflow | subflujo → **Build PDF** | corta |
| 5 | Build Closed Session | executeWorkflow | subflujo → **Build PDF** | corta |
| 6 | Success build? | if | decisión | corta |
| 7 | OK: PDF | respondToWebhook | responde binary · HTTP 200 | corta |
| 8 | Error | respondToWebhook | responde firstIncomingItem · HTTP 500 | corta |

### GET `/cash-session/open/print`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/open/print | webhook | GET /cash-session/open/print · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get Open Cash Session Details | postgres | SQL: `SELECT t1.id,` | corta |
| 3 | Exists? | if | decisión | corta |
| 4 | Build Invoice Email1 | executeWorkflow | subflujo → **Build PDF** | corta |
| 5 | Error2 | respondToWebhook | responde json · HTTP 404 | corta |
| 6 | Success build?1 | if | decisión | corta |
| 7 | OK: PDF1 | respondToWebhook | responde binary · HTTP 200 | corta |
| 8 | Error1 | respondToWebhook | responde firstIncomingItem · HTTP 500 | corta |

### GET `/cash-session/close/print`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/close/print | webhook | GET /cash-session/close/print · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get Close Cash Session Details | postgres | SQL: `SELECT t1.id,` | corta |
| 3 | Exists?1 | if | decisión | corta |
| 4 | Build Invoice Email2 | executeWorkflow | subflujo → **Build PDF** | corta |
| 5 | Error4 | respondToWebhook | responde json · HTTP 404 | corta |
| 6 | Success build?2 | if | decisión | corta |
| 7 | OK: PDF2 | respondToWebhook | responde binary · HTTP 200 | corta |
| 8 | Error3 | respondToWebhook | responde firstIncomingItem · HTTP 500 | corta |

### GET `/cotizaciones-history`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /cotizaciones-history | webhook | GET /cotizaciones-history · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select cotization history | postgres | SQL: `WITH filtrados AS ( SELECT * FROM public.log_cotizaciones_json` | corta |
| 3 | Ok | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### GET `/cash-session/details`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET cash-session/details | webhook | GET /cash-session/details · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get cash session details1 | postgres | SQL: `SELECT t1.id,` | corta |
| 3 | OK | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/cash-session/open`

Complejidad **M** · SQL 2 lee / 0 escribe · 2 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | cash-session/open | webhook | POST /cash-session/open · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Call Cash-session-active-workflow1 | executeWorkflow | subflujo → **Is Cash session active workflow** | corta |
| 3 | If cash-session-open | if | decisión | corta |
| 4 | error cash-session is open | set |  | corta |
| 5 | Insert rows in cash-session | postgres | SQL: `` | **sigue** |
| 6 | Code in JavaScript1 | code | JS 790 chars | corta |
| 7 | cash-session-error | set |  | corta |
| 8 | Insert rows in a table | postgres | SQL: `` | corta |
| 9 | Merge info | code | JS 32 chars | corta |
| 10 | cash-session-success | set |  | corta |

## Nodos sin conexión a una entrada (20)

Código muerto o desconectado: confirmar antes de migrar.

- Fetch BROU Cotizaciones (httpRequest)
- Parse USD Exchange Rate (code)
- cotizacion-usd (webhook)
- Basic LLM Chain (chainLlm)
- Google Gemini Chat Model (lmChatGoogleGemini)
- Webhook (webhook)
- Fetch BROU Page1 (httpRequest)
- Extract Exchange Rates1 (informationExtractor)
- Google Gemini Chat Model2 (lmChatGoogleGemini)
- Format Response1 (code)
- cash-session/open1 (webhook)
- Call Cash-session-active-workflow2 (executeWorkflow)
- Insert rows in cash-session1 (postgres)
- cash-session-success2 (set)
- cash-session-error3 (set)
- If cash-session-open1 (if)
- error cash-session is open1 (set)
- Code in JavaScript (code)
- Insert rows in a table1 (postgres)
- Merge info1 (code)
