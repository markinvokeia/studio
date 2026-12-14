<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Get User Data

- **id n8n:** `gcnS82LQE4Mocaek` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Get User Data.json`
- **módulo:** Autenticación y sesión (ola 1) · **nodos:** 3
- **actualizado en n8n:** 2026-08-12T21:02:55.285Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Get User Data | postgres | SQL: `SELECT jsonb_build_object( 'id', u.id,` | **sigue** |
| 3 | Get User | code | JS 378 chars | corta |
