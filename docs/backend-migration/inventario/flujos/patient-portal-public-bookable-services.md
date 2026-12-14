<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Patient Portal — Public Bookable Services

- **id n8n:** `mHpK4g9XdtuPRyoW` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Patient Portal — Public Bookable Services.json`
- **módulo:** Portal del paciente y endpoints públicos (ola 9) · **nodos:** 67
- **actualizado en n8n:** 2026-11-16T12:59:09.793Z

## Notas del flujo

> ## CRUD CATALOGO SERVICIOS

> ## CRUD STEPS SERVICIOS DE TIPO FLUJOS

## Entradas (15)

### POST `/catalogoservicios/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | catalogoservicios/upsert | webhook | POST /catalogoservicios/upsert · auth=jwtAuth · respuesta=responseNode | **sigue** |
| 2 | If14 | if | decisión | corta |
| 3 | Update2 | postgres | update en `service_catalog` | **sigue** |
| 4 | Insert2 | postgres | SQL: `` | **sigue** |
| 5 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/catalogoservicios/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | catalogoservicios/delete | webhook | DELETE /catalogoservicios/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete rows in a table5 | postgres | deleteTable en `service_catalog` | **sigue** |
| 3 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/services`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /webhook/services | webhook | POST /services · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | INSERT Servicios | postgres | SQL: `` | **sigue** |
| 3 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/services`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /webhook/services | webhook | POST /services · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | INSERT Servicios | postgres | SQL: `` | **sigue** |
| 3 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/services/steps`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /services/steps | webhook | GET /services/steps · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select STEPS | postgres | select en `treatment_steps` | **sigue** |
| 3 | Success1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/services/steps_noauth`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /services/steps_noauth | webhook | GET /services/steps_noauth · auth=none · respuesta=responseNode | corta |
| 2 | Select STEPS | postgres | select en `treatment_steps` | **sigue** |
| 3 | Success1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/services/steps/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | services/steps/delete | webhook | DELETE /services/steps/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete rows in a table | postgres | deleteTable en `treatment_steps` | **sigue** |
| 3 | Success1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/services/steps/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | services/steps/upsert | webhook | POST /services/steps/upsert · auth=jwtAuth · respuesta=responseNode | **sigue** |
| 2 | If | if | decisión | corta |
| 3 | Update | postgres | update en `treatment_steps` | **sigue** |
| 4 | Insert | postgres | SQL: `` | **sigue** |
| 5 | Success1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error1 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/service`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /service | webhook | GET /service · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select SERVICE | postgres | SQL: `SELECT s.*,` | **sigue** |
| 3 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/services_noauth`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | /services_noauth | webhook | GET /services_noauth · auth=none · respuesta=responseNode | corta |
| 2 | Select SERVICES. | postgres | SQL: `SELECT s.*,` | **sigue** |
| 3 | Format response | code | JS 454 chars | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | Success | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/services/image/delete`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST services/image/delete | webhook | POST /services/image/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 327 chars | corta |
| 3 | Leer Imagen Anterior1 | postgres | SQL: `SELECT image_drive_file_id FROM public.service_catalog` | **sigue** |
| 4 | Borrar de Drive | googleDrive | Google Drive deleteFile | **sigue** |
| 5 | Limpiar en service_catalog | postgres | SQL (escribe): `UPDATE public.service_catalog SET image_filename      = NULL,` | **sigue** |
| 6 | Error2 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 7 | Formatear Respuesta1 | code | JS 454 chars | **sigue** |
| 8 | Responder1 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### GET `/services/image`

Complejidad **M** · SQL 1 lee / 0 escribe · 1 code · flags: `SIN_AUTH` `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET services/image | webhook | GET /services/image · auth=none · respuesta=responseNode | corta |
| 2 | Validar Entrada1 | code | JS 330 chars | corta |
| 3 | Leer Imagen | postgres | SQL: `SELECT image_drive_file_id, image_mimetype` | **sigue** |
| 4 | ¿Tiene Imagen? | if | decisión | corta |
| 5 | Error3 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 6 | Descargar de Drive | googleDrive | Google Drive download | **sigue** |
| 7 | Responder Sin Imagen | respondToWebhook | responde noData · HTTP 204 | corta |
| 8 | Responder Binario | respondToWebhook | responde binary · HTTP 200 | corta |

### POST `/services/image/upload`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POS services/image/upload | webhook | POST /services/image/upload · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada2 | code | JS 1254 chars | corta |
| 3 | Subir a Drive | googleDrive | Google Drive | **sigue** |
| 4 | Leer Imagen Anterior | postgres | SQL: `SELECT image_drive_file_id FROM public.service_catalog` | **sigue** |
| 5 | Error3 | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 6 | Guardar en service_catalog | postgres | SQL (escribe): `UPDATE public.service_catalog SET image_filename      = $2,` | **sigue** |
| 7 | Borrar Imagen Anterior de Drive | googleDrive | Google Drive deleteFile | **sigue** |
| 8 | Formatear Respuesta2 | code | JS 553 chars | **sigue** |
| 9 | Responder2 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/services/bookable-online`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POSt services/bookable-online | webhook | POST /services/bookable-online · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada3 | code | JS 961 chars | corta |
| 3 | Actualizar Flag | postgres | SQL (escribe): `UPDATE public.service_catalog SET bookable_online = $2` | **sigue** |
| 4 | Formatear Respuesta3 | code | JS 323 chars | corta |
| 5 | Responder3 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/services/lab-work`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST services/lab-work | webhook | POST /services/lab-work · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada Lab | code | JS 1412 chars | corta |
| 3 | Actualizar Flag Lab | postgres | SQL (escribe): `UPDATE public.service_catalog SET is_lab = $2,` | **sigue** |
| 4 | Formatear Respuesta Lab | code | JS 424 chars | corta |
| 5 | Responder Lab | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

## Nodos sin conexión a una entrada (5)

Código muerto o desconectado: confirmar antes de migrar.

- /services (webhook)
- Buscar Servicios Agendables (postgres)
- Formatear Respuesta (code)
- Responder (respondToWebhook)
- GET /services_noauth (webhook)
