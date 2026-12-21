-- =====================================================================
-- WhatsApp — integración con Kapso: inbox idempotente de webhooks,
-- vínculo de mensajes con paciente/orden y estado de entrega
--
-- Requiere: 091 (whatsapp_conversation_messages) y 185 (whatsapp_order_intakes).
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
--
-- Contexto:
--   La integración de WhatsApp pasa de YCloud a Kapso. Kapso entrega los
--   webhooks por número (eventos en X-Webhook-Event, firma HMAC en
--   X-Webhook-Signature y dedupe en X-Idempotency-Key) y devuelve el wamid
--   del mensaje saliente en la respuesta del envío. El estado de entrega llega
--   en eventos separados (whatsapp.message.sent / delivered / read / failed).
--
-- Cambios:
--   1. whatsapp_webhook_events — inbox de eventos recibidos. Se inserta primero
--      por (provider, idempotency_key) y se responde 200; el procesamiento se
--      hace desde la fila guardada, así un reintento o una caída no pierde ni
--      duplica la acción. Los eventos ignorados (p. ej. un mensaje sin teléfono
--      / BSUID) quedan registrados con ignored_reason y processed_at.
--   2. whatsapp_conversation_messages — vínculo opcional a paciente, orden de
--      estudio e intake; plantilla, proveedor, estado de entrega y error;
--      dirección generada desde sender (patient = inbound; bot/human = outbound).
--   3. whatsapp_message_status_events — historial append-only de estados de
--      entrega. Un mismo wamid genera varios estados, así que la unicidad es
--      por (wamid, status, status_timestamp) y por idempotency_key, no por wamid.
--   4. system_configurations — kapso_phone_number_id, kapso_waba_id y las claves
--      de modo prueba de WhatsApp (que los workflows ya leen con COALESCE).
--      Los secretos (X-API-Key y secreto del webhook) NO van en la base.
--
-- Aplicar ANTES de importar los workflows adaptados a Kapso.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Inbox de webhooks (idempotencia / reintentos)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.whatsapp_webhook_events (
    id               bigserial PRIMARY KEY,
    provider         text NOT NULL DEFAULT 'kapso',
    idempotency_key  text NOT NULL,
    event_type       text NOT NULL,
    phone_number_id  text NULL,
    wamid            text NULL,
    payload          jsonb NOT NULL,
    received_at      timestamp with time zone NOT NULL DEFAULT now(),
    processed_at     timestamp with time zone NULL,
    attempts         integer NOT NULL DEFAULT 0,
    last_error       text NULL,
    ignored_reason   text NULL
);

COMMENT ON TABLE public.whatsapp_webhook_events IS
    'Inbox de webhooks de WhatsApp (Kapso): cada entrega se guarda por (provider, idempotency_key = X-Idempotency-Key) antes de procesarse, para responder 200 rápido y reprocesar sin duplicar acciones. Un reintento de la misma entrega no crea otra fila; un evento sin teléfono se marca ignored_reason y no entra al flujo clínico.';
COMMENT ON COLUMN public.whatsapp_webhook_events.idempotency_key IS
    'Valor del header X-Idempotency-Key (o clave derivada estable si el proveedor no lo envía). Único junto con provider.';
COMMENT ON COLUMN public.whatsapp_webhook_events.event_type IS
    'Nombre del evento de Kapso (X-Webhook-Event): whatsapp.message.received, whatsapp.message.sent, whatsapp.message.delivered, whatsapp.message.read, whatsapp.message.failed, whatsapp.message.not_sent, etc.';
COMMENT ON COLUMN public.whatsapp_webhook_events.payload IS
    'Payload JSON ya parseado del webhook (v2 de Kapso). Se guarda completo para auditoría y reprocesamiento.';
COMMENT ON COLUMN public.whatsapp_webhook_events.processed_at IS
    'NULL mientras el evento esté pendiente de procesar. Un cron/replay toma las filas pendientes y las reintenta de forma idempotente.';
COMMENT ON COLUMN public.whatsapp_webhook_events.ignored_reason IS
    'Motivo por el que el evento no se procesa (p. ej. no_phone cuando el mensaje llega solo con BSUID y se descarta).';

CREATE UNIQUE INDEX IF NOT EXISTS uq_wa_webhook_events_provider_idem
    ON public.whatsapp_webhook_events (provider, idempotency_key);

CREATE INDEX IF NOT EXISTS idx_wa_webhook_events_pending
    ON public.whatsapp_webhook_events (received_at)
    WHERE processed_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_wa_webhook_events_wamid
    ON public.whatsapp_webhook_events (wamid)
    WHERE wamid IS NOT NULL;

