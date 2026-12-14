<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# All Licensing Workflows

- **id n8n:** `vn9K70Z802JHVMTS` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/All Licensing Workflows.json`
- **módulo:** Licencias (ola 1) · **nodos:** 25
- **actualizado en n8n:** 2026-05-29T20:01:26.187Z

## Entradas (5)

### POST `/license`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST license | webhook | POST /license · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar y Extraer | code | JS 1196 chars | corta |
| 3 | Guardar Licencia | postgres | SQL (escribe): `INSERT INTO licenses (clinic_id, license_key) VALUES ($1, $2)` | **sigue** |
| 4 | Verificar Guardado | code | JS 316 chars | corta |
| 5 | Responder2 | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/license`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST license | webhook | POST /license · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar y Extraer | code | JS 1196 chars | corta |
| 3 | Guardar Licencia | postgres | SQL (escribe): `INSERT INTO licenses (clinic_id, license_key) VALUES ($1, $2)` | **sigue** |
| 4 | Verificar Guardado | code | JS 316 chars | corta |
| 5 | Responder2 | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/subscriptions`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET subscriptions | webhook | GET /subscriptions · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer Clinic ID1 | code | JS 989 chars | corta |
| 3 | Listar Suscripciones | postgres | SQL: `SELECT id,` | **sigue** |
| 4 | Formatear Respuesta1 | code | JS 304 chars | corta |
| 5 | Responder1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/subscriptions`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET subscriptions | webhook | GET /subscriptions · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer Clinic ID1 | code | JS 989 chars | corta |
| 3 | Listar Suscripciones | postgres | SQL: `SELECT id,` | **sigue** |
| 4 | Formatear Respuesta1 | code | JS 304 chars | corta |
| 5 | Responder1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/reports/users-by-role`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET reports/users-by-role | webhook | GET /reports/users-by-role · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Extraer Clinic ID2 | code | JS 989 chars | corta |
| 3 | Consultar Usuarios por Rol | postgres | SQL: `SELECT r.name, count(r.id) FROM users u` | **sigue** |
| 4 | Formatear Respuesta2 | code | JS 20 chars | corta |
| 5 | Responder4 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

## Nodos sin conexión a una entrada (10)

Código muerto o desconectado: confirmar antes de migrar.

- Extraer Clinic ID (code)
- Buscar Licencia (postgres)
- Formatear Respuesta (code)
- Responder (respondToWebhook)
- GET license (webhook)
- Insertar Suscripción (postgres)
- Verificar Inserción (code)
- Validar y Extraer1 (code)
- Responder3 (respondToWebhook)
- POST subscriptions (webhook)
