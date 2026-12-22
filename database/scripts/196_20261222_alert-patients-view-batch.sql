-- =====================================================================
-- Alertas — v_alert_patients: columna "lote" para repartir envíos masivos
-- Run on: dev / staging / prod
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- Requiere: 195 (v_alert_patients).
-- =====================================================================
--
-- Para repartir un mensaje a todos los pacientes en varios días (límite de
-- destinatarios por 24 h de WhatsApp), cada regla toma una parte. El
-- constructor de reglas solo ofrece = / != para columnas uuid, así que no se
-- puede cortar por id < '<uuid>'.
--
-- lote: número de 0 a 9 que sale del id del paciente (hash). Es estable: un
-- paciente cae siempre en el mismo lote, aunque se agreguen o se den de baja
-- otros pacientes entre una tanda y la otra, así que nadie recibe el mensaje
-- dos veces ni se queda sin él. Al ser entero, la regla admite < y >=:
--     tanda 1: lote < 6     tanda 2: lote >= 6
-- El corte exacto se elige contando cuántos pacientes hay por lote.
--
-- Solo agrega una columna al final de la vista (CREATE OR REPLACE lo admite).
-- =====================================================================

BEGIN;

CREATE OR REPLACE VIEW public.v_alert_patients AS
SELECT
    u.id,
    u.name,
    u.email,
    u.phone_number,
    u.identity_document,
    u.birthday,
    u.is_active,
    u.is_dependant,
    u.responsible_contact_id,
    u.created_at,
    (NULLIF(TRIM(u.phone_number), '') IS NOT NULL) AS has_own_phone,
    (NULLIF(TRIM(u.email), '') IS NOT NULL)        AS has_own_email,
    -- bigint antes de abs(): hashtext puede devolver el mínimo de int4.
    (abs(hashtext(u.id::text)::bigint) % 10)::integer AS lote
FROM public.users u
WHERE EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
        WHERE ur.user_id = u.id
          AND ur.is_active = true
          AND LOWER(TRIM(r.name)) IN ('paciente', 'patient')
      )
  AND NOT EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
        WHERE ur.user_id = u.id
          AND ur.is_active = true
          AND LOWER(TRIM(r.name)) NOT IN ('paciente', 'patient')
      );

COMMENT ON VIEW public.v_alert_patients IS
    '{"reference_table":"users","label":"Pacientes (sin staff)"}';

COMMIT;
