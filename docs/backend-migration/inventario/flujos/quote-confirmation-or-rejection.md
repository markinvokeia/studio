<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Quote Confirmation or Rejection

- **id n8n:** `FKKJZkCoWBU6pVGV` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Quote Confirmation or Rejection.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 17
- **actualizado en n8n:** 2026-09-15T17:07:31.259Z

## Notas del flujo

> ## Faltaria
> **Validar que exitsa el presupuesto
> ** Validar que el presupuesto no haya sido confirmado o rechazado anteriormente

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 3 lee / 3 escribe · 1 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Validar Entrada | code | JS 744 chars | corta |
| 3 | Get Quote | postgres | SQL: `SELECT q.*,` | corta |
| 4 | If | if | decisión | corta |
| 5 | ¿Confirmar o Rechazar? | if | decisión | corta |
| 6 | Presupuesto Ya Procesado | set |  | corta |
| 7 | Confirmar Presupuesto | postgres | update en `quotes` | corta |
| 8 | Rechazar Presupuesto | postgres | update en `quotes` | corta |
| 9 | Crear Orden | postgres | SQL: `` | corta |
| 10 | Obtener Info Paciente1 | postgres | SQL: `SELECT u.id, u.name, u.email FROM users u JOIN quotes q ON q.user_id = u.id WHERE q.id = {{ $('Validar Entrada').item.json.quote_number }}` | corta |
| 11 | Crear Items Orden | postgres | SQL (escribe): `INSERT INTO order_items ( order_id,` | corta |
| 12 | Set reject data | set |  | corta |
| 13 | Send Confirmation Email | executeWorkflow | subflujo → **Send Email to User** | corta |
| 14 | Send reject email | executeWorkflow | subflujo → **Send Email to User** | corta |
| 15 | Presupuesto Confirmado | set |  | corta |
| 16 | Presupuesto Rechazado | set |  | corta |
