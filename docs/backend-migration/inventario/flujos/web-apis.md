<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Web APIs

- **id n8n:** `5oE5L0EK5LtSQl4H` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Web APIs.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 179
- **actualizado en n8n:** 2026-09-29T17:13:10.298Z

## Notas del flujo

> ## Roles

> ## Permissions

> ## System

> ## Dashboard

> ## Business Setup

> ## Clinic Catalog

> ## CRUD PADECIMIENTOS

> ## CRUD MEDICAMENTOS

> ## CRUD CONDICIONES DENTALES

> ## CRUD SUPERFICIES DENTALES

> ## CRUD ROLES

> ## CRUD PERMISSIONS

> ## CRUD ROLE_PERMISSIONS

> ## CRUD USER_PERMISSIONS

> ## CRUD SYSTEM CONFIGURATION

## Entradas (50)

### GET `/roles`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook1 | webhook | GET /roles · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select ROLES | postgres | select en `roles` | corta |

### GET `/permissions`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook2 | webhook | GET /permissions · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select PERMISSIONS | postgres | select en `permissions` | corta |

### GET `/exceptions`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook7 | webhook | GET /exceptions · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select EXCEPTIONS | postgres | select en `clinic_exceptions` | corta |
| 3 | Code7 | code | JS 20 chars | corta |

### GET `/orders`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook16 | webhook | GET /orders · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select ALL ORDERS | postgres | select en `orders` | corta |
| 3 | Code16 | code | JS 20 chars | corta |

### GET `/role_permissions`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook19 | webhook | GET /role_permissions · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Permissions of Role | postgres | SQL: `SELECT rp.*, p.* FROM role_permissions rp` | corta |

### GET `/permission_users`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook20 | webhook | GET /permission_users · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select  users of permission | postgres | SQL: `SELECT DISTINCT u.*` | corta |

### GET `/audit_logs`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook21 | webhook | GET /audit_logs · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Prepare Audit Filters | code | JS 1147 chars | corta |
| 3 | Select Audit_log | postgres | SQL: `SELECT t.*,` | corta |
| 4 | Code1 | code | JS 576 chars | corta |

### GET `/audit_logs/entities`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook - Audit Log Entities | webhook | GET /audit_logs/entities · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Audit_log Entities | postgres | SQL: `SELECT DISTINCT table_name FROM audit_log ORDER BY table_name;` | corta |

### GET `/audit_logs/entity_history`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook - Audit Log Entity History | webhook | GET /audit_logs/entity_history · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Audit_log Entity History | postgres | SQL: `SELECT t.*,` | corta |
| 3 | Code - Audit Log Entity History | code | JS 576 chars | corta |

### GET `/access_logs`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook22 | webhook | GET /access_logs · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Access_logs | postgres | SQL: `SELECT *,` | corta |
| 3 | Code2 | code | JS 576 chars | corta |

### GET `/error_logs`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook23 | webhook | GET /error_logs · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Error_logs | postgres | SQL: `SELECT *,` | corta |
| 3 | Code12 | code | JS 576 chars | corta |

### GET `/dashboard_summary`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook24 | webhook | GET /dashboard_summary · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select dashboard_data | postgres | SQL: `WITH params AS ( SELECT` | corta |

### GET `/messages_logs`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook25 | webhook | GET /messages_logs · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Messages_Logs | postgres | SQL: `SELECT *,` | corta |
| 3 | Code13 | code | JS 576 chars | corta |

### GET `/dashboard_sales_summary`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook27 | webhook | GET /dashboard_sales_summary · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select sales_summary | postgres | SQL: `WITH params AS ( SELECT '{{ $json.query.target_date}}'::DATE AS target_date` | corta |

### GET `/dashboard_sales_by_service`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook28 | webhook | GET /dashboard_sales_by_service · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select sales_by_service | postgres | SQL: `WITH params AS ( SELECT` | corta |

### GET `/dashboard_invoice_status`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook29 | webhook | GET /dashboard_invoice_status · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Invoice_Status | postgres | SQL: `WITH params AS ( SELECT 30 AS overdue_days_threshold -- An invoice is considered overdue after 30 days.` | corta |

### GET `/dashboard_new_vs_recurring_patients`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook30 | webhook | GET /dashboard_new_vs_recurring_patients · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | New vs Recurring Patients | postgres | SQL: `WITH params AS ( SELECT` | corta |

### GET `/catalogo_padecimientos`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook32 | webhook | GET /catalogo_padecimientos · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select catalogo_padecimientos | postgres | select en `catalogo_padecimientos` | corta |
| 3 | Code18 | code | JS 175 chars | corta |

### GET `/catalogo_medicamentos`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook33 | webhook | GET /catalogo_medicamentos · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select catalogo_medicamentos | postgres | SQL: `WITH resultados AS ( SELECT id, nombre_generico, nombre_comercial` | corta |
| 3 | Code19 | code | JS 489 chars | corta |

