<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Hooks — Registry All CRUD

- **id n8n:** `0RZQRt2wb0JayDhm` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Hooks — Registry All CRUD.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 24
- **actualizado en n8n:** 2026-08-28T16:59:10.250Z

## Entradas (5)

### DELETE `/hooks/events/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | DELETE hooks/events/delete | webhook | DELETE /hooks/events/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Eliminar Evento | postgres | SQL (escribe): `WITH objetivo AS ( SELECT id, code, name, is_system FROM public.hook_events WHERE id = $1::uuid` | **sigue** |
| 3 | Formatear Respuesta | code | JS 820 chars | corta |
| 4 | Responder | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### GET `/hooks/events`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET hooks/events | webhook | GET /hooks/events · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Buscar Eventos | postgres | SQL: `SELECT he.id, he.code,` | **sigue** |
| 3 | Formatear Respuesta1 | code | JS 764 chars | corta |
| 4 | Responder1 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/hooks/events/upsert`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST hooks/events/upsert | webhook | POST /hooks/events/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar | code | JS 2335 chars | corta |
| 3 | ¿Válido? | if | decisión | corta |
| 4 | Guardar Evento | postgres | SQL (escribe): `WITH existente AS ( SELECT id, code, timing, is_system` | **sigue** |
| 5 | Responder2 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |
| 6 | Formatear Respuesta2 | code | JS 1333 chars | corta |

### DELETE `/hooks/registry/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | DELETE hooks/registry/delete | webhook | DELETE /hooks/registry/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Eliminar Implementación | postgres | SQL (escribe): `DELETE FROM public.hook_registry WHERE id = $1::uuid` | **sigue** |
| 3 | Formatear Respuesta3 | code | JS 683 chars | corta |
| 4 | Responder3 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/hooks/registry/upsert`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST hooks/registry/upsert | webhook | POST /hooks/registry/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar1 | code | JS 2765 chars | corta |
| 3 | ¿Válido?1 | if | decisión | corta |
| 4 | Guardar Implementación | postgres | SQL (escribe): `WITH ev AS ( SELECT code, timing FROM public.hook_events WHERE code = $2` | **sigue** |
| 5 | Responder4 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |
| 6 | Formatear Respuesta4 | code | JS 1001 chars | corta |
