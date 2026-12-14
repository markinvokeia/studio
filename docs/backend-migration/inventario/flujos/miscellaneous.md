<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Miscellaneous

- **id n8n:** `2mt4T36zAIiMS5bq` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Miscellaneous.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 32
- **actualizado en n8n:** 2026-09-24T12:45:13.914Z

## Notas del flujo

> ## CRUD Miscellaneous Categories

> ## CRUD Miscellaneous Transactions

## Entradas (6)

### POST `/misc_categories/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | misc_categories/upsert | webhook | POST /misc_categories/upsert · auth=jwtAuth · respuesta=responseNode | **sigue** |
| 2 | If11 | if | decisión | corta |
| 3 | Update Miscs | postgres | update en `miscellaneous_categories` | **sigue** |
| 4 | Insert Misc Category | postgres | SQL: `` | **sigue** |
| 5 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/misc_categories/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | misc_categories/delete | webhook | DELETE /misc_categories/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete rows in a table2 | postgres | deleteTable en `miscellaneous_categories` | **sigue** |
| 3 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/misc_categories`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | misc_categories | webhook | GET /misc_categories · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select miscellaneous_categories | postgres | SQL: `SELECT a.id,` | **sigue** |
| 3 | Code31 | code | JS 576 chars | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/misc_transactions/upsert`

Complejidad **M** · SQL 3 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | misc_transactions/upsert | webhook | POST /misc_transactions/upsert · auth=jwtAuth · respuesta=responseNode | **sigue** |
| 2 | Call Cash-session-active-workflow | executeWorkflow | subflujo → **Is Cash session active workflow** | corta |
| 3 | Code | code | JS 171 chars | corta |
| 4 | If | if | decisión | corta |
| 5 | Get transaction to update | postgres | SQL: `SELECT mt.id, mt.cash_session_id,` | **sigue** |
| 6 | Insert Misc Transaction | postgres | SQL: `` | **sigue** |
| 7 | Guard: caja abierta? (editar) | if | decisión | corta |
| 8 | Error 1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 9 | Execute Completion | postgres | SQL: `select complete_miscellaneous_transaction( $1 ,` | corta |
| 10 | Update misc transaction + movement | postgres | SQL (escribe): `WITH upd AS ( UPDATE public.miscellaneous_transactions` | **sigue** |
| 11 | Error: caja cerrada (editar) | respondToWebhook | responde json · HTTP 409 | corta |
| 12 | Success 1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### DELETE `/misc_transactions/delete`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | misc_transactions/delete | webhook | DELETE /misc_transactions/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get transaction to delete | postgres | SQL: `SELECT mt.id, mt.cash_session_id,` | **sigue** |
| 3 | Guard: caja abierta? | if | decisión | corta |
| 4 | Error 1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Delete misc transaction + movement | postgres | SQL (escribe): `WITH del_mov AS ( DELETE FROM public.cash_movements` | **sigue** |
| 6 | Error: caja cerrada | respondToWebhook | responde json · HTTP 409 | corta |
| 7 | Success 1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/misc_transactions`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | misc_transactions | webhook | GET /misc_transactions · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select misc transactions paginated | postgres | SQL: `SELECT * FROM public.f_get_miscellaneous_transactions_paginated($1, $2, $3)` | **sigue** |
| 3 | Success 1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error 1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
