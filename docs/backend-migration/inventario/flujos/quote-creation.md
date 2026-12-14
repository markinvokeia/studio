<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Quote Creation

- **id n8n:** `X1klvBEObSCdY2N6` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Quote Creation.json`
- **módulo:** Ventas, facturación, pagos y caja (ola 7) · **nodos:** 19
- **actualizado en n8n:** 2026-02-26T18:31:44.145Z

## Notas del flujo

> ## Faltaria
> ** Agregar impuestos
> ** Generar y guardar el presupeusto en PDF.

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 4 lee / 0 escribe · 8 code · flags: `SQL_INTERPOLADO` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Validar Entrada | code | JS 1711 chars | **sigue** |
| 3 | Buscar Paciente | postgres | SQL: `SELECT id, name, email, phone_number FROM users WHERE LOWER(email) = LOWER('{{ $('Validar Entrada').item.json.patient.email }}') OR SIMILARITY(UNACCENT(LOWER(na` | corta |
| 4 | Error Validación | code | JS 193 chars | corta |
| 5 | Paciente Existe | if | decisión | corta |
| 6 | Preparar Servicios | code | JS 344 chars | corta |
| 7 | Error Servicios1 | code | JS 229 chars | corta |
| 8 | Loop Over Items | splitInBatches |  | corta |
| 9 | Consolidar Datos | code | JS 973 chars | corta |
| 10 | Buscar Servicios | postgres | SQL: `SELECT id as service_id, name, price, category, duration_minutes FROM service_catalog` | corta |
| 11 | Listo para Crear | if | decisión | corta |
| 12 | Crear Presupuesto | postgres | SQL: `` | corta |
| 13 | Error Servicios | code | JS 236 chars | corta |
| 14 | Preparar Items | code | JS 537 chars | corta |
| 15 | Insertar Items | postgres | SQL: `={{ $json.query }}` | corta |
| 16 | Set data | set |  | corta |
| 17 | Send email | executeWorkflow | subflujo → **Send Email to User** | corta |
| 18 | Respuesta Éxito | code | JS 435 chars | corta |
