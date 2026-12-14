<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Billing

- **id n8n:** `gHBp4yAZJt5TlJbJ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Billing.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 9
- **actualizado en n8n:** 2026-09-17T15:03:17.257Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 2 lee / 2 escribe · 4 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Validar y Calcular Total | code | JS 564 chars | corta |
| 3 | Verificar Saldos Disponibles | postgres | SQL: `SELECT qi.id as quote_item_id,` | corta |
| 4 | Guardia de Presupuesto | code | JS 3085 chars | corta |
| 5 | Crear Cabecera Factura | postgres | SQL (escribe): `INSERT INTO public.invoices (order_id, total, status, currency, user_id, notes, created_at, doc_no, due_date, doctor_id, sede_id, gross_total, discount_scope, d` | corta |
| 6 | Preparar SQL Items | code | JS 1820 chars | corta |
| 7 | Insertar Items Detalle | postgres | SQL: `{{ $json.query }}` | corta |
| 8 | Actualizar estado de facturación del presupuesto | postgres | SQL (escribe): `WITH quote_summary AS ( SELECT` | corta |
| 9 | Respuesta Éxito | code | JS 311 chars | corta |
