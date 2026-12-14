<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert Email Auto-Send

- **id n8n:** `nR7gZAElUVF9m5Cs` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert Email Auto-Send.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 15
- **actualizado en n8n:** 2026-11-16T12:58:39.686Z

## Entradas (1)

### subflujo: When Called by Alert Scheduler

Complejidad **L** · SQL 1 lee / 4 escribe · 5 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | When Called by Alert Scheduler | executeWorkflowTrigger |  | corta |
| 2 | Load Email Context | postgres | SQL: `WITH ai AS ( SELECT ai.id, ai.status, ai.reference_table, ai.reference_id, ai.patient_id,` | corta |
| 3 | Build Email | code | JS 13248 chars | corta |
| 4 | Ready To Send? | if | decisión | corta |
| 5 | Store Action Token | postgres | SQL (escribe): `INSERT INTO public.appointment_action_tokens (appointment_id, alert_instance_id, token_hash, recipient_email, expires_at)` | **sigue** |
| 6 | Record Failed Action | postgres | SQL (escribe): `INSERT INTO public.alert_actions (alert_instance_id, action_type, action_data, result_status, result_message, performed_by, performed_at)` | corta |
| 7 | Check Action Token | code | JS 567 chars | corta |
| 8 | Result: Failed | code | JS 284 chars | corta |
| 9 | Token OK? | if | decisión | corta |
| 10 | Send Email (Gmail) | gmail | Gmail | **sigue** |
| 11 | Check Gmail Response | code | JS 439 chars | corta |
| 12 | Sent? | if | decisión | corta |
| 13 | Record Sent Action | postgres | SQL (escribe): `INSERT INTO public.alert_actions (alert_instance_id, action_type, action_data, result_status, result_message, performed_by, performed_at)` | corta |
| 14 | Mark Alert Completed | postgres | SQL (escribe): `UPDATE public.alert_instances SET status = 'COMPLETED',` | corta |
| 15 | Result: Sent | code | JS 278 chars | corta |