### GET `/catalogo_condiciones_dentales`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook34 | webhook | GET /catalogo_condiciones_dentales · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select catalogo_condiciones_dentales | postgres | select en `catalogo_condiciones_dentales` | corta |
| 3 | Code20 | code | JS 175 chars | corta |

### GET `/catalogo_superficies_dentales`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook35 | webhook | GET /catalogo_superficies_dentales · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select catalogo_superficies_dentales | postgres | select en `catalogo_superficies_dentales` | corta |
| 3 | Code21 | code | JS 175 chars | corta |

### POST `/padecimientos/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | padecimientos/upsert | webhook | POST /padecimientos/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If10 | if | decisión | corta |
| 3 | Update rows in a table7 | postgres | update en `catalogo_padecimientos` | **sigue** |
| 4 | Insert rows in a table8 | postgres | SQL: `` | **sigue** |
| 5 | Success20 | set |  | corta |
| 6 | Error27 | set |  | corta |

### DELETE `/padecimientos/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | padecimientos/delete | webhook | DELETE /padecimientos/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table1 | postgres | deleteTable en `catalogo_padecimientos` | **sigue** |
| 3 | Success22 | set |  | corta |
| 4 | Error30 | set |  | corta |

### POST `/catalogo_medicamentos/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | catalogo_medicamentos/upsert | webhook | POST /catalogo_medicamentos/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If11 | if | decisión | corta |
| 3 | Update rows in a table8 | postgres | update en `catalogo_medicamentos` | **sigue** |
| 4 | Insert rows in a table9 | postgres | SQL: `` | **sigue** |
| 5 | Success23 | set |  | corta |
| 6 | Error31 | set |  | corta |

### DELETE `/catalogo_medicamentos/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | catalogo_medicamentos/delete | webhook | DELETE /catalogo_medicamentos/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table2 | postgres | deleteTable en `catalogo_medicamentos` | **sigue** |
| 3 | Success24 | set |  | corta |
| 4 | Error32 | set |  | corta |

### POST `/condicionesdentales/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | condicionesdentales/upsert | webhook | POST /condicionesdentales/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If12 | if | decisión | corta |
| 3 | Update rows in a table9 | postgres | update en `catalogo_condiciones_dentales` | **sigue** |
| 4 | Insert rows in a table10 | postgres | SQL: `` | **sigue** |
| 5 | Success25 | set |  | corta |
| 6 | Error33 | set |  | corta |

### DELETE `/condicionesdentales/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | condicionesdentales/delete | webhook | DELETE /condicionesdentales/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table3 | postgres | deleteTable en `catalogo_condiciones_dentales` | **sigue** |
| 3 | Success26 | set |  | corta |
| 4 | Error34 | set |  | corta |

### DELETE `/superficiesdentales/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | superficiesdentales/delete | webhook | DELETE /superficiesdentales/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table4 | postgres | deleteTable en `catalogo_superficies_dentales` | **sigue** |
| 3 | Success28 | set |  | corta |
| 4 | Error36 | set |  | corta |

### POST `/superficiesdentales/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | superficiesdentales/upsert | webhook | POST /superficiesdentales/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If13 | if | decisión | corta |
| 3 | Update rows in a table10 | postgres | update en `catalogo_superficies_dentales` | **sigue** |
| 4 | Insert rows in a table11 | postgres | SQL: `` | **sigue** |
| 5 | Success27 | set |  | corta |
| 6 | Error35 | set |  | corta |

### POST `/clinic/update`

Complejidad **M** · SQL 1 lee / 2 escribe · 0 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | clinic/update | webhook | POST /clinic/update · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | If | if | decisión | corta |
| 3 | Execute a SQL query | postgres | SQL: `SELECT * FROM public.clinic` | **sigue** |
| 4 | Update Clinic Info | postgres | upsert en `clinic` | **sigue** |
| 5 | If1 | if | decisión | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 7 | Ok | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 8 | Delete a file | googleDrive | Google Drive deleteFile | **sigue** |
| 9 | Edit Fields | set |  | corta |
| 10 | Upload file | googleDrive | Google Drive | **sigue** |
| 11 | Update Clinic Info1 | postgres | upsert en `clinic` | **sigue** |

### POST `/roles/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | roles/upsert | webhook | POST /roles/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If17 | if | decisión | corta |
| 3 | Insert rows in a table15 | postgres | SQL: `` | **sigue** |
| 4 | Update rows in a table14 | postgres | update en `roles` | **sigue** |
| 5 | Success38 | set |  | corta |
| 6 | Error45 | set |  | corta |

### DELETE `/roles/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | roles/delete | webhook | DELETE /roles/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table10 | postgres | deleteTable en `roles` | **sigue** |
| 3 | Success38 | set |  | corta |
| 4 | Error45 | set |  | corta |

