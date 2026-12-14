<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Aesthetic Record

- **id n8n:** `fkeWqSieVreTsDR5` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Aesthetic Record.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 77
- **actualizado en n8n:** 2026-11-04T20:32:11.398Z

## Entradas (22)

### GET `/measurement-units`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET measurement-units | webhook | GET /measurement-units · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | GET measurement-units · SQL | postgres | SQL: `SELECT * FROM public.measurement_units_list();` | **sigue** |
| 3 | GET measurement-units · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/measurement-units/save`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST measurement-units/save | webhook | POST /measurement-units/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST measurement-units/save · SQL | postgres | SQL: `SELECT * FROM public.measurement_unit_save($1::jsonb);` | **sigue** |
| 3 | POST measurement-units/save · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/measurement-units/delete`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST measurement-units/delete | webhook | POST /measurement-units/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST measurement-units/delete · SQL | postgres | SQL: `SELECT * FROM public.measurement_unit_delete($1::integer);` | **sigue** |
| 3 | POST measurement-units/delete · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### GET `/services/units`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET services/units | webhook | GET /services/units · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | GET services/units · SQL | postgres | SQL: `SELECT * FROM public.service_units_list();` | **sigue** |
| 3 | GET services/units · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/services/unit/save`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST services/unit/save | webhook | POST /services/unit/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST services/unit/save · SQL | postgres | SQL: `SELECT * FROM public.service_unit_save(NULLIF($1, '')::integer, NULLIF($2, '')::integer);` | **sigue** |
| 3 | POST services/unit/save · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### GET `/services/aesthetic-config`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET services/aesthetic-config | webhook | GET /services/aesthetic-config · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | GET services/aesthetic-config · SQL | postgres | SQL: `SELECT * FROM public.service_aesthetic_config_list();` | **sigue** |
| 3 | GET services/aesthetic-config · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/services/aesthetic-config/save`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST services/aesthetic-config/save | webhook | POST /services/aesthetic-config/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST services/aesthetic-config/save · SQL | postgres | SQL: `SELECT * FROM public.service_aesthetic_config_save($1::jsonb, NULLIF($2, '')::uuid);` | **sigue** |
| 3 | POST services/aesthetic-config/save · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### GET `/services/consent-templates`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET services/consent-templates | webhook | GET /services/consent-templates · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | GET services/consent-templates · SQL | postgres | SQL: `SELECT * FROM public.service_consent_templates_list();` | **sigue** |
| 3 | GET services/consent-templates · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/services/consent-templates/save`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST services/consent-templates/save | webhook | POST /services/consent-templates/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST services/consent-templates/save · SQL | postgres | SQL: `SELECT * FROM public.service_consent_template_save($1::jsonb, NULLIF($2, '')::uuid);` | **sigue** |
| 3 | POST services/consent-templates/save · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### GET `/aesthetic/sessions`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET aesthetic/sessions | webhook | GET /aesthetic/sessions · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | GET aesthetic/sessions · SQL | postgres | SQL: `SELECT public.aesthetic_sessions_list($1::uuid) AS sessions;` | **sigue** |
| 3 | GET aesthetic/sessions · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/sessions/save`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/sessions/save | webhook | POST /aesthetic/sessions/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST aesthetic/sessions/save · SQL | postgres | SQL (escribe): `SELECT public.aesthetic_session_save($1::jsonb, NULLIF($2, '')::uuid) AS session;` | **sigue** |
| 3 | POST aesthetic/sessions/save · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/sessions/delete`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/sessions/delete | webhook | POST /aesthetic/sessions/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST aesthetic/sessions/delete · SQL | postgres | SQL: `SELECT * FROM public.aesthetic_session_delete($1::bigint, NULLIF($2, '')::uuid);` | **sigue** |
| 3 | POST aesthetic/sessions/delete · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/sessions/close`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/sessions/close | webhook | POST /aesthetic/sessions/close · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST aesthetic/sessions/close · SQL | postgres | SQL (escribe): `SELECT public.aesthetic_session_close(NULLIF($1, '')::bigint, $2::jsonb, NULLIF($3, '')::uuid) AS session;` | **sigue** |
| 3 | POST aesthetic/sessions/close · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/sessions/void`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/sessions/void | webhook | POST /aesthetic/sessions/void · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST aesthetic/sessions/void · SQL | postgres | SQL: `SELECT public.aesthetic_session_void(NULLIF($1, '')::bigint, $2, NULLIF($3, '')::uuid) AS session;` | **sigue** |
| 3 | POST aesthetic/sessions/void · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/sessions/link_invoice`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/sessions/link_invoice | webhook | POST /aesthetic/sessions/link_invoice · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST aesthetic/sessions/link_invoice · SQL | postgres | SQL (escribe): `SELECT public.aesthetic_session_link_invoice(NULLIF($1, '')::bigint, NULLIF($2, '')::integer, NULLIF($3, '')::uuid) AS session;` | **sigue** |
| 3 | POST aesthetic/sessions/link_invoice · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/notes/add`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/notes/add | webhook | POST /aesthetic/notes/add · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST aesthetic/notes/add · SQL | postgres | SQL: `SELECT public.aesthetic_note_add(NULLIF($1, '')::bigint, $2::jsonb, NULLIF($3, '')::uuid) AS session;` | **sigue** |
| 3 | POST aesthetic/notes/add · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/photos/alignment`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/photos/alignment | webhook | POST /aesthetic/photos/alignment · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST aesthetic/photos/alignment · SQL | postgres | SQL: `SELECT * FROM public.aesthetic_photo_set_alignment($1, NULLIF($2, '')::jsonb);` | **sigue** |
| 3 | POST aesthetic/photos/alignment · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/photos/upload`

Complejidad **M** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/photos/upload | webhook | POST /aesthetic/photos/upload · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Photo · validar | code | JS 1006 chars | **sigue** |
| 3 | Photo · subir a Drive | googleDrive | Google Drive | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Photo · guardar | postgres | SQL: `SELECT public.aesthetic_photo_add($1::bigint, $2, $3, $4, $5, $6, $7, NULLIF($8, '')::jsonb, NULLIF($9, '')::uuid, $10) AS photo;` | **sigue** |
| 6 | Error | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Photo · OK | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/aesthetic/photos/delete`

