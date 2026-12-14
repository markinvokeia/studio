<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Payment

- **id n8n:** `Mj06BQz5cGWi4G1k` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Payment.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 31
- **actualizado en n8n:** 2026-11-05T23:25:44.971Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 9 lee / 0 escribe · 4 code · flags: `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Validar Entrada | code | JS 2594 chars | **sigue** |
| 3 | If not prepaid | if | decisión | corta |
| 4 | Pago No pudo ser creado | set |  | corta |
| 5 | Obtener Info Factura | postgres | SQL: `SELECT i.*, (SELECT COALESCE(SUM(CASE WHEN p.currency = i.currency THEN p.amount ELSE p.converted_amount END), 0) FROM payments p WHERE p.invoice_id = i.id) as ` | corta |
| 6 | list_payments | code | JS 4085 chars | corta |
| 7 | Validar Pago | code | JS 1203 chars | corta |
| 8 | payment_values | splitOut |  | corta |
| 9 | ¿Pago Válido? | if | decisión | corta |
| 10 | Loop Over Items | splitInBatches |  | corta |
| 11 | ¿Pago con credito? | if | decisión | corta |
| 12 | If not prepaid1 | if | decisión | corta |
| 13 | Registrar Pago | postgres | SQL: `` | corta |
| 14 | Set credit_payments | set |  | corta |
| 15 | Get invoice status | postgres | SQL: `SELECT i.id, i.status, i.payment_state FROM invoices i` | corta |
| 16 | Pago Confirmado | set |  | corta |
| 17 | NOT is historical? | if | decisión | corta |
| 18 | Split Out credit_payments | splitOut |  | corta |
| 19 | get_quotes_status | postgres | SQL: `SELECT q.id, q.payment_status, q.total FROM quotes q` | corta |
| 20 | mov_description | code | JS 752 chars | corta |
| 21 | If credit_note | if | decisión | corta |
| 22 | Loop Over payment Items | splitInBatches |  | corta |
| 23 | Obtener Info Paciente | postgres | SQL: `SELECT u.name, u.email FROM users u` | corta |
| 24 | Registrar Movimiento Caja | postgres | SQL: `` | corta |
| 25 | Insert payment allocations1 | postgres | SQL: `` | corta |
| 26 | only_credit_payment | if | decisión | corta |
| 27 | If | if | decisión | corta |
| 28 | Set data | set |  | corta |
| 29 | Insert payment allocations | postgres | SQL: `` | corta |
| 30 | Insert invoice allocations | postgres | SQL: `` | corta |
| 31 | Send email1 | executeWorkflow | subflujo → **Send Email to User** | corta |
