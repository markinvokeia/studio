<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert Rules

- **id n8n:** `tUagfaPar6YA0Gp6` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert Rules.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 21
- **actualizado en n8n:** 2026-11-16T12:58:12.364Z

## Entradas (6)

### GET `/system/tables`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | get_tables_and_columns | webhook | GET /system/tables · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select tables and columns | postgres | SQL: `WITH sources AS ( SELECT t.table_name,` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/system/alert-rules`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /alert-rules | webhook | POST /system/alert-rules · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Alert rule exists? | if | decisión | corta |
| 3 | Update alert rule | postgres | update en `alert_rules` | **sigue** |
| 4 | Insert alert rule | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/system/alert-rules`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /alert-rules | webhook | POST /system/alert-rules · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Alert rule exists? | if | decisión | corta |
| 3 | Update alert rule | postgres | update en `alert_rules` | **sigue** |
| 4 | Insert alert rule | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/system/alert-rules`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /alert-rules | webhook | POST /system/alert-rules · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Alert rule exists? | if | decisión | corta |
| 3 | Update alert rule | postgres | update en `alert_rules` | **sigue** |
| 4 | Insert alert rule | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/system/alert-rules/test`

Complejidad **M** · SQL 2 lee / 1 escribe · 1 code · flags: `SQL_INTERPOLADO` `ESCRITURA_IGNORA_ERROR` `BUCLE`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /alert-rules/test | webhook | POST /system/alert-rules/test · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select alert rules2 | postgres | SQL: `SELECT ar.* FROM public.alert_rules ar` | corta |
| 3 | Build dynamic query | code | JS 11952 chars | corta |
| 4 | Loop Over Results | splitInBatches |  | corta |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Execute dynamic query | postgres | SQL: `{{ $json.dynamicQuery }}` | **sigue** |
| 7 | Has results? | if | decisión | corta |
| 8 | Create alert instance | postgres | SQL (escribe): `WITH ins AS ( INSERT INTO public.alert_instances (` | **sigue** |

### GET `/system/alert-rule`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /alert-rule | webhook | GET /system/alert-rule · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select alert rule | postgres | SQL: `SELECT * FROM public.alert_rules` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

## Nodos sin conexión a una entrada (4)

Código muerto o desconectado: confirmar antes de migrar.

- LIST /alert-rules (webhook)
- Select alert rules (postgres)
- Delete alert rule (postgres)
- DELETE /alert-rules (webhook)
