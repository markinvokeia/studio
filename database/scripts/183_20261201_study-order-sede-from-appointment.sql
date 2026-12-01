-- =====================================================================
-- Órdenes de estudio — la sede se define al agendar
--
--   Al cargar la orden todavía no se sabe a qué sede va a ir el paciente, así
--   que el borrador y la confirmación ya no la exigen (flujos Study Orders -
--   Upsert y Submit). La sede queda definida cuando la orden pasa a
--   "Agendada": es la de la cita (calendar_sources.sede_id).
--
--   study_order_sync() es el único lugar por donde pasan todos los caminos que
--   atan citas a una orden (agenda, link del paciente, reagendado, agente), así
--   que el dato se completa ahí: si la orden no tiene sede y tiene una cita
--   viva, toma la sede de la primera. Una sede ya elegida no se pisa.
--
-- ORDEN DE DESPLIEGUE: este script ANTES de importar Study Orders - Upsert y
-- Study Orders - Submit; si no, una orden podría agendarse sin sede.
--
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- =====================================================================

BEGIN;

CREATE OR REPLACE FUNCTION public.study_order_sync(
    p_order_id uuid, p_actor_id uuid, p_actor_kind text DEFAULT 'user', p_appointment_id integer DEFAULT NULL)
RETURNS text LANGUAGE plpgsql AS $fn$
DECLARE
    v_path  constant text[] := ARRAY['confirmed', 'pending_scheduling', 'scheduled', 'patient_present',
                                     'in_execution', 'completed'];
    v_cur    text;
    v_target text;
    v_next   text;
    i        int;
    j        int;
    v_meta   jsonb;
BEGIN
    SELECT status INTO v_cur FROM public.study_orders WHERE id = p_order_id FOR UPDATE;
    -- Borrador, entregada y cancelada las decide una persona.
    IF v_cur IS NULL OR v_cur IN ('draft', 'delivered', 'cancelled') THEN
        RETURN v_cur;
    END IF;

    -- Sin sede todavía: toma la de la cita (la que se acaba de atar, o la primera viva).
    UPDATE public.study_orders so
       SET preferred_sede_id = s.sede_id
      FROM (SELECT cs.sede_id
              FROM public.appointments a
              JOIN public.calendar_sources cs ON cs.id = a.calendar_source_id
             WHERE a.study_order_id = p_order_id
               AND a.status NOT IN ('cancelled', 'canceled', 'deleted', 'no_show')
               AND cs.sede_id IS NOT NULL
             ORDER BY (a.id = p_appointment_id) DESC NULLS LAST, a.start_datetime, a.id
             LIMIT 1) s
     WHERE so.id = p_order_id
       AND so.preferred_sede_id IS NULL;

    v_target := public.study_order_status_from_appointments(p_order_id, v_cur);

    WHILE v_cur <> v_target LOOP
        i := array_position(v_path, v_cur);
        j := array_position(v_path, v_target);
        IF j > i THEN
            -- De confirmada se agenda directo, sin pasar por agenda pendiente (carga telefónica).
            v_next := CASE WHEN v_cur = 'confirmed' AND j > 2 THEN 'scheduled' ELSE v_path[i + 1] END;
        ELSIF v_target = 'pending_scheduling' THEN
            v_next := v_target;
        ELSE
            v_next := v_path[i - 1];
        END IF;
        v_meta := CASE WHEN v_next = v_target THEN '{}'::jsonb ELSE '{"automatic": true}'::jsonb END
               || CASE WHEN p_appointment_id IS NULL THEN '{}'::jsonb
                       ELSE jsonb_build_object('appointment_id', p_appointment_id) END;
        PERFORM public.study_order_set_status(p_order_id, v_next, p_actor_id, p_actor_kind, v_meta);
        v_cur := v_next;
    END LOOP;
    RETURN v_cur;
END;
$fn$;

COMMENT ON FUNCTION public.study_order_sync(uuid, uuid, text, integer) IS
    'Recalcula el estado según las citas, en nombre de quien movió la cita. Si la orden no tiene sede, toma la de su cita. Idempotente: sin cambios no escribe nada.';

-- -----------------------------------------------------------------------
-- Registro de migración
-- -----------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '183_20261201_study-order-sede-from-appointment.sql',
    'v1',
    'Órdenes de estudio — la sede es opcional en el borrador y se toma de la cita al agendar'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
