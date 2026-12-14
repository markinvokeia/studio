<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# First time password - Admin send token

- **id n8n:** `JYaPihhNBOGFxa0s` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/First time password - Admin send token.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 10
- **actualizado en n8n:** 2026-09-05T20:37:10.083Z

## Entradas (1)

### POST `/api/auth/first-time-password-token`

Complejidad **M** · SQL 0 lee / 1 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/auth/first-time-password-token | webhook | POST /api/auth/first-time-password-token · auth=jwtAuth · respuesta=responseNode | **sigue** |
| 2 | Call 'Check requirements for first time password' | executeWorkflow | subflujo → **Check requirements for first time password** | corta |
| 3 | Check if no error | if | decisión | corta |
| 4 | Token claims | code | JS 282 chars | corta |
| 5 | Error Response | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 6 | Create JWT | jwt | JWT sign | corta |
| 7 | Update token values | postgres | SQL (escribe): `UPDATE public.users SET password_setup_token = $1, token_expiry = $2` | corta |
| 8 | Set data | set |  | corta |
| 9 | Send email | executeWorkflow | subflujo → **Send Email** | corta |
| 10 | Webhook Response Success | respondToWebhook | responde json · HTTP 200 | corta |
