<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Documents CRUD

- **id n8n:** `SXWKsExcMUWzBcda` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Documents CRUD.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 24
- **actualizado en n8n:** 2026-06-12T16:46:08.413Z

## Notas del flujo

> # IMPORT DOCUMENT

> # LIST DOCUMENTS

> # GET DOCUMENT CONTENT

> # DELETE DOCUMENT

## Entradas (4)

### POST `/api/users/import`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/users/import | webhook | POST /api/users/import · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get or Create Drive Folder | executeWorkflow | subflujo → **Get or Create Drive Folder** | corta |
| 3 | Set data | set |  | corta |
| 4 | Upload file | googleDrive | Google Drive | corta |
| 5 | Created: Document uploaded | respondToWebhook | responde json · HTTP 201 | corta |

### GET `/api/users/documents`

Complejidad **S** · SQL 0 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/users/documents | webhook | GET /api/users/documents · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get or Create Drive Folder1 | executeWorkflow | subflujo → **Get or Create Drive Folder** | corta |
| 3 | Search files | googleDrive | Google Drive fileFolder | corta |
| 4 | Format response | code | JS 160 chars | corta |
| 5 | OK: Documents list | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/api/users/document`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/users/document | webhook | GET /api/users/document · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get or Create Drive Folder2 | executeWorkflow | subflujo → **Get or Create Drive Folder** | corta |
| 3 | Download file | googleDrive | Google Drive download | **sigue** |
| 4 | OK: Document content | respondToWebhook | responde binary · HTTP 200 | corta |
| 5 | Error: Not found | respondToWebhook | responde json · HTTP 404 | corta |

### DELETE `/api/users/document`

Complejidad **S** · SQL 0 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | api/users/document | webhook | GET /api/users/document · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get or Create Drive Folder2 | executeWorkflow | subflujo → **Get or Create Drive Folder** | corta |
| 3 | Download file | googleDrive | Google Drive download | **sigue** |
| 4 | OK: Document content | respondToWebhook | responde binary · HTTP 200 | corta |
| 5 | Error: Not found | respondToWebhook | responde json · HTTP 404 | corta |

## Nodos sin conexión a una entrada (5)

Código muerto o desconectado: confirmar antes de migrar.

- Get or Create Drive Folder3 (executeWorkflow)
- Error: Not found1 (respondToWebhook)
- api/users/document2 (webhook)
- Delete a file (googleDrive)
- Deleted (respondToWebhook)