-- ---------------------------------------------------------------------
-- 2. Mensajes: vínculo con paciente/orden y estado de entrega
-- ---------------------------------------------------------------------

ALTER TABLE public.whatsapp_conversation_messages
    ADD COLUMN IF NOT EXISTS direction text GENERATED ALWAYS AS (
        CASE WHEN sender = 'patient' THEN 'inbound' ELSE 'outbound' END
    ) STORED,
    ADD COLUMN IF NOT EXISTS patient_id uuid NULL,
    ADD COLUMN IF NOT EXISTS study_order_id uuid NULL,
    ADD COLUMN IF NOT EXISTS whatsapp_order_intake_id uuid NULL,
    ADD COLUMN IF NOT EXISTS phone_number_id text NULL,
    ADD COLUMN IF NOT EXISTS provider text NULL,
    ADD COLUMN IF NOT EXISTS message_type text NULL,
    ADD COLUMN IF NOT EXISTS template_name text NULL,
    ADD COLUMN IF NOT EXISTS status text NULL,
    ADD COLUMN IF NOT EXISTS status_updated_at timestamp with time zone NULL,
    ADD COLUMN IF NOT EXISTS error_code text NULL,
    ADD COLUMN IF NOT EXISTS error_title text NULL,
    ADD COLUMN IF NOT EXISTS error_message text NULL,
    ADD COLUMN IF NOT EXISTS correlation_key text NULL,
    ADD COLUMN IF NOT EXISTS provider_timestamp timestamp with time zone NULL,
    ADD COLUMN IF NOT EXISTS retry_count integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS next_retry_at timestamp with time zone NULL;

COMMENT ON TABLE public.whatsapp_conversation_messages IS
    'Log append-only de cada mensaje de una conversación de WhatsApp (paciente/bot/humano), con hora real. Fuente de verdad para reconstruir el historial. Desde la integración con Kapso vincula cada mensaje a paciente y orden/intake cuando se conoce, y guarda el último estado de entrega (el historial completo de estados va en whatsapp_message_status_events).';
COMMENT ON COLUMN public.whatsapp_conversation_messages.wamid IS
    'ID de mensaje de WhatsApp (wamid de Meta, entregado por Kapso). Único parcial cuando no es nulo: deduplica webhooks entrantes y correlaciona los estados de mensajes salientes.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.direction IS
    'Dirección derivada de sender: patient = inbound; bot/human = outbound. No se escribe a mano.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.patient_id IS
    'Paciente resuelto por teléfono/contexto (users.id). Nulo si el teléfono es ambiguo o el mensaje no es de un paciente (p. ej. aviso al personal).';
COMMENT ON COLUMN public.whatsapp_conversation_messages.study_order_id IS
    'Orden de estudio vinculada, cuando el mensaje pertenece a un intake/orden. Se completa al resolver el intake o crear la orden.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.whatsapp_order_intake_id IS
    'Intake de orden de estudio (whatsapp_order_intakes.id) al que pertenece el mensaje, si aplica.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.phone_number_id IS
    'phone_number_id de Kapso por el que entró o salió el mensaje.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.provider IS
    'Proveedor que transportó el mensaje: kapso (desde esta migración) o ycloud (histórico). Nulo en filas previas no clasificadas.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.message_type IS
    'Tipo de mensaje de WhatsApp: text, template, image, document, audio, video, sticker, interactive, location, contacts, reaction, etc.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.template_name IS
    'Nombre de la plantilla de Meta/Kapso cuando message_type = template (code de communication_templates).';
COMMENT ON COLUMN public.whatsapp_conversation_messages.status IS
    'Último estado conocido: received (entrante), queued/sent/delivered/read (saliente), failed/not_sent (fallo). El historial de cambios está en whatsapp_message_status_events.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.status_updated_at IS
    'Momento del último cambio de estado registrado en esta fila.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.error_code IS
    'Código de error de Meta/Kapso del último fallo (p. ej. 131047), si status = failed/not_sent.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.error_title IS
    'Título legible del último error de entrega.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.error_message IS
    'Mensaje legible del último error de entrega.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.correlation_key IS
    'Valor enviado en biz_opaque_callback_data para correlacionar el envío con los webhooks de estado y reintentos.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.provider_timestamp IS
    'Timestamp del mensaje informado por Meta/Kapso (message.timestamp), separado de created_at local.';
