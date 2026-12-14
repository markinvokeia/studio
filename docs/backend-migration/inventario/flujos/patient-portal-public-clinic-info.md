<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr `pnpm migration:inventory`. -->

# Patient Portal — Public Clinic Info

- **id n8n:** `d9bVuZhuALIWbhuE` · **activo:** sí · **archivo:** `sync_workflows_invokeia/workflows/Patient Portal — Public Clinic Info.json`
- **módulo:** Portal del paciente y endpoints públicos (ola 9) · **nodos:** 85
- **actualizado en n8n:** 2026-12-01T13:27:38.788Z

## Entradas (8)

### POST `/api/auth/patient/identify`

Complejidad **S** · SQL 1 lee / 0 escribe · 2 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST api/auth/patient/identify | webhook | POST /api/auth/patient/identify · auth=none · respuesta=responseNode | corta |
| 2 | Normalizar Identificador | code | JS 668 chars | corta |
| 3 | Buscar Paciente | postgres | SQL: `SELECT u.id,` | **sigue** |
| 4 | Formatear Respuesta | code | JS 957 chars | corta |
| 5 | Responder | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/api/auth/patient/send-code`

Complejidad **M** · SQL 1 lee / 1 escribe · 4 code · flags: `SIN_AUTH` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST api/auth/patient/send-code | webhook | POST /api/auth/patient/send-code · auth=none · respuesta=responseNode | corta |
| 2 | Normalizar Identificador1 | code | JS 668 chars | corta |
| 3 | Buscar Paciente1 | postgres | SQL: `SELECT id, name, email, phone_number, identity_document, login_code, login_code_expires_at, login_code_attempts, login_code_sent_at,` | **sigue** |
| 4 | Generar Código1 | code | JS 1720 chars | corta |
| 5 | ¿Puede Enviar? | if | decisión | corta |
| 6 | Guardar Código1 | postgres | SQL (escribe): `UPDATE public.users SET email                 = COALESCE($4, email),` | **sigue** |
| 7 | Error Temprano | code | JS 70 chars | corta |
| 8 | Enviar email1 | gmail | Gmail | corta |
| 9 | Responder2 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |
| 10 | Formatear Respuesta2 | code | JS 343 chars | corta |

### POST `/api/auth/patient/verify-code`

Complejidad **L** · SQL 1 lee / 3 escribe · 5 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST api/auth/patient/verify-code | webhook | POST /api/auth/patient/verify-code · auth=none · respuesta=responseNode | corta |
| 2 | Normalizar Identificador3 | code | JS 668 chars | corta |
| 3 | Buscar Paciente3 | postgres | SQL: `SELECT id, name, email, phone_number, identity_document, login_code, login_code_expires_at, login_code_attempts, login_code_sent_at,` | **sigue** |
| 4 | Validar Código | code | JS 1624 chars | corta |
| 5 | ¿Código Válido?1 | if | decisión | corta |
| 6 | Limpiar Código1 | postgres | SQL (escribe): `UPDATE public.users SET login_code            = NULL,` | **sigue** |
| 7 | Sumar Intento1 | postgres | SQL (escribe): `UPDATE public.users SET login_code_attempts = COALESCE(login_code_attempts, 0) + 1` | **sigue** |
| 8 | Asignar Rol Paciente2 | postgres | SQL (escribe): `INSERT INTO public.user_roles (user_id, role_id, is_active) SELECT $1::uuid, r.id, TRUE FROM public.roles r WHERE r.name = 'Paciente'` | **sigue** |
| 9 | Formatear Error2 | code | JS 124 chars | corta |
| 10 | Preparar Claims | code | JS 634 chars | corta |
| 11 | Responder6 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |
| 12 | Firmar JWT1 | jwt | JWT sign | corta |
| 13 | Formatear Respuesta4 | code | JS 517 chars | corta |

### POST `/clinic/patient-portal-config`

Complejidad **M** · SQL 0 lee / 1 escribe · 2 code · flags: `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /clinic/patient-portal-config | webhook | POST /clinic/patient-portal-config · auth=jwtAuth · respuesta=responseNode | corta |
| 2 | Validar Campos1 | code | JS 2194 chars | corta |
| 3 | Actualizar Clínica1 | postgres | SQL (escribe): `WITH tpl AS ( UPDATE public.communication_templates` | **sigue** |
| 4 | Formatear Respuesta8 | code | JS 1108 chars | corta |
| 5 | Responder9 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/api/public/appointment-notify`

Complejidad **M** · SQL 1 lee / 0 escribe · 3 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /appointment-notify | webhook | POST /api/public/appointment-notify · auth=none · respuesta=responseNode | corta |
| 2 | Preparar Datos | code | JS 2362 chars | corta |
| 3 | Buscar Clínica y Paciente | postgres | SQL: `SELECT c.name  AS clinic_name,` | **sigue** |
| 4 | Combinar | code | JS 3603 chars | corta |
| 5 | Email al Paciente | gmail | Gmail | corta |
| 6 | Email a la Clínica | gmail | Gmail | corta |
| 7 | Formatear Respuesta6 | code | JS 61 chars | corta |
| 8 | Responder7 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/api/public/patient-email-bounce`

