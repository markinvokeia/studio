<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Lab Stages

- **id n8n:** `aDr0TY43ESRZKIYR` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Lab Stages.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 8
- **actualizado en n8n:** 2026-11-16T12:55:45.752Z

## Entradas (2)

### GET `/lab-stages`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /lab-stages | webhook | GET /lab-stages · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select lab stages | postgres | SQL: `SELECT * FROM public.lab_stages_list();` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Map error | code | JS 926 chars | corta |
| 5 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/lab-stages/save`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /lab-stages/save | webhook | POST /lab-stages/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Save lab stages | postgres | SQL: `SELECT * FROM public.lab_stages_save($1::jsonb, NULLIF($2, '')::uuid);` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Push lab_stages_changed | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 5 | Map error | code | JS 926 chars | corta |
| 6 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
