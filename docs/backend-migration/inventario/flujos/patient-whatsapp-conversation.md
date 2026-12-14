<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Patient WhatsApp Conversation

- **id n8n:** `UOSrJbbjySlycMEI` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Patient WhatsApp Conversation.json`
- **módulo:** Integraciones externas (API _external, WhatsApp) (ola 10) · **nodos:** 6
- **actualizado en n8n:** 2026-12-11T20:29:31.140Z

## Entradas (1)

### GET `/patients/whatsapp-conversation`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /patients/whatsapp-conversation | webhook | GET /patients/whatsapp-conversation · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select conversation | postgres | SQL: `WITH perm AS ( SELECT EXISTS (` | **sigue** |
| 3 | Allowed? | if | decisión | corta |
| 4 | Error: query failed | respondToWebhook | responde json · HTTP 400 | corta |
| 5 | OK: conversation | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Forbidden | respondToWebhook | responde json · HTTP 403 | corta |
