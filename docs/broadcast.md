Cómo se implementaría un broadcast real

 La idea de fondo: un broadcast no es una alerta. Una alerta es "un registro disparó un evento, avisale a su paciente". Un broadcast es "un mensaje masivo a un
 segmento" — necesita otra cosa: segmentación, cola de envíos, idempotencia, ritmo (throttling) y seguimiento de progreso. Lo que sí se reutiliza del stack actual es
 todo lo demás: plantillas (communication_templates), Gmail/YCloud, switches, modo prueba, preferencias, permisos y la UI.

 1. Modelo de datos (2 tablas nuevas)

 ╭─ sql ────────────────────────────────────────────────────────────────────────────────── [Copy] ╮
 │ broadcast_campaigns                                                                            │
 │   id, name, description                                                                        │
 │   channel            -- EMAIL | WHATSAPP (una campaña = un canal)                              │
 │   template_id        -- FK a communication_templates (EMAIL o WHATSAPP)                        │
 │   audience           -- jsonb: segmento (roles, activo, grupo, con email/teléfono...)          │
 │   status             -- DRAFT | SCHEDULED | RUNNING | PAUSED | COMPLETED | CANCELLED           │
 │   scheduled_at, started_at, finished_at                                                        │
 │   created_by, created_at, updated_at                                                           │
 │   config             -- jsonb: batch_size, throttle, respect_preferences, etc.                 │
 │                                                                                                │
 │ broadcast_recipients             -- la cola de envío (1 fila por destinatario)                 │
 │   id, campaign_id, channel                                                                     │
 │   user_id                        -- paciente del segmento (referencia lógica)                  │
 │   recipient_kind                 -- patient | responsible (dependiente)                        │
 │   recipient_email / recipient_phone   -- snapshot resuelto al lanzar                           │
 │   recipient_name                                                                               │
 │   status                         -- PENDING | PROCESSING | SENT | FAILED | SKIPPED | CANCELLED │
 │   attempt_count, next_attempt_at, last_attempt_at                                              │
 │   error_message, provider_message_id, sent_at                                                  │
 │   UNIQUE (campaign_id, channel, user_id)                                                       │
 ╰────────────────────────────────────────────────────────────────────────────────────────────────╯

 Dos decisiones importantes:

 - Materializar destinatarios al lanzar (snapshot), no consultar el segmento durante el envío. Así es idempotente, reanudable tras una caída, y un paciente que se
   anota después no recibe una campaña vieja.
 - Anti-duplicado por destinatario, no por paciente: en el envío el destinatario real puede ser el responsable de un dependiente (igual que en
   alert-email-auto-send.json). Si una familia tiene 3 hijos con el mismo teléfono/email, el UNIQUE por user_id no evita 3 mensajes idénticos al responsable. Conviene
   agregar un dedup_key con el email/teléfono ya resuelto y colapsar en la materialización.

 Alternativa más limpia a futuro: una tabla genérica outbound_messages (historial de mensajes a pacientes) que escriban tanto alertas como broadcasts, en vez de que
 cada módulo tenga su propio log (alert_actions hoy está atado con FK a alert_instances, así que no sirve tal cual).

 2. Workflows n8n (3 piezas)

 a) broadcast-api — CRUD por webhook, patrón igual al de alert-rules.json:
 - GET /broadcasts, GET /broadcasts/:id, POST /broadcasts, POST /broadcasts/:id/launch, POST /broadcasts/:id/cancel, POST /broadcasts/:id/pause
 - POST /broadcasts/preview → traduce el audience a un SELECT COUNT(*) y devuelve cantidad estimada (y quizás los primeros N). Ese query de segmento es la única lógica
   SQL sensible; conviene una vista/ función SQL, como ya se hace con alert_gen_*.

 b) broadcast-launch (paso transaccional, rápido):
 1. Valida plantilla activa, canal habilitado, switches globales.
 2. INSERT INTO broadcast_recipients ... SELECT del segmento, resolviendo email/teléfono (incluido el del responsable) con ON CONFLICT DO NOTHING.
 3. Pasa la campaña a RUNNING.
 4. Devuelve "aceptada" al frontend sin enviar nada. Un envío de miles de mensajes no cabe en un request HTTP.

 c) broadcast-dispatcher — el corazón, con scheduleTrigger cada 1–5 minutos (como el Every 5 minutes de alert-instances.json), un batch por ejecución:

 ╭─ code ────────────────────────────────────────────────────────────────────────────────── [Copy] ╮
 │ claim:  UPDATE broadcast_recipients SET status='PROCESSING', attempt_count=attempt_count+1, ... │
 │         WHERE id IN (                                                                           │
 │           SELECT id FROM broadcast_recipients                                                   │
 │           WHERE status='PENDING' AND campaign_id IN (campañas RUNNING)                          │
 │           ORDER BY id LIMIT :batch_size                                                         │
 │           FOR UPDATE SKIP LOCKED                                                                │
 │         ) RETURNING *                                                                           │
 ╰─────────────────────────────────────────────────────────────────────────────────────────────────╯

 Ese FOR UPDATE SKIP LOCKED es lo que hace que dos ejecuciones solapadas no manden el mismo mensaje dos veces. Además hay que "reciclar" filas que quedaron en
 PROCESSING si el proceso murió (claimed_at < now() - 10 min → vuelven a PENDING).

 Luego, por cada fila del batch:
 - Chequeos previos: paciente activo, email válido / no rebotado, teléfono válido, global_notification_settings del canal, preferencia del usuario (si
   respect_preferences), modo prueba (whitelist → SKIPPED, nunca SENT).
 - Render de la plantilla con las variables (mismo código que Build Email / Map Variables via Schema) y envío por Gmail o YCloud.
 - Resultado → SENT (con provider_message_id) / FAILED / SKIPPED.
 - Errores transitorios (rate limit, timeout) → vuelven a PENDING con next_attempt_at en backoff (5 min, 30 min; máx. 3 intentos). Errores permanentes → FAILED
   directo. No reintentar a ciegas un timeout de envío: puede duplicar.
 - Antes de cada batch, chequear el estado de la campaña: si está PAUSED/CANCELLED, no reclamar más (y al cancelar, pasar los PENDING a CANCELLED).
 - Si no quedan PENDING/PROCESSING, marcar COMPLETED. Opcional: auto-pausar si la tasa de fallos supera un umbral (p. ej. >20%), que suele indicar plantilla rechazada
   o proveedor caído.

 Un detalle de n8n: procesar限量 filas por ejecución (claim batch → Loop Over Items con Wait entre tandas) evita ejecuciones gigantes de miles de items, que son
 frágiles y difíciles de reanudar. Y conviene extraer el envío a un sub-workflow send-message (channel, template_id, recipient, variables) → { ok, provider_id | error
 } usado tanto por los auto-send de alertas como por el dispatcher; hoy la lógica de render/envío está duplicada dentro de alert-email-auto-send y
 alert-whatsapp-auto-send.

 Opcional: un broadcast-scheduler mínimo que al llegar scheduled_at dispara el launch (o el mismo dispatcher toma campañas SCHEDULED vencidas).

 3. Estados de la campaña

 ╭─ code ────────────────────────────────────────────────────────────────── [Copy] ╮
 │ DRAFT ──(schedule)──> SCHEDULED ──(launch)──> RUNNING ──(fin cola)──> COMPLETED │
 │                           │                     │  ▲                            │
 │                           └──────── launch ─────┘  ├─ pause ─> PAUSED           │
 │                                        cancel ──────┴─ resume ──┘               │
 │                                                     └─ cancel ─> CANCELLED      │
 ╰─────────────────────────────────────────────────────────────────────────────────╯

 Pausar = el dispatcher deja de reclamar filas. Reanudar = vuelve a RUNNING. Cancelar = marca CANCELLED y anula lo pendiente. Todo esto es barato porque el estado real
 vive en broadcast_recipients.

 4. Frontend (dentro del patrón del repo)

 - Sección nueva (p. ej. /system/broadcasts o /config/broadcasts) con lista + wizard:
     1. Canal y plantilla: solo plantillas activas del tipo correcto (WhatsApp con entity_type='patient').
     2. Audiencia: constructor de segmento con contador en vivo (/preview), reutilizando el patrón de filtros del listado de pacientes/grupos.
     3. Contenido: preview de variables y "enviar prueba a mí".
     4. Programación y confirmación: "Se enviará a N pacientes por WhatsApp" con ConfirmActionDialog.
 - Detalle de campaña: barra de progreso (SENT/FAILED/SKIPPED/PENDING), tabla de destinatarios con error por fila, botones pausar/reanudar/cancelar/reintentar
   fallidos. Refresco mientras está RUNNING.
 - Encaja con las convenciones actuales: permisos nuevos (BROADCASTS_*) en src/constants/permissions.ts + nav.ts + RoutePermissionGuard, endpoints en API_ROUTES,
   mutaciones con useAsyncAction y timeout de mutation (launch responde rápido, el trabajo pesado queda en n8n), strings en en/es/es-ES y fichas/guías del catálogo de
   ayuda.

 5. Los problemas difíciles (lo que realmente define el diseño)

 1. Volumen y rate limits: YCloud tiene límites por segundo y las plantillas se cobran; Gmail tiene cuota diaria (para clínicas grandes puede no alcanzar → evaluar
    Resend/SES/SendGrid para email masivo). De ahí el batch + throttle + backoff, no un for que dispara 5.000 envíos.
 2. Idempotencia: única clave (campaña, canal, destinatario) + claim con SKIP LOCKED + no reintentar timeouts. Sin esto, un reintento del dispatcher duplica mensajes.
 3. Consentimiento y cumplimiento: respetar preferencias y global_notification_settings, y separar "campaña informativa" de "marketing" (Meta exige plantillas de
    marketing y opt-out para promociones; una felicitación cae en zona gris según país). Conviene que el broadcast tenga su propio chequeo de consentimiento y no
    reutilizar a ciegas el de alertas.
 4. Dependientes y familias: un responsable con varios pacientes = riesgo de mensajes repetidos; se resuelve deduplicando por destinatario resuelto.
 5. Modo prueba: reutilizar la whitelist de WhatsApp/email; una campaña en modo prueba debe quedar registrada como SKIPPED (test mode), no como enviada.
 6. Observabilidad y costo: contadores por estado, motivo de cada fallo, y estimación de costo antes de lanzar (nº destinatarios × precio de plantilla WhatsApp).

 Alcance mínimo viable

 Si se quiere algo acotado para "felicitaciones de Navidad": campaña de un solo canal, sin segmento configurable (audiencia fija "pacientes activos con contacto"),
 ejecución inmediata (sin SCHEDULED), con broadcast_recipients + dispatcher por batches y pantalla simple de progreso/errores. Eso ya cubre el caso real (y evita
 inundar el centro de alertas con miles de instancias). Lo que agregaría en una segunda fase es segmentación por grupos, programación, reintentos selectivos y el
 historial genérico de mensajes.