<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Mutual society

- **id n8n:** `YttCeyZGvJiENdUg8jC8h` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Mutual society.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 16
- **actualizado en n8n:** 2026-03-27T15:52:23.082Z

## Entradas (5)

### POST `/mutual-society`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /mutual-society | webhook | POST /mutual-society · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Mutual society exists? | if | decisión | corta |
| 3 | Update mutual society | postgres | update en `mutual_societies` | **sigue** |
| 4 | Insert mutual society | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/mutual-society`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /mutual-society | webhook | POST /mutual-society · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Mutual society exists? | if | decisión | corta |
| 3 | Update mutual society | postgres | update en `mutual_societies` | **sigue** |
| 4 | Insert mutual society | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/mutual-society`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /mutual-society | webhook | POST /mutual-society · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Mutual society exists? | if | decisión | corta |
| 3 | Update mutual society | postgres | update en `mutual_societies` | **sigue** |
| 4 | Insert mutual society | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/mutual-societies`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /mutual-societies | webhook | GET /mutual-societies · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select mutual societies | postgres | SQL: `SELECT * FROM` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/mutual-society/user`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /mutual-society/user | webhook | POST /mutual-society/user · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select mutual society1 | postgres | SQL: `SELECT * FROM public.mutual_societies` | **sigue** |
| 3 | If | if | decisión | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Update rows in a table | postgres | update en `users` | **sigue** |
| 6 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

## Nodos sin conexión a una entrada (4)

Código muerto o desconectado: confirmar antes de migrar.

- GET /mutual-society (webhook)
- Select mutual society (postgres)
- DELETE /mutual-society (webhook)
- Delete mutual society (postgres)
