<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Sedes

- **id n8n:** `UvsZwf0czzv5LNm7` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Sedes.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 17
- **actualizado en n8n:** 2026-08-21T13:51:45.044Z

## Entradas (7)

### POST `/sede`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /sede | webhook | POST /sede · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Sede exists? | if | decisión | corta |
| 3 | Update sede | postgres | update en `sedes` | **sigue** |
| 4 | Insert sede | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/sede`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /sede | webhook | POST /sede · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Sede exists? | if | decisión | corta |
| 3 | Update sede | postgres | update en `sedes` | **sigue** |
| 4 | Insert sede | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/sedes`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /sedes | webhook | GET /sedes · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select sedes | postgres | SQL: `SELECT * FROM` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/sede`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /sede | webhook | POST /sede · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Sede exists? | if | decisión | corta |
| 3 | Update sede | postgres | update en `sedes` | **sigue** |
| 4 | Insert sede | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/sedes_noauth`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /sedes_noauth | webhook | GET /sedes_noauth · auth=none · respuesta=responseNode | corta |
| 2 | Select sedes | postgres | SQL: `SELECT * FROM` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/users/active-sede`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /users/active-sede | webhook | GET /users/active-sede · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get active sede | postgres | SQL: `SELECT active_sede_id FROM public.users` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/users/active-sede`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /users/active-sede | webhook | GET /users/active-sede · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get active sede | postgres | SQL: `SELECT active_sede_id FROM public.users` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

## Nodos sin conexión a una entrada (6)

Código muerto o desconectado: confirmar antes de migrar.

- GET /sede (webhook)
- Select sede (postgres)
- DELETE /sede (webhook)
- Delete sede (postgres)
- POST /users/active-sede (webhook)
- Set active sede (postgres)
