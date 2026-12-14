<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Communication Templates CRUD

- **id n8n:** `Pd8E2nn0V4oPvLid` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Communication Templates CRUD.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 12
- **actualizado en n8n:** 2026-07-22T14:05:30.879Z

## Entradas (4)

### POST `/system/communication-templates`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /communication-templates | webhook | POST /system/communication-templates · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Communication template exists? | if | decisión | corta |
| 3 | Update communication template | postgres | update en `communication_templates` | **sigue** |
| 4 | Insert communication template | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/system/communication-templates`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /communication-templates | webhook | POST /system/communication-templates · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Communication template exists? | if | decisión | corta |
| 3 | Update communication template | postgres | update en `communication_templates` | **sigue** |
| 4 | Insert communication template | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/system/communication-templates`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /communication-templates | webhook | POST /system/communication-templates · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Communication template exists? | if | decisión | corta |
| 3 | Update communication template | postgres | update en `communication_templates` | **sigue** |
| 4 | Insert communication template | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/system/communication-template`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /communication-template | webhook | GET /system/communication-template · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select communication template | postgres | SQL: `SELECT * FROM public.communication_templates` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

## Nodos sin conexión a una entrada (4)

Código muerto o desconectado: confirmar antes de migrar.

- Select communication templates (postgres)
- Delete communication template (postgres)
- LIST /communication-templates (webhook)
- DELETE /communication-templates (webhook)
