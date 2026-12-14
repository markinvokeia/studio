<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Nóminas - Documentos

- **id n8n:** `l5HND2hLUddWJ0t5` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Nóminas - Documentos.json`
- **módulo:** Nóminas (ola 9) · **nodos:** 7
- **actualizado en n8n:** 2026-06-22T12:59:19.559Z

## Entradas (2)

### GET `/payroll/documents/by-period`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /payroll/documents/by-period | webhook | GET /payroll/documents/by-period · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Documents By Period | postgres | SQL: `SELECT * FROM payroll_documents WHERE payroll_period_id = $1::uuid ORDER BY tipo` | **sigue** |
| 3 | Respond Documents | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/payroll/documents/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /payroll/documents/upsert | webhook | POST /payroll/documents/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Parse Document | code | JS 361 chars | corta |
| 3 | Upsert Document | postgres | SQL (escribe): `INSERT INTO payroll_documents (payroll_period_id, clinic_id, tipo, estado, formato, generated_at, generated_by, error_message)` | **sigue** |
| 4 | Respond Document Upsert | respondToWebhook | responde json · HTTP 200 | corta |
