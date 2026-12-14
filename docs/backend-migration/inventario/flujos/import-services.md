<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Services

- **id n8n:** `H7qPz2NT_tvkIFl1La2VL` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Services.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 11
- **actualizado en n8n:** 2026-04-10T15:16:10.431Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 1 lee / 2 escribe · 6 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Buscar Servicio1 | postgres | SQL: `SELECT id FROM public.service_catalog WHERE name ILIKE $1 LIMIT 1` | **sigue** |
| 3 | ¿Servicio Existe?1 | if | decisión | corta |
| 4 | Preparar Actualización1 | code | JS 953 chars | corta |
| 5 | Preparar Inserción1 | code | JS 910 chars | corta |
| 6 | Actualizar Servicio | postgres | SQL (escribe): `UPDATE public.service_catalog SET description      = CASE WHEN $2  <> '' AND $2  IS NOT NULL THEN $2           ELSE description      END,` | **sigue** |
| 7 | Insertar Servicio | postgres | SQL (escribe): `INSERT INTO public.service_catalog ( name, description, category, category_id,` | **sigue** |
| 8 | Marcar Actualizado1 | code | JS 480 chars | corta |
| 9 | Marcar Error Update | code | JS 317 chars | corta |
| 10 | Marcar Insertado1 | code | JS 459 chars | corta |
| 11 | Marcar Error Insert | code | JS 311 chars | corta |
