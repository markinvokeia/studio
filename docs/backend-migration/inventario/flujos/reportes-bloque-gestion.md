<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reportes - Bloque Gestión

- **id n8n:** `WAVRSzYY7I5h5OVH` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reportes - Bloque Gestión.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 12
- **actualizado en n8n:** 2026-10-01T21:18:21.357Z

## Entradas (2)

### GET `/reports/kpis`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/kpis | webhook | GET /reports/kpis · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query KPIs | postgres | SQL: `SELECT (SELECT COALESCE(SUM(p.amount), 0)` | corta |
| 3 | Respond KPIs | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/reports/estado-resultados`

Complejidad **S** · SQL 2 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/estado-resultados | webhook | GET /reports/estado-resultados · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query ER Ingresos1 | postgres | SQL: `SELECT 'ingresos' AS tipo, COALESCE(pm.name, 'Sin método') AS concepto, SUM(p.amount) AS total, p.currency AS currency` | corta |
| 3 | Query ER Gastos1 | postgres | SQL: `SELECT 'gastos' AS tipo, COALESCE(mc.name, 'Sin categoría') AS concepto, SUM(mt.amount) AS total, mt.currency` | corta |
| 4 | Merge Estado Resultados1 | code | JS 698 chars | corta |
| 5 | Respond Estado Resultados1 | respondToWebhook | responde json · HTTP 200 | corta |

## Nodos sin conexión a una entrada (4)

Código muerto o desconectado: confirmar antes de migrar.

- Query ER Ingresos (postgres)
- Query ER Gastos (postgres)
- Merge Estado Resultados (code)
- Respond Estado Resultados (respondToWebhook)
