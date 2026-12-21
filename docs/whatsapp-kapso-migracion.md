# Migración de WhatsApp de YCloud a Kapso

**Estado:** Fases 0 a 4 implementadas en el repo, migraciones `204`, `205` y `206` aplicadas en DEV y workflows publicados en el n8n de DEV (2026-12-21). Falta la validación en Sandbox y la migración del número real (Fase 5).
**Fecha:** 2026-12-21

Este documento cubre la configuración de Kapso (Fase 0), las migraciones de datos (Fases 1–3), el receptor de webhooks (Fase 2), el envío/reintentos (Fase 3) y el estado de mensajes en Invoke IA (Fase 4). El diseño funcional y las decisiones tomadas están en la sección 1.

---

## 0. Estado operativo actual (2026-12-21)

### Base de datos (DEV)

Aplicadas y registradas en `db_migrations`:

- `204_20261221_whatsapp-kapso-integration.sql`
- `205_20261221_whatsapp-kapso-inbound-idempotency-and-linking.sql`
- `206_20261221_whatsapp-kapso-send-retry.sql` (columnas `send_payload` y `retry_of_id` verificadas en DEV)

### Workflows publicados en n8n de DEV

Los cuatro workflows están **activos y al día** en `n8n-clinicaimagen-dev.invokeia.com`. `Whats App` y `Alert WhatsApp Auto-Send` incluyen las correcciones previas al Sandbox (vínculo de mensajes, prioridad de estados, límite de plantillas y `message_id`), sin probar todavía con tráfico real:

| Workflow | `versionId` publicado |
| --- | --- |
| `Whats App` | `fa5e2c17-1d9e-43bf-b1c9-2267d89d9a0c` |
| `Alert WhatsApp Auto-Send` | `8cfad847-a55e-4f15-891d-011926b7e2f7` |
| `Alert Staff Notify` | `dff63312-0ed2-4254-8a3e-8dee39eb8006` |
| `WhatsApp - Order Agent` | `a8065a10-1a47-432b-a385-e7c745b055db` |

Notas de la publicación:

- El webhook nuevo `GET /patients/whatsapp-messages` quedó con la credencial `jwtAuth` (`JWT Auth account`); sin ella n8n rechaza publicar el workflow.
- `Whats App` ya no expone los paths viejos `wa-message-received` / `wa-message-sent`: el webhook de Kapso debe apuntar a `/webhook/kapso-whatsapp`.
- Las copias en `n8n-workflows/` se actualizaron con `pnpm n8n:dev copy`. Tienen los mismos `versionId`/contenido que n8n.

### Repo de despliegue (`n8n_invokeia_deploy`, rama `clinica-imagen`)

Se agregaron `KAPSO_WEBHOOK_SECRET` y `KAPSO_API_KEY` en:

- `docker-compose.yml` (environment de n8n).
- `.env.example`.
- `.github/workflows/deploy-bulk.yml` (secrets → env del job → archivo `.env` del servidor).
- `DOCS/DESPLIEGUE.md` (secrets de Environment del cliente o de repositorio).

### Pendiente para operar contra Kapso (Fase 5)

1. Cargar los secrets reales `KAPSO_WEBHOOK_SECRET` y `KAPSO_API_KEY` en GitHub (Environment del cliente o repositorio) y redeployar para que lleguen al `.env` de n8n.
2. Cargar `kapso_phone_number_id` y `kapso_waba_id` en `system_configurations` (sección 3.3).
3. Registrar el webhook del número en Kapso apuntando a `https://<n8n-host>/webhook/kapso-whatsapp` (sección 3.4).
4. Validar en Sandbox y luego migrar el número real con el checklist de la sección 9.

---

## 1. Decisiones tomadas

