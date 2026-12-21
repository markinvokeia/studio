-- =====================================================================
-- Agente de WhatsApp → "Probar agente": ambiente de prueba dentro de la app
-- Run on: dev / staging / prod
-- Idempotente.
-- =====================================================================
--
-- Adaptada de 193_20261214 de la línea core (mismo contenido, numeración propia).
--
-- Desde /system/whatsapp-agent se le escribe al agente como si fuera un
-- paciente (o un número sin registrar), sin pasar por WhatsApp/Kapso. El
-- agente corre en el workflow "WhatsApp Agent Core" (el mismo que usa el
-- canal de WhatsApp) y sus herramientas ESCRIBEN DE VERDAD: citas,
-- cancelaciones, reagendas y altas de pacientes.
--
--   whatsapp_agent_sandbox_sessions  una conversación de prueba: quién la abrió,
--                                    como quién escribe, la config sin guardar
--                                    que se está probando y si el agente quedó
--                                    pausado por un handoff (la conversación
--                                    real del paciente nunca se pausa).
--   whatsapp_agent_sandbox_messages  su historial, con las herramientas que
--                                    llamó el agente en cada respuesta.
--
-- La memoria del agente va a whatsapp_agent_chat_memory con
-- session_id = 'sandbox:<id de la sesión>', aparte de la del teléfono real.
--
-- Permiso WHATSAPP_AGENT_SANDBOX (lo comprueban los endpoints del workflow
-- "WhatsApp Agent Sandbox"), para administración, gerencia y Super Admin.
--
-- El canal de WhatsApp NO necesita esta migración: los webhooks de las
-- herramientas solo leen estas tablas cuando llega un sandbox_session_id.
-- Despliegue: correr ANTES de activar "WhatsApp Agent Sandbox".
-- =====================================================================

BEGIN;

-- -----------------------------------------------------------------------
-- 1. Sesiones
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.whatsapp_agent_sandbox_sessions (
    id               uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    created_by       uuid        NOT NULL REFERENCES public.users (id) ON DELETE CASCADE,
    -- Paciente como el que se escribe; NULL = número sin registrar.
    patient_id       uuid        NULL REFERENCES public.users (id) ON DELETE SET NULL,
    -- Celular normalizado (+dígitos) con el que el agente identifica al remitente, como en WhatsApp.
    -- NULL = paciente sin celular válido: se lo identifica por su ficha (identity_mode 'patient').
    phone            text        NULL,
    identity_mode    text        NOT NULL,
    -- Config sin guardar que se está probando: whatsapp_agent_features / _hide_prices / _instructions.
    -- NULL = la guardada en system_configurations.
    config_override  jsonb       NULL,
    -- Avisos calculados al abrir la sesión (sin celular, celular compartido, ...).
    warnings         jsonb       NOT NULL DEFAULT '[]'::jsonb,
    -- El agente derivó a una persona (handoff_to_human) en esta sesión.
    agent_paused     boolean     NOT NULL DEFAULT false,
    paused_at        timestamptz NULL,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT whatsapp_agent_sandbox_sessions_identity_mode_check CHECK (identity_mode IN ('phone', 'patient')),
    CONSTRAINT whatsapp_agent_sandbox_sessions_target_check CHECK (patient_id IS NOT NULL OR phone IS NOT NULL)
);

COMMENT ON TABLE public.whatsapp_agent_sandbox_sessions IS
    'Conversaciones del ambiente de prueba del agente de WhatsApp (/system/whatsapp-agent → Probar agente). Las herramientas del agente escriben de verdad; el handoff pausa la sesión, no la conversación real.';

CREATE INDEX IF NOT EXISTS idx_wa_agent_sandbox_sessions_creator
    ON public.whatsapp_agent_sandbox_sessions (created_by, created_at DESC);

