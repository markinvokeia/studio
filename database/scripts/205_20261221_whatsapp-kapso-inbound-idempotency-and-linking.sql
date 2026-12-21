-- =====================================================================
-- WhatsApp / Kapso — idempotencia del buffer de entrada y vínculo
-- automático de mensajes con intake/orden/paciente
--
-- Requiere: 204 (whatsapp_conversation_messages con patient_id,
-- study_order_id, whatsapp_order_intake_id y whatsapp_webhook_events).
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
--
-- Contexto:
--   Con el receptor de webhooks de Kapso (Fase 2), una entrega repetida o
--   recuperada desde el inbox puede reprocesar el mismo mensaje. Para que un
--   reintento no duplique la cola ni la acción:
--   1. whatsapp_inbound_buffer.wamid pasa a ser único. El INSERT del buffer se
--      hace con ON CONFLICT (wamid) DO UPDATE, así un reproceso recupera el id
--      de la fila existente en lugar de insertar otra.
--   2. Los mensajes se vinculan automáticamente al paciente y a la orden:
--      · al asignarse whatsapp_order_intake_id a un mensaje, se copian
--        patient_id y study_order_id del intake (si faltan);
--      · cuando un intake obtiene patient_id / study_order_id o suma adjuntos
--        con su wamid, se actualizan los mensajes correspondientes.
--
-- Aplicar ANTES de importar el workflow "Whats App" adaptado a Kapso.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Buffer de entrada: un wamid entra una sola vez
-- ---------------------------------------------------------------------

CREATE UNIQUE INDEX IF NOT EXISTS uq_wa_inbound_buffer_wamid
    ON public.whatsapp_inbound_buffer (wamid);

COMMENT ON INDEX public.uq_wa_inbound_buffer_wamid IS
    'Un mismo wamid de WhatsApp no puede encolarse dos veces en whatsapp_inbound_buffer. El nodo "Buffer Inbound Message" usa ON CONFLICT (wamid) para que un reintento del webhook (o un reproceso desde whatsapp_webhook_events) sea idempotente.';

-- ---------------------------------------------------------------------
-- 2. Mensaje -> intake: completar paciente/orden desde el intake
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.whatsapp_link_message_intake()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_patient uuid;
    v_order   uuid;
BEGIN
    IF NEW.whatsapp_order_intake_id IS NOT NULL
       AND (NEW.patient_id IS NULL OR NEW.study_order_id IS NULL) THEN
        SELECT i.patient_id, i.study_order_id
          INTO v_patient, v_order
          FROM public.whatsapp_order_intakes i
         WHERE i.id = NEW.whatsapp_order_intake_id;

        NEW.patient_id := COALESCE(NEW.patient_id, v_patient);
        NEW.study_order_id := COALESCE(NEW.study_order_id, v_order);
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.whatsapp_link_message_intake() IS
    'BEFORE INSERT/UPDATE en whatsapp_conversation_messages: si el mensaje referencia un whatsapp_order_intake_id, completa patient_id y study_order_id desde el intake cuando faltan.';

DROP TRIGGER IF EXISTS trg_whatsapp_conversation_messages_link_intake ON public.whatsapp_conversation_messages;
CREATE TRIGGER trg_whatsapp_conversation_messages_link_intake
    BEFORE INSERT OR UPDATE OF whatsapp_order_intake_id
    ON public.whatsapp_conversation_messages
    FOR EACH ROW
    EXECUTE FUNCTION public.whatsapp_link_message_intake();

-- ---------------------------------------------------------------------
-- 3. Intake -> mensajes: propagar paciente/orden y adjuntos
-- ---------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.whatsapp_link_order_intake_messages()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    wamids text[];
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW.patient_id IS NOT DISTINCT FROM OLD.patient_id
           AND NEW.study_order_id IS NOT DISTINCT FROM OLD.study_order_id
           AND NEW.media IS NOT DISTINCT FROM OLD.media THEN
            RETURN NEW;
        END IF;
    END IF;

    -- Mensajes que ya apuntan a este intake
    UPDATE public.whatsapp_conversation_messages m
       SET patient_id = COALESCE(m.patient_id, NEW.patient_id),
           study_order_id = COALESCE(m.study_order_id, NEW.study_order_id)
     WHERE m.whatsapp_order_intake_id = NEW.id
       AND ((m.patient_id IS NULL AND NEW.patient_id IS NOT NULL)
            OR (m.study_order_id IS NULL AND NEW.study_order_id IS NOT NULL));

    -- Mensajes cuyo wamid está entre los archivos del intake
    IF NEW.media IS NOT NULL AND jsonb_typeof(NEW.media) = 'array' THEN
        SELECT array_agg(DISTINCT elem->>'wamid')
          INTO wamids
          FROM jsonb_array_elements(NEW.media) elem
         WHERE COALESCE(elem->>'wamid', '') <> '';

        IF wamids IS NOT NULL THEN
            UPDATE public.whatsapp_conversation_messages m
               SET whatsapp_order_intake_id = COALESCE(m.whatsapp_order_intake_id, NEW.id),
                   patient_id = COALESCE(m.patient_id, NEW.patient_id),
                   study_order_id = COALESCE(m.study_order_id, NEW.study_order_id)
             WHERE m.wamid = ANY(wamids)
               AND (m.whatsapp_order_intake_id IS NULL
                    OR (m.patient_id IS NULL AND NEW.patient_id IS NOT NULL)
                    OR (m.study_order_id IS NULL AND NEW.study_order_id IS NOT NULL));
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.whatsapp_link_order_intake_messages() IS
    'AFTER INSERT/UPDATE en whatsapp_order_intakes: propaga patient_id y study_order_id a los mensajes vinculados (por whatsapp_order_intake_id o por wamid de media) para que cada mensaje quede ligado al paciente y a la orden.';

DROP TRIGGER IF EXISTS trg_whatsapp_order_intake_link_messages ON public.whatsapp_order_intakes;
CREATE TRIGGER trg_whatsapp_order_intake_link_messages
    AFTER INSERT OR UPDATE
    ON public.whatsapp_order_intakes
    FOR EACH ROW
    EXECUTE FUNCTION public.whatsapp_link_order_intake_messages();

-- ---------------------------------------------------------------------
-- 4. Registro de migración
-- ---------------------------------------------------------------------

INSERT INTO db_migrations (script_name, version_tag, notes)
VALUES (
    '205_20261221_whatsapp-kapso-inbound-idempotency-and-linking.sql',
    'v1',
    'whatsapp_inbound_buffer: índice único por wamid (INSERT idempotente en reintentos); triggers de vínculo whatsapp_order_intakes <-> whatsapp_conversation_messages (patient_id y study_order_id)'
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
-- DROP TRIGGER IF EXISTS trg_whatsapp_order_intake_link_messages ON public.whatsapp_order_intakes;
-- DROP TRIGGER IF EXISTS trg_whatsapp_conversation_messages_link_intake ON public.whatsapp_conversation_messages;
-- DROP FUNCTION IF EXISTS public.whatsapp_link_order_intake_messages();
-- DROP FUNCTION IF EXISTS public.whatsapp_link_message_intake();
-- DROP INDEX IF EXISTS public.uq_wa_inbound_buffer_wamid;
-- DELETE FROM public.db_migrations
--  WHERE script_name = '205_20261221_whatsapp-kapso-inbound-idempotency-and-linking.sql';
-- COMMIT;
