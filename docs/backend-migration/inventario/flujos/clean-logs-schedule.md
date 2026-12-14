<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Clean logs schedule

- **id n8n:** `e2FzQj7c8maKrWFXcs-4m` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Clean logs schedule.json`
- **módulo:** Mantenimiento (limpieza de logs, sync) (ola 8) · **nodos:** 10
- **actualizado en n8n:** 2026-01-27T17:32:29.189Z

## Entradas (1)

### cron: Everyday

Complejidad **M** · SQL 1 lee / 6 escribe · 1 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Everyday | scheduleTrigger | cron [{}] | corta |
| 2 | Get clean logs config | postgres | SQL: `SELECT * FROM public.system_configurations` | corta |
| 3 | Set vars | set |  | corta |
| 4 | Clean access logs | postgres | SQL (escribe): `DELETE FROM public.access_logs al WHERE al.timestamp > NOW() + (interval '1 day' * $1);` | corta |
| 5 | Clean audit log | postgres | SQL (escribe): `DELETE FROM public.audit_log al WHERE al.changed_at > NOW() + (interval '1 day' * $1);` | corta |
| 6 | Clean error logs | postgres | SQL (escribe): `DELETE FROM public.error_logs el WHERE el.created_at > NOW() + (interval '1 day' * $1);` | corta |
| 7 | Clean cotizations logs | postgres | SQL (escribe): `DELETE FROM public.log_cotizaciones_json lcj WHERE lcj.fecha > NOW() + (interval '1 day' * $1);` | corta |
| 8 | Clean logout log | postgres | SQL (escribe): `DELETE FROM public.logout_log ll WHERE ll.created_at > NOW() + (interval '1 day' * $1);` | corta |
| 9 | Clean token blacklist | postgres | SQL (escribe): `DELETE FROM public.token_blacklist tbl WHERE tbl.created_at > NOW() + (interval '1 day' * $1);` | corta |
| 10 | Code in JavaScript | code | JS 20 chars | corta |
