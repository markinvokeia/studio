<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Contratos Honorarios

- **id n8n:** `QCGSI3uWAJ5zII3y` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Contratos Honorarios.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 14
- **actualizado en n8n:** 2026-06-18T20:49:52.421Z

## Entradas (4)

### GET `/payroll/contracts`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/contracts | webhook | GET /payroll/contracts · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | List Contracts | postgres | SQL: `SELECT dc.*, u.name AS employee_name, u.email AS employee_email FROM payroll_contracts dc` | **sigue** |
| 3 | Respond Contract List | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/contracts/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/contracts/upsert | webhook | POST /payroll/contracts/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Contract | code | JS 1235 chars | corta |
| 3 | Upsert Contract | postgres | SQL (escribe): `INSERT INTO payroll_contracts (id, user_id, clinic_id, contract_type, calculation_type,` | **sigue** |
| 4 | Respond Contract Upsert | respondToWebhook | responde json · HTTP 200 | corta |
| 5 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/contracts/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/contracts/delete | webhook | POST /payroll/contracts/delete · auth=none · respuesta=responseNode | corta |
| 2 | Delete Contract | postgres | SQL (escribe): `UPDATE doctor_contracts SET is_active = false, valid_until = COALESCE(valid_until, CURRENT_DATE) WHERE id = $1::uuid RETURNING id` | **sigue** |
| 3 | Respond Contract Delete | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/contracts/by-doctor`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/contracts/by-doctor1 | webhook | GET /payroll/contracts/by-doctor · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | List Contracts By Doctor | postgres | SQL: `SELECT dc.*, u.name AS user_name FROM payroll_contracts dc` | **sigue** |
| 3 | Respond Contracts By Doctor1 | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
