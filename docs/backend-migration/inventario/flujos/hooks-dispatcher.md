<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Hooks Dispatcher

- **id n8n:** `WWS9dGF7C8RSIJzP` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Hooks Dispatcher.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 19
- **actualizado en n8n:** 2026-08-28T16:52:58.603Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 1 lee / 1 escribe · 8 code · flags: `ESCRITURA_IGNORA_ERROR` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Normalizar Entrada | code | JS 1801 chars | corta |
| 3 | ¿Guardia OK? | if | decisión | corta |
| 4 | Buscar Hooks | postgres | SQL: `SELECT hr.id            AS registry_id, hr.name,` | **sigue** |
| 5 | Salida Sin Hooks | code | JS 1532 chars | corta |
| 6 | ¿Hay Hooks? | if | decisión | corta |
| 7 | Preparar Cola | code | JS 1038 chars | corta |
| 8 | Loop Hooks | splitInBatches |  | corta |
| 9 | Fusionar Resultados | code | JS 1453 chars | corta |
| 10 | Preparar Iteración | code | JS 1728 chars | corta |
| 11 | ¿Modo Sync? | if | decisión | corta |
| 12 | Ejecutar Hook Sync | executeWorkflow | subflujo → **={{ $json.handler_ref }}** | **sigue** |
| 13 | Ejecutar Hook Async | executeWorkflow | subflujo → **={{ $json.handler_ref }}** (sin esperar) | **sigue** |
| 14 | Acumular Resultado | code | JS 1694 chars | corta |
| 15 | Manejar Error Hook | code | JS 259 chars | corta |
| 16 | Registrar Log | postgres | SQL (escribe): `INSERT INTO public.hook_execution_log (event_code, registry_id, handler_ref, status, depth, duration_ms,` | **sigue** |
| 17 | Recuperar Resultado | code | JS 351 chars | corta |
| 18 | ¿Abortar? | if | decisión | corta |
| 19 | Abortar | stopAndError |  | corta |