Complejidad **M** · SQL 0 lee / 2 escribe · 2 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POST /patient-email-bounce | webhook | POST /api/public/patient-email-bounce · auth=none · respuesta=responseNode | corta |
| 2 | Extraer Email | code | JS 449 chars | corta |
| 3 | Marcar Rebote | postgres | SQL (escribe): `UPDATE public.users SET email_bounced    = TRUE,` | **sigue** |
| 4 | Señalar Citas | postgres | SQL (escribe): `UPDATE public.appointments SET cancellation_note = COALESCE(NULLIF(cancellation_note, ''), '') \|\|` | **sigue** |
| 5 | Formatear Respuesta7 | code | JS 64 chars | corta |
| 6 | Responder8 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

### POST `/api/auth/patient/register`

Complejidad **L** · SQL 0 lee / 4 escribe · 6 code · flags: `SIN_AUTH` `VARIAS_ESCRITURAS` `ESCRITURA_IGNORA_ERROR`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | POSt api/auth/patient/register | webhook | POST /api/auth/patient/register · auth=none · respuesta=responseNode | corta |
| 2 | Validar Datos | code | JS 2110 chars | corta |
| 3 | Buscar Conflictos | postgres | SQL (escribe): `SELECT bool_or(lower(email) = $1) AS email_taken,` | **sigue** |
| 4 | Evaluar Conflictos | code | JS 795 chars | corta |
| 5 | ¿Sin Conflictos? | if | decisión | corta |
| 6 | Crear Usuario | postgres | SQL (escribe): `INSERT INTO public.users (name, email, phone_number, identity_document, birthday, address,` | corta |
| 7 | Formatear Error | code | JS 70 chars | corta |
| 8 | Asignar Rol Paciente | postgres | SQL (escribe): `INSERT INTO public.user_roles (user_id, role_id, is_active) VALUES ($1::uuid, 1, true)` | **sigue** |
| 9 | Responder1 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |
| 10 | ¿Enviar Código? | if | decisión | corta |
| 11 | Generar Código | code | JS 644 chars | corta |
| 12 | Responder Sin Código | code | JS 350 chars | corta |
| 13 | Guardar Código | postgres | SQL (escribe): `UPDATE public.users SET login_code            = encode(digest($2 \|\| id::text, 'sha256'), 'hex'),` | **sigue** |
| 14 | Enviar email | gmail | Gmail | corta |
| 15 | Formatear Respuesta1 | code | JS 206 chars | corta |

### GET `/api/public/clinic`

Complejidad **S** · SQL 1 lee / 0 escribe · 1 code · flags: `SIN_AUTH`

Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n

| # | Paso (nodo) | Tipo | Qué hace | Si falla |
|---|---|---|---|---|
| 1 | GET api/public/clinic | webhook | GET /api/public/clinic · auth=none · respuesta=responseNode | corta |
| 2 | Buscar Clínica | postgres | SQL: `SELECT c.id,` | **sigue** |
| 3 | Formatear Respuesta3 | code | JS 1334 chars | corta |
| 4 | Responder4 | respondToWebhook | responde json · HTTP ={{ $json.statusCode }} | corta |

## Nodos sin conexión a una entrada (19)

Código muerto o desconectado: confirmar antes de migrar.

- Webhook (webhook)
- Extraer Contexto del JWT (code)
- Patient Agent (agent)
- Memoria de Sesión (memoryBufferWindow)
- Parsear Salida (code)
- Responder5 (respondToWebhook)
- Validar Campos (code)
- Actualizar Clínica (postgres)
- Formatear Respuesta5 (code)
- Responder3 (respondToWebhook)
- Email al Paciente1 (emailSend)
- Email a la Clínica1 (emailSend)
- Buscar Clínica2 (postgres)
- Formatear Respuesta9 (code)
- Buscar Clínica1 (postgres)
- Formatear Respuesta10 (code)
- Responder10 (respondToWebhook)
- GET api/public/clinic1 (webhook)
- OpenAI Chat Model (lmChatOpenAi)