| Tema | Decisión |
| --- | --- |
| Reintentos | Reintento acotado solo para errores transitorios confirmados; nunca ante `send_outcome_unknown`, ventana de 24 h, número inválido o rechazo permanente. |
| Estado del mensaje | Visible en la pestaña **Original** de la orden (mensajes de la orden) y en la sub-pestaña **WhatsApp** de la ficha del paciente (historial completo, incluidas plantillas sin orden). |
| Número real | Primero se valida todo en el número **Sandbox** de Kapso; la migración del número real se hace después con el checklist de la sección 9. |
| Mensajes sin teléfono | Los eventos sin teléfono (solo BSUID) se descartan del flujo clínico: se registran en el inbox con `ignored_reason = 'no_phone'` y se responde 200. |
| Plantillas | Se registran y vinculan todo tipo de plantillas; `patient_id` y `study_order_id` son opcionales según el contexto (los avisos al personal quedan sin paciente y trazados por `alert_actions`). |
| Configuración | `phone_number_id` y `waba_id` en `system_configurations`. La API key y el secreto del webhook viven en credenciales/entorno de n8n, nunca en la base. |
| Eco de app Business | Se mantiene la pausa por `staff_takeover`; en Fase 2 se reimplementa sobre el evento Kapso con `origin = business_app` (validar el evento exacto en Sandbox). |

---

## 2. Arquitectura objetivo (resumen)

```
Paciente ──► Meta ──► Kapso ──► webhook n8n (por phone_number_id)
                                      │
                                      ├─ verifica X-Webhook-Signature (HMAC body crudo)
                                      ├─ guarda en whatsapp_webhook_events (X-Idempotency-Key)
                                      └─ responde 200 y procesa desde la fila guardada
                                             ├─ whatsapp.message.received → buffer/agente/orden
                                             ├─ eco business_app → pausa staff_takeover
                                             └─ sent/delivered/read/failed → estado + historial
```

- Envío por el proxy de Meta de Kapso: `POST https://api.kapso.ai/meta/whatsapp/v24.0/{phone_number_id}/messages` con `X-API-Key`, `messaging_product: "whatsapp"` y `to`.
- Plantillas: `GET/POST https://api.kapso.ai/meta/whatsapp/v24.0/{waba_id}/message_templates`.
- Envío devuelve el `wamid` en `messages[0].id`; se guarda en `whatsapp_conversation_messages.wamid` y se usa para correlacionar los estados.
- `externalId` de YCloud pasa a `biz_opaque_callback_data` (se guarda en `correlation_key`).

---

## 3. Fase 0 — Configuración en Sandbox

> Las credenciales reales de Kapso no están en el repo ni en este entorno. Estos pasos los ejecuta una persona con acceso al proyecto de Kapso y a n8n de DEV.

### 3.1 Número Sandbox y plantilla de prueba

1. En Kapso, conectar un número Sandbox (o seguir el flujo de Sandbox de la documentación de Kapso).
2. Obtener `phone_number_id` y `waba_id`:
   ```bash
   curl https://api.kapso.ai/platform/v1/whatsapp/phone_numbers \
     -H "X-API-Key: $KAPSO_API_KEY"
   ```
3. Crear o tener una plantilla **APPROVED** en esa WABA (en Sandbox puede usarse la plantilla de prueba permitida) y anotar `name` + `language`.

### 3.2 Credenciales y entorno de n8n

| Nombre | Tipo | Valor |
| --- | --- | --- |
| `KAPSO_API_KEY` | Variable de entorno del contenedor/proceso de n8n (no `system_configurations` ni `.n8n/.env`) | API key del proyecto Kapso. Los nodos HTTP la leen con `$env.KAPSO_API_KEY` como header `X-API-Key` (listar plantillas, enviar texto/plantillas y descargar media). **Obligatoria desde la Fase 3.** |
| `KAPSO_WEBHOOK_SECRET` | Variable de entorno del contenedor/proceso de n8n (no `system_configurations` ni `.n8n/.env`, que es solo del CLI `n8n:dev`) | Secreto elegido al registrar el webhook; el Code node `Verify Kapso Signature` lo lee con `$env.KAPSO_WEBHOOK_SECRET` para verificar `X-Webhook-Signature`. **Obligatoria desde la Fase 2**: si falta, el receptor responde 401 y no procesa eventos. Debe tener el mismo valor que `secret_key` del webhook en Kapso. |

