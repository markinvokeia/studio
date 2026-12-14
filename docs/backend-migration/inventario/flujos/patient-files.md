<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Patient Files

- **id n8n:** `6qYuUm2akB0vuXXQ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Patient Files.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 40
- **actualizado en n8n:** 2026-12-02T22:10:29.000Z

## Notas del flujo

> ## Patient Files — fotos y archivos del paciente
> 
> Flujo NUEVO (no reemplaza "Documents CRUD"). Requiere database/scripts/179.
> 
> Los archivos están en la carpeta de Drive del paciente (sub-flujo "Get or Create Drive Folder"). La base guarda el nombre dado, la subida, las etiquetas, las anotaciones y las versiones editadas (la anterior queda en Drive, oculta).
> 
> El binario se sigue leyendo con GET api/users/document?id=.
> 
> Errores: 'FILES:<CODIGO>|<detalle>' ⇒ 400 { success:false, code, detail }.
> 
> Generado por scripts/n8n/generate-patient-files-workflow.mjs — no editar a mano.

## Entradas (8)

### GET `/patient-files`

Complejidad **M** · SQL 1 lee / 0 escribe · 3 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET patient-files | webhook | GET /patient-files · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | List · validar | code | JS 178 chars | **sigue** |
| 3 | List · carpeta | executeWorkflow | subflujo → **Get or Create Drive Folder** | **sigue** |
| 4 | Map error | code | JS 1041 chars | corta |
| 5 | List · archivos de Drive | googleDrive | Google Drive fileFolder | **sigue** |
| 6 | Error | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | List · juntar Drive | code | JS 646 chars | corta |
| 8 | List · datos | postgres | SQL: `SELECT public.patient_files_list(NULLIF($1, '')::uuid) AS meta;` | **sigue** |
| 9 | List · OK | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/patient-files/upload`

Complejidad **M** · SQL 0 lee / 1 escribe · 3 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST patient-files/upload | webhook | POST /patient-files/upload · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Upload · validar | code | JS 987 chars | **sigue** |
| 3 | Upload · carpeta | executeWorkflow | subflujo → **Get or Create Drive Folder** | **sigue** |
| 4 | Map error | code | JS 1041 chars | corta |
| 5 | Upload · archivo | code | JS 138 chars | corta |
| 6 | Error | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Upload · subir a Drive | googleDrive | Google Drive | **sigue** |
| 8 | Upload · guardar | postgres | SQL (escribe): `SELECT public.patient_file_register(NULLIF($1, '')::uuid, $2, $3, $4, $5, NULLIF($6, '')::bigint, NULLIF($7, '')::jsonb, NULLIF($8, '')::uuid) AS file;` | **sigue** |
| 9 | Upload · OK | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/patient-files/replace`

Complejidad **M** · SQL 0 lee / 1 escribe · 3 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST patient-files/replace | webhook | POST /patient-files/replace · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Replace · validar | code | JS 1015 chars | **sigue** |
| 3 | Replace · carpeta | executeWorkflow | subflujo → **Get or Create Drive Folder** | **sigue** |
| 4 | Map error | code | JS 1041 chars | corta |
| 5 | Replace · archivo | code | JS 139 chars | corta |
| 6 | Error | respondToWebhook | responde json · HTTP 400 | corta |
| 7 | Replace · subir a Drive | googleDrive | Google Drive | **sigue** |
| 8 | Replace · guardar | postgres | SQL (escribe): `SELECT public.patient_file_replace(NULLIF($1, '')::bigint, NULLIF($2, '')::uuid, $3, $4, NULLIF($5, '')::bigint, NULLIF($6, '')::jsonb, NULLIF($7, '')::uuid) AS` | **sigue** |
| 9 | Replace · OK | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/patient-files/update`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST patient-files/update | webhook | POST /patient-files/update · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST patient-files/update · SQL | postgres | SQL (escribe): `SELECT public.patient_file_update($1::jsonb, NULLIF($2, '')::uuid) AS file;` | **sigue** |
| 3 | POST patient-files/update · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1041 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/patient-files/annotations/save`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST patient-files/annotations/save | webhook | POST /patient-files/annotations/save · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST patient-files/annotations/save · SQL | postgres | SQL (escribe): `SELECT public.patient_file_annotation_save($1::jsonb, NULLIF($2, '')::uuid) AS file;` | **sigue** |
| 3 | POST patient-files/annotations/save · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1041 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/patient-files/annotations/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST patient-files/annotations/delete | webhook | POST /patient-files/annotations/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | POST patient-files/annotations/delete · SQL | postgres | SQL (escribe): `SELECT public.patient_file_annotation_delete(NULLIF($1, '')::bigint, NULLIF($2, '')::uuid) AS file;` | **sigue** |
| 3 | POST patient-files/annotations/delete · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1041 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### GET `/patient-files/tags`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET patient-files/tags | webhook | GET /patient-files/tags · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | GET patient-files/tags · SQL | postgres | SQL: `SELECT public.patient_file_tags_catalog() AS tags;` | **sigue** |
| 3 | GET patient-files/tags · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 4 | Map error | code | JS 1041 chars | corta |
| 5 | Error | respondToWebhook | responde json · HTTP 400 | corta |

### POST `/patient-files/delete`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST patient-files/delete | webhook | POST /patient-files/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Delete · SQL | postgres | SQL: `SELECT * FROM public.patient_file_delete(NULLIF($1, '')::uuid, $2, $3, NULLIF($4, '')::uuid);` | **sigue** |
| 3 | Delete · borrar de Drive | googleDrive | Google Drive deleteFile | **sigue** |
| 4 | Map error | code | JS 1041 chars | corta |
| 5 | Delete · OK | respondToWebhook | responde json · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde json · HTTP 400 | corta |
