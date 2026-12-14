<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Appointment Email Action

- **id n8n:** `4a8meCos8i0SKP11` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Appointment Email Action.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 18
- **actualizado en n8n:** 2026-10-15T18:15:12.742Z

## Notas del flujo

> ## Appointment Email Action (noauth)
> 
> Botones **Confirmar / Cancelar** del email de recordatorio de cita (regla 6, plantilla 7, flujo *Alert Email Auto-Send*).
> 
> **Enlace**: `{WEBHOOK_URL}/webhook/appointments/email-action_noauth?t=<token>&a=confirm|cancel`. El token (32 bytes base64url) lo genera *Alert Email Auto-Send*; en `appointment_action_tokens` solo está su sha256.
> 
> **GET** → no toca la base. Devuelve una página que hace el POST sola con JavaScript (un clic para el paciente). Los escáneres de correo (Outlook Safe Links, Proofpoint, antivirus) abren los enlaces con GET: si el GET cambiara el estado, cancelarían citas sin que el paciente haga nada. Sin JavaScript la página muestra un botón (formulario POST).
> 
> **POST** `{ token, action }` (JSON desde la página, o form-urlencoded) → `Apply Email Action`: una sola sentencia que bloquea token y cita, valida vencimiento y estado, actualiza `appointments`, escribe `appointment_status_log` (changed_by = paciente, nota con la IP), marca el token (última acción, IP, user-agent) y deja una NOTE en `alert_actions`.
> - confirm: pending/scheduled → confirmed. cancel: pending/scheduled/confirmed → cancelled (`in_time`).
> - Repetir la acción = "ya estaba…", sin cambios. Vencido (`expires_at` = inicio − `appointment_email_actions_cutoff_hours`) = "este enlace venció".
> - Respuesta: JSON `{ outcome, title, card_html }` para fetch; página completa para el formulario.

## Entradas (2)

### GET `/appointments/email-action_noauth`

Complejidad **S** · SQL 0 lee / 0 escribe · 1 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET email-action | webhook | GET /appointments/email-action_noauth · auth=none · respuesta=responseNode | corta |
| 2 | Render Landing | code | JS 5475 chars | corta |
| 3 | Respond Landing | respondToWebhook | responde text · HTTP 200 | corta |

### POST `/appointments/email-action_noauth`

Complejidad **L** · SQL 1 lee / 2 escribe · 2 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET email-action | webhook | GET /appointments/email-action_noauth · auth=none · respuesta=responseNode | corta |
| 2 | Render Landing | code | JS 5475 chars | corta |
| 3 | Respond Landing | respondToWebhook | responde text · HTTP 200 | corta |

## Nodos sin conexión a una entrada (14)

Código muerto o desconectado: confirmar antes de migrar.

- POST email-action (webhook)
- Parse Request (code)
- Apply Email Action (postgres)
- Build Result (code)
- Wants HTML? (if)
- Respond Page (respondToWebhook)
- Respond JSON (respondToWebhook)
- Status Changed? (if)
- Get appointment data (postgres)
- Push calendar_changed (status) (executeWorkflow)
- Cancelled? (if)
- Insert Cancel Notification (postgres)
- IF: ¿Notificación creada? (if)
- Push event (executeWorkflow)
