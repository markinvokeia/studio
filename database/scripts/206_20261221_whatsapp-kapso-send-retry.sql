-- =====================================================================
-- WhatsApp / Kapso — payload de envío y cadena de reintentos acotados
--
-- Requiere: 204 (columnas status/error/retry_count/next_retry_at) y 205.
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
--
-- Contexto:
--   Fase 3 reemplaza los envíos de YCloud por Kapso. Para poder reintentar
--   solo errores transitorios confirmados (y nunca un resultado ambiguo), cada
--   mensaje saliente guarda el body exacto enviado a Kapso y, si es un
--   reintento, el mensaje original del que nace.
--
--   1. send_payload jsonb — body JSON que se envió (o se intentó enviar) a
--      Kapso: { messaging_product, to, type, template/text, ... }. Lo usa el
--      branch programado de reintentos con la misma URL del phone_number_id
--      de la fila.
--   2. retry_of_id — id del mensaje fallido que originó este reintento.
--   3. Índice parcial para el barrido de reintentos vencidos.
-- =====================================================================

BEGIN;

ALTER TABLE public.whatsapp_conversation_messages
    ADD COLUMN IF NOT EXISTS send_payload jsonb NULL,
    ADD COLUMN IF NOT EXISTS retry_of_id bigint NULL;

COMMENT ON COLUMN public.whatsapp_conversation_messages.send_payload IS
    'Body JSON enviado a Kapso (o intentado) para este mensaje saliente. Permite reintentar el mismo envío desde el branch programado de reintentos sin reconstruir variables.';

COMMENT ON COLUMN public.whatsapp_conversation_messages.retry_of_id IS
    'Mensaje saliente fallido que originó este reintento (cadena de reintentos). Nulo en un envío original.';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
         WHERE conname = 'fk_wa_conv_messages_retry_of'
           AND conrelid = 'public.whatsapp_conversation_messages'::regclass
    ) THEN
        ALTER TABLE public.whatsapp_conversation_messages
            ADD CONSTRAINT fk_wa_conv_messages_retry_of
            FOREIGN KEY (retry_of_id)
            REFERENCES public.whatsapp_conversation_messages(id)
            ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_wa_conv_messages_retry_due
    ON public.whatsapp_conversation_messages (next_retry_at)
    WHERE status IN ('failed', 'not_sent')
      AND next_retry_at IS NOT NULL;

INSERT INTO db_migrations (script_name, version_tag, notes)
VALUES (
    '206_20261221_whatsapp-kapso-send-retry.sql',
    'v1',
    'whatsapp_conversation_messages: send_payload jsonb y retry_of_id (cadena de reintentos) + índice parcial de reintentos vencidos para los envíos de Kapso'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- Rollback manual (NO ejecutar sin confirmar)
-- =====================================================================
-- BEGIN;
-- DROP INDEX IF EXISTS public.idx_wa_conv_messages_retry_due;
-- ALTER TABLE public.whatsapp_conversation_messages
--     DROP CONSTRAINT IF EXISTS fk_wa_conv_messages_retry_of,
--     DROP COLUMN IF EXISTS retry_of_id,
--     DROP COLUMN IF EXISTS send_payload;
-- DELETE FROM public.db_migrations
--  WHERE script_name = '206_20261221_whatsapp-kapso-send-retry.sql';
-- COMMIT;
