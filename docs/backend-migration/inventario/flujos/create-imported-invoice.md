<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Create imported invoice

- **id n8n:** `4bz3anxmVJnxKJlZ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Create imported invoice.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 8
- **actualizado en n8n:** 2025-11-25T14:22:45.000Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 0 lee / 2 escribe · 1 code · flags: `VARIAS_ESCRITURAS` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Create Invoice | postgres | SQL (escribe): `INSERT INTO public.invoices ( invoice_ref,` | corta |
| 3 | Set services | set |  | corta |
| 4 | Split Out Services | splitOut |  | corta |
| 5 | Loop Over Services | splitInBatches |  | corta |
| 6 | OK: Invoice created | set |  | corta |
| 7 | Create Invoice Item | postgres | SQL (escribe): `INSERT INTO public.invoice_items ( invoice_id,` | corta |
| 8 | Format Invoice Item | code | JS 52 chars | corta |
