<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Licencias y Ausencias

- **id n8n:** `xOPebNpyscEoxRCL` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Licencias y Ausencias.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 17
- **actualizado en n8n:** 2026-06-17T12:41:15.584Z

## Entradas (5)

### GET `/payroll/ausencias/by-employee`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/ausencias/by-employee | webhook | GET /payroll/ausencias/by-employee · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Ausencias By Employee | postgres | SQL: `SELECT a.*, u.name AS employee_name, pe.user_id FROM payroll_ausencias a` | **sigue** |
| 3 | Respond Ausencias By Employee | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/ausencias/all`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/ausencias/all | webhook | GET /payroll/ausencias/all · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Ausencias All | postgres | SQL: `SELECT a.*, u.name AS employee_name, pe.user_id FROM payroll_ausencias a` | **sigue** |
| 3 | Respond Ausencias All | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/ausencias/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/ausencias/upsert | webhook | POST /payroll/ausencias/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Ausencia | code | JS 965 chars | corta |
| 3 | Upsert Ausencia | postgres | SQL (escribe): `INSERT INTO payroll_ausencias (id, employee_id, clinic_id, tipo, fecha_desde, fecha_hasta, dias,` | **sigue** |
| 4 | Respond Ausencia Upsert | respondToWebhook | responde json · HTTP 200 | corta |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/ausencias/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/ausencias/delete | webhook | POST /payroll/ausencias/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete Ausencia | postgres | SQL (escribe): `DELETE FROM payroll_ausencias WHERE id = $1::uuid RETURNING id` | **sigue** |
| 3 | Respond Ausencia Delete | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/vacation-balance`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/vacation-balance | webhook | GET /payroll/vacation-balance · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Vacation Balance | postgres | SQL: `WITH cfg AS ( SELECT COALESCE((SELECT setting_value::numeric FROM payroll_settings WHERE setting_key='vacation_days_per_year'), 20) AS base` | **sigue** |
| 3 | Respond Vacation Balance | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
