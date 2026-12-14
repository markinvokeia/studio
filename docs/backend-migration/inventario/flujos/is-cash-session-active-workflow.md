<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Is Cash session active workflow

- **id n8n:** `Dwt3WdobiGtSwEcH` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Is Cash session active workflow.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 10
- **actualizado en n8n:** 2026-02-18T14:25:41.332Z

## Entradas (1)

### subflujo: Start

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Start | executeWorkflowTrigger |  | corta |
| 2 | Select open cash_sessions1 | postgres | SQL: `SELECT cs.id,` | corta |
| 3 | If cash-session-open | if | decisión | corta |
| 4 | cash-session-open | set |  | corta |
| 5 | cash-session-not-found | set |  | corta |

## Nodos sin conexión a una entrada (5)

Código muerto o desconectado: confirmar antes de migrar.

- Select open cash_sessions (postgres)
- Token Valid? (if)
- JWT (jwt)
- Error: Invalid Token (set)
- Get_UserId (code)