-- -----------------------------------------------------------------------
-- 2. Mensajes
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.whatsapp_agent_sandbox_messages (
    id            bigserial   PRIMARY KEY,
    session_id    uuid        NOT NULL REFERENCES public.whatsapp_agent_sandbox_sessions (id) ON DELETE CASCADE,
    -- patient = lo que escribió el usuario como paciente; bot = respuesta del agente;
    -- system = el agente falló (el detalle va en error).
    sender        text        NOT NULL,
    message_text  text        NOT NULL DEFAULT '',
    -- Herramientas que llamó el agente para esta respuesta: [{tool, input, output}].
    steps         jsonb       NULL,
    error         text        NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT whatsapp_agent_sandbox_messages_sender_check CHECK (sender IN ('patient', 'bot', 'system'))
);

COMMENT ON TABLE public.whatsapp_agent_sandbox_messages IS
    'Historial de las conversaciones del ambiente de prueba del agente de WhatsApp, con las herramientas usadas en cada respuesta.';

CREATE INDEX IF NOT EXISTS idx_wa_agent_sandbox_messages_session
    ON public.whatsapp_agent_sandbox_messages (session_id, id);

-- -----------------------------------------------------------------------
-- 3. Permiso
-- -----------------------------------------------------------------------
-- Mismo módulo/submenú que los permisos de configuración del agente, para que
-- aparezca junto a ellos en Roles; si no están cargados, los valores por defecto.
INSERT INTO public.permissions (name, description, code, module, submenu, permission_type)
SELECT 'Probar agente de WhatsApp',
       'Conversar con el agente de WhatsApp desde la app como un paciente o un número sin registrar. Lo que hace el agente es real: crea, cancela y reagenda citas y registra pacientes.',
       'WHATSAPP_AGENT_SANDBOX',
       COALESCE((SELECT module FROM public.permissions WHERE code = 'WHATSAPP_AGENT_CONFIG_UPDATE'), 'system'),
       COALESCE((SELECT submenu FROM public.permissions WHERE code = 'WHATSAPP_AGENT_CONFIG_UPDATE'), 'whatsapp-agent'),
       COALESCE((SELECT permission_type FROM public.permissions WHERE code = 'WHATSAPP_AGENT_CONFIG_UPDATE'), 'update')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.code = 'WHATSAPP_AGENT_SANDBOX'
  AND regexp_replace(
          translate(lower(trim(r.name)), 'áéíóúÁÉÍÓÚ', 'aeiouaeiou'),
          '[[:space:]_-]+', ' ', 'g'
      ) IN (
          'administrador', 'administradora', 'administracion',
          'administrador/a', 'admin', 'administrator',
          'super admin', 'superadmin', 'super administrador', 'superadministrador',
          'gerente', 'gerencia', 'manager'
      )
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- -----------------------------------------------------------------------
-- 4. Registro de migración
-- -----------------------------------------------------------------------
INSERT INTO db_migrations (script_name, version_tag, notes)
VALUES (
    '207_20261221_whatsapp-agent-sandbox.sql',
    'v1',
    'Ambiente de prueba del agente de WhatsApp: whatsapp_agent_sandbox_sessions, whatsapp_agent_sandbox_messages y permiso WHATSAPP_AGENT_SANDBOX (administración, gerencia, Super Admin)'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- ROLLBACK (manual)
-- =====================================================================
-- BEGIN;
-- DELETE FROM public.whatsapp_agent_chat_memory WHERE session_id LIKE 'sandbox:%';
-- DELETE FROM public.role_permissions WHERE permission_id IN (SELECT id FROM public.permissions WHERE code = 'WHATSAPP_AGENT_SANDBOX');
-- DELETE FROM public.permissions WHERE code = 'WHATSAPP_AGENT_SANDBOX';
-- DROP TABLE IF EXISTS public.whatsapp_agent_sandbox_messages;
-- DROP TABLE IF EXISTS public.whatsapp_agent_sandbox_sessions;
-- DELETE FROM public.db_migrations WHERE script_name = '207_20261221_whatsapp-agent-sandbox.sql';
-- COMMIT;
