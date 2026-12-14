<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert Clean Logs Scheduler

- **id n8n:** `LW6VsuIcJyCZm8jS2CGJQ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert Clean Logs Scheduler.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 7
- **actualizado en n8n:** 2026-01-27T18:10:52.953Z

## Entradas (1)

### cron: Everyday

Complejidad **M** · SQL 1 lee / 3 escribe · 1 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Everyday | scheduleTrigger | cron [{}] | corta |
| 2 | Select alert system config | postgres | SQL: `SELECT * FROM public.alert_system_config` | corta |
| 3 | Transform data | code | JS 701 chars | corta |
| 4 | Clean alert instances | postgres | SQL (escribe): `DELETE FROM public.alert_instances ai WHERE ai.created_at > NOW() + (make_interval(days => $1))` | corta |
| 5 | Clean communication logs | postgres | SQL (escribe): `DELETE FROM public.alert_actions ac WHERE ac.performed_at > NOW() + (interval '1 day' * $1);` | corta |
| 6 | Clean runs | postgres | SQL (escribe): `DELETE FROM public.alert_schedule_runs asr WHERE asr.run_date > NOW() + (interval '1 day' * $1);` | corta |
| 7 | Merge | merge |  | corta |
