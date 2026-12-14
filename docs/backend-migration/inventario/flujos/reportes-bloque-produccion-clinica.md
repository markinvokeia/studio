<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reportes - Bloque Producción Clínica

- **id n8n:** `DuSQjZOyqanVhIks` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reportes - Bloque Producción Clínica.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 15
- **actualizado en n8n:** 2026-05-07T19:06:14.637Z

## Entradas (4)

### GET `/reports/produccion-doctor`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/produccion-doctor | webhook | GET /reports/produccion-doctor · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Produccion Doctor | postgres | SQL: `SELECT doc.id AS doctor_id,` | corta |
| 3 | Build Produccion Response | code | JS 461 chars | corta |
| 4 | Respond Produccion Doctor | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/tratamientos-realizados`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/tratamientos-realizados | webhook | GET /reports/tratamientos-realizados · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Tratamientos | postgres | SQL: `SELECT COALESCE(sc_cat.name, ts.descripcion_tratamiento) AS service_name,` | corta |
| 3 | Build Tratamientos Response | code | JS 585 chars | corta |
| 4 | Respond Tratamientos | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/comparativo-produccion`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/comparativo-produccion | webhook | GET /reports/comparativo-produccion · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Comparativo | postgres | SQL: `SELECT TO_CHAR(sc.fecha_sesion, 'YYYY-MM') AS mes,` | corta |
| 3 | Respond Comparativo | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/honorarios`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/honorarios | webhook | GET /reports/honorarios · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Honorarios | postgres | SQL: `SELECT doc.id AS doctor_id,` | corta |
| 3 | Build Honorarios Response | code | JS 772 chars | corta |
| 4 | Respond Honorarios | respondToWebhook | responde json · HTTP 200 | corta |