Variables que dejan de usarse al cerrar la migración del número real (sección 9): `YCLOUD_WHATSAPP_FROM`. No borrarla mientras YCloud siga transportando tráfico.

### 3.3 Claves en `system_configurations`

La migración `204` crea las claves con valor vacío/false. Cargar los valores reales después de aplicarla (SQL de ejemplo; ejecutar por el flujo normal de cambios, nunca con `pnpm db:query` que es de solo lectura):

```sql
UPDATE public.system_configurations
   SET value = '<phone_number_id>', updated_at = NOW()
 WHERE key = 'kapso_phone_number_id';

UPDATE public.system_configurations
   SET value = '<waba_id>', updated_at = NOW()
 WHERE key = 'kapso_waba_id';
```

Para pruebas controladas en Sandbox:

```sql
UPDATE public.system_configurations
   SET value = 'true', updated_at = NOW()
 WHERE key = 'whatsapp_test_mode_enabled';

UPDATE public.system_configurations
   SET value = '+59899123456,+598...', updated_at = NOW()
 WHERE key = 'whatsapp_test_phone_whitelist';
```

### 3.4 Registrar el webhook (por número)

El receptor ya está implementado en `n8n-workflows/whats-app.json` en el path **`webhook/kapso-whatsapp`** (workflow `Whats App`). Registrar el webhook del número apuntando a ese path, con los eventos indicados:

```bash
curl -X POST "https://api.kapso.ai/platform/v1/whatsapp/phone_numbers/${KAPSO_PHONE_NUMBER_ID}/webhooks" \
  -H "X-API-Key: $KAPSO_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "whatsapp_webhook": {
      "kind": "kapso",
      "url": "https://<n8n-host>/webhook/kapso-whatsapp",
      "events": [
        "whatsapp.message.received",
        "whatsapp.message.sent",
        "whatsapp.message.delivered",
        "whatsapp.message.read",
        "whatsapp.message.failed"
      ],
      "secret_key": "<KAPSO_WEBHOOK_SECRET>"
    }
  }'
```

Notas:
- Capacidad de la API: entregas duplicadas o reprocesadas también pueden probarse con `POST /platform/v1/whatsapp/webhooks/:id/test` / reintentos de prueba.
- Los webhooks son **por número**: suscribir cada `phone_number_id` que use la clínica.
- Si se usa buffering de Kapso para `whatsapp.message.received`, revisar el envelope (`batch: true`, `data: [...]`); en principio **no activarlo** porque el flujo ya hace debounce propio.

### 3.5 Validación del contrato en Sandbox

Registrar lo observado en Sandbox para validar el contrato que asumen los workflows implementados (no asumir campos sin confirmar):

| Qué validar | Qué esperar |
| --- | --- |
| Headers del webhook | `X-Webhook-Event`, `X-Webhook-Signature` (HMAC-SHA256 hex del body crudo, sin timestamp ni prefijo `sha256=`), `X-Idempotency-Key`, `X-Webhook-Payload-Version: v2`. |
| Firma | `hex(HMAC_SHA256(secret, rawBody)) === X-Webhook-Signature`. n8n debe recibir el body crudo (`rawBody`) para verificarla. |
| Mensaje entrante (`whatsapp.message.received`) | `message.id` = wamid; `message.from` (sin `+`); `conversation.phone_number` / `conversation.id`; `message.timestamp` (epoch string); `message.type`; `text.body`; `message.kapso.direction/status/content`. |
| Media entrante | `message.kapso.media_url`, `message.kapso.media_data` (`filename`, `content_type`, `byte_size`), `message.kapso.message_type_data.caption`; confirmar si requiere `X-API-Key` para descargar y si viene hash (si no viene, calcular sha256 local). |
| Salida de envío | `POST /meta/whatsapp/v24.0/{phone_number_id}/messages` responde `{ messaging_product, messages: [{ id: "wamid..." }] }`. |
| Estados | `whatsapp.message.sent/delivered/read/failed` con `message.id` (mismo wamid), `message.kapso.status`, `message.kapso.statuses[]` con `timestamp`, `errors[]`; `biz_opaque_callback_data` si se envió. |
| `whatsapp.message.not_sent` | Verificar campos `retryable`, `reason`, `error` para definir reintento. |
| Eco de app Business | **Confirmar en Sandbox**: en qué evento llega un mensaje escrito a mano desde la app WhatsApp Business (`origin = business_app`) y su forma exacta. El ruteo `human_echo` ya está implementado sobre `origin = business_app`; si el evento real difiere, ajustar `Route Kapso Event` / `Parse Outbound Echo` antes de tráfico real. |
| Mensaje sin teléfono (BSUID) | Confirmar que llegan `business_scoped_user_id`/`conversation.phone_number` nulo y que el flujo debe descartarlos con `ignored_reason = 'no_phone'`. |

