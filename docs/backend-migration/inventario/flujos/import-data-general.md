<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Data General

- **id n8n:** `OyYhgqs_eE93dtSUG0vmP` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Data General.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 15
- **actualizado en n8n:** 2026-06-01T11:58:31.156Z

## Entradas (1)

### POST `/system/data-import`

Complejidad **L** · SQL 0 lee / 0 escribe · 3 code · flags: `SIN_AUTH` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /system/data-import | webhook | POST /system/data-import · auth=none · respuesta=responseNode | corta |
| 2 | Preparar Registros | code | JS 601 chars | corta |
| 3 | Loop por Registro | splitInBatches |  | corta |
| 4 | Agregar Resultados | code | JS 699 chars | corta |
| 5 | Switch: Entidad | switch | decisión | corta |
| 6 | Responder | respondToWebhook | responde json · HTTP 200 | corta |
| 7 | Importar pacientes | executeWorkflow | subflujo → **Import Patients** | corta |
| 8 | Importar servicios | executeWorkflow | subflujo → **Import Services** | corta |
| 9 | Importar presupuestos | executeWorkflow | subflujo → **Import Quotes** | corta |
| 10 | Importar facturas | executeWorkflow | subflujo → **Import Invoices** | corta |
| 11 | Importar pagos | executeWorkflow | subflujo → **Import Payments** | corta |
| 12 | Importar citas | executeWorkflow | subflujo → **Import Appointments** | corta |
| 13 | Importar sesiones clínicas | executeWorkflow | subflujo → **Import Clinical Sessions** | corta |
| 14 | Importar sociedades mutuales | executeWorkflow | subflujo → **Import Mutual Societies** | corta |
| 15 | Entidad No Soportada | code | JS 233 chars | corta |
