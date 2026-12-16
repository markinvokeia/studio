-- =====================================================================
-- Órdenes de estudio — canal de origen, orden sin dorso y sede de la cita
--
--   Requiere 186, 193 y 202.
--
--   1. study_orders.channel: por dónde llegó el pedido (teléfono, presencial,
--      WhatsApp, correo). Lo elige quien carga la orden y se exige al confirmar
--      (Study Orders - Submit). No es `source`, que dice quién la creó (una
--      persona o el agente) y decide qué validaciones se aplican.
--        · 'portal' no se elige: lo pone la base en las órdenes que carga el
--          propio odontólogo.
--        · Las del agente de WhatsApp quedan en 'whatsapp' sin tocar sus flujos.
--        · Las demás órdenes que ya existen quedan en NULL: "Sin registrar".
--   2. study_orders.has_no_back: la orden en papel no tiene dorso (o ya está en
--      el archivo del frente). Para confirmar hace falta la imagen o esta marca.
--   3. La sede de la orden es la de su cita vigente. Hasta acá la cita solo
--      completaba una sede vacía; ahora la orden se confirma con sede, y si se
--      agenda en otra manda la de la cita. El cambio queda en el historial.
--   4. La solicitud de laboratorio sigue a la orden mientras está en Pipeline.
--      Después solo se completa si no tenía sede, como antes.
--
--   No cambia la sede de las órdenes existentes: se actualiza la próxima vez que
--   se mueva su cita. Idempotente.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1 y 2. Columnas
-- ---------------------------------------------------------------------
ALTER TABLE public.study_orders
    ADD COLUMN IF NOT EXISTS channel     varchar(20),
    ADD COLUMN IF NOT EXISTS has_no_back boolean NOT NULL DEFAULT false;

ALTER TABLE public.study_orders DROP CONSTRAINT IF EXISTS study_orders_channel_check;
ALTER TABLE public.study_orders ADD CONSTRAINT study_orders_channel_check
    CHECK (channel IN ('phone', 'in_person', 'whatsapp', 'email', 'portal'));

COMMENT ON COLUMN public.study_orders.channel IS
    'Canal por el que llegó el pedido: phone, in_person, whatsapp, email, o portal (la cargó el propio odontólogo; lo pone la base). NULL = sin registrar. Distinto de source, que dice quién creó la orden.';
COMMENT ON COLUMN public.study_orders.has_no_back IS
    'La orden en papel no tiene dorso, o ya está en el archivo del frente. Para confirmar hace falta la imagen del dorso o esta marca.';
COMMENT ON COLUMN public.study_orders.source IS
    'Quién creó la orden: portal (un usuario en Invoke) o whatsapp (el agente, a partir de una foto o PDF). El canal por el que llegó el pedido es channel.';
COMMENT ON COLUMN public.study_orders.preferred_sede_id IS
    'Sede de la orden. Opcional en el borrador y obligatoria al confirmar las que carga la clínica; al agendar pasa a ser la de la cita vigente (study_order_sync).';

-- Canal de las órdenes que nadie carga a mano en la clínica, por cualquier camino de alta.
CREATE OR REPLACE FUNCTION public.study_order_default_channel()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.channel := CASE
        WHEN NEW.source = 'whatsapp'         THEN 'whatsapp'
        WHEN NEW.created_by = NEW.doctor_id  THEN 'portal'
    END;
    RETURN NEW;
END;
$$;
COMMENT ON FUNCTION public.study_order_default_channel() IS
    'Alta sin canal: whatsapp si la creó el agente, portal si la cargó el propio odontólogo. En el resto queda NULL hasta que lo elige quien la carga.';

DROP TRIGGER IF EXISTS trg_study_order_default_channel ON public.study_orders;
CREATE TRIGGER trg_study_order_default_channel
    BEFORE INSERT ON public.study_orders
    FOR EACH ROW WHEN (NEW.channel IS NULL)
    EXECUTE FUNCTION public.study_order_default_channel();

-- La misma regla para las que ya existen.
UPDATE public.study_orders
   SET channel = CASE WHEN source = 'whatsapp' THEN 'whatsapp' ELSE 'portal' END
 WHERE channel IS NULL
   AND (source = 'whatsapp' OR created_by = doctor_id);

CREATE INDEX IF NOT EXISTS idx_study_orders_channel ON public.study_orders (channel);

-- ---------------------------------------------------------------------
-- 3. Igual a la 186, salvo la sede: manda la de la cita vigente
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.study_order_sync(
    p_order_id uuid, p_actor_id uuid, p_actor_kind text DEFAULT 'user', p_appointment_id integer DEFAULT NULL)
RETURNS text LANGUAGE plpgsql AS $fn$
DECLARE
    v_path  constant text[] := ARRAY['confirmed', 'pending_scheduling', 'scheduled', 'patient_present',
                                     'in_execution', 'completed'];
    v_cur      text;
    v_target   text;
    v_next     text;
    i          int;
    j          int;
    v_meta     jsonb;
    v_old_sede int;
    v_new_sede int;
