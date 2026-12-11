-- =====================================================================
-- Ficha del paciente → Información → WhatsApp: permiso para ver la conversación
-- Run on: dev / staging / prod
-- Idempotente.
-- =====================================================================
--
-- La subpestaña "WhatsApp" muestra el historial de whatsapp_conversation_messages
-- (mensajes del paciente, respuestas del agente y del equipo) del teléfono del
-- paciente. Puede traer datos de salud, así que va con permiso propio:
--
--   PATIENTS_VIEW_WHATSAPP_CONVERSATION (LECTURA, Pacientes)
--
-- Se asigna por nombre de rol a administración (incluye gerencia y Super Admin)
-- y recepción/secretaría. Doctores no. El endpoint
-- GET /patients/whatsapp-conversation (workflow "Patient WhatsApp Conversation")
-- también lo comprueba.
--
-- Despliegue: correr ANTES de activar el workflow; sin el permiso el endpoint
-- responde 403 a todos.
-- =====================================================================

BEGIN;

INSERT INTO public.permissions (name, description, code, module, submenu, permission_type)
VALUES (
    'Ver conversación de WhatsApp del paciente',
    'Ver en la ficha del paciente el historial de WhatsApp: mensajes del paciente y respuestas del agente y del equipo',
    'PATIENTS_VIEW_WHATSAPP_CONVERSATION', 'Pacientes', 'Ficha del paciente', 'LECTURA'
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE p.code = 'PATIENTS_VIEW_WHATSAPP_CONVERSATION'
  AND regexp_replace(
          translate(lower(trim(r.name)), 'áéíóúÁÉÍÓÚ', 'aeiouaeiou'),
          '[[:space:]_-]+', ' ', 'g'
      ) IN (
          -- Administración y gerencia
          'administrador', 'administradora', 'administracion',
          'administrador/a', 'admin', 'administrator',
          'super admin', 'superadmin', 'super administrador', 'superadministrador',
          'gerente', 'gerencia', 'manager',
          -- Recepción y secretaría
          'recepcionista', 'recepcion', 'receptionist',
          'secretaria', 'secretario', 'secretario/a', 'secretaria/o', 'secretary'
      )
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO db_migrations (script_name, version_tag, notes)
VALUES (
    '192_20261211_patient-whatsapp-conversation-permission.sql',
    'v1',
    'Permiso PATIENTS_VIEW_WHATSAPP_CONVERSATION (subpestaña WhatsApp de la ficha del paciente) para administración, gerencia, Super Admin y recepción/secretaría'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- Rollback manual:
-- BEGIN;
-- DELETE FROM public.role_permissions WHERE permission_id IN (SELECT id FROM public.permissions WHERE code = 'PATIENTS_VIEW_WHATSAPP_CONVERSATION');
-- DELETE FROM public.permissions WHERE code = 'PATIENTS_VIEW_WHATSAPP_CONVERSATION';
-- DELETE FROM public.db_migrations WHERE script_name = '192_20261211_patient-whatsapp-conversation-permission.sql';
-- COMMIT;
