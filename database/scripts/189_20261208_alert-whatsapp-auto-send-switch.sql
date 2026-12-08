-- =====================================================================
-- Interruptor general del envío automático de alertas por WhatsApp
-- Run on: dev / staging / prod
-- Requiere: 168 (lab_stage_alerts con channel_whatsapp).
-- Idempotente.
-- =====================================================================
--
-- alert_whatsapp_auto_send_enabled (boolean)
--   Equivalente por WhatsApp de alert_email_auto_send_enabled (script 133),
--   por encima de alert_rules.auto_send_sms (la casilla "Enviar SMS
--   automáticamente" de la regla, que en realidad manda WhatsApp). Solo se
--   envía si vale 'true'; SIN LA CLAVE (o con otro valor) NO SE ENVÍA:
--     · a pacientes: "Alert WhatsApp Auto-Send" (lo llaman Alert Scheduler y
--       Lab Orders) corta al empezar, sin registrar nada; la alerta queda
--       PENDING para gestionarla a mano.
--     · al equipo: "Alert Staff Notify" deja el envío en alert_actions como
--       FAILED con el motivo, igual que hace con el de email.
--   No afecta al agente de WhatsApp (whatsapp_agent_enabled) ni al envío
--   manual de plantillas (whatsapp_templates_enabled).
--   Se edita en Configuración → Preferencias de Clínica.
--
-- Valor inicial: como los flujos nuevos no envían sin la clave, una clínica
-- que YA manda alertas por WhatsApp dejaría de hacerlo al reimportarlos. Por
-- eso la clave se crea en 'true' solo si hoy hay algo que envía por WhatsApp:
--   · una regla activa con auto_send_sms y plantilla de WhatsApp, o
--   · una alerta de etapa de laboratorio con el canal WhatsApp.
-- En cualquier otro caso se crea en 'false'. Si la clave ya existe no se
-- toca (ON CONFLICT DO NOTHING), así el script no pisa un valor elegido.
--
-- Despliegue: este script ANTES de reimportar "Alert WhatsApp Auto-Send" y
-- "Alert Staff Notify" (si se importan antes, las alertas por WhatsApp se
-- cortan hasta que corra).
-- =====================================================================

BEGIN;

INSERT INTO public.system_configurations (key, value, data_type, description, is_public)
SELECT
    'alert_whatsapp_auto_send_enabled',
    CASE WHEN EXISTS (SELECT 1 FROM public.alert_rules
                      WHERE is_active AND auto_send_sms AND whatsapp_template_id IS NOT NULL)
           OR EXISTS (SELECT 1 FROM public.lab_stage_alerts WHERE channel_whatsapp)
         THEN 'true' ELSE 'false' END,
    'boolean',
    'Interruptor general del envío automático de alertas por WhatsApp (pacientes y equipo). Solo con true se envían; sin la clave o con false no se envía ningún WhatsApp automático aunque la regla tenga auto_send_sms.',
    false
ON CONFLICT (key) DO NOTHING;

COMMIT;
