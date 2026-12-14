<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Cron_Appointment_Reminders

- **id n8n:** `t6nm__dtfk_FXkiOlczZT` · **activo:** no · **archivo:** `sync_workflows_invokeia/workflows/Cron_Appointment_Reminders.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 5
- **actualizado en n8n:** 2026-04-09T21:20:18.000Z

## Notas del flujo

> # Recordatorios Automáticos de Cita (CU-14)
> Cron cada hora. Busca citas en próximas 24h y 2h.
> Envía WhatsApp con recordatorio.

> ## TODO
> - Iterar sobre cada cita
> - Obtener datos del paciente (teléfono)
> - Enviar recordatorio por WhatsApp
> - Marcar alerta como notificada

## Entradas (1)

### cron: Every Hour

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `HTTP_A_N8N`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Every Hour | scheduleTrigger | cron [{"field":"hours"}] | corta |
| 2 | Get Upcoming Appointments | httpRequest | HTTP GET → n8n→n8n (HTTP a sí mismo) | corta |
| 3 | Has Appointments? | if | decisión | corta |
