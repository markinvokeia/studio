<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Build PDF

- **id n8n:** `kWsSwxzwYrWJp4E1` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Build PDF.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 9
- **actualizado en n8n:** 2026-04-24T13:13:17.296Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 0 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Edit data | code | JS 97 chars | corta |
| 3 | Build Invoice Email | executeWorkflow | subflujo → **Build Email** | corta |
| 4 | Success build? | if | decisión | corta |
| 5 | Convert raw to base64 | code | JS 80 chars | corta |
| 6 | Error: Not success build | set |  | corta |
| 7 | Convert to HTML | convertToFile |  | corta |
| 8 | Convert to PDF | httpRequest | HTTP POST → Gotenberg (PDF) | corta |
| 9 | OK: Success build | set |  | corta |