BEGIN
    SELECT status, preferred_sede_id INTO v_cur, v_old_sede
      FROM public.study_orders WHERE id = p_order_id FOR UPDATE;
    -- Borrador, entregada y cancelada las decide una persona.
    IF v_cur IS NULL OR v_cur IN ('draft', 'delivered', 'cancelled') THEN
        RETURN v_cur;
    END IF;

    -- Sede de la cita vigente: la misma cita que decide el estado
    -- (study_order_status_from_appointments). Sin cita, o sin sede en su calendario, no cambia.
    SELECT cs.sede_id INTO v_new_sede
      FROM public.appointments a
      LEFT JOIN public.calendar_sources cs ON cs.id = a.calendar_source_id
     WHERE a.study_order_id = p_order_id
       AND a.status NOT IN ('cancelled', 'canceled', 'deleted', 'no_show')
     ORDER BY a.id DESC
     LIMIT 1;

    IF v_new_sede IS NOT NULL AND v_new_sede IS DISTINCT FROM v_old_sede THEN
        UPDATE public.study_orders
           SET preferred_sede_id = v_new_sede,
               updated_by        = COALESCE(p_actor_id, updated_by)
         WHERE id = p_order_id;

        INSERT INTO public.study_order_events
               (study_order_id, event_type, actor_id, actor_kind, appointment_id, metadata, created_at)
        VALUES (p_order_id, 'updated',
                CASE WHEN p_actor_kind = 'user' THEN p_actor_id END,
                CASE WHEN p_actor_kind = 'user' AND p_actor_id IS NULL THEN 'system' ELSE p_actor_kind END,
                p_appointment_id,
                jsonb_build_object('automatic', true, 'changes', jsonb_build_array(jsonb_build_object(
                    'field', 'preferred_sede',
                    'old', (SELECT s.name FROM public.sedes s WHERE s.id = v_old_sede),
                    'new', (SELECT s.name FROM public.sedes s WHERE s.id = v_new_sede)))),
                clock_timestamp() AT TIME ZONE 'America/Montevideo');
    END IF;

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
    'Recalcula el estado según las citas, en nombre de quien movió la cita. La sede de la orden pasa a ser la de su cita vigente (203). Idempotente: sin cambios no escribe nada.';

-- ---------------------------------------------------------------------
-- 4. Igual a la 202, salvo la sede: en Pipeline sigue a la de la orden
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.study_order_to_lab()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_req public.lab_requests%ROWTYPE;
    v_res jsonb;
BEGIN
    IF OLD.status = 'draft' AND NEW.status = 'confirmed' THEN
        v_res := public.lab_request_from_study_order(NEW.id, NEW.updated_by);
    ELSE
        SELECT * INTO v_req FROM public.lab_requests
         WHERE study_order_id = NEW.id AND status <> 'cancelled' FOR UPDATE;
        IF NOT FOUND THEN
            RETURN NULL;
        END IF;

        IF NEW.preferred_sede_id IS NOT NULL AND NOT v_req.received_at_lab
           AND ((v_req.sede_id IS NULL AND v_req.status IN ('pipeline', 'received', 'clarification'))
                OR (v_req.status = 'pipeline'
                    AND OLD.preferred_sede_id IS DISTINCT FROM NEW.preferred_sede_id
                    AND v_req.sede_id IS DISTINCT FROM NEW.preferred_sede_id)) THEN
            UPDATE public.lab_requests
               SET sede_id = NEW.preferred_sede_id, version = version + 1, updated_by = NEW.updated_by
             WHERE id = v_req.id;
            INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
            VALUES (v_req.id, 'updated', NEW.updated_by, jsonb_build_object(
                        'fields', jsonb_build_array('sede_id'), 'automatic', true, 'study_order_number', NEW.order_number));
        END IF;

        IF OLD.status IS DISTINCT FROM NEW.status THEN
            IF NEW.status = 'completed' AND v_req.status = 'pipeline' THEN
                v_res := public.lab_request_change_status(v_req.id, 'received', NULL, NEW.order_number, NEW.updated_by);
            ELSIF NEW.status = 'cancelled' AND v_req.status = 'pipeline' THEN
                v_res := public.lab_request_change_status(v_req.id, 'cancelled', NULL,
                                                          'Se anuló la orden ' || NEW.order_number, NEW.updated_by);
            ELSIF NEW.status = 'cancelled' THEN
                INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
                VALUES (v_req.id, 'study_order_cancelled', NEW.updated_by,
                        jsonb_build_object('study_order_number', NEW.order_number));
            END IF;
        END IF;
    END IF;

    IF NOT COALESCE((v_res ->> 'ok')::boolean, true) THEN
        INSERT INTO public.study_order_events (study_order_id, event_type, actor_kind, metadata, created_at)
        VALUES (NEW.id, 'lab_request_failed', 'system', v_res - 'ok' - 'request' - 'missing',
                clock_timestamp() AT TIME ZONE 'America/Montevideo');
    END IF;
    RETURN NULL;
EXCEPTION WHEN OTHERS THEN
    -- La clínica no se frena por el laboratorio
    INSERT INTO public.study_order_events (study_order_id, event_type, actor_kind, metadata, created_at)
    VALUES (NEW.id, 'lab_request_failed', 'system', jsonb_build_object('detail', SQLERRM),
            clock_timestamp() AT TIME ZONE 'America/Montevideo');
    RETURN NULL;
END;
$$;
COMMENT ON FUNCTION public.study_order_to_lab() IS
    'Crea, recibe o cancela la solicitud de laboratorio según el estado de su orden, y en Pipeline le copia la sede. Nunca hace fallar el cambio de la orden.';

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '203_20261216_study-order-channel-back-sede.sql',
    'v1',
    'Órdenes de estudio: canal de origen (channel), marca de orden sin dorso (has_no_back) y sede de la cita vigente, que también sigue la solicitud de laboratorio en Pipeline'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
