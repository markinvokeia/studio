<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Entradas, Sesiones y Ajustes

- **id n8n:** `g9RYa8M44pnIoKMP` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Entradas, Sesiones y Ajustes.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 33
- **actualizado en n8n:** 2026-06-18T19:53:03.599Z

## Entradas (9)

### GET `/payroll/entries/by-period`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/entries/by-period | webhook | GET /payroll/entries/by-period · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Entries By Period | postgres | SQL: `SELECT pe.*, u.name AS doctor_name, dc.contract_type, dc.calculation_type, COALESCE((` | **sigue** |
| 3 | Respond Entries By Period | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/entries/detail`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/entries/detail | webhook | GET /payroll/entries/detail · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Entry Detail | postgres | SQL: `SELECT pe.*, u.name AS doctor_name, dc.contract_type, dc.calculation_type, dc.percentage_rate, pp.period_year, pp.period_month,` | **sigue** |
| 3 | Respond Entry Detail | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/entries/update`

Complejidad **S** · SQL 1 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/entries/update | webhook | POST /payroll/entries/update · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Entry Update | code | JS 1124 chars | corta |
| 3 | Exec Entry Update | postgres | SQL (escribe): `UPDATE payroll_entries SET notes  = COALESCE(NULLIF($2,''), notes),` | **sigue** |
| 4 | Recalculate Entry Update Totals | postgres | SQL: `WITH adj AS ( SELECT COALESCE(SUM(CASE WHEN adjustment_type='addition' THEN amount ELSE -amount END),0) AS s` | **sigue** |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 6 | Respond Entry Update | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/payroll/session-assignments`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/session-assignments | webhook | GET /payroll/session-assignments · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | List Session Assignments | postgres | SQL: `SELECT * FROM payroll_session_assignments WHERE payroll_entry_id = $1::uuid ORDER BY session_date DESC` | **sigue** |
| 3 | Respond Session List | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/session-assignments/toggle`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/session-assignments/toggle | webhook | POST /payroll/session-assignments/toggle · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Toggle Session Assignment | postgres | SQL (escribe): `UPDATE payroll_session_assignments SET is_included = NOT is_included WHERE id = $1::uuid RETURNING id, is_included` | **sigue** |
| 3 | Respond Session Toggle | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/adjustments/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/adjustments/upsert | webhook | POST /payroll/adjustments/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Adjustment | code | JS 406 chars | corta |
| 3 | Upsert Adjustment | postgres | SQL (escribe): `INSERT INTO payroll_manual_adjustments (id, payroll_entry_id, description, amount, adjustment_type, category, created_by) VALUES (COALESCE(NULLIF($1,'')::uuid, ` | **sigue** |
| 4 | Recalculate Entry After Adjustment | postgres | SQL: `WITH adj_total AS ( SELECT` | **sigue** |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 6 | Respond Adjustment Upsert | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/adjustments/delete`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/adjustments/delete | webhook | POST /payroll/adjustments/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete Adjustment | postgres | SQL (escribe): `DELETE FROM payroll_manual_adjustments WHERE id = $1::uuid RETURNING id, payroll_entry_id` | **sigue** |
| 3 | Recalculate Entry After Delete | postgres | SQL: `WITH adj_total AS ( SELECT payroll_entry_id,` | **sigue** |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Respond Adjustment Delete | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/payroll/entries/by-employee`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET payroll/entries/by-employee | webhook | GET /payroll/entries/by-employee · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get Entries By Employee | postgres | SQL: `SELECT pe.*, pp.period_year, pp.period_month, pp.status AS period_status FROM payroll_entries pe` | **sigue** |
| 3 | Respond Entries By Employee | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/adjustments/by-entry`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/adjustments/by-entry | webhook | GET /payroll/adjustments/by-entry · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Adjustments By Entry | postgres | SQL: `SELECT * FROM payroll_manual_adjustments pma WHERE (` | **sigue** |
| 3 | Respond Adjustments By Entry | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
