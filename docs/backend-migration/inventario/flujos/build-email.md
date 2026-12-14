<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Build Email

- **id n8n:** `XLuZ2nk6mOfWmw9B` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Build Email.json`
- **módulo:** Correo, documentos y eventos (ola 7) · **nodos:** 7
- **actualizado en n8n:** 2026-04-15T06:20:55.681Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Set Variables | set |  | corta |
| 3 | Get Clinic Data | postgres | SQL: `SELECT * FROM public.clinic LIMIT 1;` | corta |
| 4 | Find template | github | GitHub get | **sigue** |
| 5 | Build Email | code | JS 28869 chars | corta |
| 6 | Error Response | set |  | corta |
| 7 | Sucess Response | set |  | corta |
