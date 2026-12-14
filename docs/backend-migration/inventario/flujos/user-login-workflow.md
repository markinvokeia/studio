<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# User Login Workflow

- **id n8n:** `1lmVYtOtcyLoyzgi` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/User Login Workflow.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 11
- **actualizado en n8n:** 2026-08-28T20:21:32.348Z

## Entradas (1)

### POST `/api/auth/login`

Complejidad **M** · SQL 1 lee / 0 escribe · 2 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook Login | webhook | POST /api/auth/login · auth=none · respuesta=responseNode | corta |
| 2 | Lookup User | postgres | SQL: `SELECT id, name, email, password FROM users WHERE email ILIKE $1 and is_active = true;` | corta |
| 3 | User Exists? | if | decisión | corta |
| 4 | Crypto | crypto |  | corta |
| 5 | Error: User Not Found | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Verify Password | code | JS 1046 chars | corta |
| 7 | Password Valid? | if | decisión | corta |
| 8 | JWT | jwt | JWT sign | corta |
| 9 | Error: Invalid Credentials | respondToWebhook | responde json · HTTP 401 | corta |
| 10 | Generate JWT Token | code | JS 470 chars | corta |
| 11 | Success Response | respondToWebhook | responde json · HTTP 200 | corta |
