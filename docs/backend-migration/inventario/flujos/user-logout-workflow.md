<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# User Logout Workflow

- **id n8n:** `f7Iw0TAgSud3JPqI` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/User Logout Workflow.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 7
- **actualizado en n8n:** 2025-12-24T12:29:19.000Z

## Entradas (1)

### POST `/api/auth/logout`

Complejidad **S** · SQL 2 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook Logout | webhook | POST /api/auth/logout · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | JWT | jwt | JWT verify | corta |
| 3 | Token Valid? | if | decisión | corta |
| 4 | Log Logout (Optional) | postgres | SQL: `` | corta |
| 5 | Error: Invalid Token | respondToWebhook | responde json · HTTP 401 | corta |
| 6 | Blacklist Token (Optional) | postgres | SQL: `` | corta |
| 7 | Success Response | respondToWebhook | responde json · HTTP 200 | corta |
