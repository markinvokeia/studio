<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Dashboard

- **id n8n:** `D19zOzwRS7pddhmt` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Dashboard.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 7
- **actualizado en n8n:** 2026-06-23T18:31:02.671Z

## Entradas (1)

### GET `/payroll/dashboard`

Complejidad **S** · SQL 2 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/dashboard | webhook | GET /payroll/dashboard · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Dashboard Params | code | JS 271 chars | **sigue** |
| 3 | Dashboard KPIs | postgres | SQL: `WITH target_period AS ( SELECT id, period_year, period_month, status` | **sigue** |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Top Earners | postgres | SQL: `SELECT u.name AS doctor_name, pe.gross_salary, pe.net_salary, pe.sessions_count, pe.hours_worked, dc.contract_type, pe.status` | **sigue** |
| 6 | Build Dashboard Response | code | JS 998 chars | **sigue** |
| 7 | Respond Dashboard | respondToWebhook | responde json · HTTP 200 | corta |
