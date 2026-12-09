-- =====================================================================
-- WhatsApp → transcripción de audios (pacientes y equipo)
-- Run on: dev / staging / prod
-- Idempotente.
-- =====================================================================
--
-- whatsapp_audio_transcription_enabled (boolean)
--   Con 'true', el workflow de n8n "Whats App" descarga los audios de WhatsApp
--   y los transcribe con OpenAI:
--     · del paciente: la transcripción llega al agente como "[Audio] <texto>"
--       y se guarda en whatsapp_conversation_messages (sender 'patient',
--       media_kind 'audio'). Si no se puede transcribir, el agente le pide
--       que lo escriba.
--     · del equipo (enviado a mano desde la app de WhatsApp Business): se
--       guarda como "[Audio del equipo] <texto>" (sender 'human', media_kind
--       'audio') y entra en la memoria del agente.
--   SIN LA CLAVE (o con otro valor) no se transcribe: el audio del paciente
--   se trata como antes (ignorado, o "formato no soportado" si
--   whatsapp_orders_enabled) y el del equipo solo pausa al agente.
--   Se crea en 'false': cada audio transcrito tiene costo en OpenAI.
--
-- whatsapp_conversation_messages.media_kind
--   La agregó la migración 123 (órdenes de estudio por WhatsApp), que no
--   corrió en todas las bases. El workflow solo transcribe si la columna
--   existe; se agrega acá para que activar la clave alcance.
--
-- Despliegue: el orden con el workflow no importa (sin la clave el flujo nuevo
-- se comporta como el anterior).
-- =====================================================================

BEGIN;

ALTER TABLE public.whatsapp_conversation_messages
    ADD COLUMN IF NOT EXISTS media_kind text NULL;

INSERT INTO public.system_configurations (key, value, data_type, description, is_public)
VALUES (
    'whatsapp_audio_transcription_enabled',
    'false',
    'boolean',
    'Transcribe con OpenAI los audios de WhatsApp de pacientes y del equipo (los guarda como texto en el historial y en la memoria del agente). Solo con true; sin la clave o con false no se transcribe.',
    false
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
