<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Reportes - Bloque Gastos

- **id n8n:** `eCBt3Mm0i0t45fn6` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Reportes - Bloque Gastos.json`
- **módulo:** Reportes y panel gerencial (ola 4) · **nodos:** 5
- **actualizado en n8n:** 2026-05-13T21:00:42.827Z

## Entradas (1)

### GET `/reports/gastos-operativos`

Complejidad **S** · SQL 2 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /reports/gastos-operativos | webhook | GET /reports/gastos-operativos · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Query Misc Expenses | postgres | SQL: `SELECT mt.id,` | corta |
| 3 | Query Supplier Invoices | postgres | SQL: `SELECT i.id,` | corta |
| 4 | Build Gastos Response | code | JS 3471 chars | corta |
| 5 | Respond Gastos Operativos | respondToWebhook | responde json · HTTP 200 | corta |
