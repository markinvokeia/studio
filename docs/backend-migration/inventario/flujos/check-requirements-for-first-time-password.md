<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Check requirements for first time password

- **id n8n:** `XlxVxKRPl0ktbNvz` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Check requirements for first time password.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 12
- **actualizado en n8n:** 2026-07-17T17:37:10.154Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 2 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Has Required Params? | if | decisión | corta |
| 3 | Has Set Initial Password Permission | postgres | SQL: `SELECT EXISTS ( SELECT 1` | corta |
| 4 | Error: Missing Parameters | set |  | corta |
| 5 | Has Permission? | if | decisión | corta |
| 6 | Get user info | postgres | SQL: `SELECT u.id,` | corta |
| 7 | Error: Missing Permission | set |  | corta |
| 8 | Isn't patient? | if | decisión | corta |
| 9 | Not have password and Not have logged? | if | decisión | corta |
| 10 | Error: Not is patient | set |  | corta |
| 11 | Ok: Success | set |  | corta |
| 12 | Error: Invalid action | set |  | corta |