Complejidad **M** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/photos/delete | webhook | POST /aesthetic/photos/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Photo delete · SQL | postgres | SQL: `SELECT * FROM public.aesthetic_photo_delete($1);` | **sigue** |
| 3 | Photo delete · ¿hay archivo? | if | decisión | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Photo delete · borrar de Drive | googleDrive | Google Drive deleteFile | **sigue** |
| 6 | Photo delete · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 7 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/aesthetic/consents/sign`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/consents/sign | webhook | POST /aesthetic/consents/sign · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Consents · validar | code | JS 776 chars | **sigue** |
| 3 | Consents · subir firma | googleDrive | Google Drive | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Consents · guardar | postgres | SQL (escribe): `SELECT public.aesthetic_consents_sign($1::bigint, $2::jsonb, $3, $4, NULLIF($5, '')::uuid) AS session;` | **sigue** |
| 6 | Error | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Consents · OK | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/aesthetic/consents/reuse`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST aesthetic/consents/reuse | webhook | POST /aesthetic/consents/reuse · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST aesthetic/consents/reuse · SQL | postgres | SQL (escribe): `SELECT public.aesthetic_consents_sign(NULLIF($1, '')::bigint, $2::jsonb, NULL, NULL, NULLIF($3, '')::uuid) AS session;` | **sigue** |
| 3 | POST aesthetic/consents/reuse · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### GET `/aesthetic/file`

Complejidad **M** · SQL 1 lee / 0 escribe · 1 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET aesthetic/file | webhook | GET /aesthetic/file · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | File · buscar | postgres | SQL: `SELECT * FROM public.aesthetic_file_get($1);` | **sigue** |
| 3 | File · ¿existe? | if | decisión | corta |
| 4 | Map error | code | JS 1339 chars | corta |
| 5 | File · descargar de Drive | googleDrive | Google Drive download | corta |
| 6 | File · no existe | respondToWebhook | responde json · HTTP 404 | corta |
| 7 | Error | respondToWebhook | responde json · HTTP 400 | corta |
| 8 | File · responder binario | respondToWebhook | responde binary · HTTP 200 | corta |
