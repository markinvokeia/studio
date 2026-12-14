<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert Instances

- **id n8n:** `8NZ71DhmGey7FmD0` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert Instances.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 77
- **actualizado en n8n:** 2026-09-21T14:24:27.599Z

## Notas del flujo

> ## Alert instances

> ## Alert instances Actions

> ## Alert actions

> ## Alert Execution History

> ## Alert scheduler

> ## Alert statistics

## Entradas (14)

### GET `/system/alert-instances`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /alert-instances | webhook | GET /system/alert-instances · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select alert instances | postgres | SQL: `SELECT ai.*,` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/system/alert-instances/send-email`

Complejidad **L** · SQL 3 lee / 2 escribe · 1 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Enviar email | webhook | POST /system/alert-instances/send-email · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select all data | postgres | SQL: `SELECT ai.id as alert_instance_id, nc.slug as notification_category_slug, * FROM public.alert_instances ai` | **sigue** |
| 3 | Has data? | if | decisión | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Build Email | code | JS 14386 chars | corta |
| 6 | Loop over emails | splitInBatches |  | corta |
| 7 | Insert action3 | postgres | SQL: `` | **sigue** |
| 8 | Call 'Send Email to User' | executeWorkflow | subflujo → **Send Email to User** | corta |
| 9 | Mark as action taken | postgres | update en `alert_instances` | **sigue** |
| 10 | Success? | if | decisión | corta |
| 11 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 12 | not has preferences? | if | decisión | corta |
| 13 | Insert action7 | postgres | SQL: `` | **sigue** |
| 14 | Mark as SUPPRESSED | postgres | update en `alert_instances` | **sigue** |

### POST `/system/alert-instances/complete`

Complejidad **S** · SQL 2 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Mark complete | webhook | POST /system/alert-instances/complete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select all data1 | postgres | SQL: `SELECT ai.id as alert_instance_id, * FROM public.alert_instances ai` | **sigue** |
| 3 | Mark as completed | postgres | update en `alert_instances` | **sigue** |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Insert action | postgres | SQL: `` | corta |
| 6 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/system/alert-instances/ignore`

Complejidad **S** · SQL 2 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Mark ignore | webhook | POST /system/alert-instances/ignore · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select all data2 | postgres | SQL: `SELECT ai.id as alert_instance_id, * FROM public.alert_instances ai` | **sigue** |
| 3 | Mark as ignored | postgres | update en `alert_instances` | **sigue** |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Insert action1 | postgres | SQL: `` | corta |
| 6 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/system/alert-instances/snooze`

Complejidad **S** · SQL 2 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Snooze alert | webhook | POST /system/alert-instances/snooze · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select all data3 | postgres | SQL: `SELECT ai.id as alert_instance_id, * FROM public.alert_instances ai` | **sigue** |
| 3 | Mark as snoozed | postgres | update en `alert_instances` | **sigue** |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Insert action2 | postgres | SQL: `` | corta |
| 6 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/system/alert-actions`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | List Alert Actions | webhook | GET /system/alert-actions · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select alert actions | postgres | SQL: `SELECT aa.*, ai.title, ai.summary, ai.notes FROM` | corta |
| 3 | OK2 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/system/alert-execution-history`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | List Alert Execution History | webhook | GET /system/alert-execution-history · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select alert execution history | postgres | SQL: `SELECT * FROM` | corta |
| 3 | OK3 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/system/alert-scheduler`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /alert-scheduler | webhook | POST /system/alert-scheduler · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Call 'Alert Scheduler'1 | executeWorkflow | subflujo → **Alert Scheduler** | corta |
| 3 | OK4 | respondToWebhook | responde firstIncomingItem · HTTP 200 | corta |

### cron: Every 5 minutes

Complejidad **M** · SQL 2 lee / 0 escribe · 2 code · flags: `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Every 5 minutes | scheduleTrigger | cron [{"field":"minutes"}] | corta |
| 2 | Select alert system config | postgres | SQL: `SELECT * FROM public.alert_system_config` | corta |
| 3 | Transform data | code | JS 701 chars | corta |
| 4 | Scheduler is enabled? | if | decisión | corta |
| 5 | Find last execution | postgres | SQL: `SELECT MAX(run_date)::text as last_run FROM public.alert_schedule_runs` | corta |
| 6 | Generate missing dates | code | JS 1493 chars | corta |
| 7 | Split Out2 | splitOut |  | corta |
| 8 | Loop Over Items | splitInBatches |  | corta |
| 9 | Call 'Alert Scheduler' | executeWorkflow | subflujo → **Alert Scheduler** | corta |

### POST `/system/alert-instances/send-sms`

Complejidad **M** · SQL 2 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Enviar SMS | webhook | POST /system/alert-instances/send-sms · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select all data4 | postgres | SQL: `SELECT ai.id as alert_instance_id, * FROM public.alert_instances ai` | **sigue** |
| 3 | Has data?1 | if | decisión | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Build SMS | code | JS 14285 chars | corta |
| 6 | Get data1 | set |  | corta |
| 7 | Split Out1 | splitOut |  | corta |
| 8 | Loop over emails1 | splitInBatches |  | corta |
| 9 | Insert action4 | postgres | SQL: `` | **sigue** |
| 10 | Call 'Send Email'1 | executeWorkflow | subflujo → **Send Email to User** | **sigue** |
| 11 | Mark as action taken1 | postgres | update en `alert_instances` | **sigue** |
| 12 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/system/alert-instances/send-whatsapp`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Enviar Whatsapp | webhook | POST /system/alert-instances/send-whatsapp · auth=jwtAuth · respuesta=responseNode | corta |

### POST `/system/alert-instances/call-register`

Complejidad **S** · SQL 2 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Call register | webhook | POST /system/alert-instances/call-register · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select all data5 | postgres | SQL: `SELECT ai.id as alert_instance_id, * FROM public.alert_instances ai` | **sigue** |
| 3 | Mark as action taken2 | postgres | update en `alert_instances` | **sigue** |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Insert action5 | postgres | SQL: `` | corta |
| 6 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/system/alert-instances/notes`

Complejidad **S** · SQL 2 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Notes | webhook | POST /system/alert-instances/notes · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select all data6 | postgres | SQL: `SELECT ai.id as alert_instance_id, * FROM public.alert_instances ai` | **sigue** |
| 3 | Mark as action taken3 | postgres | update en `alert_instances` | **sigue** |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Insert action6 | postgres | SQL: `` | corta |
| 6 | OK1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/system/alert-statistics`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /alert-statistics | webhook | GET /system/alert-statistics · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select alert statistics | postgres | SQL: `SELECT COUNT(*) FILTER (WHERE status = 'PENDING') AS total_alertas_activas,` | **sigue** |
| 3 | OK5 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error2 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