**Salida de Fase 0:** contrato validado y anotado (si algún campo difiere de lo previsto, actualizar este documento antes de Fase 2).

---

## 4. Fase 1 — Migración SQL `204`

Archivo: `database/scripts/204_20261221_whatsapp-kapso-integration.sql` (idempotente, `BEGIN … COMMIT`, registrada en `db_migrations`).

Requiere `091` y `185`. **Aplicar antes de importar los workflows adaptados**, por el flujo normal de migraciones (el setup de Liquibase del repo está desincronizado; `pnpm db:migrate` no aplica `database/scripts/`, y `pnpm db:query` es de solo lectura).

### 4.1 Qué crea/cambia

| Objeto | Cambio |
| --- | --- |
| `whatsapp_webhook_events` | Inbox de webhooks: `provider`, `idempotency_key`, `event_type`, `phone_number_id`, `wamid`, `payload jsonb`, `received_at`, `processed_at`, `attempts`, `last_error`, `ignored_reason`. Único `(provider, idempotency_key)`; índices para pendientes y `wamid`. |
| `whatsapp_conversation_messages` | Columnas nuevas: `direction` (generada desde `sender`: `patient`=inbound, `bot`/`human`=outbound), `patient_id`, `study_order_id`, `whatsapp_order_intake_id`, `phone_number_id`, `provider`, `message_type`, `template_name`, `status`, `status_updated_at`, `error_code`, `error_title`, `error_message`, `correlation_key`, `provider_timestamp`, `retry_count`, `next_retry_at`. FKs con `ON DELETE SET NULL` e índices por paciente/orden/intake/correlación/reintento. |
| `whatsapp_message_status_events` | Append-only de estados: `wamid`, `message_id`, `status`, `status_timestamp`, `errors jsonb`, `idempotency_key`, `raw_payload jsonb`. Único por `idempotency_key` y por `(wamid, status, status_timestamp)`. |
| `system_configurations` | Crea `kapso_phone_number_id`, `kapso_waba_id`, `whatsapp_test_mode_enabled` (`false`) y `whatsapp_test_phone_whitelist` (vacío) si no existen. |

### 4.2 Verificación después de aplicar

Consultas de solo lectura para confirmar la migración (se pueden correr con `pnpm db:query`):

```sql
SELECT table_name
  FROM information_schema.tables
 WHERE table_schema = 'public'
   AND table_name IN ('whatsapp_webhook_events', 'whatsapp_message_status_events');

SELECT column_name, data_type, is_nullable, column_default
  FROM information_schema.columns
 WHERE table_schema = 'public'
   AND table_name = 'whatsapp_conversation_messages'
   AND column_name IN (
     'direction', 'patient_id', 'study_order_id', 'whatsapp_order_intake_id',
     'phone_number_id', 'provider', 'message_type', 'template_name', 'status',
     'status_updated_at', 'error_code', 'error_title', 'error_message',
     'correlation_key', 'provider_timestamp', 'retry_count', 'next_retry_at'
   )
 ORDER BY ordinal_position;

SELECT key, value, data_type, is_public
  FROM system_configurations
 WHERE key IN ('kapso_phone_number_id', 'kapso_waba_id',
               'whatsapp_test_mode_enabled', 'whatsapp_test_phone_whitelist')
 ORDER BY key;

SELECT script_name, version_tag, applied_at
  FROM db_migrations
 WHERE script_name = '204_20261221_whatsapp-kapso-integration.sql';
```

