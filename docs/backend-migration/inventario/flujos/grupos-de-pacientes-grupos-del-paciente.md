<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Grupos de pacientes - Grupos del paciente

- **id n8n:** `14x4x7iraz0OuD05` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Grupos de pacientes - Grupos del paciente.json`
- **módulo:** Usuarios, pacientes, roles y permisos (ola 3) · **nodos:** 38
- **actualizado en n8n:** 2026-08-20T13:46:10.598Z

## Entradas (12)

### POST `/grupo_paciente`

Complejidad **S** · SQL 1 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /grupo_paciente | webhook | POST /grupo_paciente · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Grupo paciente exists? | if | decisión | corta |
| 3 | Update grupo paciente | postgres | update en `groups` | **sigue** |
| 4 | Insert grupo paciente | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/grupo_paciente`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /grupo_paciente | webhook | POST /grupo_paciente · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Grupo paciente exists? | if | decisión | corta |
| 3 | Update grupo paciente | postgres | update en `groups` | **sigue** |
| 4 | Insert grupo paciente | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/grupos_paciente`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /grupos_paciente | webhook | GET /grupos_paciente · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select grupos paciente | postgres | SQL: `SELECT * FROM` | **sigue** |
| 3 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### DELETE `/grupo_paciente`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | UPSERT /grupo_paciente | webhook | POST /grupo_paciente · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Grupo paciente exists? | if | decisión | corta |
| 3 | Update grupo paciente | postgres | update en `groups` | **sigue** |
| 4 | Insert grupo paciente | postgres | SQL: `` | **sigue** |
| 5 | OK | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 6 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/grupo_paciente/pacientes`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /grupo_paciente/pacientes | webhook | GET /grupo_paciente/pacientes · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select pacientes del grupo | postgres | SQL: `SELECT u.id,` | **sigue** |
| 3 | Build Pacientes Page | code | JS 216 chars | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | OK Pacientes | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/grupo_paciente/asignar`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | ADD /grupo_paciente/asignar | webhook | POST /grupo_paciente/asignar · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Asignar pacientes al grupo | postgres | SQL (escribe): `INSERT INTO public.group_patients (group_id, patient_id) SELECT $1::uuid, x` | **sigue** |
| 3 | OK Asignar | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/grupo_paciente/quitar`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | REMOVE /grupo_paciente/quitar | webhook | POST /grupo_paciente/quitar · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Quitar pacientes del grupo | postgres | SQL (escribe): `DELETE FROM public.group_patients WHERE group_id = $1::uuid` | **sigue** |
| 3 | OK Quitar | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/paciente/grupos`

Complejidad **S** · SQL 1 lee / 0 escribe · 0 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /paciente/grupos | webhook | GET /paciente/grupos · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select grupos del paciente | postgres | SQL: `SELECT g.id,` | **sigue** |
| 3 | OK Grupos | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/paciente/grupos`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /paciente/grupos | webhook | GET /paciente/grupos · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select grupos del paciente | postgres | SQL: `SELECT g.id,` | **sigue** |
| 3 | OK Grupos | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### GET `/grupo_paciente/servicios`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: —

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | LIST /grupo_paciente/servicios | webhook | GET /grupo_paciente/servicios · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Select servicios del grupo | postgres | SQL: `SELECT s.id,` | **sigue** |
| 3 | Build Servicios Page | code | JS 216 chars | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |
| 5 | OK Servicios | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |

### POST `/grupo_paciente/servicios/asignar`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | ADD /grupo_paciente/servicios/asignar | webhook | POST /grupo_paciente/servicios/asignar · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Asignar servicios al grupo | postgres | SQL (escribe): `INSERT INTO public.group_services (group_id, service_id) SELECT $1::uuid, x` | **sigue** |
| 3 | OK Asignar Servicios | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

### POST `/grupo_paciente/servicios/quitar`

Complejidad **S** · SQL 0 lee / 1 escribe · 0 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | REMOVE /grupo_paciente/servicios/quitar | webhook | POST /grupo_paciente/servicios/quitar · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Quitar servicios del grupo | postgres | SQL (escribe): `DELETE FROM public.group_services WHERE group_id = $1::uuid` | **sigue** |
| 3 | OK Quitar Servicios | respondToWebhook | responde allIncomingItems · HTTP 200 | corta |
| 4 | Error | respondToWebhook | responde allIncomingItems · HTTP 400 | corta |

## Nodos sin conexión a una entrada (7)

Código muerto o desconectado: confirmar antes de migrar.

- GET /grupo_paciente (webhook)
- Select grupo paciente (postgres)
- DELETE /grupo_paciente (webhook)
- Delete grupo paciente (postgres)
- SET /paciente/grupos (webhook)
- Set grupos del paciente (postgres)
- OK Set Grupos (respondToWebhook)
