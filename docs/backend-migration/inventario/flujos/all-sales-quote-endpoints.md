<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# All Sales Quote endpoints

- **id n8n:** `kuirRC4OFdIyXbSj` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/All Sales Quote endpoints.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 278
- **actualizado en n8n:** 2026-11-10T13:07:29.479Z

## Notas del flujo

> ## Sales and Billing

> ## CRUD QUOTE

> ## CRUD QUOTE LINES

> ## CRUD QUOTE ORDERS BILLING AND PAYMENTS

> ## Quotes >> Quotes Items >> Orders >> Order Items

> ## Invoices >> Invoice Items >> Payments

> ## CRUD Metodos de Pagos

> # INVOICE UPSERT

> ## Invoice Items

> ## Allocations

> ## Payments

> ## Link Invoices to Appointments and Sesiones Clinicas and Odontogram
> **Cobros rápidos**

> ## Undo operations

> ## Editar tratamiento con cobros aplicados
> 
> Reemplaza a `invoices/upsert` cuando la factura ya tiene pagos o notas de
> crédito aplicados. No toca caja: solo reacomoda a qué factura está
> imputado lo que ya se cobró.
> 
> Ver `docs/reconciliacion-allocations-edicion.md` (Flujo A) para el
> razonamiento completo.

> ## Editar pago con allocations
> 
> Reemplaza el enfoque de "deshacer y recrear" (payment/undo + invoice/payment):
> hace un UPDATE en el lugar sobre el mismo id, reusa la validación de sesión
> de caja de payments/edit (extendida a monto, no solo método), y reasigna
> FIFO las allocations existentes contra el nuevo monto.
> 
> Ver docs/reconciliacion-allocations-edicion.md (Flujo B).

> ## Forzar payment_state manualmente
> 
> Usado por "Finalizado" (fuerza a 'paid' sin importar paid_amount real) y por su
> reversión (recalcula 'partial'/'unpaid' desde el frontend). Solo cambia
> invoices.payment_state — no toca paid_amount ni ninguna allocation.
> 
> Ver docs/finalizado-manual-tratamiento.md.

## Entradas (47)

### DELETE `/quote/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote/delete | webhook | DELETE /quote/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table15 | postgres | deleteTable en `quotes` | **sigue** |
| 3 | Success43 | set |  | corta |
| 4 | Error50 | set |  | corta |

### POST `/quote/confirm`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote/confirm | webhook | POST /quote/confirm · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Call 'Quote Confirmation or Rejection' | executeWorkflow | subflujo → **Quote Confirmation or Rejection** | **sigue** |
| 3 | Success44 | set |  | corta |
| 4 | Error51 | set |  | corta |

### POST `/quote/reject`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote/reject | webhook | POST /quote/reject · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Call 'Quote Confirmation or Rejection' | executeWorkflow | subflujo → **Quote Confirmation or Rejection** | **sigue** |
| 3 | Success44 | set |  | corta |
| 4 | Error51 | set |  | corta |

### POST `/quote/lines/upsert`