Los mensajes existentes conservan `patient_id`/`study_order_id` nulos hasta que se implemente el vínculo en Fase 2; `direction` queda calculada automáticamente para todos.

### 4.3 Migración 205 (requerida por la Fase 2)

Archivo: `database/scripts/205_20261221_whatsapp-kapso-inbound-idempotency-and-linking.sql`.

- **`uq_wa_inbound_buffer_wamid`**: índice único en `whatsapp_inbound_buffer (wamid)`. El nodo `Buffer Inbound Message` hace `ON CONFLICT (wamid) DO UPDATE`, así un reproceso del inbox no encola dos veces el mismo mensaje.
- **Trigger `trg_whatsapp_conversation_messages_link_intake`**: al asignarse `whatsapp_order_intake_id` a un mensaje, copia `patient_id` y `study_order_id` desde el intake si faltan.
- **Trigger `trg_whatsapp_order_intake_link_messages`**: cuando un intake obtiene `patient_id`/`study_order_id` o suma adjuntos con su `wamid`, actualiza los mensajes vinculados.

Aplicar `205` **antes de importar** el workflow `Whats App` adaptado a Kapso. Verificación:

```sql
SELECT indexdef FROM pg_indexes
 WHERE schemaname = 'public' AND indexname = 'uq_wa_inbound_buffer_wamid';

SELECT tgname, tgrelid::regclass
  FROM pg_trigger
 WHERE tgname IN ('trg_whatsapp_conversation_messages_link_intake',
                  'trg_whatsapp_order_intake_link_messages');

SELECT script_name, version_tag, applied_at
  FROM db_migrations
 WHERE script_name = '205_20261221_whatsapp-kapso-inbound-idempotency-and-linking.sql';
```

### 4.4 Migración 206 (requerida por la Fase 3)

Archivo: `database/scripts/206_20261221_whatsapp-kapso-send-retry.sql`.

- **`send_payload jsonb`**: body exacto enviado (o intentado) a Kapso por cada mensaje saliente. Lo usa el branch programado de reintentos para reenviar sin reconstruir variables.
- **`retry_of_id`**: id del mensaje fallido original de una cadena de reintentos.
- Índice parcial `idx_wa_conv_messages_retry_due` para el barrido de reintentos vencidos.

Aplicar `206` **antes de importar** los workflows adaptados a Kapso. Verificación:

```sql
SELECT column_name, data_type
  FROM information_schema.columns
 WHERE table_schema = 'public'
   AND table_name = 'whatsapp_conversation_messages'
   AND column_name IN ('send_payload', 'retry_of_id');

SELECT script_name, version_tag, applied_at
  FROM db_migrations
 WHERE script_name = '206_20261221_whatsapp-kapso-send-retry.sql';
```

---

## 5. Fase 2 — Receptor de webhooks Kapso (implementado)

Workflow: `n8n-workflows/whats-app.json` (workflow `Whats App`).

