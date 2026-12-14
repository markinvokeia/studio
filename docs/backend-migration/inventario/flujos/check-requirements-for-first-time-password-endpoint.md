<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Check requirements for first time password - Endpoint

- **id n8n:** `bkP9bic6PoBjRh7O` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Check requirements for first time password - Endpoint.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 3
- **actualizado en n8n:** 2026-07-17T17:38:27.078Z

## Entradas (1)

### GET `/api/auth/check-requirements-first-password`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/auth/check-requirements-first-password1 | webhook | GET /api/auth/check-requirements-first-password · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Call 'Check requirements for first time password'1 | executeWorkflow | subflujo → **Check requirements for first time password** | corta |
| 3 | Ok1 | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
