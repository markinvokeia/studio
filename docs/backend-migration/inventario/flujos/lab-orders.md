<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Lab Orders

- **id n8n:** `JWeklVm7DpRORBAQ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Lab Orders.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 49
- **actualizado en n8n:** 2026-11-17T18:46:39.512Z

## Entradas (11)

### POST `/lab-orders/search`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /lab-orders/search | webhook | POST /lab-orders/search · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Search lab orders | postgres | SQL: `SELECT * FROM public.lab_orders_search($1::jsonb);` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Map error | code | JS 846 chars | corta |
| 5 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/lab-orders/board`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /lab-orders/board | webhook | POST /lab-orders/board · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Lab orders board | postgres | SQL: `SELECT * FROM public.lab_orders_board($1::jsonb);` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Map error | code | JS 846 chars | corta |
| 5 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/lab-orders/detail`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /lab-orders/detail | webhook | GET /lab-orders/detail · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get lab order detail | postgres | SQL: `SELECT public.lab_order_detail($1::integer) AS detail;` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Map error | code | JS 846 chars | corta |
| 5 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/lab-orders/save`

Complejidad **M** · SQL 2 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /lab-orders/save | webhook | POST /lab-orders/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Save lab order | postgres | SQL: `SELECT * FROM public.lab_order_save($1::jsonb, NULLIF($2, '')::uuid);` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Push lab_order_changed (saved) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 5 | Created? | if | decisión | corta |
| 6 | Map error | code | JS 846 chars | corta |
| 7 | Enter alerts (created) | postgres | SQL: `SELECT p AS payload FROM public.lab_stage_alert_on_enter($1::integer, $2) p;` | **sigue** |
| 8 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 9 | Notify staff | executeWorkflow | subflujo → **Alert Staff Notify** (sin esperar) | **sigue** |

### POST `/lab-orders/change-stage`

Complejidad **M** · SQL 3 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /lab-orders/change-stage | webhook | POST /lab-orders/change-stage · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Change lab order stage | postgres | SQL: `SELECT * FROM public.lab_order_change_stage(NULLIF($1::text, '')::integer, NULLIF($2::text, '')::integer, NULLIF($3, '')::uuid, NULLIF($4::text, '')::integer, N` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Push lab_order_changed (stage_changed) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 5 | Enter alerts (moved) | postgres | SQL: `SELECT p AS payload FROM public.lab_stage_alert_on_enter($1::integer, $2) p;` | **sigue** |
| 6 | Ready alert (moved) | postgres | SQL: `SELECT a AS alert FROM public.lab_order_ready_alert($1::integer) a;` | **sigue** |
| 7 | Map error | code | JS 846 chars | corta |
| 8 | Notify staff | executeWorkflow | subflujo → **Alert Staff Notify** (sin esperar) | **sigue** |
| 9 | Send ready email? | if | decisión | corta |
| 10 | Send ready WhatsApp? | if | decisión | corta |
| 11 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 12 | Send ready email | executeWorkflow | subflujo → **Alert Email Auto-Send** | **sigue** |
| 13 | Send ready WhatsApp | executeWorkflow | subflujo → **Alert WhatsApp Auto-Send** | **sigue** |

### POST `/lab-orders/delete`

Complejidad **M** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /lab-orders/delete | webhook | POST /lab-orders/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete lab order | postgres | SQL (escribe): `WITH d AS ( UPDATE public.lab_orders` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Push lab_order_changed (deleted) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 5 | Map error | code | JS 846 chars | corta |
| 6 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/lab-orders/laboratories`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /lab-orders/laboratories | webhook | GET /lab-orders/laboratories · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Search laboratories | postgres | SQL: `SELECT * FROM public.lab_laboratories_search($1::jsonb);` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Map error | code | JS 846 chars | corta |
| 5 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/lab-orders/lab-categories`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /lab-orders/lab-categories | webhook | GET /lab-orders/lab-categories · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | List lab categories | postgres | SQL: `SELECT * FROM public.lab_categories_list();` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Map error | code | JS 846 chars | corta |
| 5 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/lab-orders/attachments/upload`

Complejidad **M** · SQL 2 lee / 0 escribe · 3 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /lab-orders/attachments/upload | webhook | POST /lab-orders/attachments/upload · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Upload: order exists? | postgres | SQL: `SELECT EXISTS (SELECT 1 FROM public.lab_orders o WHERE o.id = NULLIF($1::text, '')::integer AND NOT o.is_deleted) AS ok;` | **sigue** |
| 3 | Split attachment files | code | JS 1677 chars | **sigue** |
| 4 | Map error | code | JS 846 chars | corta |
| 5 | Upload attachment | executeWorkflow | subflujo → **Attachements CRUD** | **sigue** |
| 6 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 7 | Check upload | code | JS 368 chars | **sigue** |
| 8 | List attachments (upload) | postgres | SQL: `SELECT COALESCE(public.lab_order_detail($1::integer) -> 'attachments', '[]'::jsonb) AS attachments, $1::integer AS order_id;` | **sigue** |
| 9 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 10 | Push lab_order_changed (attachments) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |

### POST `/lab-orders/attachments/delete`

Complejidad **M** · SQL 2 lee / 0 escribe · 3 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /lab-orders/attachments/delete | webhook | POST /lab-orders/attachments/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete: attachment of order? | postgres | SQL: `SELECT EXISTS ( SELECT 1 FROM public.attachments a` | **sigue** |
| 3 | Guard delete | code | JS 233 chars | **sigue** |
| 4 | Map error | code | JS 846 chars | corta |
| 5 | Delete attachment file | executeWorkflow | subflujo → **Attachements CRUD** | **sigue** |
| 6 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 7 | Check delete | code | JS 265 chars | **sigue** |
| 8 | List attachments (delete) | postgres | SQL: `SELECT COALESCE(public.lab_order_detail($1::integer) -> 'attachments', '[]'::jsonb) AS attachments, $1::integer AS order_id;` | **sigue** |
| 9 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 10 | Push lab_order_changed (attachments) | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |

### GET `/lab-orders/attachment`

Complejidad **M** · SQL 1 lee / 0 escribe · 2 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /lab-orders/attachment | webhook | GET /lab-orders/attachment · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get attachment row | postgres | SQL: `SELECT a.id, a.file_name, a.mime_type, a.drive_file_id FROM (SELECT 1) one` | **sigue** |
| 3 | Guard download | code | JS 92 chars | **sigue** |
| 4 | Map error | code | JS 846 chars | corta |
| 5 | Download attachment | googleDrive | Google Drive download | **sigue** |
| 6 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 7 | Attachment file | respondToWebhook | responde binary · HTTP 200 | corta |
