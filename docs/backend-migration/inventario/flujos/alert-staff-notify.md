<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert Staff Notify

- **id n8n:** `l3W1kWE8HiGiPQBN` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert Staff Notify.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 17
- **actualizado en n8n:** 2026-12-08T13:16:19.685Z

## Notas del flujo

> ## Alert Staff Notify — avisos de alertas al equipo (script 168)
> 
> Despacha las alert_instances que llevan details_json.staff_dispatch (quién recibe y por qué canales). Cualquier flujo que cree una alerta así llama a este al terminar; también el Alert Scheduler al final de cada corrida. No recibe datos: toma TODO lo pendiente.
> 
> 1. alert_staff_dispatch_claim($now): marca cada alerta una sola vez (staff_dispatched_at), crea las notificaciones del sistema y devuelve destinatarios + plantillas + interruptores.
> 2. Un item por destinatario y canal:
>    · en el sistema → Events (push en vivo; la notificación ya existe)
>    · email (Gmail) → respeta alert_email_auto_send_enabled, el modo prueba (alert_email_test_*), emails rebotados y el canal email de la categoría
>    · WhatsApp (YCloud) → respeta alert_whatsapp_auto_send_enabled (script 189, se agrega a config en "Claim staff alerts"), plantilla aprobada, modo prueba de WhatsApp y el canal de la categoría
> 3. Cada envío queda en alert_actions (SEND_EMAIL / SEND_WHATSAPP, SUCCESS o FAILED con el motivo).
> 
> Plantillas: {{clave}} con las claves de staff_dispatch.fields + recipient.name y clinic.name. Sin plantilla de email se arma uno con staff_dispatch.lines.

## Entradas (1)

### subflujo: When called

Complejidad **L** · SQL 1 lee / 1 escribe · 7 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When called | executeWorkflowTrigger |  | corta |
| 2 | Claim staff alerts | postgres | SQL: `SELECT CASE WHEN p ? 'config' THEN jsonb_set(p, '{config,whatsapp_auto_send_enabled}', to_jsonb(sw.enabled))` | corta |
| 3 | Explode recipients | code | JS 1261 chars | corta |
| 4 | By channel | switch | decisión | corta |
| 5 | Push notification | executeWorkflow | subflujo → **Events** (sin esperar) | **sigue** |
| 6 | Build email | code | JS 2267 chars | corta |
| 7 | Build WhatsApp | code | JS 1929 chars | corta |
| 8 | Email ready? | if | decisión | corta |
| 9 | WhatsApp ready? | if | decisión | corta |
| 10 | Send email | gmail | Gmail | **sigue** |
| 11 | Email skipped | code | JS 216 chars | corta |
| 12 | Send WhatsApp | httpRequest | HTTP POST → api.ycloud.com | **sigue** |
| 13 | WhatsApp skipped | code | JS 219 chars | corta |
| 14 | Check email | code | JS 514 chars | corta |
| 15 | Record alert action | postgres | SQL (escribe): `INSERT INTO public.alert_actions (alert_instance_id, action_type, action_data, result_status, result_message, performed_by, performed_at)` | **sigue** |
| 16 | Check WhatsApp | code | JS 606 chars | corta |
