<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Users — Signature Upload

- **id n8n:** `QZducsMPFOrMWZpJ` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Users — Signature Upload.json`
- **módulo:** Usuarios, pacientes, roles y permisos (ola 3) · **nodos:** 21
- **actualizado en n8n:** 2026-08-19T22:23:30.382Z

## Entradas (3)

### DELETE `/users/signature/delete`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users/signature/delete | webhook | DELETE /users/signature/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada | code | JS 392 chars | corta |
| 3 | Limpiar en users | postgres | SQL (escribe): `WITH previous AS ( SELECT signature_drive_file_id` | **sigue** |
| 4 | Borrar de Drive | googleDrive | Google Drive deleteFile | **sigue** |
| 5 | Formatear Respuesta | code | JS 404 chars | corta |
| 6 | Responder | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### GET `/users/signature`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SIN_AUTH` `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET users/signature | webhook | GET /users/signature · auth=none · respuesta=responseNode | corta |
| 2 | Validar Entrada1 | code | JS 396 chars | corta |
| 3 | Leer Firma | postgres | SQL: `SELECT signature_drive_file_id, signature_mimetype` | **sigue** |
| 4 | ¿Tiene Firma? | if | decisión | corta |
| 5 | Descargar de Drive | googleDrive | Google Drive download | corta |
| 6 | Responder Sin Firma | respondToWebhook | responde noData · HTTP 204 | corta |
| 7 | Responder Binario | respondToWebhook | responde binary · HTTP 200 | corta |

### POST `/users/signature/upload`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | users/signature/upload | webhook | POST /users/signature/upload · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Entrada2 | code | JS 1211 chars | corta |
| 3 | Subir a Drive | googleDrive | Google Drive | corta |
| 4 | Leer Firma Anterior | postgres | SQL: `SELECT signature_drive_file_id FROM public.users` | **sigue** |
| 5 | Guardar en users | postgres | SQL (escribe): `UPDATE public.users SET signature_filename      = $2,` | **sigue** |
| 6 | Borrar Firma Anterior de Drive | googleDrive | Google Drive deleteFile | **sigue** |
| 7 | Formatear Respuesta1 | code | JS 544 chars | corta |
| 8 | Responder1 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |
