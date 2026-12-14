<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Doctor/Secretary Notification

- **id n8n:** `WTcXhDhvtIfHM7dH` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Doctor Secretary Notification.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 6
- **actualizado en n8n:** 2026-09-23T01:39:49.711Z

## Entradas (2)

### GET `/notifications`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /notifications | webhook | GET /notifications · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get notifications | postgres | SQL: `SELECT * FROM public.notifications` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |

### POST `/notifications/status`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /notifications/status | webhook | POST /notifications/status · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Update notifications status | postgres | SQL (escribe): `UPDATE public.notifications SET status = $1` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