COMMENT ON COLUMN public.whatsapp_conversation_messages.retry_count IS
    'Cantidad de reintentos automáticos de envío para errores transitorios (máximo acotado en el workflow).';
COMMENT ON COLUMN public.whatsapp_conversation_messages.next_retry_at IS
    'Próximo intento de reenvío programado para un error transitorio; nulo si no hay reintento pendiente.';

DO $$
DECLARE
    fk record;
BEGIN
    FOR fk IN
        SELECT * FROM (VALUES
            ('fk_wa_conv_messages_patient',
             'FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE SET NULL'),
            ('fk_wa_conv_messages_study_order',
             'FOREIGN KEY (study_order_id) REFERENCES public.study_orders(id) ON DELETE SET NULL'),
            ('fk_wa_conv_messages_intake',
             'FOREIGN KEY (whatsapp_order_intake_id) REFERENCES public.whatsapp_order_intakes(id) ON DELETE SET NULL')
        ) AS v(name, def)
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM pg_constraint
             WHERE conname = fk.name
               AND conrelid = 'public.whatsapp_conversation_messages'::regclass
        ) THEN
            EXECUTE format(
                'ALTER TABLE public.whatsapp_conversation_messages ADD CONSTRAINT %I %s',
                fk.name, fk.def
            );
        END IF;
    END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS idx_wa_conv_messages_patient
    ON public.whatsapp_conversation_messages (patient_id, created_at DESC)
    WHERE patient_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_wa_conv_messages_study_order
    ON public.whatsapp_conversation_messages (study_order_id, created_at DESC)
    WHERE study_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_wa_conv_messages_intake
    ON public.whatsapp_conversation_messages (whatsapp_order_intake_id)
    WHERE whatsapp_order_intake_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_wa_conv_messages_correlation
    ON public.whatsapp_conversation_messages (correlation_key)
    WHERE correlation_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_wa_conv_messages_next_retry
    ON public.whatsapp_conversation_messages (next_retry_at)
    WHERE next_retry_at IS NOT NULL;

-- ---------------------------------------------------------------------
-- 3. Historial de estados de entrega (append-only)
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.whatsapp_message_status_events (
    id               bigserial PRIMARY KEY,
    wamid            text NOT NULL,
    message_id       bigint NULL,
    status           text NOT NULL,
    status_timestamp timestamp with time zone NOT NULL,
    errors           jsonb NULL,
    idempotency_key  text NOT NULL,
    raw_payload      jsonb NULL,
    created_at       timestamp with time zone NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.whatsapp_message_status_events IS
    'Historial append-only de estados de entrega de mensajes salientes de WhatsApp (whatsapp.message.sent/delivered/read/failed/not_sent de Kapso). Un mismo wamid produce varios estados: se deduplica por (wamid, status, status_timestamp) y por idempotency_key (X-Idempotency-Key del webhook).';
COMMENT ON COLUMN public.whatsapp_message_status_events.status IS
    'Estado informado por Kapso/Meta: sent, delivered, read, failed, not_sent (u otro estado futuro del proveedor).';
COMMENT ON COLUMN public.whatsapp_message_status_events.status_timestamp IS
    'Timestamp del estado (message.timestamp o statuses[].timestamp de Kapso), en UTC.';
COMMENT ON COLUMN public.whatsapp_message_status_events.errors IS
    'Arreglo de errores del estado (message.kapso.statuses[].errors[]), si aplica.';
COMMENT ON COLUMN public.whatsapp_message_status_events.raw_payload IS
    'Payload completo del evento de estado para auditoría.';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conname = 'fk_wa_status_events_message'
           AND conrelid = 'public.whatsapp_message_status_events'::regclass
    ) THEN
        ALTER TABLE public.whatsapp_message_status_events
            ADD CONSTRAINT fk_wa_status_events_message
            FOREIGN KEY (message_id)
            REFERENCES public.whatsapp_conversation_messages(id)
            ON DELETE SET NULL;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_wa_status_events_idempotency_key
    ON public.whatsapp_message_status_events (idempotency_key);

CREATE UNIQUE INDEX IF NOT EXISTS uq_wa_status_events_wamid_status_ts
    ON public.whatsapp_message_status_events (wamid, status, status_timestamp);

CREATE INDEX IF NOT EXISTS idx_wa_status_events_wamid
    ON public.whatsapp_message_status_events (wamid, status_timestamp);

-- ---------------------------------------------------------------------
-- 4. Configuración de Kapso y modo prueba de WhatsApp
-- ---------------------------------------------------------------------

