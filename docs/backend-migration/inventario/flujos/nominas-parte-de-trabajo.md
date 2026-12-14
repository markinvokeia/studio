<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Parte de trabajo

- **id n8n:** `eADOjz0tLScZOe8q` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Parte de trabajo.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 14
- **actualizado en n8n:** 2026-06-23T11:45:10.744Z

## Entradas (4)

### GET `/payroll/worklog/by-employee`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/worklog/by-employee | webhook | GET /payroll/worklog/by-employee · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | WorkLog By Employee | postgres | SQL: `SELECT w.* FROM payroll_work_log w JOIN payroll_employees pe ON pe.id = w.employee_id` | **sigue** |
| 3 | Respond WorkLog | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/worklog/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/worklog/upsert | webhook | POST /payroll/worklog/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse WorkLog | code | JS 586 chars | corta |
| 3 | Upsert WorkLog | postgres | SQL (escribe): `INSERT INTO payroll_work_log (id, employee_id, clinic_id, fecha, horas_normales, horas_extra_habiles, horas_extra_feriados, sesiones, produccion_facturada, prod` | **sigue** |
| 4 | Respond WorkLog Upsert | respondToWebhook | responde json · HTTP 200 | corta |
| 5 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/worklog/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/worklog/delete | webhook | POST /payroll/worklog/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete WorkLog | postgres | SQL (escribe): `DELETE FROM payroll_work_log WHERE id = $1::uuid RETURNING id` | **sigue** |
| 3 | Respond WorkLog Delete | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/payroll/worklog/prepopulate`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/worklog/prepopulate | webhook | POST /payroll/worklog/prepopulate · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Prepopulate WorkLog | postgres | SQL (escribe): `WITH sess AS ( SELECT sc.doctor_id, sc.fecha_sesion::date AS fecha, sc.appointment_id, sc.invoice_id` | **sigue** |
| 3 | Respond WorkLog Prepopulate | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
