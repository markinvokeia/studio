<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reportes - Bloque Pacientes

- **id n8n:** `aGRAIbLBYQZpDbYF` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reportes - Bloque Pacientes.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 12
- **actualizado en n8n:** 2026-05-13T14:59:16.734Z

## Entradas (3)

### GET `/reports/nuevos-pacientes`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/nuevos-pacientes | webhook | GET /reports/nuevos-pacientes · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Nuevos Pacientes | postgres | SQL: `SELECT u.id,` | corta |
| 3 | Build Nuevos Pacientes Response | code | JS 311 chars | corta |
| 4 | Respond Nuevos Pacientes | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/pacientes-inactivos`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/pacientes-inactivos | webhook | GET /reports/pacientes-inactivos · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Pacientes Inactivos | postgres | SQL: `WITH last_activity AS ( SELECT patient_id AS user_id, MAX(start_datetime) AS last_date` | corta |
| 3 | Build Inactivos Response | code | JS 677 chars | corta |
| 4 | Respond Pacientes Inactivos | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/tratamientos-en-curso`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/tratamientos-en-curso | webhook | GET /reports/tratamientos-en-curso · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Tratamientos Curso1 | postgres | SQL: `WITH step_doctor AS ( SELECT DISTINCT ON (steps.sequence_id)` | corta |
| 3 | Build Tratamientos Curso Response1 | code | JS 1311 chars | corta |
| 4 | Respond Tratamientos Curso | respondToWebhook | responde json · HTTP 200 | corta |
