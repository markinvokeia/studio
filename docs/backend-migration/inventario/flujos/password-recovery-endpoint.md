<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Password Recovery - Endpoint

- **id n8n:** `Bm0BvURZbhq7RAmA` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Password Recovery - Endpoint.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 20
- **actualizado en n8n:** 2025-11-14T20:30:01.000Z

## Notas del flujo

> ## Recovery password endpoint

## Entradas (1)

### POST `/api/auth/recover/change`

Complejidad **M** · SQL 1 lee / 1 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/auth/recover/change | webhook | POST /api/auth/recover/change · auth=none · respuesta=responseNode | corta |
| 2 | Decode Token | jwt | JWT decode | **sigue** |
| 3 | Payload exists? | if | decisión | corta |
| 4 | Error: Failed to decode token | respondToWebhook | responde json · HTTP 401 | corta |
| 5 | Is expired? | if | decisión | corta |
| 6 | Error: Invalid Token | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Error: Token expired | respondToWebhook | responde json · HTTP 401 | corta |
| 8 | Has new password? | if | decisión | corta |
| 9 | Lookup User | postgres | SQL: `SELECT id, email FROM public.users WHERE email = $1` | corta |
| 10 | Error: Password field required | respondToWebhook | responde json · HTTP 400 | corta |
| 11 | User Exists? | if | decisión | corta |
| 12 | Check password validation | executeWorkflow | subflujo → **Password strong validation** | corta |
| 13 | Error: User not found | respondToWebhook | responde json · HTTP 404 | corta |
| 14 | Is password valid? | if | decisión | corta |
| 15 | Hash Password | crypto |  | corta |
| 16 | Error: Password isn't valid | respondToWebhook | responde json · HTTP 400 | corta |
| 17 | Edit Fields | set |  | corta |
| 18 | Update password | postgres | SQL (escribe): `UPDATE public.users SET password = $1 WHERE id = $2;` | corta |
| 19 | OK: Password changed | respondToWebhook | responde json · HTTP 200 | corta |
