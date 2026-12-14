<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Clinic Preferences — Upsert

- **id n8n:** `NeYzJlDorjOJ1YuJ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Clinic Preferences — Upsert.json`
- **módulo:** Configuración y catálogos (ola 2) · **nodos:** 9
- **actualizado en n8n:** 2026-10-27T17:04:30.219Z

## Entradas (2)

### GET `/clinic/preferences`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /clinic/preferences | webhook | GET /clinic/preferences · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Buscar Preferencias | postgres | SQL: `SELECT cp.id, cp.clinic_id,` | **sigue** |
| 3 | Formatear Respuesta | code | JS 1608 chars | corta |
| 4 | Responder | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/clinic/preferences/upsert`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /clinic/preferences/upsert | webhook | POST /clinic/preferences/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Campos | code | JS 1744 chars | corta |
| 3 | Guardar Preferencias | postgres | SQL (escribe): `INSERT INTO public.clinic_preferences ( clinic_id, discounts_enabled, discount_scope, default_discount_pct, max_discount_pct, identity_document_required,` | **sigue** |
| 4 | Formatear Respuesta1 | code | JS 778 chars | corta |
| 5 | Responder1 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |
