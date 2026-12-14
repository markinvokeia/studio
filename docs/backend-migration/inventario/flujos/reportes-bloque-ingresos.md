<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reportes - Bloque Ingresos

- **id n8n:** `0a3I4uJWqMZoheBr` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reportes - Bloque Ingresos.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 16
- **actualizado en n8n:** 2026-05-13T16:04:35.343Z

## Entradas (4)

### GET `/reports/ingresos-periodo`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/ingresos-periodo | webhook | GET /reports/ingresos-periodo · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Ingresos Periodo | postgres | SQL: `SELECT DATE_TRUNC($3, p.created_at) AS periodo,` | corta |
| 3 | Build Ingresos Response | code | JS 611 chars | corta |
| 4 | Respond Ingresos Periodo | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/facturacion-cobranza`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/facturacion-cobranza | webhook | GET /reports/facturacion-cobranza · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Facturacion Cobranza | postgres | SQL: `SELECT TO_CHAR(i.created_at, 'YYYY-MM') AS mes,` | corta |
| 3 | Build Facturacion Response | code | JS 461 chars | corta |
| 4 | Respond Facturacion Cobranza | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/deudores`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/deudores | webhook | GET /reports/deudores · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Deudores1 | postgres | SQL: `WITH invoice_aging AS ( SELECT` | corta |
| 3 | Build Deudores Response | code | JS 842 chars | corta |
| 4 | Respond Deudores | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/servicios`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/servicios | webhook | GET /reports/servicios · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Servicios | postgres | SQL: `WITH billing AS ( SELECT` | corta |
| 3 | Build Servicios Response | code | JS 1021 chars | corta |
| 4 | Respond Servicios | respondToWebhook | responde json · HTTP 200 | corta |