| Pieza | Comportamiento |
| --- | --- |
| `POST kapso-whatsapp` (`webhook/kapso-whatsapp`) | Recibe todos los eventos del número. `rawBody: true`. |
| `Verify Kapso Signature` | HMAC-SHA256 del body crudo contra `X-Webhook-Signature` usando `$env.KAPSO_WEBHOOK_SECRET`; falla cerrado (401) si falta firma/secreto o no coincide. |
| `Store Webhook Event` (inbox) | Inserta en `whatsapp_webhook_events` por `(provider, idempotency_key)` con `X-Idempotency-Key` (o hash del body si no viene). Si el evento ya está procesado devuelve 200 `{duplicate:true}` sin reprocesar; si quedó pendiente por una caída, lo reprocesa desde el payload guardado. |
| `Route Kapso Event` / `Switch Kapso Event` | Clasifica: `inbound` (`whatsapp.message.received` de cliente), `status` (`sent`/`delivered`/`read`/`failed`/`not_sent`), `human_echo` (`origin = business_app` con texto/media) o `ignored`. Los eventos sin teléfono (BSUID) se marcan `ignored_reason = 'no_phone'` y responden 200. |
| Rama `inbound` | `Filter & Extract Inbound Message` parsea el payload v2 de Kapso (`message.id`, `message.from`, `conversation.phone_number`, `message.timestamp`, `message.kapso.media_url/media_data/message_type_data`). Sigue el pipeline existente de buffer/debounce/lock/agente/orden. `Dedupe Check` registra el mensaje (con `provider='kapso'`, `status='received'`) de forma idempotente; `Buffer Inbound Message` encola una sola vez por wamid y marca el evento del inbox como procesado; `Track Inbound Activity` vincula los wamids del lote al paciente/intake (y los triggers de 205 completan la orden). |
| Rama `status` | `Parse Kapso Status Event` + `Upsert Message Status`: inserta en `whatsapp_message_status_events` dedupeando por `idempotency_key` y `(wamid,status,timestamp)`, y crea/actualiza la fila en `whatsapp_conversation_messages` (gana el estado de mayor prioridad, `queued < sent < failed/not_sent < delivered < read`, aunque su hora sea anterior). Si el `wamid` no existía, crea la fila saliente de respaldo, que el nodo de registro del envío completa después (paciente, orden/intake, plantilla y `send_payload`). El evento queda vinculado por `message_id`. Marca el evento procesado. |
| Rama `human_echo` | `Parse Outbound Echo` → `Is Human Text Message?` → `Log Human Message` (inserta `sender='human'` con `wamid`, dedupe por wamid e indica `inserted`) → si es nuevo, `Track Human Message + Pause` y `Insert Human Message Into Agent Memory` (misma pausa `staff_takeover`). |
| Rama `ignored` | `Mark Webhook Event Ignored` (guarda `ignored_reason` y `processed_at`) y responde 200. |
| `POST wa-message-sent` | Queda **deshabilitado** y desconectado (reemplazado por el ruteo único de Kapso). El path viejo `wa-message-received` deja de existir: verificar el webhook de Kapso antes de desplegar el workflow. |

**Fase 3 (envío):** implementada según la sección 6. Los workflows `Whats App`, `Alert WhatsApp Auto-Send`, `Alert Staff Notify` y `WhatsApp - Order Agent` ya usan la API de Kapso y guardan estados/reintentos; la UI de estados está en la sección 7 y falta la validación en Sandbox/número real (Fase 5).

---

## 6. Fase 3 — Envío Kapso y política de reintentos (implementado)

### 6.1 Envíos reemplazados

| Workflow | Envío anterior (YCloud) | Ahora (Kapso) |
| --- | --- | --- |
| `Whats App` | `Send Reply` | HTTP `POST /meta/whatsapp/v24.0/{phone_number_id}/messages` con `X-API-Key: $env.KAPSO_API_KEY`; `Check Kapso Reply` guarda `wamid`, estado, error y `send_payload`. |
| `Whats App` | `Send Followup Message` | Igual vía `Check Followup Response`; `Log Followup Message` guarda `wamid`/estado/`patient_id` y agenda reintento si aplica. |
| `Whats App` | `Send Unsupported Reply` | Igual vía `Check Unsupported Reply Response`; `Log Unsupported Reply` guarda `wamid`/estado y resuelve paciente único por teléfono en SQL. |
| `Whats App` | `POST /patients/send_whatsapp_template` + `Send via YCloud1` | Busca la plantilla por nombre en `/{waba_id}/message_templates?limit=100&name=…` (`Normalize Kapso Templates`; Kapso admite 100 por página como máximo), valida `APPROVED`/variables, arma payload con `Build Kapso Template Payload`, envía por Kapso y registra en `Log Template Message` (paciente, plantilla, `wamid`, error, `send_payload`). |
| `Alert WhatsApp Auto-Send` | `Get Templates (YCloud)` + `Send via YCloud` | Mismo patrón: `Get Templates (Kapso)` + `Normalize Kapso Templates` + `Build Kapso Template Payload` + `Send via Kapso`; `Log Alert WhatsApp Message` registra el mensaje con `patient_id` y `send_payload` antes de `Record Sent Action`/`Record Failed Action`. |
| `Alert Staff Notify` | `Send WhatsApp` HTTP YCloud | `Build WhatsApp` arma el body Kapso (sin `from`); `Get Kapso Config (Staff)` aporta `phone_number_id`; `Send WhatsApp` envía por Kapso y `Check WhatsApp` registra el `wamid`/error en `alert_actions`. |
| `WhatsApp - Order Agent` | `Download Media` con credencial `YCloud API KEY` | HTTP con header `X-API-Key: $env.KAPSO_API_KEY` sobre `message.kapso.media_url`. |
| `Whats App` | `GET /whatsapp-templates` | `Get Kapso Templates Config` + HTTP a `/{waba_id}/message_templates` (paginado con `after`, hasta 3 páginas de 100; **confirmar en Sandbox** que Kapso respeta `after`, su documentación no lo indica) + `Normalize Kapso Templates (List)` y mantiene el contrato `{ data: [...] }` que consume el admin. |

