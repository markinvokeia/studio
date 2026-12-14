<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Clinic History Workflows

- **id n8n:** `eJ2N55rdjp5QNYpt` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Clinic History Workflows.json`
- **módulo:** Historia clínica y módulos clínicos (ola 6) · **nodos:** 156
- **actualizado en n8n:** 2026-12-01T13:24:50.835Z

## Notas del flujo

> ## Clinic History - Anamnesis

> ## Clinic History - Timeline

> ## CRUD  Antecedentes personales

> ## CRUD  Antecedentes familiares

> ## CRUD Alergias

> ## CRUD Medicamentos actuales

> ## CRUD HABITOS

> ## CRUD Sesiones Clínicas

> ## Get and insert treatments

## Entradas (26)

### GET `/filter_users`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook36 | webhook | GET /filter_users · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Filter USERS | postgres | SQL: `WITH normalized AS ( SELECT unaccent(lower('{{ $json.query.search }}')) AS q` | corta |
| 3 | Code22 | code | JS 576 chars | corta |

### GET `/antecedentes_personales`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook37 | webhook | GET /antecedentes_personales · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Filter antecedentes_personales | postgres | SQL: `select ap.id, ap.padecimiento_id as nombre, ap.comentarios from antecedentes_personales ap` | corta |

### GET `/antecedentes_familiares`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook38 | webhook | GET /antecedentes_familiares · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Filter antecedentes_familiares | postgres | SQL: `select af.id, af.padecimiento_id as nombre, af.comentarios, af.parentesco from antecedentes_familiares af` | corta |

### GET `/antecedentes_alergias`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook39 | webhook | GET /antecedentes_alergias · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Filter antecedentes_alergias | postgres | select en `alergias_paciente` | corta |

### GET `/antecedentes_medicamentos`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook40 | webhook | GET /antecedentes_medicamentos · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Filter antecedentes_medicamentos | postgres | SQL: `SELECT mp.id, medicamento_id, cm.nombre_generico as medicamento_nombre, dosis, frecuencia, fecha_inicio, fecha_fin, motivo FROM historial_medicamentos_paciente ` | corta |

### GET `/habitos_paciente`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | Webhook42 | webhook | GET /habitos_paciente · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Filter habitos_paciente | postgres | select en `habitos_paciente` | corta |

### DELETE `/antecedentes_personales/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | antecedentes_personales/delete | webhook | DELETE /antecedentes_personales/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete table or rows2 | postgres | deleteTable en `antecedentes_personales` | **sigue** |
| 3 | Success8 | set |  | corta |
| 4 | Error12 | set |  | corta |

### POST `/antecedentes_familiares/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | antecedentes_familiares/upsert | webhook | POST /antecedentes_familiares/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | If5 | if | decisión | corta |
| 3 | Update rows in a table4 | postgres | update en `antecedentes_familiares` | **sigue** |
| 4 | Insert rows in a table4 | postgres | SQL: `` | **sigue** |
| 5 | Success9 | set |  | corta |
| 6 | Error13 | set |  | corta |
| 7 | Success10 | set |  | corta |
| 8 | Error14 | set |  | corta |

### POST `/alergias/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | alergias/upsert | webhook | POST /alergias/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If6 | if | decisión | corta |
| 3 | Update rows in a table5 | postgres | update en `alergias_paciente` | **sigue** |
| 4 | Insert rows in a table5 | postgres | SQL: `` | **sigue** |
| 5 | Success12 | set |  | corta |
| 6 | Error16 | set |  | corta |
| 7 | Success13 | set |  | corta |
| 8 | Error17 | set |  | corta |

### DELETE `/alergias/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | alergias/delete | webhook | DELETE /alergias/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete table or rows4 | postgres | deleteTable en `alergias_paciente` | **sigue** |
| 3 | Success14 | set |  | corta |
| 4 | Error18 | set |  | corta |

### POST `/antecedentes_personales/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | antecedentes_personales/upsert | webhook | POST /antecedentes_personales/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | If4 | if | decisión | corta |
| 3 | Update rows in a table1 | postgres | update en `antecedentes_personales` | **sigue** |
| 4 | Insert rows in a table3 | postgres | SQL: `` | **sigue** |
| 5 | Success8 | set |  | corta |
| 6 | Error12 | set |  | corta |

### GET `/user/antecedentes_personales`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user/antecedentes_personales | webhook | GET /user/antecedentes_personales · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Execute a SQL query4 | postgres | SQL: `SELECT a.id ,` | **sigue** |
| 3 | Code in JavaScript4 | code | JS 20 chars | corta |
| 4 | Error12 | set |  | corta |

### GET `/user/antecedentes_familiares`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SQL_INTERPOLADO` `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | user/antecedentes_familiares | webhook | GET /user/antecedentes_familiares · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Execute a SQL query5 | postgres | SQL: `SELECT a.id ,` | **sigue** |
| 3 | Code in JavaScript5 | code | JS 20 chars | corta |
| 4 | Error23 | set |  | corta |

### DELETE `/antecedentes_familiares/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | antecedentes_familiares/delete | webhook | DELETE /antecedentes_familiares/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete table or rows3 | postgres | deleteTable en `antecedentes_familiares` | **sigue** |
| 3 | Success11 | set |  | corta |
| 4 | Error15 | set |  | corta |

### DELETE `/medicamentos/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | medicamentos/delete | webhook | DELETE /medicamentos/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table8 | postgres | deleteTable en `historial_medicamentos_paciente` | **sigue** |
| 3 | Success17 | set |  | corta |
| 4 | Error21 | set |  | corta |

### POST `/medicamentos/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | medicamentos/upsert | webhook | POST /medicamentos/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | **sigue** |
| 2 | If7 | if | decisión | corta |
| 3 | Update rows in a table6 | postgres | update en `historial_medicamentos_paciente` | **sigue** |
| 4 | Insert rows in a table7 | postgres | SQL: `` | **sigue** |
| 5 | Success15 | set |  | corta |
| 6 | Error19 | set |  | corta |
| 7 | Success16 | set |  | corta |
| 8 | Error20 | set |  | corta |

### POST `/habitos_paciente/upsert`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | habitos/upsert | webhook | POST /habitos_paciente/upsert · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | If8 | if | decisión | corta |
| 3 | Update rows in a table3 | postgres | update en `habitos_paciente` | **sigue** |
| 4 | Insert rows in a table6 | postgres | SQL: `` | **sigue** |
| 5 | Success18 | set |  | corta |
| 6 | Error24 | set |  | corta |

### DELETE `/sesiones/delete`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | sesiones/delete | webhook | DELETE /sesiones/delete · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Delete rows in a table | postgres | deleteTable en `sesiones_clinicas` | **sigue** |
| 3 | Success21 | set |  | corta |
| 4 | Error29 | set |  | corta |

### GET `/sesiones/details`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | sesiones/details | webhook | GET /sesiones/details · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Get session details | postgres | SQL: `SELECT sc.id AS sesion_id,` | corta |

### GET `/sesiones/attachment`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: `BINARIO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | sesiones/attachment | webhook | GET /sesiones/attachment · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get attachement details | postgres | select en `attachments` | corta |
| 3 | Download file | googleDrive | Google Drive download | corta |
| 4 | OK: Attachment file | respondToWebhook | responde binary · HTTP 200 | corta |

### GET `/sesiones/attachments-by-patient`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | sesiones/attachments-by-patient | webhook | GET /sesiones/attachments-by-patient · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Get patient session attachments | postgres | SQL: `SELECT a.id,` | corta |
| 3 | OK: Session attachments list | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### GET `/patient_sessions`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /patient_sessions | webhook | GET /patient_sessions · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Filter patient sessions | postgres | SQL: `WITH todas_las_sesiones AS ( SELECT` | **sigue** |
| 3 | Code23 | code | JS 145 chars | corta |

### GET `/patient_odontograms`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `ULTIMO_NODO_TODOS`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET /patient_odontograms | webhook | GET /patient_odontograms · auth=jwtAuth · respuesta=lastNode/allEntries | corta |
| 2 | Filter patient odontograms | postgres | SQL: `SELECT sc.id,` | corta |
| 3 | Code30 | code | JS 20 chars | corta |

### POST `/sesiones/upsert`

Complejidad **XL** · SQL 6 lee / 4 escribe · 9 code · flags: `SQL_INTERPOLADO` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | sesiones/upsert1 | webhook | POST /sesiones/upsert · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | If15 | if | decisión | corta |
| 3 | Update session1 | postgres | update en `sesiones_clinicas` | **sigue** |
| 4 | Insert Session1 | postgres | SQL: `` | **sigue** |
| 5 | Delete treatments1 | postgres | deleteTable en `tratamientos_sesion` | **sigue** |
| 6 | Error39 | set |  | corta |
| 7 | Get Request Treatments3 | code | JS 116 chars | corta |
| 8 | Get clinic session data | postgres | SQL: `SELECT s.*,` | corta |
| 9 | Get Request Treatments4 | code | JS 116 chars | corta |
| 10 | Error | respondToWebhook | responde firstIncomingItem · HTTP 400 | corta |
| 11 | Has treatment?3 | if | decisión | corta |
| 12 | Call 'Create Bulk Notification' | executeWorkflow | subflujo → **Create Bulk Notification** | corta |
| 13 | Has treatment?2 | if | decisión | corta |
| 14 | Insert treatments2 | postgres | SQL: `` | **sigue** |
| 15 | Get Request Images2 | code | JS 569 chars | corta |
| 16 | Delete old treatments1 | postgres | SQL (escribe): `DELETE FROM public.tratamientos_sesion WHERE sesion_id = $1;` | corta |
| 17 | Select Deleted IDs1 | code | JS 157 chars | corta |
| 18 | Has images?2 | if | decisión | corta |
| 19 | Get Request Treatments5 | code | JS 116 chars | corta |
| 20 | Has deleted images?1 | if | decisión | corta |
| 21 | Call 'Attachements CRUD'3 | executeWorkflow | subflujo → **Attachements CRUD** | corta |
| 22 | Format output1 | code | JS 112 chars | corta |
| 23 | Insert treatments3 | postgres | SQL: `` | **sigue** |
| 24 | Call 'Attachements CRUD'4 | executeWorkflow | subflujo → **Attachements CRUD** | corta |
| 25 | Get Request Images4 | code | JS 569 chars | corta |
| 26 | Success upload?1 | if | decisión | corta |
| 27 | Success31 | set |  | corta |
| 28 | If1 | if | decisión | corta |
| 29 | Has images?3 | if | decisión | corta |
| 30 | Respond Session1 | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 31 | Call 'Attachements CRUD'5 | executeWorkflow | subflujo → **Attachements CRUD** | corta |
| 32 | IF: ¿Tiene quote_id? (sesión) | if | decisión | corta |
| 33 | If3 | if | decisión | corta |
| 34 | Construir Query Completar Items | code | JS 909 chars | corta |
| 35 | Completar Order Items | postgres | SQL: `{{ $json.query }}` | corta |
| 36 | Agregar Resultado Items | code | JS 175 chars | corta |
| 37 | Verificar Orden Completa (sesión) | postgres | SQL: `SELECT COUNT(*)::INT as total_items, COUNT(CASE WHEN oi.status IN ('completed', 'invoiced', 'paid') THEN 1 END)::INT as completed_items,` | corta |
| 38 | ¿Todos los items completados? | if | decisión | corta |
| 39 | Completar Orden | postgres | SQL (escribe): `UPDATE orders SET status = 'Completed' WHERE id = $1 RETURNING id` | corta |
| 40 | Llamar Billing | executeWorkflow | subflujo → **gHBp4yAZJt5TlJbJ** | corta |

### POST `/upsert_odontogram`

Complejidad **M** · SQL 1 lee / 1 escribe · 2 code · flags: `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /upsert_odontogram | webhook | POST /upsert_odontogram · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Check if ID Exists | if | decisión | corta |
| 3 | Update Session Odontogram | postgres | update en `sesiones` | corta |
| 4 | Insert Session Odontogram1 | postgres | SQL: `` | corta |
| 5 | Get Request Images | code | JS 756 chars | corta |
| 6 | Upload file1 | executeWorkflow | subflujo → **Attachements CRUD** | corta |
| 7 | Final Summary | code | JS 1128 chars | corta |

### POST `/ai/treatments`

Complejidad **M** · SQL 1 lee / 0 escribe · 2 code · flags: `IA` `ULTIMO_NODO_PRIMERO`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /ai/treatments | webhook | POST /ai/treatments · auth=jwtAuth · respuesta=lastNode/firstEntryJson | corta |
| 2 | Get services | postgres | SQL: `SELECT id, name FROM public.service_catalog` | corta |
| 3 | Format services | code | JS 80 chars | corta |
| 4 | AI Agent | agent | agente/cadena LLM | corta |
| 5 | OpenAI Chat Model | lmChatOpenAi | modelo gpt-6-luna | corta |
| 6 | Format output | code | JS 524 chars | corta |

## Nodos sin conexión a una entrada (5)

Código muerto o desconectado: confirmar antes de migrar.

- sesiones/attachments (webhook)
- Get session details1 (postgres)
- Code in JavaScript1 (code)
- Download file1 (googleDrive)
- OK: Attachments (respondToWebhook)
