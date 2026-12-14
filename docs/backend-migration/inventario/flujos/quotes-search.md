<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Quotes Search

- **id n8n:** `WI47YWBXpZCG1Bib` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Quotes Search.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 7
- **actualizado en n8n:** 2025-09-03T20:12:23.000Z

## Notas del flujo

> ## Este agente se va a encargar de la busqueda de quotes, orders, invoices, payments
> **Search** 
> - Parámetro quotation_number: Referirá al ID exacto del presupuesto en caso de ser provisto directamente
> - Parámetro user_name: Referirá al nombre del usuario para el que se hizo el presupuesto en caso de ser provisto directamente.
> - Parámetro order_id: Referirá al numero de la orden asociada al presupuesto en caso de ser provisto directamente.
> - Parámetro invoice_id: Referirá al numero de la facturada asociada al presupuesto en caso de ser provisto directamente.
> - Parámetro payment_id: Referirá al numero de pago asociado al presupuesto en caso de ser provisto directamente.
> - Fecha Inicio: En caso de que el usuario quiera buscar a partir de una fecha o en un periodo definido. En caso de que no se provea poner una fecha en el inicio de los tiempos.
> - Fecha Fin: En caso de que el usuario quiera buscar antes de una fecha dada o en un periodo definido. En caso de que no se provea poner una fecha en el fin de los tiempos.

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Extract Filters | code | JS 2070 chars | **sigue** |
| 3 | Get Quotes | postgres | SQL: `SELECT jsonb_build_object( 'id', q.id,` | **sigue** |
| 4 | Try Again | set |  | corta |
| 5 | Format Output | code | JS 233 chars | corta |
| 6 | Success | set |  | corta |
