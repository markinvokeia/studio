<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Configuración y Catálogos

- **id n8n:** `yx0ejJa8OW10R8UV` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Configuración y Catálogos.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 39
- **actualizado en n8n:** 2026-05-04T18:53:43.809Z

## Entradas (11)

### GET `/payroll/settings`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/settings | webhook | GET /payroll/settings · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Fetch Settings | postgres | SQL: `SELECT setting_key, setting_value, description, updated_at FROM payroll_settings ORDER BY setting_key` | **sigue** |
| 3 | Build Settings Response | code | JS 196 chars | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Respond Settings | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/settings/update`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/settings/update | webhook | POST /payroll/settings/update · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Settings Update | code | JS 418 chars | corta |
| 3 | Update Setting | postgres | SQL: `UPDATE payroll_settings ps SET` | **sigue** |
| 4 | Respond Settings Update | respondToWebhook | responde json · HTTP 200 | corta |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/categories`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/categories | webhook | GET /payroll/categories · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Fetch Categories | postgres | SQL: `SELECT * FROM payroll_categories ORDER BY nombre` | **sigue** |
| 3 | Respond Categories | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/categories/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/categories/upsert | webhook | POST /payroll/categories/upsert · auth=none · respuesta=responseNode | corta |
| 2 | Parse Category | code | JS 413 chars | corta |
| 3 | Upsert Category | postgres | SQL (escribe): `INSERT INTO payroll_categories (id, codigo, nombre, subgrupo, descripcion, salario_minimo_uyu, vigente_desde, vigente_hasta) VALUES (COALESCE(NULLIF($1,'')::uui` | **sigue** |
| 4 | Respond Category Upsert | respondToWebhook | responde json · HTTP 200 | corta |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/calendar`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/calendar | webhook | GET /payroll/calendar · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Fetch Calendar | postgres | SQL: `SELECT * FROM payroll_work_calendar WHERE ($1::integer IS NULL OR EXTRACT(YEAR FROM fecha) = $1) ORDER BY fecha` | **sigue** |
| 3 | Respond Calendar | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/calendar/upsert-event`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/calendar/upsert-event | webhook | POST /payroll/calendar/upsert-event · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Calendar Event | code | JS 330 chars | corta |
| 3 | Upsert Calendar Event | postgres | SQL (escribe): `INSERT INTO payroll_work_calendar (id, event_date, event_type, description, clinic_id, created_by) VALUES (COALESCE(NULLIF($1,'')::uuid, gen_random_uuid()), $2:` | **sigue** |
| 4 | Respond Calendar Upsert | respondToWebhook | responde json · HTTP 200 | corta |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/calendar/delete-event`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/calendar/delete-event | webhook | POST /payroll/calendar/delete-event · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete Calendar Event | postgres | SQL (escribe): `DELETE FROM payroll_work_calendar WHERE id = $1::uuid RETURNING id` | **sigue** |
| 3 | Respond Calendar Delete | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/categories/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/categories/delete | webhook | POST /payroll/categories/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete Category | postgres | SQL (escribe): `DELETE from payroll_categories WHERE id = $1::uuid RETURNING id, nombre` | **sigue** |
| 3 | Respond Category Delete | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/concepts`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/concepts | webhook | GET /payroll/concepts · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Fetch Concepts | postgres | SQL: `SELECT * FROM payroll_concepts WHERE ($1::boolean IS NULL OR activo = $1::boolean) ORDER BY codigo` | **sigue** |
| 3 | Respond Concepts List | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/concepts/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/concepts/upsert | webhook | POST /payroll/concepts/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Concept | code | JS 309 chars | corta |
| 3 | Upsert Concept | postgres | SQL (escribe): `INSERT INTO payroll_concepts (id, codigo, nombre, tipo, grava_bps, grava_irpf, activo) VALUES (COALESCE($1, gen_random_uuid()), $2, $3, $4::payroll_concept_tipo` | **sigue** |
| 4 | Respond Concept Upsert1 | respondToWebhook | responde json · HTTP 200 | corta |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/concepts/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/concepts/delete | webhook | POST /payroll/concepts/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete Concept | postgres | SQL (escribe): `UPDATE payroll_concepts SET activo = false WHERE id = $1::uuid RETURNING id, nombre` | **sigue** |
| 3 | Respond Concept Delete | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
