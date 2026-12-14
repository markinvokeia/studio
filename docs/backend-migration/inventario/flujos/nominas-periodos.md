<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Períodos

- **id n8n:** `wtqCQy8ogjvnv3cH` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Períodos.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 39
- **actualizado en n8n:** 2026-06-23T18:05:45.095Z

## Entradas (8)

### GET `/payroll/periods`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/periods | webhook | GET /payroll/periods · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | List Periods | postgres | SQL: `SELECT pp.*, COUNT(pe.id)::integer                AS entries_count,` | **sigue** |
| 3 | Respond Periods List | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/payroll/periods/detail`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/periods/detail | webhook | GET /payroll/periods/detail · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Period Detail | postgres | SQL: `SELECT pp.*, COUNT(pe.id)::integer                   AS entries_count,` | **sigue** |
| 3 | Respond Period Detail | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/periods/create`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/periods/create | webhook | POST /payroll/periods/create · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Period Create | code | JS 385 chars | **sigue** |
| 3 | Create Period | postgres | SQL (escribe): `INSERT INTO payroll_periods (clinic_id, period_year, period_month, status, notes, created_by) VALUES ($1::integer, $2::integer, $3::integer, 'draft', NULLIF($4,` | **sigue** |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Respond Period Create | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/periods/calculate`

Complejidad **L** · SQL 7 lee / 2 escribe · 3 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/periods/calculate | webhook | POST /payroll/periods/calculate · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Calculate Request | code | JS 275 chars | **sigue** |
| 3 | Fetch Period + Settings | postgres | SQL: `SELECT p.id AS period_id, p.period_year, p.period_month, p.clinic_id, p.status,` | **sigue** |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Fetch Active Contracts | postgres | SQL: `SELECT dc.*,` | **sigue** |
| 6 | Fetch Work Log | postgres | SQL: `SELECT e.user_id AS doctor_id, COALESCE(SUM(w.sesiones),0)::int           AS sessions_count,` | **sigue** |
| 7 | Fetch Period Absences | postgres | SQL: `SELECT pe.user_id AS user_id, COALESCE(SUM(` | **sigue** |
| 8 | Fetch Family Charges | postgres | SQL: `SELECT pe.user_id, bool_or(fc.tipo = 'conyuge') AS has_conyuge,` | **sigue** |
| 9 | Fetch Retentions | postgres | SQL: `SELECT pe.user_id, COALESCE(SUM(d.monto_mensual),0) AS irpf_deductions_monthly` | **sigue** |
| 10 | Calculate Payroll | code | JS 10898 chars | **sigue** |
| 11 | Save Payroll Entry | postgres | SQL (escribe): `INSERT INTO payroll_entries (payroll_period_id, user_id, doctor_contract_id, clinic_id,` | **sigue** |
| 12 | Apply Adjustments To Period | postgres | SQL: `UPDATE payroll_entries pe SET net_salary = ROUND(pe.gross_salary - pe.total_deductions + COALESCE(a.adj_sum, 0), 2)` | **sigue** |
| 13 | Update Period Calculated | postgres | SQL (escribe): `UPDATE payroll_periods SET status       = 'calculated',` | **sigue** |
| 14 | Build Calc Summary | code | JS 536 chars | **sigue** |
| 15 | Respond Calculate | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/periods/approve`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/periods/approve | webhook | POST /payroll/periods/approve · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Approve Period | postgres | SQL (escribe): `UPDATE payroll_periods SET status = 'approved', approved_at = NOW(), approved_by = NULLIF($2,'')::uuid` | **sigue** |
| 3 | Respond Approve | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/periods/mark-paid`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/periods/mark-paid | webhook | POST /payroll/periods/mark-paid · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Mark Period Paid | postgres | SQL (escribe): `UPDATE payroll_periods SET status = 'paid', paid_at = NOW()` | **sigue** |
| 3 | Respond Mark Paid | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/periods/close`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/periods/close | webhook | POST /payroll/periods/close · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Close Period | postgres | SQL (escribe): `UPDATE payroll_periods SET status = 'closed' WHERE id = $1::uuid AND status IN ('paid','approved') RETURNING id, status` | **sigue** |
| 3 | Respond Close | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/periods/reopen`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/periods/reopen | webhook | POST /payroll/periods/reopen · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Reopen Period | postgres | SQL (escribe): `UPDATE payroll_periods SET status = 'calculated' WHERE id = $1::uuid AND status = 'closed' RETURNING id, status` | **sigue** |
| 3 | Respond Reopen | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

## Nodos sin conexión a una entrada (1)

Código muerto o desconectado: confirmar antes de migrar.

- Fetch Sessions Revenue (postgres)
