<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Print Payment PDF

- **id n8n:** `o4tG0uTyP9f3PPXZ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Print Payment PDF.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 12
- **actualizado en n8n:** 2026-04-24T13:13:06.839Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 3 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Switch | switch | decisión | corta |
| 3 | Get Payment Details | postgres | SQL: `SELECT p.id,` | corta |
| 4 | Get Payment allocation Details | postgres | SQL: `SELECT p.id,` | corta |
| 5 | Get credit note allocation details | postgres | SQL: `SELECT null AS id,` | corta |
| 6 | Set data | set |  | corta |
| 7 | Build Payment Email | executeWorkflow | subflujo → **Build Email** | corta |
| 8 | Success build? | if | decisión | corta |
| 9 | Convert raw to base64 | code | JS 80 chars | corta |
| 10 | Convert to HTML | convertToFile |  | corta |
| 11 | Convert to PDF1 | httpRequest | HTTP POST → Gotenberg (PDF) | corta |
| 12 | Ok | set |  | corta |
