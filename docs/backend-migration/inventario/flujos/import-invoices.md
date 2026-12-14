<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Invoices

- **id n8n:** `QdX7vjmlBd0gc7NfI753n` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Invoices.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 9
- **actualizado en n8n:** 2026-04-13T15:37:18.354Z

## Entradas (1)

### subflujo: Execute Workflow Trigger

Complejidad **M** · SQL 2 lee / 2 escribe · 4 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Execute Workflow Trigger | executeWorkflowTrigger |  | corta |
| 2 | Resolver Paciente | postgres | SQL: `SELECT id FROM users WHERE name = $1 LIMIT 1` | **sigue** |
| 3 | Resolver Servicio | postgres | SQL: `SELECT id FROM public.service_catalog WHERE name = $1 LIMIT 1` | **sigue** |
| 4 | Marcar Error1 | code | JS 281 chars | corta |
| 5 | Preparar Datos y Total | code | JS 738 chars | corta |
| 6 | Insertar Factura (Header) | postgres | SQL (escribe): `INSERT INTO invoices (user_id, currency, status, notes, total) VALUES ($1::uuid, COALESCE(NULLIF($2,''),'UYU'), COALESCE(NULLIF($3,''),'draft'), NULLIF($4,''), ` | **sigue** |
| 7 | Insertar Ítem de Factura | postgres | SQL (escribe): `INSERT INTO invoice_items (invoice_id, service_id, quantity, unit_price, total) VALUES ($1::int, NULLIF($2,'')::int, $3::int, $4::numeric, $5::numeric)` | **sigue** |
| 8 | Marcar Error | code | JS 274 chars | corta |
| 9 | Marcar Éxito | code | JS 438 chars | corta |
