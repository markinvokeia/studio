<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Notifications CRUD

- **id n8n:** `HK7maeZsCepU8xosyxpm1` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Notifications CRUD.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 28
- **actualizado en n8n:** 2026-02-27T18:15:49.238Z

## Notas del flujo

> ## System notifications

> ## User notifications

## Entradas (8)

### GET `/notification-platforms`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /notification-platforms | webhook | GET /notification-platforms · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select notification platforms | postgres | SQL: `SELECT * FROM public.notification_platforms;` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/notification-categories`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /notification-categories | webhook | GET /notification-categories · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select notification categories | postgres | SQL: `SELECT * FROM public.notification_categories;` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/global-notification-settings`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /global-notification-settings | webhook | GET /global-notification-settings · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select global notification settings | postgres | SQL: `SELECT * FROM public.global_notification_settings;` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/global-notification-settings`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /global-notification-settings | webhook | GET /global-notification-settings · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select global notification settings | postgres | SQL: `SELECT * FROM public.global_notification_settings;` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/user-communication-preferences`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /user-communication-preferences/ | webhook | GET /user-communication-preferences · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select user communication preferences | postgres | SQL: `SELECT * FROM public.user_communication_preferences` | **sigue** |
| 3 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/user-communication-preferences`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /user-communication-preferences/ | webhook | GET /user-communication-preferences · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select user communication preferences | postgres | SQL: `SELECT * FROM public.user_communication_preferences` | **sigue** |
| 3 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### GET `/user-communication-preferences/by-email`

Complejidad **S** · SQL 2 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /user-communication-preferences/by-email | webhook | GET /user-communication-preferences/by-email · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Format emails | code | JS 80 chars | corta |
| 3 | Split Out2 | splitOut |  | corta |
| 4 | Get users by email | postgres | SQL: `SELECT u.id, u.name, u.email, u.phone_number FROM public.users u WHERE u.email = $1` | **sigue** |
| 5 | Check preferences | postgres | SQL: `SELECT (COALESCE(gns.is_enabled, false) AND COALESCE(ucp.is_enabled, true)) AS can_send_notification` | **sigue** |
| 6 | Error1 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 7 | Code in JavaScript | code | JS 20 chars | corta |
| 8 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/user-communication-preferences/by-id`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /user-communication-preferences/by-id | webhook | GET /user-communication-preferences/by-id · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Check preferences1 | postgres | SQL: `SELECT (COALESCE(gns.is_enabled, false) AND COALESCE(ucp.is_enabled, true)) AS can_send_notification` | **sigue** |
| 3 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

## Nodos sin conexión a una entrada (6)

Código muerto o desconectado: confirmar antes de migrar.

- POST /global-notification-settings (webhook)
- Update global notification settings (postgres)
- Split Out (splitOut)
- POST /user-communication-preferences (webhook)
- Split Out1 (splitOut)
- Update user communication preferences (postgres)
