<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Set First Time Password Endpoint

- **id n8n:** `lAlpBWKweHWCq4Im` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Set First Time Password Endpoint.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 31
- **actualizado en n8n:** 2026-05-18T17:40:42.583Z

## Notas del flujo

> ## Decode token and make validations

> ## Check user

> ## Validate password and save

> ## Verify user state
> No puede haberse logueado ni tener contraseña establecida.

> ## Validate token expiration vs database

## Entradas (1)

### POST `/api/auth/set-first-password`

Complejidad **L** · SQL 1 lee / 1 escribe · 1 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /api/auth/set-first-password | webhook | POST /api/auth/set-first-password · auth=none · respuesta=responseNode | corta |
| 2 | Decode Token | jwt | JWT decode | **sigue** |
| 3 | Payload exists? | if | decisión | corta |
| 4 | Error: Failed to decode token | respondToWebhook | responde json · HTTP 401 | corta |
| 5 | Is expired? | if | decisión | corta |
| 6 | Error: Invalid Token | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Error: Token expired | respondToWebhook | responde json · HTTP 401 | corta |
| 8 | Has old and new password? | if | decisión | corta |
| 9 | Lookup User | postgres | SQL: `SELECT id, email, password, password_setup_token, last_login_timestamp, token_expiry FROM public.users WHERE id = $1` | corta |
| 10 | Error: Password field required | respondToWebhook | responde json · HTTP 400 | corta |
| 11 | User Exists? | if | decisión | corta |
| 12 | Is NOT token expired? | if | decisión | corta |
| 13 | Error: User not found | respondToWebhook | responde json · HTTP 404 | corta |
| 14 | Token exists? | if | decisión | corta |
| 15 | Error: Link expired | respondToWebhook | responde json · HTTP 400 | corta |
| 16 | Is valid user? | if | decisión | corta |
| 17 | Error: Invalid token | respondToWebhook | responde json · HTTP 403 | corta |
| 18 | Check password strong | executeWorkflow | subflujo → **Password strong validation** | corta |
| 19 | Error: Invalid action | respondToWebhook | responde json · HTTP 403 | corta |
| 20 | Is password valid? | if | decisión | corta |
| 21 | Hash New Password | crypto |  | corta |
| 22 | Format output | code | JS 99 chars | corta |
| 23 | Edit Fields | set |  | corta |
| 24 | Error: Password isn't valid | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 25 | Update password | postgres | SQL (escribe): `UPDATE public.users SET password = $1, password_setup_token = NULL, token_expiry = NULL WHERE id = $2;` | corta |
| 26 | OK: Password changed | respondToWebhook | responde json · HTTP 200 | corta |
