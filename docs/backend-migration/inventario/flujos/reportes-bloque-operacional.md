<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reportes - Bloque Operacional

- **id n8n:** `MPHBexyaKizBtmf4` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reportes - Bloque Operacional.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 17
- **actualizado en n8n:** 2026-05-13T14:48:16.912Z

## Entradas (4)

### GET `/reports/cierre-caja`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/cierre-caja | webhook | GET /reports/cierre-caja · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Cierre Caja1 | postgres | SQL: `WITH movimientos AS ( SELECT` | corta |
| 3 | Build Cierre Caja Response1 | code | JS 896 chars | corta |
| 4 | Respond Cierre Caja | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/cuentas-corrientes`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/cuentas-corrientes | webhook | GET /reports/cuentas-corrientes · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Cuentas Corrientes1 | postgres | SQL: `SELECT u.id,` | corta |
| 3 | Build Cuentas Response | code | JS 625 chars | corta |
| 4 | Respond Cuentas Corrientes | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/estado-presupuestos`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/presupuestos-pendientes | webhook | GET /reports/estado-presupuestos · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Presupuestos | postgres | SQL: `SELECT q.id,` | corta |
| 3 | Build Presupuestos Response | code | JS 386 chars | corta |
| 4 | Respond Presupuestos | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/cobros-dia`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/cobros-dia | webhook | GET /reports/cobros-dia · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Cobros Dia | postgres | SQL: `SELECT p.id,` | corta |
| 3 | Build Cobros Response | code | JS 732 chars | corta |
| 4 | Respond Cobros Dia | respondToWebhook | responde json · HTTP 200 | corta |

## Nodos sin conexión a una entrada (1)

Código muerto o desconectado: confirmar antes de migrar.

- Query Cuentas Corrientes (postgres)
