<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Send Document PDF Email

- **id n8n:** `lPH99wUxini5TLFr` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Send Document PDF Email.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 11
- **actualizado en n8n:** 2026-10-19T19:11:54.692Z

## Entradas (1)

### POST `/api/documents/send`

Complejidad **M** · SQL 0 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/documents/send | webhook | POST /api/documents/send · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validate User Token | executeWorkflow | subflujo → **Validate User Token** | corta |
| 3 | Is valid? | if | decisión | corta |
| 4 | Validate input | code | JS 2383 chars | corta |
| 5 | Error: Invalid Token | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Input OK? | if | decisión | corta |
| 7 | Send email | executeWorkflow | subflujo → **Send Email** | corta |
| 8 | Error: Bad Request | respondToWebhook | responde json · HTTP 400 | corta |
| 9 | Sent? | if | decisión | corta |
| 10 | OK: Sent | respondToWebhook | responde json · HTTP 200 | corta |
| 11 | Error: Fail to send | respondToWebhook | responde json · HTTP 502 | corta |
