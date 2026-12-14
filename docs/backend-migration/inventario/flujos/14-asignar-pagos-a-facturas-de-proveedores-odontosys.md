<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# 14 · Asignar Pagos a Facturas de Proveedores (Odontosys)

- **id n8n:** `lTjK6sERAUQ7qCEf` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/14 · Asignar Pagos a Facturas de Proveedores (Odontosys).json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 53
- **actualizado en n8n:** 2026-06-09T21:58:38.681Z

## Notas del flujo

> ## 14 · Asignar Pagos a Facturas de Proveedores
> 
> **Prerequisitos (ejecutar primero):**
> ```sql
> -- Script: 040_20260609_external_id_payments_users.sql
> ALTER TABLE payments ADD COLUMN IF NOT EXISTS external_id TEXT;
> ALTER TABLE users    ADD COLUMN IF NOT EXISTS external_id TEXT;
> ```
> 
> **Mapeo de identificadores:**
> - `ID_PROVEEDOR` del sheet → `users.external_id` (no `users.id`)
> - `ID_RECIBO` del sheet → `payments.external_id` (después de crear el pago)

> **⚠️ Prerequisito: ejecutar script 040**
> 
> Antes de correr este workflow:
> ```sql
> ALTER TABLE payments
>   ADD COLUMN IF NOT EXISTS external_id TEXT;
> ALTER TABLE users
>   ADD COLUMN IF NOT EXISTS external_id TEXT;
> ```
> 
> Si los proveedores se importaron con el
> workflow 11 (que usa `internal_id`),

## Entradas (2)

### manual: Clic to Import Manually

Complejidad **L** · SQL 1 lee / 2 escribe · 4 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Clic to Import Manually | manualTrigger |  | corta |
| 2 | Postgres: Obtener facturas impagadas1 | postgres | SQL: `SELECT i.id::text                                        AS invoice_id,` | corta |
| 3 | Aggregate: Facturas1 | aggregate |  | corta |
| 4 | Leer pago_a_proveedores (Google Sheets)1 | googleSheets | Google Sheets | corta |
| 5 | Asignación + Crear Pagos1 | code | JS 15154 chars | corta |
| 6 | Resumen Final1 | code | JS 1148 chars | corta |
| 7 | Split: actualizaciones de pagos1 | code | JS 242 chars | corta |
| 8 | Split: notas de facturas1 | code | JS 273 chars | corta |
| 9 | Postgres: Actualizar payments.external_id1 | postgres | SQL (escribe): `UPDATE public.payments SET    external_id = $2` | corta |
| 10 | Postgres: Actualizar invoices.notes1 | postgres | SQL (escribe): `UPDATE public.invoices SET    notes = $2` | corta |

### POST `/create-payments-import`

Complejidad **L** · SQL 9 lee / 0 escribe · 5 code · flags: `SIN_AUTH` `ULTIMO_NODO_TODOS` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | create-payments-import | webhook | POST /create-payments-import · auth=none · respuesta=lastNode/allEntries | corta |
| 2 | When Executed by Another Workflow | code | JS 341 chars | corta |
| 3 | Validar Entrada | code | JS 2275 chars | **sigue** |
| 4 | If not prepaid | if | decisión | corta |
| 5 | Pago No pudo ser creado | set |  | corta |
| 6 | Obtener Info Factura | postgres | SQL: `SELECT i.*, (SELECT COALESCE(SUM(CASE WHEN p.currency = i.currency THEN p.amount ELSE p.converted_amount END), 0) FROM payments p WHERE p.invoice_id = i.id) as ` | corta |
| 7 | list_payments | code | JS 3653 chars | corta |
| 8 | Validar Pago | code | JS 1203 chars | corta |
| 9 | payment_values | splitOut |  | corta |
| 10 | ¿Pago Válido? | if | decisión | corta |
| 11 | Loop Over Items | splitInBatches |  | corta |
| 12 | ¿Pago con credito? | if | decisión | corta |
| 13 | If not prepaid1 | if | decisión | corta |
| 14 | Registrar Pago | postgres | SQL: `` | corta |
| 15 | Set credit_payments | set |  | corta |
| 16 | Get invoice status | postgres | SQL: `SELECT i.id, i.status, i.payment_state FROM invoices i` | corta |
| 17 | Pago Confirmado | set |  | corta |
| 18 | NOT is historical? | if | decisión | corta |
| 19 | Split Out credit_payments | splitOut |  | corta |
| 20 | get_quotes_status | postgres | SQL: `SELECT q.id, q.payment_status, q.total FROM quotes q` | corta |
| 21 | mov_description | code | JS 752 chars | corta |
| 22 | If credit_note | if | decisión | corta |
| 23 | Loop Over payment Items | splitInBatches |  | corta |
| 24 | Obtener Info Paciente | postgres | SQL: `SELECT u.name, u.email FROM users u` | corta |
| 25 | Registrar Movimiento Caja | postgres | SQL: `` | corta |
| 26 | Insert payment allocations1 | postgres | SQL: `` | corta |
| 27 | only_credit_payment | if | decisión | corta |
| 28 | If | if | decisión | corta |
| 29 | Set data | set |  | corta |
| 30 | Insert payment allocations | postgres | SQL: `` | corta |
| 31 | Insert invoice allocations | postgres | SQL: `` | corta |
| 32 | Send email1 | executeWorkflow | subflujo → **Send Email to User** | corta |

## Nodos sin conexión a una entrada (9)

Código muerto o desconectado: confirmar antes de migrar.

- Postgres: Obtener facturas impagadas (postgres)
- Aggregate: Facturas (aggregate)
- Leer pago_a_proveedores (Google Sheets) (googleSheets)
- Asignación + Crear Pagos (code)
- Split: actualizaciones de pagos (code)
- Split: notas de facturas (code)
- Resumen Final (code)
- Postgres: Actualizar payments.external_id (postgres)
- Postgres: Actualizar invoices.notes (postgres)
