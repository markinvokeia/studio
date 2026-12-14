<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Print Invoice PDF

- **id n8n:** `wyBiN9Ci2WJVWMYC` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Print Invoice PDF.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 9
- **actualizado en n8n:** 2026-04-24T13:13:26.330Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Get Invoice Details | postgres | SQL: `SELECT i.id AS invoice_id,` | corta |
| 3 | Set data | set |  | corta |
| 4 | Build Invoice Email | executeWorkflow | subflujo → **Build Email** | corta |
| 5 | Success build? | if | decisión | corta |
| 6 | Convert raw to base64 | code | JS 80 chars | corta |
| 7 | Convert to HTML | convertToFile |  | corta |
| 8 | Convert to PDF | httpRequest | HTTP POST → Gotenberg (PDF) | corta |
| 9 | Ok | set |  | corta |
