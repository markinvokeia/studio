-- =====================================================================
-- "Probar agente": adjuntar la foto o el PDF de una orden de estudio
-- Run on: dev / staging / prod
-- Idempotente.
-- =====================================================================
--
-- Requiere: 185 (whatsapp_order_intakes), 128/185 (normalize_phone_uy) y 207
-- (whatsapp_agent_sandbox_sessions / _messages).
--
-- El agente de órdenes guarda todo por teléfono: la orden en curso, la memoria
-- y las herramientas. En la prueba usa la clave 'sandbox:<id de la sesión>' en
-- lugar del teléfono, para no mezclarse con la conversación real de esa persona.
-- Estas funciones traducen la clave a la persona:
--
--   whatsapp_order_contact_phone(clave)  el teléfono: el de la sesión de prueba
--                                        ('' si es un paciente sin celular) o,
--                                        si no es una prueba, la clave tal cual.
--   whatsapp_order_sender_id(clave)      el usuario activo que escribe, si se lo
--                                        identifica sin duda; si no, NULL.
--
-- Con un teléfono dan lo mismo que las consultas que reemplazan.
--
-- Despliegue: correr ANTES de subir "WhatsApp - Study Order Intake",
-- "WhatsApp - Order Agent" y "WhatsApp Agent Sandbox". Los dos primeros usan
-- estas funciones también con mensajes reales y al importar órdenes.
-- =====================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.whatsapp_order_contact_phone(p_key text)
RETURNS text
LANGUAGE sql
STABLE
AS $$
    SELECT CASE WHEN p_key LIKE 'sandbox:%'
                THEN COALESCE((SELECT s.phone
                                 FROM public.whatsapp_agent_sandbox_sessions s
                                WHERE s.id::text = lower(substr(p_key, 9))), '')
                ELSE p_key END;
$$;

COMMENT ON FUNCTION public.whatsapp_order_contact_phone(text) IS
    'Teléfono de quien escribe una orden por WhatsApp a partir de whatsapp_order_intakes.phone: en "Probar agente" la clave es sandbox:<sesión>.';

CREATE OR REPLACE FUNCTION public.whatsapp_order_sender_id(p_key text)
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
    SELECT COALESCE(
        -- Prueba como un paciente sin celular: se lo identifica por la ficha.
        (SELECT s.patient_id
           FROM public.whatsapp_agent_sandbox_sessions s
          WHERE p_key LIKE 'sandbox:%'
            AND s.id::text = lower(substr(p_key, 9))
            AND s.identity_mode = 'patient'),
        (SELECT min(u.id::text)::uuid
           FROM public.users u
          WHERE public.normalize_phone_uy(u.phone_number) = public.normalize_phone_uy(public.whatsapp_order_contact_phone(p_key))
            AND COALESCE(u.is_active, true)
         HAVING count(*) = 1)
    );
$$;

COMMENT ON FUNCTION public.whatsapp_order_sender_id(text) IS
    'Usuario activo que escribe una orden por WhatsApp (o en "Probar agente"), si se lo identifica sin duda; NULL si no figura o el celular es compartido.';

ALTER TABLE public.whatsapp_agent_sandbox_messages
    ADD COLUMN IF NOT EXISTS attachments jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.whatsapp_agent_sandbox_messages.attachments IS
    'Archivos que adjuntó el usuario en la prueba: [{name, mime, size}]. El original queda con la orden (attachments, source_name whatsapp_order_intake).';

INSERT INTO db_migrations (script_name, version_tag, notes)
VALUES (
    '208_20261221_whatsapp-agent-sandbox-orders.sql',
    'v1',
    'Probar agente con foto o PDF de una orden: whatsapp_order_contact_phone, whatsapp_order_sender_id y whatsapp_agent_sandbox_messages.attachments'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- ROLLBACK (manual; antes, volver a la versión anterior de los tres workflows)
-- =====================================================================
-- BEGIN;
-- ALTER TABLE public.whatsapp_agent_sandbox_messages DROP COLUMN IF EXISTS attachments;
-- DROP FUNCTION IF EXISTS public.whatsapp_order_sender_id(text);
-- DROP FUNCTION IF EXISTS public.whatsapp_order_contact_phone(text);
-- DELETE FROM public.db_migrations WHERE script_name = '208_20261221_whatsapp-agent-sandbox-orders.sql';
-- COMMIT;