Complejidad **S** · SQL 2 lee / 1 escribe · 0 code · flags: `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote/lines/upsert | webhook | POST /quote/lines/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If21 | if | decisión | corta |
| 3 | Error52 | set |  | corta |
| 4 | Insert1 | postgres | SQL: `` | **sigue** |
| 5 | Update1 | postgres | update en `quote_items` | **sigue** |
| 6 | Upd Quote Total | postgres | SQL: `UPDATE quotes q SET total = sub.net,` | **sigue** |
| 7 | Success45 | set |  | corta |

### DELETE `/quote/lines/delete`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote/lines/delete | webhook | DELETE /quote/lines/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table16 | postgres | deleteTable en `quote_items` | **sigue** |
| 3 | Edit Fields3 | set |  | corta |
| 4 | Error52 | set |  | corta |
| 5 | Upd Quote Total | postgres | SQL: `UPDATE quotes q SET total = sub.net,` | **sigue** |
| 6 | Success45 | set |  | corta |

### POST `/quote/lines/schedule`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote/lines/schedule | webhook | POST /quote/lines/schedule · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Call 'Schedule or Complete' | executeWorkflow | subflujo → **Schedule or Complete Order Service** | **sigue** |
| 3 | Success46 | set |  | corta |
| 4 | Error53 | set |  | corta |

### POST `/quote/lines/complete`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote/lines/complete | webhook | POST /quote/lines/complete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Call 'Schedule or Complete' | executeWorkflow | subflujo → **Schedule or Complete Order Service** | **sigue** |
| 3 | Success46 | set |  | corta |
| 4 | Error53 | set |  | corta |

### POST `/order/invoice`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | order/invoice | webhook | POST /order/invoice · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Call 'Billing' | executeWorkflow | subflujo → **Billing** | **sigue** |
| 3 | If23 | if | decisión | corta |
| 4 | Error56 | set |  | corta |
| 5 | Success49 | set |  | corta |

### POST `/invoice/payment`

Complejidad **M** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoice/payment | webhook | POST /invoice/payment · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Call 'Payment' | executeWorkflow | subflujo → **Payment** | **sigue** |
| 3 | If22 | if | decisión | corta |
| 4 | Error55 | set |  | corta |
| 5 | Has allocations? | if | decisión | corta |
| 6 | Format allocations | code | JS 66 chars | corta |
| 7 | Success48 | set |  | corta |
| 8 | Create allocations | postgres | SQL (escribe): `INSERT INTO public.payment_allocations (payment_id, invoice_id, amount, allocated_currency, target_amount, exchange_rate)` | **sigue** |

### GET `/all_orders`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | all_orders | webhook | GET /all_orders · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select ALL ORDERS1 | postgres | SQL: `select u.name, u.name as user_name, o.*, q.doc_no as quote_doc_no from orders o` | corta |
| 3 | Code24 | code | JS 20 chars | corta |

### POST `/quotes/upsert`

Complejidad **L** · SQL 4 lee / 3 escribe · 6 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quotes/upsert | webhook | POST /quotes/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | If20 | if | decisión | corta |
| 3 | Insert | postgres | SQL: `` | **sigue** |
| 4 | Update | postgres | update en `quotes` | **sigue** |
| 5 | Get items | code | JS 78 chars | corta |
| 6 | Error50 | set |  | corta |
| 7 | Delete old items | postgres | SQL (escribe): `DELETE FROM public.quote_items WHERE quote_id = $1` | corta |
| 8 | Split Out | splitOut |  | corta |
| 9 | Get items1 | code | JS 78 chars | corta |
| 10 | Insert items | postgres | SQL: `` | **sigue** |
| 11 | Split Out1 | splitOut |  | corta |
| 12 | Code in JavaScript | code | JS 72 chars | corta |
| 13 | Insert items1 | postgres | SQL (escribe): `WITH upd AS ( UPDATE public.quote_items qi SET` | **sigue** |
| 14 | Upd Quote Total1 | postgres | SQL: `UPDATE quotes q SET total = sub.net,` | **sigue** |
| 15 | Code in JavaScript1 | code | JS 72 chars | corta |
| 16 | Organize data | code | JS 31 chars | corta |
| 17 | Upd Quote Total2 | postgres | SQL: `UPDATE quotes q SET total = sub.net,` | **sigue** |
| 18 | Success43 | set |  | corta |
| 19 | Organize data1 | code | JS 32 chars | corta |

### POST `/metodospago/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | metodospago/upsert | webhook | POST /metodospago/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If26 | if | decisión | corta |
| 3 | Update rows in a table21 | postgres | update en `payment_methods` | **sigue** |
| 4 | Insert rows in a table22 | postgres | SQL: `` | **sigue** |
| 5 | Success53 | set |  | corta |
| 6 | Error22 | set |  | corta |
| 7 | Success54 | set |  | corta |
| 8 | Error25 | set |  | corta |

### DELETE `/metodospago/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | metodospago/delete | webhook | DELETE /metodospago/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table19 | postgres | deleteTable en `payment_methods` | **sigue** |
| 3 | Success55 | set |  | corta |
| 4 | Error26 | set |  | corta |

### GET `/metodospago/all`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | metodospago/all | webhook | GET /metodospago/all · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Delete rows in a table20 | postgres | select en `payment_methods` | **sigue** |
| 3 | Code33 | code | JS 82 chars | corta |
| 4 | Error26 | set |  | corta |

### GET `/quotes`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /quotes | webhook | GET /quotes · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select QUOTES | postgres | SQL: `SELECT q.id,` | corta |
| 3 | Code3 | code | JS 232 chars | corta |

### GET `/quote_items`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote_items | webhook | GET /quote_items · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select QUOTES Items | postgres | SQL: `select qi.*, sc.name as service_name from quote_items qi inner join service_catalog sc on qi.service_id = sc.id` | corta |
| 3 | Code8 | code | JS 20 chars | corta |

### GET `/quote_orders`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote_orders | webhook | GET /quote_orders · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select ORDERS from quote | postgres | SQL: `select u.name, u.name as user_name, o.*, q.doc_no as quote_doc_no from orders o inner join users u on u.id = o.user_id` | corta |
| 3 | Code9 | code | JS 20 chars | corta |

### GET `/order_items`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | order_items | webhook | GET /order_items · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Order Items | postgres | SQL: `select oi.id, oi.id as order_item_id, oi.tooth_number, sc.id as service_id, sc.name as service_name, qi.quantity, qi.unit_price, qi.total, qi.gross_total, qi.di` | corta |
| 3 | Code15 | code | JS 20 chars | corta |

### GET `/quote_invoices`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote_invoices | webhook | GET /quote_invoices · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select INVOICES from quote | postgres | SQL: `SELECT  u.name, u.name as user_name, q.id as quote_id, i.*, o.doc_no as order_doc_no, q.doc_no as quote_doc_no FROM invoices i` | corta |
| 3 | Code10 | code | JS 20 chars | corta |

### GET `/invoice_items`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoice_items | webhook | GET /invoice_items · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Invoice Items | postgres | SQL: `select ii.id, ii.service_id, sc.name as service_name, ii.quantity, ii.unit_price, ii.total, ii.gross_total, ii.discount_mode, ii.discount_value, ii.discount_amo` | corta |
| 3 | Code17 | code | JS 20 chars | corta |

### GET `/quote_payments`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote_payments | webhook | GET /quote_payments · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select PAYMENTS from quote | postgres | SQL: `WITH quote_context AS ( SELECT` | corta |
| 3 | Code11 | code | JS 20 chars | corta |

### GET `/order_invoices`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | order_invoices | webhook | GET /order_invoices · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select INVOICES from Order | postgres | SQL: `SELECT u.name, u.name as user_name, o.quote_id, i.*, o.doc_no as order_doc_no, q.doc_no as quote_doc_no FROM invoices i` | corta |
| 3 | Code27 | code | JS 20 chars | corta |

### GET `/order_payments`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | order_payments | webhook | GET /order_payments · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select PAYMENTS from Order | postgres | SQL: `WITH order_context AS ( SELECT` | corta |
| 3 | Code28 | code | JS 20 chars | corta |

### GET `/all_invoices`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | all_invoices | webhook | GET /all_invoices · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select ALL INVOICES | postgres | SQL: `SELECT u.name,` | corta |
| 3 | Code25 | code | JS 232 chars | corta |

### GET `/invoice_payments`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoice_payments | webhook | GET /invoice_payments · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select PAYMENTS from Invoice | postgres | SQL: `WITH invoice_context AS ( SELECT` | corta |
| 3 | Code29 | code | JS 20 chars | corta |

### GET `/all_payments`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | all_payments | webhook | GET /all_payments · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select ALL PAYMENTS | postgres | SQL: `WITH all_transactions AS ( SELECT` | corta |
| 3 | Code26 | code | JS 232 chars | corta |

### POST `/invoices/upsert`

Complejidad **L** · SQL 4 lee / 4 escribe · 2 code · flags: `VARIAS_ESCRITURAS` `ULTIMO_NODO_TODOS` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoices/upsert | webhook | POST /invoices/upsert · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Is update? | if | decisión | corta |
| 3 | Update rows in a table | postgres | update en `invoices` | corta |
| 4 | Insert Invoice | postgres | SQL (escribe): `INSERT INTO public.invoices (order_id, total, status, created_at, currency, is_sales, invoice_ref, user_id, type, parent_id, due_date, notes, is_historical, doc` | corta |
| 5 | Delete Old Items | postgres | SQL (escribe): `DELETE FROM public.invoice_items WHERE invoice_id = $1` | corta |
| 6 | Set Invoice Items1 | set |  | corta |
| 7 | Set Invoice Items | set |  | corta |
| 8 | Split Out Invoice Items1 | splitOut |  | corta |
| 9 | Split Out Invoice Items | splitOut |  | corta |
| 10 | Loop Over Invoice Items1 | splitInBatches |  | corta |
| 11 | Loop Over Invoice Items | splitInBatches |  | corta |
| 12 | Recalculate Invoice Total2 | postgres | SQL: `UPDATE public.invoices i SET total = sub.net,` | corta |
| 13 | Insert Invoice Item | postgres | SQL: `` | corta |
| 14 | Recalculate Invoice Total3 | postgres | SQL: `UPDATE public.invoices i SET total = sub.net,` | corta |
| 15 | Id exists?1 | if | decisión | corta |
| 16 | Format Invoice Upsert Output | code | JS 148 chars | corta |
| 17 | Format Invoice Upsert Output1 | code | JS 162 chars | corta |
| 18 | Upsert Invoice Item | postgres | update en `invoice_items` | corta |
| 19 | Insert Invoice-items1 | postgres | SQL: `` | corta |

### POST `/invoices/items/delete`

Complejidad **M** · SQL 3 lee / 1 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoices/items/delete | webhook | POST /invoices/items/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select invoice item | postgres | select en `invoice_items` | corta |
| 3 | Select Invoice draft1 | postgres | select en `invoices` | corta |
| 4 | Can edit invoice?1 | if | decisión | corta |
| 5 | Delete invoice item | postgres | deleteTable en `invoice_items` | corta |
| 6 | Error: Cannot delete invoice | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Recalculate Invoice Total1 | postgres | SQL: `UPDATE public.invoices i SET total = sub.net,` | corta |
| 8 | Delete invoice response | code | JS 20 chars | corta |
| 9 | OK: Invoice item deleted | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/invoices/items/upsert`

Complejidad **M** · SQL 3 lee / 1 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoices/items/upsert | webhook | POST /invoices/items/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select Invoice draft | postgres | select en `invoices` | corta |
| 3 | Can edit invoice? | if | decisión | corta |
| 4 | Id exists? | if | decisión | corta |
| 5 | Error: Cannot edit invoice | respondToWebhook | responde json · HTTP 400 | corta |
| 6 | Update invoice item | postgres | update en `invoice_items` | corta |
| 7 | Insert invoice item | postgres | SQL: `` | corta |
| 8 | Recalculate Invoice Total | postgres | SQL: `UPDATE public.invoices i SET total = sub.net,` | corta |
| 9 | Update invoice item Response | code | JS 20 chars | corta |
| 10 | OK: Invoice item updated | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/invoices/confirm`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoices/confirm | webhook | POST /invoices/confirm · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select Invoice draft2 | postgres | select en `invoices` | corta |
| 3 | Can edit invoice?2 | if | decisión | corta |
| 4 | Confirm invoice | postgres | update en `invoices` | corta |
| 5 | Error: Cannot confirm invoice | respondToWebhook | responde json · HTTP 400 | corta |
| 6 | OK: Invoice confirmed | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/user_credit`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user_credit | webhook | GET /user_credit · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select credit by user | postgres | SQL: `SELECT 'payment' AS type,` | corta |

### GET `/invoice_allocations`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET invoice_allocations | webhook | GET /invoice_allocations · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select allocations | postgres | SQL: `SELECT ia.id AS allocation_id,` | corta |
| 3 | Code | code | JS 20 chars | corta |

### GET `/payment_allocations`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET payment_allocations | webhook | GET /payment_allocations · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select allocations1 | postgres | SQL: `SELECT pa.id AS allocation_id,` | corta |
| 3 | Code1 | code | JS 20 chars | corta |

### GET `/quote_appointments`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote_appointments | webhook | GET /quote_appointments · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select QUOTES appointments | postgres | SQL: `select * from public.appointments a where a.quote_id = $1` | corta |
| 3 | Code12 | code | JS 20 chars | corta |

### GET `/quote_clinic_sessions`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quote_clinic_sessions | webhook | GET /quote_clinic_sessions · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select QUOTES clinic sessions | postgres | SQL: `select a.*, u.name as paciente_nombre, p.name as doctor_nombre from public.sesiones_clinicas a left join public.users u on u.id = a.paciente_id` | corta |
| 3 | Code13 | code | JS 20 chars | corta |

### GET `/quotes/get`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | quotes/get | webhook | GET /quotes/get · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Select quote by id | postgres | SQL: `SELECT * FROM public.quotes WHERE id = $1 LIMIT 1;` | **sigue** |

### POST `/payments/edit`

Complejidad **M** · SQL 4 lee / 2 escribe · 0 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | payments/edit | webhook | POST /payments/edit · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get payment | postgres | SQL: `SELECT p.*, pm.code AS payment_method_code FROM public.payments p` | corta |
| 3 | Payment exists? | if | decisión | corta |
| 4 | Get new payment method | postgres | SQL: `SELECT * FROM public.payment_methods WHERE id = $1 LIMIT 1;` | corta |
| 5 | Error: 404 | respondToWebhook | responde json · HTTP 404 | corta |
| 6 | If | if | decisión | corta |
| 7 | Get active cash session | executeWorkflow | subflujo → **Is Cash session active workflow** | corta |
| 8 | Error: 4042 | respondToWebhook | responde json · HTTP 404 | corta |
| 9 | Check if cash session is equals to payment cash session | if | decisión | corta |
| 10 | Remove cash movement | postgres | SQL (escribe): `DELETE FROM public.cash_movements WHERE payment_id = $1;` | corta |
| 11 | Error: 400 | respondToWebhook | responde json · HTTP 400 | corta |
| 12 | Pago no es histórico? | if | decisión | corta |
| 13 | Get payment description | postgres | SQL: `SELECT i.doc_no AS invoice_doc_no, o.doc_no AS order_doc_no FROM public.invoices i` | corta |
| 14 | Update payment method | postgres | SQL (escribe): `UPDATE public.payments SET payment_method_id = $1` | corta |
| 15 | Registrar Movimiento Caja | postgres | SQL: `` | corta |
| 16 | OK: 200 | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/appointments/link_invoice`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /appointments/link_invoice | webhook | POST /appointments/link_invoice · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Link Invoice to Appointment | postgres | update en `appointments` | corta |
| 3 | Format Appointment Output | code | JS 67 chars | corta |

### POST `/sesiones_clinicas/link_invoice`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /sesiones_clinicas/link_invoice | webhook | POST /sesiones_clinicas/link_invoice · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Link Invoice to Sesion Clinica | postgres | update en `sesiones_clinicas` | corta |
| 3 | Format Sesion Clinica Output | code | JS 67 chars | corta |

### POST `/sesiones/link_invoice`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /sesiones/link_invoice | webhook | POST /sesiones/link_invoice · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Link Invoice to Sesion Odontograma | postgres | update en `sesiones` | corta |
| 3 | Format Sesion Odontograma Output | code | JS 67 chars | corta |

### POST `/invoice/undo`

Complejidad **L** · SQL 0 lee / 7 escribe · 0 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /invoice/undo | webhook | POST /invoice/undo · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete payment allocations | postgres | SQL (escribe): `DELETE FROM public.payment_allocations WHERE invoice_id = $1;` | corta |
| 3 | Delete invoice allocations | postgres | SQL (escribe): `DELETE FROM public.invoice_allocations WHERE target_id = $1;` | corta |
| 4 | Delete credit notes | postgres | SQL (escribe): `WITH child_invoices AS ( SELECT id FROM public.invoices` | corta |
| 5 | Delete payments | postgres | SQL (escribe): `WITH target_payments AS ( SELECT id FROM public.payments` | corta |
| 6 | Delete invoice with items | postgres | SQL (escribe): `WITH deleted_items AS ( DELETE FROM public.invoice_items` | corta |
| 7 | If1 | if | decisión | corta |
| 8 | Delete order with items | postgres | SQL (escribe): `WITH deleted_items AS ( DELETE FROM public.order_items` | corta |
| 9 | OK | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
| 10 | Update Quote | postgres | SQL (escribe): `UPDATE public.quotes SET status = 'draft', billing_status = 'not invoiced', payment_status = 'not_paid'` | corta |

### POST `/quote/undo`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /quote/undo | webhook | POST /quote/undo · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete quote with items | postgres | SQL (escribe): `WITH deletable_orders AS ( SELECT o.id` | corta |
| 3 | OK | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/payment/undo`

Complejidad **M** · SQL 0 lee / 3 escribe · 0 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payment/undo | webhook | POST /payment/undo · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Switch | switch | decisión | corta |
| 3 | Delete payment | postgres | SQL (escribe): `WITH deleted_movements AS ( DELETE FROM public.cash_movements` | corta |
| 4 | Delete credit note allocation | postgres | SQL (escribe): `DELETE FROM public.invoice_allocations WHERE id = $1` | corta |
| 5 | Delete payment allocation | postgres | SQL (escribe): `DELETE FROM public.payment_allocations WHERE id = $1` | corta |
| 6 | OK | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/credit_note/undo`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /credit_note/undo | webhook | POST /credit_note/undo · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete credit note with allocations | postgres | SQL (escribe): `WITH deleted_allocations AS ( DELETE FROM public.invoice_allocations` | corta |
| 3 | OK | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/invoice/items/edit-with-reallocation`

Complejidad **L** · SQL 6 lee / 3 escribe · 2 code · flags: `VARIAS_ESCRITURAS` `ULTIMO_NODO_PRIMERO` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoice/items/edit-with-reallocation | webhook | POST /invoice/items/edit-with-reallocation · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | Datos requeridos? | if | decisión | corta |
| 3 | Get Invoice | postgres | select en `invoices` | corta |
| 4 | Error: datos requeridos | set |  | corta |
| 5 | Factura existe? | if | decisión | corta |
| 6 | Update Invoice Item | postgres | update en `invoice_items` | corta |
| 7 | Error: factura no encontrada | set |  | corta |
| 8 | Recalculate Invoice Total4 | postgres | SQL: `UPDATE public.invoices i SET total = sub.net,` | corta |
| 9 | Get Payment Allocations | postgres | SQL: `SELECT id, payment_id AS origin_id, 'payment' AS origin_type, amount, allocated_currency, target_amount, exchange_rate, created_at` | corta |
| 10 | Get Invoice Allocations | postgres | SQL: `SELECT id, source_id AS origin_id, 'credit_note' AS origin_type, amount, allocated_currency, target_amount, exchange_rate, created_at` | corta |
| 11 | Delete Payment Allocations | postgres | SQL (escribe): `DELETE FROM public.payment_allocations WHERE invoice_id = $1;` | corta |
| 12 | Delete Invoice Allocations | postgres | SQL (escribe): `DELETE FROM public.invoice_allocations WHERE target_id = $1;` | corta |
| 13 | Merge & Reallocate FIFO | code | JS 2302 chars | corta |
| 14 | Loop Over Reinsert Items | splitInBatches |  | corta |
| 15 | Build Response | code | JS 649 chars | corta |
| 16 | Es pago? | if | decisión | corta |
| 17 | Insert Payment Allocation | postgres | SQL: `` | corta |
| 18 | Es nota de credito? | if | decisión | corta |
| 19 | Insert Invoice Allocation | postgres | SQL: `` | corta |

### POST `/payment/edit-with-reallocation`

Complejidad **L** · SQL 4 lee / 3 escribe · 4 code · flags: `VARIAS_ESCRITURAS` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | payment/edit-with-reallocation | webhook | POST /payment/edit-with-reallocation · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get payment1 | postgres | SQL: `SELECT p.*, pm.code AS payment_method_code FROM public.payments p` | corta |
| 3 | Pago existe? | if | decisión | corta |
| 4 | Detectar cambios | code | JS 760 chars | corta |
| 5 | Error:  | respondToWebhook | responde json · HTTP 404 | corta |
| 6 | Necesita validar caja? | if | decisión | corta |
| 7 | Get new payment method1 | postgres | SQL: `SELECT * FROM public.payment_methods WHERE id = $1 LIMIT 1;` | corta |
| 8 | Update Payment In Place | postgres | update en `payments` | corta |
| 9 | Metodo nuevo existe? | if | decisión | corta |
| 10 | Get Payment Allocations (Pago) | postgres | SQL: `SELECT id, invoice_id, amount, allocated_currency, target_amount, exchange_rate, created_at FROM public.payment_allocations` | corta |
| 11 | Get active cash session1 | executeWorkflow | subflujo → **Is Cash session active workflow** | corta |
| 12 | Error: 4043 | respondToWebhook | responde json · HTTP 404 | corta |
| 13 | Delete Payment Allocations (Pago) | postgres | SQL (escribe): `DELETE FROM public.payment_allocations WHERE payment_id = $1;` | corta |
| 14 | Evaluar sesion de caja | code | JS 573 chars | corta |
| 15 | Reallocate FIFO (Pago) | code | JS 1766 chars | corta |
| 16 | Sesion de caja OK? | if | decisión | corta |
| 17 | Loop Over Reinsert Items (Pago) | splitInBatches |  | corta |
| 18 | Update cash movement1 | postgres | SQL (escribe): `UPDATE public.cash_movements SET amount = $1, payment_method_id = $2, updated_by = $4` | corta |
| 19 | Error: 401 | respondToWebhook | responde json · HTTP 400 | corta |
| 20 | Build Response (Pago) | code | JS 402 chars | corta |
| 21 | Tiene factura? | if | decisión | corta |
| 22 | OK:  | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
| 23 | Insert Payment Allocation (Pago) | postgres | SQL: `` | corta |

### POST `/invoice/payment-state/set`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | invoice/payment-state/set | webhook | POST /invoice/payment-state/set · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Datos validos? | if | decisión | corta |
| 3 | Get Invoice1 | postgres | select en `invoices` | corta |
| 4 | Error: datos invalidos | set |  | corta |
| 5 | Factura existe?1 | if | decisión | corta |
| 6 | Set Payment State | postgres | SQL (escribe): `UPDATE public.invoices SET payment_state = $1` | corta |
| 7 | Error: factura no encontrada1 | set |  | corta |
| 8 | Success | set |  | corta |
