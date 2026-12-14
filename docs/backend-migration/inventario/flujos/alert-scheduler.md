<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert Scheduler

- **id n8n:** `dhPqjw7baYQImPyk` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert Scheduler.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 19
- **actualizado en n8n:** 2026-11-16T12:57:52.354Z

## Entradas (1)

### subflujo: When Executed by Another Workflow

Complejidad **L** · SQL 3 lee / 3 escribe · 5 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Executed by Another Workflow | executeWorkflowTrigger |  | corta |
| 2 | Register schedule run | postgres | SQL: `` | corta |
| 3 | Select alert rules | postgres | SQL: `SELECT ar.*, COALESCE((SELECT LOWER(sc.value) FROM public.system_configurations sc` | corta |
| 4 | Build dynamic query | code | JS 12327 chars | corta |
| 5 | Loop Over Results | splitInBatches |  | corta |
| 6 | Calculate metrics | code | JS 2166 chars | corta |
| 7 | Notify staff | executeWorkflow | subflujo → **Alert Staff Notify** (sin esperar) | **sigue** |
| 8 | Execute dynamic query | postgres | SQL: `{{ $json.dynamicQuery }}` | **sigue** |
| 9 | Update schedule run | postgres | update en `alert_schedule_runs` | corta |
| 10 | Has results? | if | decisión | corta |
| 11 | Failed | code | JS 82 chars | corta |
| 12 | Create alert instance | postgres | SQL (escribe): `WITH ins AS ( INSERT INTO public.alert_instances (` | **sigue** |
| 13 | Update rule next execution | postgres | SQL (escribe): `UPDATE public.alert_rules SET` | corta |
| 14 | Should Auto-Send WhatsApp? | if | decisión | corta |
| 15 | Success | code | JS 1201 chars | corta |
| 16 | Send Alert WhatsApp | executeWorkflow | subflujo → **Alert WhatsApp Auto-Send** | **sigue** |
| 17 | Restore Alert Instances | code | JS 245 chars | corta |
| 18 | Should Auto-Send Email? | if | decisión | corta |
| 19 | Send Alert Email | executeWorkflow | subflujo → **Alert Email Auto-Send** | **sigue** |