### POST `/permisos/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | permisos/upsert | webhook | POST /permisos/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If18 | if | decisión | corta |
| 3 | Insert rows in a table16 | postgres | SQL: `` | **sigue** |
| 4 | Update rows in a table15 | postgres | update en `permissions` | **sigue** |
| 5 | Success39 | set |  | corta |
| 6 | Error46 | set |  | corta |

### DELETE `/permisos/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | permisos/delete | webhook | DELETE /permisos/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table11 | postgres | deleteTable en `permissions` | **sigue** |
| 3 | Success39 | set |  | corta |
| 4 | Error46 | set |  | corta |

### POST `/role_permisos/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | role_permisos/upsert | webhook | POST /role_permisos/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Insert or update rows in a table3 | postgres | upsert en `role_permissions` | **sigue** |
| 3 | Success40 | set |  | corta |
| 4 | Error47 | set |  | corta |

### DELETE `/role_permisos/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | role_permisos/delete | webhook | DELETE /role_permisos/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table12 | postgres | deleteTable en `role_permissions` | **sigue** |
| 3 | Success40 | set |  | corta |
| 4 | Error47 | set |  | corta |

### DELETE `/role_users/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | role_users/delete | webhook | DELETE /role_users/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table13 | postgres | deleteTable en `user_roles` | **sigue** |
| 3 | Success41 | set |  | corta |
| 4 | Error48 | set |  | corta |

### POST `/role_users/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | role_users/upsert | webhook | POST /role_users/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | Insert or update rows in a table4 | postgres | upsert en `user_roles` | **sigue** |
| 3 | Success41 | set |  | corta |
| 4 | Error48 | set |  | corta |

### GET `/role_users`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | role_users | webhook | GET /role_users · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select Users of Role | postgres | SQL: `SELECT ur.*, u.* FROM user_roles ur` | corta |

### GET `/configs`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | configs | webhook | GET /configs · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select  users of permission1 | postgres | select en `system_configurations` | corta |

### DELETE `/configs/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | configs/delete | webhook | DELETE /configs/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table14 | postgres | deleteTable en `system_configurations` | **sigue** |
| 3 | Success42 | set |  | corta |
| 4 | Error49 | set |  | corta |

### POST `/configs/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | configs/upsert | webhook | POST /configs/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If19 | if | decisión | corta |
| 3 | Insert rows in a table17 | postgres | SQL: `` | **sigue** |
| 4 | Update rows in a table16 | postgres | update en `system_configurations` | **sigue** |
| 5 | Success42 | set |  | corta |
| 6 | Error49 | set |  | corta |

### GET `/clinic/logo`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SIN_AUTH` `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /clinic/logo | webhook | GET /clinic/logo · auth=none · respuesta=responseNode | corta |
| 2 | Select Clinic Icon | postgres | SQL: `SELECT c.logo_filename, c.logo_mimetype, c.drive_file_id FROM clinic c;` | corta |
| 3 | Download file | googleDrive | Google Drive download | corta |
| 4 | OK | respondToWebhook | responde binary · HTTP 200 | corta |

### POST `/role_permissions/bulk_assign`

Complejidad **M** · SQL 0 lee / 2 escribe · 1 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /role_permissions/bulk_assign | webhook | POST /role_permissions/bulk_assign · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete old permissions | postgres | SQL (escribe): `DELETE FROM public.role_permissions WHERE role_id = $1;` | corta |
| 3 | Code in JavaScript | code | JS 291 chars | corta |
| 4 | Insert or update rows in a table | postgres | upsert en `role_permissions` | **sigue** |
| 5 | Success40 | set |  | corta |
| 6 | Error47 | set |  | corta |

### GET `/calendars`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendars | webhook | GET /calendars · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select CALENDARS | postgres | select en `calendar_sources` | corta |
| 3 | Code14 | code | JS 175 chars | corta |

### GET `/calendars_noauth`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SIN_AUTH` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | calendars_noauth | webhook | GET /calendars_noauth · auth=none · respuesta=lastNode/allEntries | corta |
| 2 | Select CALENDARS | postgres | select en `calendar_sources` | corta |
| 3 | Code14 | code | JS 175 chars | corta |

### GET `/clinic`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /clinic AUTH | webhook | GET /clinic · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select CLINIC | postgres | SQL: `SELECT * FROM public.clinic LIMIT 1;` | corta |
| 3 | Ok | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/public/clinic`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /public/clinic | webhook | GET /public/clinic · auth=none · respuesta=responseNode | corta |
| 2 | Select CLINIC | postgres | SQL: `SELECT * FROM public.clinic LIMIT 1;` | corta |
| 3 | Ok | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/schedules`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET Schedules | webhook | GET /schedules · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select SCHEDULES | postgres | select en `clinic_schedules` | corta |
| 3 | Code6 | code | JS 20 chars | corta |

### GET `/schedules_noauth`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SIN_AUTH` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET Schedules1 | webhook | GET /schedules_noauth · auth=none · respuesta=lastNode/allEntries | corta |
| 2 | Select SCHEDULES | postgres | select en `clinic_schedules` | corta |
| 3 | Code6 | code | JS 20 chars | corta |
