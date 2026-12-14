<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Send Payment PDF Email

- **id n8n:** `lnobemHowcRYOtLM` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Send Payment PDF Email.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 15
- **actualizado en n8n:** 2026-04-04T23:51:11.067Z

## Entradas (1)

### POST `/api/payment/send`

Complejidad **M** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/payment/send | webhook | POST /api/payment/send · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Set variables | set |  | corta |
| 3 | Validate User Token | executeWorkflow | subflujo → **Validate User Token** | corta |
| 4 | Is valid? | if | decisión | corta |
| 5 | Build PDF | executeWorkflow | subflujo → **Print Payment PDF** | corta |
| 6 | Error: Invalid Token | respondToWebhook | responde json · HTTP 401 | corta |
| 7 | Success build? | if | decisión | corta |
| 8 | Extract from File | extractFromFile |  | corta |
| 9 | Error: Fail | respondToWebhook | responde json · HTTP 400 | corta |
| 10 | Switch | switch | decisión | corta |
| 11 | Set data | set |  | corta |
| 12 | Send email | executeWorkflow | subflujo → **Send Email** | corta |
| 13 | Sent? | if | decisión | corta |
| 14 | OK: File | respondToWebhook | responde json · HTTP 200 | corta |
| 15 | Error: Fail to send | respondToWebhook | responde json · HTTP 400 | corta |
