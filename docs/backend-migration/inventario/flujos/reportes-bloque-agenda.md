<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reportes - Bloque Agenda

- **id n8n:** `kGjuaZuo5feOkXOJ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reportes - Bloque Agenda.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 8
- **actualizado en n8n:** 2026-12-01T15:33:56.861Z

## Entradas (2)

### GET `/reports/ocupacion-agenda`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/ocupacion-agenda | webhook | GET /reports/ocupacion-agenda · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Ocupacion Agenda | postgres | SQL: `SELECT a.id,` | corta |
| 3 | Build Ocupacion Response | code | JS 4014 chars | corta |
| 4 | Respond Ocupacion | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/cancelaciones`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/cancelaciones | webhook | GET /reports/cancelaciones · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Cancelaciones | postgres | SQL: `SELECT a.id,` | corta |
| 3 | Build Cancelaciones Response | code | JS 2823 chars | corta |
| 4 | Respond Cancelaciones | respondToWebhook | responde json · HTTP 200 | corta |
