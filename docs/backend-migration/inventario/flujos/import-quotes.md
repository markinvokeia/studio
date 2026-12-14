<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Import Quotes

- **id n8n:** `qI_HqpxZtLxQO4phfCfqK` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Import Quotes.json`
- **módulo:** Importaciones de datos (ola 10) · **nodos:** 10
- **actualizado en n8n:** 2026-04-13T14:46:53.464Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **M** · SQL 1 lee / 3 escribe · 4 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Resolver IDs y Buscar Quote | postgres | SQL: `SELECT (SELECT id FROM public.users WHERE name ILIKE $1 LIMIT 1) as resolved_user_id,` | corta |
| 3 | ¿Crear Cabecera? | if | decisión | corta |
| 4 | Crear Cabecera | postgres | SQL (escribe): `INSERT INTO public.quotes (user_id, currency, status, created_at, updated_at, notes, total) VALUES ($1, COALESCE(NULLIF($2, ''), 'UYU'), 'draft', NOW(), NOW(), ` | **sigue** |
| 5 | Preparar Línea | code | JS 569 chars | corta |
| 6 | Marcar Error1 | code | JS 323 chars | corta |
| 7 | Insertar Línea Item | postgres | SQL (escribe): `INSERT INTO public.quote_items ( quote_id, service_id, quantity,` | **sigue** |
| 8 | Update quote total | postgres | SQL (escribe): `UPDATE public.quotes SET` | **sigue** |
| 9 | Marcar Error | code | JS 304 chars | corta |
| 10 | Estado Final | code | JS 309 chars | corta |
