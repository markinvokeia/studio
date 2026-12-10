-- =====================================================================
-- Órdenes de estudio — "Agendada" recién con la cita confirmada
--
-- La clínica usa "Agenda pendiente" para cuando ya le ofreció al paciente un
-- día y hora: la cita queda en la agenda como Programada (reserva el horario)
-- hasta que el paciente responde. Al confirmar, la cita pasa a Confirmada y
-- la orden a Agendada.
--
--   Cita                                          Orden
--   Programada / Pendiente (sin respuesta)    ->  Agenda pendiente
--   Confirmada (o Llegó, En curso, Completada)->  Agendada (cuando TODOS los
--                                                 estudios la tienen)
--   Cancelada / No asistió / Borrada          ->  no cuenta
--
-- Solo cambia study_order_status_from_appointments(). v_study_orders_board
-- (items_scheduled / is_scheduled) sigue contando cualquier cita viva: ahí
-- significa "este estudio ya tiene horario, no ofrecer Agendar".
--
-- Al final recalcula las órdenes abiertas con study_order_sync() (como el cron
-- de reconciliación): las que hoy están en Agendada con citas sin confirmar
-- vuelven a Agenda pendiente, con el paso en su historial como "sistema".
--
-- Requiere 186. Idempotente.
-- =====================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.study_order_status_from_appointments(p_order_id uuid, p_current text)
RETURNS text LANGUAGE sql VOLATILE AS $fn$
    WITH item_state AS (
        -- Con horario: cualquier cita viva (Programada incluida).
        SELECT EXISTS (SELECT 1 FROM public.appointments a
                         JOIN public.appointment_service_catalog s ON s.appointment_id = a.id
                        WHERE a.study_order_id = i.study_order_id AND s.service_id = i.service_id
                          AND a.status NOT IN ('cancelled', 'canceled', 'deleted', 'no_show')) AS is_booked,
               -- Confirmado: el paciente dijo que viene (o ya vino).
               EXISTS (SELECT 1 FROM public.appointments a
                         JOIN public.appointment_service_catalog s ON s.appointment_id = a.id
                        WHERE a.study_order_id = i.study_order_id AND s.service_id = i.service_id
                          AND a.status IN ('confirmed', 'arrived', 'arrived_late', 'in_progress',
                                           'attended_late', 'completed')) AS is_confirmed,
               EXISTS (SELECT 1 FROM public.appointments a
                         JOIN public.appointment_service_catalog s ON s.appointment_id = a.id
                        WHERE a.study_order_id = i.study_order_id AND s.service_id = i.service_id
                          AND a.status = 'completed') AS is_completed
          FROM public.study_order_items i
         WHERE i.study_order_id = p_order_id AND i.is_cancelled = false
    ),
    c AS (
        SELECT count(*) AS total,
               count(*) FILTER (WHERE is_booked)    AS booked,
               count(*) FILTER (WHERE is_confirmed) AS confirmed,
               count(*) FILTER (WHERE is_completed) AS completed
          FROM item_state
    ),
    ap AS (
        SELECT coalesce(bool_or(status IN ('in_progress', 'attended_late')), false) AS executing,
               coalesce(bool_or(status IN ('arrived', 'arrived_late')), false)      AS present
          FROM public.appointments
         WHERE study_order_id = p_order_id
    )
    SELECT CASE
             WHEN c.total > 0 AND c.completed = c.total THEN 'completed'
             WHEN c.completed > 0 OR ap.executing       THEN 'in_execution'
             WHEN ap.present                            THEN 'patient_present'
             -- Todos los estudios con su cita confirmada por el paciente.
             WHEN c.total > 0 AND c.confirmed = c.total THEN 'scheduled'
             -- Horario ofrecido y reservado sin respuesta, agendada a medias,
             -- o ya había avanzado y se quedó sin citas.
             WHEN c.booked > 0
               OR p_current NOT IN ('submitted', 'confirmed') THEN 'pending_scheduling'
             -- Órdenes viejas con un link vigente en manos del paciente.
             WHEN p_current = 'submitted' AND EXISTS (
                    SELECT 1 FROM public.study_order_booking_tokens bt
                     WHERE bt.study_order_id = p_order_id AND bt.revoked_at IS NULL
                       AND bt.used_count < bt.max_uses
                       AND bt.expires_at > (now() AT TIME ZONE 'America/Montevideo')) THEN 'pending_scheduling'
             ELSE 'confirmed'
           END
      FROM c, ap;
$fn$;

COMMENT ON FUNCTION public.study_order_status_from_appointments(uuid, text) IS
    'Estado que dicen las citas de la orden. Agendada = todos los estudios con cita confirmada; con cita Programada/Pendiente queda en Agenda pendiente (192).';

-- Recalcular las órdenes abiertas con la regla nueva.
SELECT public.study_order_sync(o.id, NULL, 'system')
  FROM public.study_orders o
 WHERE o.status NOT IN ('draft', 'delivered', 'cancelled')
   AND o.status <> public.study_order_status_from_appointments(o.id, o.status);

-- -----------------------------------------------------------------------
-- Registro de migración
-- -----------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '192_20261209_study-order-scheduled-needs-confirmed.sql',
    'v1',
    'Órdenes de estudio — Agendada recién con todas las citas confirmadas; cita Programada/Pendiente = Agenda pendiente. Recalcula las órdenes abiertas.'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
