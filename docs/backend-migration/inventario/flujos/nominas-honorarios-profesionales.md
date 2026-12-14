<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Honorarios Profesionales

- **id n8n:** `wrHWXRygBeVrcPru` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Honorarios Profesionales.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 27
- **actualizado en n8n:** 2026-06-23T20:22:30.162Z

## Entradas (8)

### GET `/payroll/honorarios`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/honorarios | webhook | GET /payroll/honorarios · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | List Honorarios | postgres | SQL: `SELECT ph.*, u.name AS doctor_name, pp.period_year, pp.period_month` | **sigue** |
| 3 | Respond Honorarios List | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/honorarios/generate-order`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/honorarios/generate-order | webhook | POST /payroll/honorarios/generate-order · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Generate Honorario Order | postgres | SQL (escribe): `WITH s AS ( SELECT` | **sigue** |
| 3 | Respond Generate Order | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/honorarios/validate-invoice`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/honorarios/validate-invoice | webhook | POST /payroll/honorarios/validate-invoice · auth=none · respuesta=responseNode | corta |
| 2 | Parse Validate Invoice | code | JS 194 chars | corta |
| 3 | Validate Invoice | postgres | SQL (escribe): `UPDATE payroll_honorarios SET estado = 'validada',` | corta |
| 4 | Respond Validate Invoice | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/honorarios/authorize-payment`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/honorarios/authorize-payment | webhook | POST /payroll/honorarios/authorize-payment · auth=none · respuesta=responseNode | corta |
| 2 | Authorize Honorario | postgres | SQL (escribe): `UPDATE payroll_honorarios SET estado = 'autorizada'` | corta |
| 3 | Respond Authorize | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/honorarios/mark-paid`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/honorarios/mark-paid | webhook | POST /payroll/honorarios/mark-paid · auth=none · respuesta=responseNode | corta |
| 2 | Mark Honorario Paid | postgres | SQL (escribe): `UPDATE payroll_honorarios SET estado = 'pagada',` | corta |
| 3 | Respond Honorario Mark Paid | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/honorarios/reject`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/honorarios/reject | webhook | POST /payroll/honorarios/reject · auth=none · respuesta=responseNode | corta |
| 2 | Reject Honorario | postgres | SQL (escribe): `UPDATE payroll_honorarios SET estado = 'rechazada',` | corta |
| 3 | Respond Reject | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/honorarios/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/honorarios/upsert | webhook | POST /payroll/honorarios/upsert · auth=none · respuesta=responseNode | corta |
| 2 | Parse Upsert Honorario | code | JS 445 chars | corta |
| 3 | Upsert Honorario | postgres | SQL (escribe): `INSERT INTO payroll_honorarios ( id, payroll_period_id, user_id, doctor_rut, modalidad, clinic_id,` | corta |
| 4 | Respond Upsert Honorario | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### POST `/payroll/honorarios/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/honorarios/delete | webhook | POST /payroll/honorarios/delete · auth=none · respuesta=responseNode | corta |
| 2 | Delete Honorario | postgres | SQL (escribe): `DELETE FROM payroll_honorarios WHERE id = $1::uuid RETURNING id` | corta |
| 3 | Respond Delete Honorario | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |
