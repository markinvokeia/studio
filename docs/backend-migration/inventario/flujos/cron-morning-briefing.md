<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Cron_Morning_Briefing

- **id n8n:** `lEQIckOGUpRqWjfGcE1GI` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Cron_Morning_Briefing.json`
- **módulo:** Mantenimiento (limpieza de logs, sync) (ola 8) · **nodos:** 3
- **actualizado en n8n:** 2026-04-09T21:20:54.176Z

## Notas del flujo

> # Briefing Matutino Automático (CU-06 variante)
> Cron 08:00 AM. Compone resumen del día y lo envía al grupo del staff.

> ## TODO
> - GET /users_appointments (today)
> - GET /cash-session/active
> - GET /system/alert-instances?status=PENDING&priority=HIGH
> - GET /dashboard_summary
> - Componer briefing con LLM
> - Enviar a grupo del staff

## Entradas (1)

### cron: Daily 8AM

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Daily 8AM | scheduleTrigger | cron [{"triggerAtHour":8}] | corta |
