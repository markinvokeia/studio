<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Agent_Make_Call

- **id n8n:** `OU3JpY9fvt6YLOJR` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Agent_Make_Call.json`
- **módulo:** Agentes conversacionales (LLM) (ola 11) · **nodos:** 10
- **actualizado en n8n:** 2025-08-16T21:42:01.000Z

## Notas del flujo

> ## Initiate Call

> ## Inject Contact name and message to the call

## Entradas (2)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Airtable | airtable | Airtable upsert | corta |
| 3 | Initiate Call | httpRequest | HTTP POST → api.elevenlabs.io | corta |

### POST `/elevenlabs`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | ElevenLabs New Call Webhook | webhook | POST /elevenlabs · auth=none · respuesta=responseNode | corta |
| 2 | Get Call Purpose | airtable | Airtable search | corta |
| 3 | Fetch Contact Details | airtable | Airtable search | corta |
| 4 | Remove from pending calls | airtable | Airtable deleteRecord | corta |
| 5 | Respond to Webhook | respondToWebhook | responde json · HTTP 200 | corta |
