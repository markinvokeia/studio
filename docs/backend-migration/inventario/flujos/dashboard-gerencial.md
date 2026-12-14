<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Dashboard Gerencial

- **id n8n:** `bAVvj5yGZyEWlBZB` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Dashboard Gerencial.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 20
- **actualizado en n8n:** 2026-12-01T15:34:17.170Z

## Entradas (5)

### GET `/dashboard/executive-summary`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /dashboard/executive-summary | webhook | GET /dashboard/executive-summary · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Executive Summary | postgres | SQL: `/* Los rangos se comparan contra el timestamp (>= ini AND < fin + 1) y no contra col::date BETWEEN: las columnas no tienen zona, asi que es el mismo conjunto de` | corta |
| 3 | Build Executive Summary Response | code | JS 2251 chars | corta |
| 4 | Respond Executive Summary | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/dashboard/produccion-sucursal`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /dashboard/produccion-sucursal | webhook | GET /dashboard/produccion-sucursal · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Produccion Sucursal | postgres | SQL: `/* Los rangos se comparan contra el timestamp (>= ini AND < fin + 1) y no contra col::date BETWEEN: las columnas no tienen zona, asi que es el mismo conjunto de` | corta |
| 3 | Build Produccion Sucursal Response | code | JS 605 chars | corta |
| 4 | Respond Produccion Sucursal | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/dashboard/pacientes-por-dia`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /dashboard/pacientes-por-dia | webhook | GET /dashboard/pacientes-por-dia · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Pacientes Por Dia | postgres | SQL: `/* Serie de pacientes unicos atendidos, con la granularidad adaptada al ancho del periodo: con un rango de varios meses, 300 barras diarias son ilegibles y el e` | corta |
| 3 | Build Pacientes Por Dia Response | code | JS 1112 chars | corta |
| 4 | Respond Pacientes Por Dia | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/dashboard/ventas-por-servicio`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /dashboard/ventas-por-servicio | webhook | GET /dashboard/ventas-por-servicio · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Ventas Por Servicio | postgres | SQL: `/* Los rangos se comparan contra el timestamp (>= ini AND < fin + 1) y no contra col::date BETWEEN: las columnas no tienen zona, asi que es el mismo conjunto de` | corta |
| 3 | Build Ventas Por Servicio Response | code | JS 649 chars | corta |
| 4 | Respond Ventas Por Servicio | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/dashboard/evolucion-mensual`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /dashboard/evolucion-mensual | webhook | GET /dashboard/evolucion-mensual · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Evolucion Mensual | postgres | SQL: `/* Los rangos se comparan contra el timestamp (>= ini AND < fin + 1) y no contra col::date BETWEEN: las columnas no tienen zona, asi que es el mismo conjunto de` | corta |
| 3 | Build Evolucion Mensual Response | code | JS 1884 chars | corta |
| 4 | Respond Evolucion Mensual | respondToWebhook | responde json · HTTP 200 | corta |
