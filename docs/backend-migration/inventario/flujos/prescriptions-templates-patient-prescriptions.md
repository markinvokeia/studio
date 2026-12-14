<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Prescriptions — Templates & Patient Prescriptions

- **id n8n:** `gcOD3BHAeB8hCnhF` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Prescriptions — Templates & Patient Prescriptions.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 37
- **actualizado en n8n:** 2026-08-19T22:28:21.602Z

## Notas del flujo

> ## Prescription Templates — List
> 
> **GET** `/webhook/prescription-templates`
> 
> **Query params:**
> - `search`: opcional, filtra por nombre (ILIKE)
> - `page` / `limit`: opcionales, paginación
> 
> **Response 200:** array de `PrescriptionTemplate`.
> 
> Requiere `database/scripts/068_20260819_prescriptions-and-doctor-signature.sql`.

> ## Prescription Templates — Upsert
> 
> **POST** `/webhook/prescription-templates/upsert`
> 
> **Body:** `{ id?, name, description?, content_html, is_active }`
> 
> Si no llega `id` se genera uno nuevo (uuid v4).
> 
> **Response 200:** el `PrescriptionTemplate` guardado.

> ## Prescription Templates — Delete
> 
> **DELETE** `/webhook/prescription-templates/delete`
> 
> **Body:** `{ id }` (uuid)
> 
> Las recetas ya emitidas conservan `template_name` y su `content_html`:
> la FK `patient_prescriptions.template_id` es `ON DELETE SET NULL`.
> 
> **Response 200:** `{ success: true, code: 200, id }`.

> ## Patient Prescriptions — List
> 
> **GET** `/webhook/patient-prescriptions`
> 
> **Query params:**
> - `patient_id`: obligatorio (uuid)
> 
> **Response 200:** array de `PatientPrescription`, más recientes primero.
> Cada receta trae `items[]` agregado con `json_agg` (array vacío si no hay líneas).

> ## Patient Prescriptions — Upsert
> 
> **POST** `/webhook/patient-prescriptions/upsert`
> 
> **Body:** `{ id?, patient_id, doctor_id, doctor_name?, fecha,
> template_id?, template_name?, diagnostico?, notas?, content_html, items[] }`
> 
> Cada `item`: `{ medicamento_id?, medicamento_texto, presentacion?, dosis?,
> via_administracion?, frecuencia?, duracion_dias?, cantidad?, fecha_inicio?,
> fecha_fin?, indicaciones?, registrar_en_anamnesis }`
> 
> **Sincronización con la anamnesis (importante):**

> ## Patient Prescriptions — Delete
> 
> **DELETE** `/webhook/patient-prescriptions/delete`
> 
> **Body:** `{ id }` (uuid)
> 
> Una sola sentencia: los ítems se van por `ON DELETE CASCADE` y con
> ellos las filas de anamnesis que habían generado.
> 
> **Response 200:** `{ success: true, code: 200, id }`.

## Entradas (6)

### GET `/prescription-templates`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SIN_AUTH` `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | RXT List — Webhook | webhook | GET /prescription-templates · auth=none · respuesta=responseNode | corta |
| 2 | RXT List — Parse Query | code | JS 1571 chars | corta |
| 3 | RXT List — Query | postgres | SQL: `SELECT id::text AS id,` | corta |
| 4 | RXT List — Format Array | code | JS 64 chars | corta |
| 5 | RXT List — Respond 200 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/prescription-templates/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 1 code · flags: `SIN_AUTH` `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | RXT Upsert — Webhook | webhook | POST /prescription-templates/upsert · auth=none · respuesta=responseNode | corta |
| 2 | RXT Upsert — Parse Input | code | JS 1743 chars | corta |
| 3 | RXT Upsert — Save | postgres | SQL (escribe): `INSERT INTO prescription_templates ( id, name, description, content_html, is_active, created_at, updated_at` | corta |
| 4 | RXT Upsert — Fetch | postgres | SQL: `SELECT id::text AS id,` | corta |
| 5 | RXT Upsert — Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |

### DELETE `/prescription-templates/delete`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `SIN_AUTH` `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | RXT Delete — Webhook | webhook | DELETE /prescription-templates/delete · auth=none · respuesta=responseNode | corta |
| 2 | RXT Delete — Parse Input | code | JS 1309 chars | corta |
| 3 | RXT Delete — Delete | postgres | SQL (escribe): `DELETE FROM prescription_templates WHERE id = '{{ $json.id }}'::uuid` | corta |
| 4 | RXT Delete — Build Response | code | JS 213 chars | corta |
| 5 | RXT Delete — Respond | respondToWebhook | responde json · HTTP 200 | corta |

### GET `/patient-prescriptions`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SIN_AUTH` `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | RX List — Webhook | webhook | GET /patient-prescriptions · auth=none · respuesta=responseNode | corta |
| 2 | RX List — Parse Query | code | JS 1451 chars | corta |
| 3 | RX List — Query | postgres | SQL: `SELECT p.id::text          AS id,` | corta |
| 4 | RX List — Format Array | code | JS 69 chars | corta |
| 5 | RX List — Respond 200 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/patient-prescriptions/upsert`

Complejidad **M** · SQL 1 lee / 2 escribe · 1 code · flags: `SIN_AUTH` `SQL_INTERPOLADO` `VARIAS_ESCRITURAS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | RX Upsert — Webhook | webhook | POST /patient-prescriptions/upsert · auth=none · respuesta=responseNode | corta |
| 2 | RX Upsert — Parse Input | code | JS 3115 chars | corta |
| 3 | RX Upsert — Save | postgres | SQL (escribe): `INSERT INTO patient_prescriptions ( id, patient_id, doctor_id, doctor_name, fecha,` | corta |
| 4 | RX Upsert — Sync Anamnesis | postgres | SQL (escribe): `INSERT INTO historial_medicamentos_paciente ( paciente_id, medicamento_id, medicamento_texto, dosis, frecuencia,` | corta |
| 5 | RX Upsert — Fetch | postgres | SQL: `SELECT p.id::text          AS id,` | corta |
| 6 | RX Upsert — Respond 200 | respondToWebhook | responde json · HTTP 200 | corta |

### DELETE `/patient-prescriptions/delete`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `SIN_AUTH` `SQL_INTERPOLADO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | RX Delete — Webhook | webhook | DELETE /patient-prescriptions/delete · auth=none · respuesta=responseNode | corta |
| 2 | RX Delete — Parse Input | code | JS 1309 chars | corta |
| 3 | RX Delete — Delete | postgres | SQL (escribe): `DELETE FROM patient_prescriptions WHERE id = '{{ $json.id }}'::uuid` | corta |
| 4 | RX Delete — Build Response | code | JS 212 chars | corta |
| 5 | RX Delete — Respond | respondToWebhook | responde json · HTTP 200 | corta |
