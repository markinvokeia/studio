<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert Configurations

- **id n8n:** `XocAomyfu8RTVqlt` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert Configurations.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 9
- **actualizado en n8n:** 2026-01-12T08:22:10.000Z

## Entradas (2)

### POST `/system/alert-config`

Complejidad **S** · SQL 1 lee / 1 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Alert Config | webhook | POST /system/alert-config · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete old config | postgres | deleteTable en `alert_system_config` | corta |
| 3 | Transform data | code | JS 861 chars | corta |
| 4 | Insert new config | postgres | SQL: `` | corta |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/system/alert-config`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST Alert Config | webhook | POST /system/alert-config · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete old config | postgres | deleteTable en `alert_system_config` | corta |
| 3 | Transform data | code | JS 861 chars | corta |
| 4 | Insert new config | postgres | SQL: `` | corta |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

## Nodos sin conexión a una entrada (4)

Código muerto o desconectado: confirmar antes de migrar.

- Untransform data (code)
- OK1 (respondToWebhook)
- Insert new config1 (postgres)
- GET Alert Config (webhook)
