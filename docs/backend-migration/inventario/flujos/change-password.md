<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Change Password

- **id n8n:** `fUgipSx3iCUJc4a9` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Change Password.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 23
- **actualizado en n8n:** 2026-07-17T17:40:29.525Z

## Notas del flujo

> ## Change password endpoint

## Entradas (1)

### POST `/api/auth/password-change`

Complejidad **M** · SQL 1 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/auth/password-change | webhook | POST /api/auth/password-change · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Decode Token | jwt | JWT decode | **sigue** |
| 3 | Payload exists? | if | decisión | corta |
| 4 | Error: Failed to decode token | respondToWebhook | responde json · HTTP 401 | corta |
| 5 | Is expired? | if | decisión | corta |
| 6 | Error: Invalid Token | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Error: Token expired | respondToWebhook | responde json · HTTP 401 | corta |
| 8 | Has old and new password? | if | decisión | corta |
| 9 | Lookup User | postgres | SQL: `SELECT id, email, password FROM public.users WHERE email = $1` | corta |
| 10 | Error: Password field required | respondToWebhook | responde json · HTTP 400 | corta |
| 11 | User Exists? | if | decisión | corta |
| 12 | Hash Old Password | crypto |  | corta |
| 13 | Error: User not found | respondToWebhook | responde json · HTTP 404 | corta |
| 14 | Check password | if | decisión | corta |
| 15 | Check password strong | executeWorkflow | subflujo → **Password strong validation** | corta |
| 16 | Error: Password isn't correct | respondToWebhook | responde json · HTTP 401 | corta |
| 17 | Is password valid? | if | decisión | corta |
| 18 | Hash New Password | crypto |  | corta |
| 19 | Error: Password isn't valid | respondToWebhook | responde json · HTTP 400 | corta |
| 20 | Edit Fields | set |  | corta |
| 21 | Update password | postgres | SQL (escribe): `UPDATE public.users SET password = $1 WHERE id = $2;` | corta |
| 22 | OK: Password changed | respondToWebhook | responde json · HTTP 200 | corta |
