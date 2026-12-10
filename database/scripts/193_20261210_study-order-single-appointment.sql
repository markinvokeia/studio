-- =====================================================================
-- Órdenes de estudio — una única cita por orden
--
-- Cada orden tiene una sola cita vigente, y el estado de la orden sale de esa
-- cita. Hasta acá se cruzaba estudio por estudio: un estudio contaba como
-- agendado solo si la cita tenía ESE MISMO servicio. Si la cita se guardaba con
-- otro servicio, la orden quedaba en Revisada aunque tuviera su cita.
--
--   Cita vigente                     Orden
--   Programada / Pendiente       ->  Agenda pendiente
--   Confirmada                   ->  Agendada
--   Llegó / Llegó tarde          ->  Paciente presente
--   En curso / Atendido tarde    ->  En ejecución
--   Completada                   ->  Completada
--
-- Vigente = la última que no está cancelada, borrada ni como ausente. Las otras
-- quedan de historial: cancelada una cita se puede agendar de nuevo.
--
-- Requiere 192. Idempotente.
-- =====================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.study_order_status_from_appointments(p_order_id uuid, p_current text)
RETURNS text LANGUAGE sql VOLATILE AS $fn$
    WITH cita AS (
        -- Una fila siempre: status NULL si la orden no tiene cita vigente.
        SELECT (SELECT a.status::text
                  FROM public.appointments a
                 WHERE a.study_order_id = p_order_id
                   AND a.status NOT IN ('cancelled', 'canceled', 'deleted', 'no_show')
                 ORDER BY a.id DESC
                 LIMIT 1) AS status
    )
    SELECT CASE
             WHEN cita.status = 'completed'                      THEN 'completed'
             WHEN cita.status IN ('in_progress', 'attended_late') THEN 'in_execution'
             WHEN cita.status IN ('arrived', 'arrived_late')      THEN 'patient_present'
             WHEN cita.status = 'confirmed'                       THEN 'scheduled'
             -- Horario reservado sin respuesta del paciente, o ya había avanzado y se quedó sin cita.
             WHEN cita.status IS NOT NULL
               OR p_current NOT IN ('submitted', 'confirmed')     THEN 'pending_scheduling'
             -- Órdenes viejas con un link vigente en manos del paciente.
             WHEN p_current = 'submitted' AND EXISTS (
                    SELECT 1 FROM public.study_order_booking_tokens bt
                     WHERE bt.study_order_id = p_order_id AND bt.revoked_at IS NULL
                       AND bt.used_count < bt.max_uses
                       AND bt.expires_at > (now() AT TIME ZONE 'America/Montevideo')) THEN 'pending_scheduling'
             ELSE 'confirmed'
           END
      FROM cita;
$fn$;

COMMENT ON FUNCTION public.study_order_status_from_appointments(uuid, text) IS
    'Estado que dice la cita vigente de la orden (una sola por orden). Programada/Pendiente = Agenda pendiente, Confirmada = Agendada (193).';

-- Mismas columnas que en 186: con cita vigente, todos los estudios están agendados.
CREATE OR REPLACE VIEW public.v_study_orders_board AS
WITH item_state AS (
    SELECT i.study_order_id,
           i.id AS item_id,
           c.status IS NOT NULL                   AS is_scheduled,
           coalesce(c.status = 'completed', false) AS is_completed
      FROM public.study_order_items i
      LEFT JOIN LATERAL (
            SELECT a.status::text AS status
              FROM public.appointments a
             WHERE a.study_order_id = i.study_order_id
               AND a.status NOT IN ('cancelled', 'canceled', 'deleted', 'no_show')
             ORDER BY a.id DESC
             LIMIT 1) c ON true
     WHERE i.is_cancelled = false
)
SELECT o.id,
       o.order_number,
       o.doctor_id,
       o.patient_id,
       o.patient_name,
       o.patient_document,
       o.patient_phone,
       o.status,
       o.preferred_sede_id,
       o.submitted_at,
       o.acknowledged_at,
       o.completed_at,
       o.created_at,
       COUNT(s.item_id)                                AS items_total,
       COUNT(*) FILTER (WHERE s.is_scheduled)          AS items_scheduled,
       COUNT(*) FILTER (WHERE s.is_completed)          AS items_completed,
       EXTRACT(epoch FROM ((now() AT TIME ZONE 'America/Montevideo') - o.submitted_at)) / 3600.0
                                                       AS hours_since_submitted,
       (o.status NOT IN ('delivered', 'cancelled') AND EXISTS (SELECT 1 FROM public.appointments a
                WHERE a.study_order_id = o.id
                  AND a.end_datetime < (now() AT TIME ZONE 'America/Montevideo')
                  AND a.status NOT IN ('completed', 'cancelled', 'deleted')))  AS has_past_due_appointment,
       o.status::text AS board_status
  FROM public.study_orders o
  LEFT JOIN item_state s ON s.study_order_id = o.id
 GROUP BY o.id;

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
    '193_20261210_study-order-single-appointment.sql',
    'v1',
    'Órdenes de estudio — una única cita por orden: el estado sale de la cita vigente, sin cruzar servicios. Recalcula las órdenes abiertas.'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
