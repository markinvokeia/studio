<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Novedades

- **id n8n:** `NudW5VwW2Ez7pUvS` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Novedades.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 16
- **actualizado en n8n:** 2026-06-17T17:49:03.877Z

## Entradas (4)

### GET `/payroll/novedades/by-period`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/novedades/by-period | webhook | GET /payroll/novedades/by-period · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | List Novedades | postgres | SQL: `SELECT pn.*, --u.name 'test' AS employee_name` | **sigue** |
| 3 | Respond Novedades List | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/novedades/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/novedades/upsert | webhook | POST /payroll/novedades/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Novedad | code | JS 621 chars | corta |
| 3 | Upsert Novedad | postgres | SQL (escribe): `INSERT INTO payroll_novedades (id, period_id, employee_id, novedad_type, start_date, end_date, days_count, hours_count, amount_override, notes, created_by)` | **sigue** |
| 4 | Respond Novedad Upsert | respondToWebhook | responde json · HTTP 200 | corta |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/novedades/bulk-upsert`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/novedades/bulk-upsert | webhook | POST /payroll/novedades/bulk-upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Bulk Novedades | code | JS 812 chars | corta |
| 3 | Bulk Upsert Novedad | postgres | SQL (escribe): `INSERT INTO payroll_novedades (id, period_id, employee_id, novedad_type, start_date, end_date, days_count, hours_count, amount_override, notes, created_by)` | **sigue** |
| 4 | Aggregate Bulk Results | code | JS 106 chars | corta |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 6 | Respond Bulk Novedades | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/novedades/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/novedades/delete | webhook | POST /payroll/novedades/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete Novedad | postgres | SQL (escribe): `DELETE FROM payroll_novedades WHERE id = $1::uuid RETURNING id` | **sigue** |
| 3 | Respond Novedad Delete | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