La validación de plantillas ahora usa el listado de Kapso/Meta, exige estado `APPROVED`, normaliza el estado a mayúsculas y agrega `wabaId` desde `system_configurations.kapso_waba_id`.

### 6.2 Política de reintentos acotados

- **Solo se reintentan errores transitorios confirmados**:
  - Webhook `whatsapp.message.not_sent` con `retryable = true` y `reason` distinto de `send_outcome_unknown`.
  - Webhook `whatsapp.message.failed` con código de Meta en `{130429, 131000, 131056, 133016}` y `reason` distinto de `send_outcome_unknown`.
  - Fallo HTTP inmediato: solo si el código de error de Kapso está en la lista anterior, o si no hay código y es HTTP `429` o `5xx`.
- **Nunca se reintenta**: resultado ambiguo (`send_outcome_unknown`, timeout/red sin respuesta), ventana de 24 h (`131047`), número inválido (`131026`), rechazos de plantilla ni errores permanentes. Un timeout se registra como `failed` con `retryable = false`.
- Cada mensaje saliente guarda `send_payload` (body Kapso exacto) y `next_retry_at`; el branch programado `Schedule Trigger (Kapso Retries)` (cada 5 min) reclama hasta 10 filas vencidas con `retry_count < 3`, reenvía el payload, inserta una nueva fila con el `wamid` nuevo (misma cadena de `patient_id`/`study_order_id`/`whatsapp_order_intake_id`, `retry_of_id` apunta al original) y registra el error si falla. Al llegar a 3 intentos no se agenda más.
- `Parse Kapso Status Event` calcula `retryable`; `Upsert Message Status` actualiza `next_retry_at` solo si el estado entrante tiene mayor prioridad que el registrado y limpia el reintento cuando llega un estado exitoso.

> El estado también se puede verificar directo en `whatsapp_conversation_messages` / `whatsapp_message_status_events`; la UI de Invoke IA está implementada en la Fase 4 (sección 7).

---

## 7. Fase 4 — Estado de mensajes en Invoke IA (implementado)

### 7.1 Endpoint

- `GET /patients/whatsapp-messages?patient_id=<uuid>` o `?study_order_id=<uuid>` (workflow `Whats App`, JWT Auth).
- Permisos: `PATIENTS_VIEW_DETAIL_MESSAGES` para el historial del paciente; `STUDY_ORDERS_VIEW_ALL` para el de una orden. Sin permiso devuelve `403` con `error_code = WHATSAPP_MESSAGES_FORBIDDEN`.
- Devuelve los últimos 200 mensajes ordenados cronológicamente (`data: [...]`), con `direction`, `sender`, `message_text`, `message_type`, `template_name`, `status`, `status_updated_at`, errores (`error_code/title/message`), `created_at`, `patient_id`, `study_order_id`, `whatsapp_order_intake_id`, `retry_count` y `next_retry_at`.
- Cliente: `src/services/whatsapp-messages.ts` (`fetchWhatsAppMessages`), ruta en `API_ROUTES.PATIENTS_WHATSAPP_MESSAGES`, tipos en `src/lib/types.ts` (`WhatsAppConversationMessage`).

### 7.2 UI

