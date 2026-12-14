<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Hook — invoice.after_upsert — Recalcular descuentos

- **id n8n:** `DAN373B67SYX3Q6F` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Hook — invoice.after_upsert — Recalcular descuentos.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 5
- **actualizado en n8n:** 2026-08-28T17:41:33.364Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Leer Contexto | code | JS 989 chars | corta |
| 3 | ¿Factura Válida? | if | decisión | corta |
| 4 | Actualizar NOTAS | postgres | update en `invoices` | **sigue** |
| 5 | Salida OK | code | JS 571 chars | corta |
