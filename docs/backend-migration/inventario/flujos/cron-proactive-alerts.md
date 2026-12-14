<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Cron_Proactive_Alerts

- **id n8n:** `19ICiayAzAn-_F5fLXCQW` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Cron_Proactive_Alerts.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 5
- **actualizado en n8n:** 2026-04-09T21:21:20.183Z

## Notas del flujo

> # Alertas Proactivas (CU-10)
> Cron cada hora. Busca alertas CRITICAL/HIGH pendientes.
> Envía resumen al administrador por WhatsApp.

> ## TODO
> - Componer resumen de alertas
> - Obtener admin user (GET /filter_users?role=admin)
> - Enviar por WhatsApp/Evolution
> - Marcar como notificada

## Entradas (1)

### cron: Every Hour

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `HTTP_A_N8N`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Every Hour | scheduleTrigger | cron [{"field":"hours"}] | corta |
| 2 | Get Pending Alerts | httpRequest | HTTP GET → n8n→n8n (HTTP a sí mismo) | corta |
| 3 | Has Alerts? | if | decisión | corta |