INSERT INTO public.system_configurations (key, value, description, data_type, is_public)
SELECT
    'kapso_phone_number_id',
    '',
    'ID del número de WhatsApp en Kapso (phone_number_id). Se usa en el path de envío /meta/whatsapp/v24.0/{phone_number_id}/messages y para registrar el webhook de ese número.',
    'string',
    false
WHERE NOT EXISTS (
    SELECT 1 FROM public.system_configurations WHERE key = 'kapso_phone_number_id'
);

INSERT INTO public.system_configurations (key, value, description, data_type, is_public)
SELECT
    'kapso_waba_id',
    '',
    'ID de la cuenta de WhatsApp Business (WABA) en Kapso. Se usa para listar y validar plantillas en /meta/whatsapp/v24.0/{waba_id}/message_templates.',
    'string',
    false
WHERE NOT EXISTS (
    SELECT 1 FROM public.system_configurations WHERE key = 'kapso_waba_id'
);

INSERT INTO public.system_configurations (key, value, description, data_type, is_public)
SELECT
    'whatsapp_test_mode_enabled',
    'false',
    'Si es true, el agente y los envíos automáticos de WhatsApp solo atienden a los teléfonos de whatsapp_test_phone_whitelist.',
    'boolean',
    false
WHERE NOT EXISTS (
    SELECT 1 FROM public.system_configurations WHERE key = 'whatsapp_test_mode_enabled'
);

INSERT INTO public.system_configurations (key, value, description, data_type, is_public)
SELECT
    'whatsapp_test_phone_whitelist',
    '',
    'Teléfonos habilitados en modo prueba de WhatsApp, separados por coma y en formato internacional (p. ej. +59899123456).',
    'string',
    false
WHERE NOT EXISTS (
    SELECT 1 FROM public.system_configurations WHERE key = 'whatsapp_test_phone_whitelist'
);

-- ---------------------------------------------------------------------
-- 5. Registro de migración
-- ---------------------------------------------------------------------

INSERT INTO db_migrations (script_name, version_tag, notes)
VALUES (
    '204_20261221_whatsapp-kapso-integration.sql',
    'v1',
    'WhatsApp/Kapso: whatsapp_webhook_events (inbox idempotente por X-Idempotency-Key); whatsapp_conversation_messages con vínculo a paciente/orden/intake, dirección generada, estado/error y reintento; whatsapp_message_status_events; system_configurations kapso_phone_number_id, kapso_waba_id, whatsapp_test_mode_enabled y whatsapp_test_phone_whitelist'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- Rollback manual (NO ejecutar sin confirmar; deja datos sin vínculo ni
-- historial de estados y borra la configuración de Kapso)
-- =====================================================================
-- BEGIN;
-- DROP TABLE IF EXISTS public.whatsapp_message_status_events;
-- DROP TABLE IF EXISTS public.whatsapp_webhook_events;
-- ALTER TABLE public.whatsapp_conversation_messages
--     DROP CONSTRAINT IF EXISTS fk_wa_conv_messages_patient,
--     DROP CONSTRAINT IF EXISTS fk_wa_conv_messages_study_order,
--     DROP CONSTRAINT IF EXISTS fk_wa_conv_messages_intake,
--     DROP COLUMN IF EXISTS direction,
--     DROP COLUMN IF EXISTS patient_id,
--     DROP COLUMN IF EXISTS study_order_id,
--     DROP COLUMN IF EXISTS whatsapp_order_intake_id,
--     DROP COLUMN IF EXISTS phone_number_id,
--     DROP COLUMN IF EXISTS provider,
--     DROP COLUMN IF EXISTS message_type,
--     DROP COLUMN IF EXISTS template_name,
--     DROP COLUMN IF EXISTS status,
--     DROP COLUMN IF EXISTS status_updated_at,
--     DROP COLUMN IF EXISTS error_code,
--     DROP COLUMN IF EXISTS error_title,
--     DROP COLUMN IF EXISTS error_message,
--     DROP COLUMN IF EXISTS correlation_key,
--     DROP COLUMN IF EXISTS provider_timestamp,
--     DROP COLUMN IF EXISTS retry_count,
--     DROP COLUMN IF EXISTS next_retry_at;
-- DELETE FROM public.system_configurations
--  WHERE key IN ('kapso_phone_number_id', 'kapso_waba_id',
--                'whatsapp_test_mode_enabled', 'whatsapp_test_phone_whitelist');
-- DELETE FROM public.db_migrations
--  WHERE script_name = '204_20261221_whatsapp-kapso-integration.sql';
-- COMMIT;
