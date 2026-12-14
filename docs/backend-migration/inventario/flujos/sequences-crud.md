<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Sequences CRUD

- **id n8n:** `GOq30Y5MENvO8kE7` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Sequences CRUD.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 14
- **actualizado en n8n:** 2026-02-10T12:58:25.801Z

## Entradas (5)

### POST `/config/sequences/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /sequences | webhook | POST /config/sequences/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Sequences exists? | if | decisión | corta |
| 3 | Update alert categories | postgres | update en `sequences` | **sigue** |
| 4 | Insert sequence | postgres | SQL: `` | **sigue** |
| 5 | Ok | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/config/sequences`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /sequences | webhook | GET /config/sequences · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select sequences | postgres | SQL: `SELECT * FROM public.fn_get_sequences_paginated( $1, $2, $3, $4, $5, $6` | **sigue** |
| 3 | Ok | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/config/sequences/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | DELETE /sequences | webhook | DELETE /config/sequences/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete sequence | postgres | SQL (escribe): `DELETE FROM public.sequences WHERE id = $1;` | **sigue** |
| 3 | Ok | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/config/sequences-id`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /sequence-id | webhook | GET /config/sequences-id · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select sequence value | postgres | SQL: `SELECT * FROM public.generate_sequence_value(` | **sigue** |
| 3 | Ok | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/config/sequence`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /sequence | webhook | GET /config/sequence · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select sequence | postgres | SQL: `SELECT * FROM public.sequences` | **sigue** |
| 3 | Ok | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
