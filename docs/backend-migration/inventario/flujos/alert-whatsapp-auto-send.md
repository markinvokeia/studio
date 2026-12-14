<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert WhatsApp Auto-Send

- **id n8n:** `WlxkMz1nFkh6cwJh` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert WhatsApp Auto-Send.json`
- **módulo:** Integraciones externas (API _external, WhatsApp) (ola 10) · **nodos:** 44
- **actualizado en n8n:** 2026-12-08T13:02:33.924Z

## Notas del flujo

> ## Alert WhatsApp Auto-Send
> 
> Sub-workflow invocado por **Alert Scheduler** (`Send Alert WhatsApp` node) cuando una `alert_rules` con `auto_send_sms = true` y `whatsapp_template_id` no nulo genera una nueva `alert_instances`.
> 
> **Interruptor general** (`Get Auto-Send Switch`): si `system_configurations.alert_whatsapp_auto_send_enabled` no es `'true'` (Preferencias de Clínica) no se envía ni se registra nada y devuelve `{ skipped: true, reason: 'whatsapp_auto_send_disabled' }`; la alerta queda `PENDING`. Sin la clave tampoco se envía: hay que encenderlo.
> 
> Reutiliza el mismo motor de envío que `Whats App.json` (`POST /patients/send_whatsapp_template`): resuelve el template por `entity_type`, valida contra YCloud, envía named-parameters y registra `alert_actions`.
> 
> **En envío exitoso** registra un `alert_actions` `SEND_WHATSAPP` / `SUCCESS` y marca la `alert_instances` como `COMPLETED` (`completed_at` = now, `completed_by` = actor), de modo que desaparece del panel de alertas del usuario (el frontend sólo consulta `status = 'PENDING'`). El UPDATE lleva `AND status = 'PENDING'` para no pisar una alerta que el staff ya haya accionado.
> 
> **Actor (`performed_by` / `completed_by`)**: es una acción del sistema, no de un usuario, así que se inserta `NULL` (se guarda el uuid solo si el scheduler llega a pasar `performed_by`). Requiere que `alert_actions.performed_by` sea NULLABLE — ver migración del backend `2026xx_alert_actions_performed_by_nullable`. `alert_instances.completed_by` ya es nullable.
> 

## Entradas (1)

### subflujo: When Called by Alert Scheduler

Complejidad **XL** · SQL 7 lee / 3 escribe · 19 code · flags: `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Called by Alert Scheduler | executeWorkflowTrigger |  | corta |
| 2 | Get Auto-Send Switch | postgres | SQL: `SELECT COALESCE((SELECT LOWER(value) FROM public.system_configurations WHERE key = 'alert_whatsapp_auto_send_enabled' LIMIT 1), 'false') = 'true'` | corta |
| 3 | Auto-Send Enabled? | if | decisión | corta |
| 4 | Get Template Config | postgres | SQL: `SELECT code, provider_language, entity_type, variables_schema FROM communication_templates` | corta |
| 5 | Result: Skipped (Disabled) | code | JS 375 chars | corta |
| 6 | Template Config Found? | if | decisión | corta |
| 7 | Get Patient | postgres | SQL: `SELECT u.id::text AS id, u.name, u.phone_number, u.email, u.is_dependant, r.name AS responsible_name,` | corta |
| 8 | Reason: No Template Config | code | JS 212 chars | corta |
| 9 | Patient Found? | if | decisión | corta |
| 10 | Record Failed Action | postgres | SQL (escribe): `INSERT INTO public.alert_actions (alert_instance_id, action_type, action_data, result_status, result_message, performed_by, performed_at)` | corta |
| 11 | Resolve Recipient Phone | code | JS 1320 chars | corta |
| 12 | Reason: Patient Not Found | code | JS 168 chars | corta |
| 13 | Result: Failed | code | JS 269 chars | corta |
| 14 | Has Phone? | if | decisión | corta |
| 15 | Get Clinic Info | postgres | SQL: `SELECT * FROM public.clinic` | corta |
| 16 | Reason: No Phone | code | JS 473 chars | corta |
| 17 | Route By Entity Type | switch | decisión | corta |
| 18 | Resolve Fields - Patient | code | JS 723 chars | corta |
| 19 | Get Appointment | postgres | SQL: `SELECT a.id::text AS id,` | corta |
| 20 | Get Invoice | postgres | SQL: `SELECT id,` | corta |
| 21 | Reason: Unsupported Entity Type | code | JS 159 chars | corta |
| 22 | Map Variables via Schema | code | JS 853 chars | corta |
| 23 | Appointment Found? | if | decisión | corta |
| 24 | Invoice Found? | if | decisión | corta |
| 25 | Has Error? (Variables) | if | decisión | corta |
| 26 | Resolve Fields - Appointment | code | JS 1333 chars | corta |
| 27 | Reason: Appointment Not Found | code | JS 205 chars | corta |
| 28 | Resolve Fields - Invoice | code | JS 1243 chars | corta |
| 29 | Reason: Invoice Not Found | code | JS 191 chars | corta |
| 30 | Get WhatsApp Test Config (Outbound) | postgres | SQL: `SELECT COALESCE((SELECT value FROM public.system_configurations WHERE key = 'whatsapp_test_mode_enabled')::boolean, false) AS whatsapp_test_mode_enabled,` | corta |
| 31 | Check Test Whitelist (Outbound) | code | JS 1668 chars | corta |
| 32 | Allowed To Proceed? (Outbound Test Mode) | if | decisión | corta |
| 33 | Prepare Send Payload | code | JS 20 chars | corta |
| 34 | Result: Skipped (Test Mode) | code | JS 210 chars | corta |
| 35 | Get Templates (YCloud) | ycloud | YCloud | corta |
| 36 | Validate Template & Params | code | JS 2401 chars | corta |
| 37 | Has Error? (Template) | if | decisión | corta |
| 38 | Send via YCloud | httpRequest | HTTP POST → api.ycloud.com | corta |
| 39 | Check YCloud Response | code | JS 716 chars | corta |
| 40 | Has Error? (YCloud) | if | decisión | corta |
| 41 | Record Sent Action | postgres | SQL (escribe): `INSERT INTO public.alert_actions (alert_instance_id, action_type, action_data, result_status, result_message, performed_by, performed_at)` | corta |
| 42 | Mark Alert Completed | postgres | SQL (escribe): `UPDATE public.alert_instances SET status = 'COMPLETED',` | corta |
| 43 | Result: Sent | code | JS 276 chars | corta |
