<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Patients

- **id n8n:** `LlNWQwqKdzkJN9s46Te-Y` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Patients.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 13
- **actualizado en n8n:** 2026-04-30T16:16:10.084Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 3 lee / 2 escribe · 6 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Buscar ID responsable | postgres | SQL: `SELECT id as responsible_uuid FROM users` | corta |
| 3 | Buscar Paciente | postgres | SQL: `SELECT id FROM users WHERE is_sales = true AND ( (NULLIF($1, '') IS NOT NULL AND email = $1)` | **sigue** |
| 4 | ¿Paciente Existe? | if | decisión | corta |
| 5 | Preparar Actualización | code | JS 1318 chars | corta |
| 6 | Preparar Inserción | code | JS 1271 chars | corta |
| 7 | Actualizar Paciente | postgres | SQL (escribe): `UPDATE users SET name              = CASE WHEN $2  <> '' THEN $2           ELSE name              END,` | **sigue** |
| 8 | Insertar Paciente | postgres | SQL (escribe): `INSERT INTO users ( name, email, phone_number, identity_document, internal_id,` | **sigue** |
| 9 | Marcar Actualizado | code | JS 520 chars | corta |
| 10 | Marcar Error1 | code | JS 316 chars | corta |
| 11 | Asignar Rol Paciente | postgres | SQL: `` | **sigue** |
| 12 | Marcar Error | code | JS 310 chars | corta |
| 13 | Marcar Insertado | code | JS 499 chars | corta |
