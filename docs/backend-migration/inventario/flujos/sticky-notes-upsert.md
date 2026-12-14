<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Sticky Notes — Upsert

- **id n8n:** `kpRqhnCB3xbndfoP` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Sticky Notes — Upsert.json`
- **módulo:** Agenda y citas (ola 5) · **nodos:** 18
- **actualizado en n8n:** 2026-05-14T17:15:37.966Z

## Entradas (3)

### GET `/sticky-notes`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | sticky-notes | webhook | GET /sticky-notes · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer User ID | code | JS 942 chars | corta |
| 3 | Buscar Notas | postgres | SQL: `SELECT id, text, color, created_by, created_at, updated_at, status, COALESCE(actions, '[]'::jsonb) AS actions, COALESCE(redirects, '[]'::jsonb) AS redirects FRO` | **sigue** |
| 4 | Responder | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/sticky-notes/upsert`

Complejidad **M** · SQL 0 lee / 2 escribe · 3 code · flags: `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | sticky-notes/upsert | webhook | POST /sticky-notes/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Datos | code | JS 614 chars | corta |
| 3 | ¿Es Creacion? | if | decisión | corta |
| 4 | Insertar Nota | postgres | SQL (escribe): `INSERT INTO sticky_notes (text, color, created_by, status, actions, redirects)` | **sigue** |
| 5 | Actualizar Nota | postgres | SQL (escribe): `UPDATE sticky_notes SET` | **sigue** |
| 6 | Verificar Inserción | code | JS 245 chars | corta |
| 7 | Verificar Actualización | code | JS 267 chars | corta |
| 8 | Responder Inserción | respondToWebhook | responde json · HTTP 200 | corta |
| 9 | Responder Actualización | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/sticky-notes/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | sticky-notes/delete | webhook | POST /sticky-notes/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer ID | code | JS 442 chars | corta |
| 3 | Eliminar Nota | postgres | SQL (escribe): `UPDATE sticky_notes SET` | **sigue** |
| 4 | Verificar Eliminación | code | JS 288 chars | corta |
| 5 | Responder1 | respondToWebhook | responde json · HTTP 200 | corta |