- **Pestaña Original de la orden** (`study-order-whatsapp-tab.tsx`): se agregó la sección **Mensajes de WhatsApp** (`OrderWhatsAppMessages` → `WhatsAppMessagesList`) con el historial vinculado a la orden, estado de entrega, error y reintento programado.
- **Ficha del paciente → Información → sub-pestaña WhatsApp** (`PatientWhatsAppMessagesTab`): historial completo del paciente (incluye plantillas sin orden), visible sólo con `PATIENTS_VIEW_DETAIL_MESSAGES`. Se agregó `showMessages`/`messagesContent` e `InfoSubTab = ... | 'whatsapp'` en `PatientDetailMainContent`.
- Estados visibles en castellano/inglés: `Recibido`, `En cola`, `Enviado`, `Entregado`, `Leído`, `Falló`, `No enviado`, `Reintento programado` y `Sin estado`; errores con `error_title`/`error_message`/`error_code`; si `retry_count > 0` y el mensaje falló o tiene reintento, muestra `Reintento X/3` y la fecha del próximo reintento.
- Estados de lectura: skeleton en la primera carga, error con **Reintentar** (distinto de vacío), vacío contextual y botón **Refrescar** manteniendo los datos visibles.
- Textos nuevos en `src/messages/en.json`, `es.json` y `es-ES.json` (namespace `WhatsAppMessages`, `UsersPage.tabs.whatsapp`, `ApiErrors.WHATSAPP_MESSAGES_FORBIDDEN`).
- Asistente guiado: ficha `knowledge/screens/patients.json` (+ inglés) actualizada con `patients.tab.whatsapp` y guía `patients.whatsapp-messages` (+ inglés) agregada a `useCases`; `pnpm knowledge:build` regeneró los catálogos.

---

## 8. Siguientes fases (referencia)

- **Fase 5:** pruebas Sandbox y migración del número real (checklist en la sección 9).

---

## 8.1 Verificación ejecutada en esta entrega

- `pnpm typecheck`: OK.
- ESLint sobre los archivos nuevos/tocados: 0 errores (queda 1 warning preexistente en `patients/page.tsx` por `react-hook-form`).
- `pnpm i18n:check`: OK (mismas claves y placeholders en `en`, `es` y `es-ES`).
- `pnpm i18n:api-errors`: OK (`WHATSAPP_MESSAGES_FORBIDDEN` presente en los 3 locales).
- `pnpm knowledge:build` / `pnpm knowledge:check`: OK; catálogos regenerados con `patients.tab.whatsapp` y la guía `patients.whatsapp-messages`.
- SQL del endpoint `GET /patients/whatsapp-messages` probado contra DEV en solo lectura: sintaxis OK y respuesta `allowed=false`/`messages=[]` para un usuario sin permiso.
- JSON de los 4 workflows validado: ids únicos, nombres únicos, conexiones y sintaxis JS OK; push verificado por `pnpm n8n:dev`.

---

## 9. Checklist de migración del número real (Fase 5)

Basado en la guía oficial de Kapso "Migrate from YCloud":

1. Confirmar quién es dueño de la WABA en Meta Business/WhatsApp Manager y si YCloud tiene credit line sobre la WABA (revocar allocation si ya no la usa para otros números).
2. Desactivar verificación en dos pasos del número si corresponde.
3. Remover el número de la WABA de YCloud (o seguir el flujo de coexistencia si se mantiene la app Business) y esperar ~10 minutos.
4. Conectar el número en Kapso (mismo WABA o WABA nueva).
5. Si se creó una WABA nueva: recrear las plantillas aprobadas y esperar revisión de Meta. Si se conservó la WABA, validar que las plantillas sigan existiendo.
6. Registrar el webhook de número en Kapso con el secreto y eventos definidos en §3.4.
7. Actualizar `kapso_phone_number_id` y `kapso_waba_id` en `system_configurations`.
8. Rodar el smoke test de aceptación: enviar una plantilla aprobada, recibir la respuesta, verificar estado en Invoke IA y comportamiento del reintento ante fallo de entrega.
9. Limpiar credenciales y variables de YCloud cuando ya no haya tráfico.
