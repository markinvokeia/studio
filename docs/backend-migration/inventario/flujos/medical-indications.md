<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Medical Indications

- **id n8n:** `HAbJutifgWMofz0m` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Medical Indications.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 34
- **actualizado en n8n:** 2026-07-03T17:57:30.963Z

## Notas del flujo

> ## Medical Instruction Templates — List
> 
> **GET** `/webhook/medical-instruction-templates`
> 
> **Query params:**
> - `search`: optional, filters by name (ILIKE)
> - `page`: optional, default 1
> - `limit`: optional, default 25
> 
> **Response 200:** array of `MedicalInstructionTemplate`.

> ## Medical Instruction Templates — Upsert
> 
> **POST** `/webhook/medical-instruction-templates/upsert`
> 
> Crea o actualiza una plantilla de indicación médica.
> 
> **Request body:**
> ```json
> {
>   "id": "uuid (opcional)",
>   "name": "Post-extracción",
>   "description": "opcional",

> ## Medical Instruction Templates — Delete
> 
> **DELETE** `/webhook/medical-instruction-templates/delete`
> 
> **Request body:** `{ "id": "uuid" }`
> 
> **Response 200:** `{ "success": true, "code": 200, "id": "..." }`

> ## Patient Medical Instructions — List
> 
> **GET** `/webhook/patient-medical-instructions`
> 
> **Query params:**
> - `patient_id`: required (uuid)
> 
> **Response 200:** array of `PatientMedicalInstruction` for that patient, más recientes primero.

> ## Patient Medical Instructions — Upsert
> 
> **POST** `/webhook/patient-medical-instructions/upsert`
> 
> Crea o actualiza una indicación médica ya resuelta (con variables inyectadas) para un paciente.
> 
> **Request body:**
> ```json
> {
>   "id": "uuid (opcional)",
>   "patient_id": "uuid",
>   "fecha": "2026-07-03",

> ## Patient Medical Instructions — Delete
> 
> **DELETE** `/webhook/patient-medical-instructions/delete`
> 
> **Request body:** `{ "id": "uuid" }`
> 
> **Response 200:** `{ "success": true, "code": 200, "id": "..." }`

## Entradas (6)

### GET `/medical-instruction-templates`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | TPL List — Webhook | webhook | GET /medical-instruction-templates · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | TPL List — Parse Query | code | JS 406 chars | corta |
| 3 | TPL List — Query | postgres | SQL: `SELECT id::text AS id,` | corta |
| 4 | TPL List — Format Array | code | JS 63 chars | corta |
| 5 | TPL List — Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/medical-instruction-templates/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | TPL Upsert — Webhook | webhook | POST /medical-instruction-templates/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | TPL Upsert — Parse Input | code | JS 1390 chars | corta |
| 3 | TPL Upsert — Save | postgres | SQL (escribe): `INSERT INTO medical_instruction_templates ( id, name, description, content_html, is_active, created_at, updated_at` | corta |
| 4 | TPL Upsert — Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |

### DELETE `/medical-instruction-templates/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 2 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | TPL Delete — Webhook | webhook | DELETE /medical-instruction-templates/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | TPL Delete — Parse Input | code | JS 270 chars | corta |
| 3 | TPL Delete — Delete | postgres | SQL (escribe): `DELETE FROM medical_instruction_templates WHERE id = '{{ $json.id }}'::uuid` | corta |
| 4 | TPL Delete — Build Response | code | JS 215 chars | corta |
| 5 | TPL Delete — Respond | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |

### GET `/patient-medical-instructions`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | PMI List — Webhook | webhook | GET /patient-medical-instructions · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | PMI List — Parse Query | code | JS 590 chars | corta |
| 3 | PMI List — Query | postgres | SQL: `SELECT id::text AS id,` | corta |
| 4 | PMI List — Format Array | code | JS 63 chars | corta |
| 5 | PMI List — Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |

### POST `/patient-medical-instructions/upsert`

Complejidad **S** · SQL 0 lee / 1 escribe · 1 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | PMI Upsert — Webhook | webhook | POST /patient-medical-instructions/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | PMI Upsert — Parse Input | code | JS 1873 chars | corta |
| 3 | PMI Upsert — Save | postgres | SQL (escribe): `INSERT INTO patient_medical_instructions ( id, patient_id, fecha, numero_diente, doctor_id, doctor_name, template_id, template_name, content_html, created_at, u` | corta |
| 4 | PMI Upsert — Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |

### DELETE `/patient-medical-instructions/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 2 code · flags: `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | PMI Delete — Webhook | webhook | DELETE /patient-medical-instructions/delete · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | PMI Delete — Parse Input | code | JS 270 chars | corta |
| 3 | PMI Delete — Delete | postgres | SQL (escribe): `DELETE FROM patient_medical_instructions WHERE id = '{{ $json.id }}'::uuid` | corta |
| 4 | PMI Delete — Build Response | code | JS 215 chars | corta |
| 5 | PMI Delete — Respond | respondToWebhook | responde json · HTTP ={{ $json.code }} | corta |
