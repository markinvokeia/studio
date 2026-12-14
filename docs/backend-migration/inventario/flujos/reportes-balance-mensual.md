<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reportes - Balance Mensual

- **id n8n:** `Da55eshYdcpZxTZk` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reportes - Balance Mensual.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 8
- **actualizado en n8n:** 2026-09-01T15:07:54.350Z

## Entradas (1)

### GET `/reports/balance-mensual`

Complejidad **M** · SQL 2 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/balance-mensual | webhook | GET /reports/balance-mensual · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | query | set |  | corta |
| 3 | Query Balance Producido | postgres | SQL: `SELECT TO_CHAR(i.created_at, 'YYYY-MM-DD') AS fecha,` | **sigue** |
| 4 | Query Balance Cobrado | postgres | SQL: `SELECT TO_CHAR(p.created_at, 'YYYY-MM-DD') AS fecha,` | **sigue** |
| 5 | Merge | merge |  | **sigue** |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 7 | Build Balance Response | code | JS 5968 chars | **sigue** |
| 8 | Respond Balance Mensual | respondToWebhook | responde json · HTTP 200 | corta |
