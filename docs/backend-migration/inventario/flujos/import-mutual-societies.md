<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Mutual Societies

- **id n8n:** `N1EQnYqgzx3hD4aA` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Mutual Societies.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 11
- **actualizado en n8n:** 2026-06-01T12:11:34.358Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 1 lee / 2 escribe · 6 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Buscar Sociedad Mutual | postgres | SQL: `SELECT id FROM public.mutual_societies WHERE name ILIKE $1 LIMIT 1` | **sigue** |
| 3 | ¿Sociedad Existe? | if | decisión | corta |
| 4 | Preparar Actualización | code | JS 548 chars | corta |
| 5 | Preparar Inserción | code | JS 498 chars | corta |
| 6 | Actualizar Sociedad Mutual | postgres | SQL (escribe): `UPDATE public.mutual_societies SET description = CASE WHEN $2  <> '' AND $2  IS NOT NULL THEN $2           ELSE description END,` | **sigue** |
| 7 | Insertar Sociedad Mutual | postgres | SQL (escribe): `INSERT INTO public.mutual_societies ( name, description, code, is_active` | **sigue** |
| 8 | Marcar Actualizado | code | JS 486 chars | corta |
| 9 | Marcar Error Update | code | JS 323 chars | corta |
| 10 | Marcar Insertado | code | JS 465 chars | corta |
| 11 | Marcar Error Insert | code | JS 317 chars | corta |
