<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Alert Categories CRUD

- **id n8n:** `uZQdHTr6VI5FLhyj` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Alert Categories CRUD.json`
- **módulo:** Alertas y notificaciones (incluye jobs) (ola 8) · **nodos:** 10
- **actualizado en n8n:** 2026-02-27T14:42:31.169Z

## Entradas (4)

### GET `/alert_categories`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /alert_categories | webhook | GET /alert_categories · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Select alert categories | postgres | SQL: `SELECT * FROM` | **sigue** |

### GET `/alert_category`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /alert_category | webhook | GET /alert_category · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Select alert category | postgres | SQL: `SELECT * FROM public.alert_categories` | **sigue** |

### POST `/alert_category`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /alert_category | webhook | GET /alert_category · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Select alert category | postgres | SQL: `SELECT * FROM public.alert_categories` | **sigue** |

### DELETE `/alert_category`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /alert_category | webhook | GET /alert_category · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Select alert category | postgres | SQL: `SELECT * FROM public.alert_categories` | **sigue** |

## Nodos sin conexión a una entrada (6)

Código muerto o desconectado: confirmar antes de migrar.

- Delete alert category (postgres)
- UPSERT /alert_category (webhook)
- DELETE /alert_category (webhook)
- Alert category exists? (if)
- Insert alert categories (postgres)
- Update alert categories (postgres)
