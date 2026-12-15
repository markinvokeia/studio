-- =====================================================================
-- Imagen Lab — Pipeline desde Clínica Imagen (L07)
--
--   Requiere 186 (estados de la orden) y 196-201. Diseño:
--   docs/imagenlab-solicitud-pedido-diseno.md §6.2.
--
--   Al confirmar una orden de Clínica Imagen con algún trabajo de laboratorio
--   (lab_referral_products) se crea sola UNA solicitud en 'pipeline', con la
--   referencia de la orden. Sin trabajos de laboratorio no se crea nada.
--
--   1. Estado 'pipeline' y eventos nuevos. doctor_id deja de ser obligatorio:
--      la clínica confirma órdenes sin odontólogo con ficha. Se exige al validar.
--   2. lab_study_order_scan_at(orden): cuándo es la cita de la orden.
--   3. Funciones de la solicitud (missing, detail, search, save,
--      change_status): iguales a las vigentes (196, 197, 198, 201) más Pipeline.
--        pipeline → received | cancelled
--      Al pasar a 'received' empieza a correr el plazo estándar.
--   4. lab_request_from_study_order(orden, actor): crea la solicitud. Repetirla
--      no la duplica (uq_lab_requests_study_order, 196).
--   5. Triggers sobre study_orders, para que valga por cualquier camino:
--        · confirmada      → crea la solicitud
--        · completada      → la pasa de Pipeline a Recibida
--        · anulada         → cancela la que sigue en Pipeline; en la que ya
--                            avanzó sólo lo anota en su historial
--        · se define la sede (al agendar) → se copia si no tenía
--      Un error del laboratorio NUNCA impide el cambio de la orden: queda en el
--      historial de la orden ('lab_request_failed') y se puede derivar a mano.
--
--   No crea solicitudes para órdenes ya confirmadas: esas se derivan a mano.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Estado y eventos
-- ---------------------------------------------------------------------
ALTER TABLE public.lab_requests DROP CONSTRAINT IF EXISTS chk_lab_requests_status;
ALTER TABLE public.lab_requests ADD CONSTRAINT chk_lab_requests_status
    CHECK (status IN ('pipeline', 'received', 'clarification', 'validated', 'assigned', 'cancelled'));

ALTER TABLE public.lab_requests ALTER COLUMN doctor_id DROP NOT NULL;
ALTER TABLE public.lab_requests DROP CONSTRAINT IF EXISTS chk_lab_requests_doctor;
ALTER TABLE public.lab_requests ADD CONSTRAINT chk_lab_requests_doctor
    CHECK (doctor_id IS NOT NULL OR status NOT IN ('validated', 'assigned'));
COMMENT ON COLUMN public.lab_requests.doctor_id IS
    'Odontólogo. NULL sólo si viene de una orden de Clínica Imagen sin odontólogo con ficha: hay que completarlo para validar.';
COMMENT ON COLUMN public.lab_requests.received_at IS
    'Cuándo se recibió: desde acá corre el plazo estándar. En pipeline, cuándo se creó; se actualiza al pasar a received.';

ALTER TABLE public.lab_request_events DROP CONSTRAINT IF EXISTS chk_lab_request_events_type;
ALTER TABLE public.lab_request_events ADD CONSTRAINT chk_lab_request_events_type CHECK (event_type IN (
    'created', 'updated', 'item_added', 'item_updated', 'item_removed',
    'clarification_requested', 'clarification_resolved', 'validated', 'reopened', 'cancelled',
    'attachment_added', 'attachment_removed', 'work_order_created', 'received', 'study_order_cancelled'));

ALTER TABLE public.study_order_events DROP CONSTRAINT IF EXISTS study_order_events_type_check;
ALTER TABLE public.study_order_events ADD CONSTRAINT study_order_events_type_check CHECK (event_type IN (
    'created', 'updated', 'submitted', 'acknowledged', 'scheduled', 'rescheduled',
    'appointment_updated', 'appointment_cancelled', 'session_saved', 'completed',
    'reopened', 'cancelled', 'link_created', 'patient_booked', 'review_updated',
    'assigned', 'unassigned', 'status_changed', 'lab_request_failed'));

-- ---------------------------------------------------------------------
-- 2. Cita de la orden (una sola vigente por orden, 193). Hora de la clínica.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lab_study_order_scan_at(p_order_id uuid)
RETURNS timestamp without time zone
LANGUAGE sql STABLE
AS $$
    SELECT a.start_datetime
      FROM public.appointments a
     WHERE a.study_order_id = p_order_id
       AND a.status NOT IN ('cancelled', 'canceled', 'deleted', 'no_show')
     ORDER BY a.id DESC
     LIMIT 1;
$$;

-- ---------------------------------------------------------------------
-- 3. Funciones de la solicitud
-- ---------------------------------------------------------------------

-- Igual a la 196, más el odontólogo
CREATE OR REPLACE FUNCTION public.lab_request_missing(p_id uuid)
RETURNS jsonb
LANGUAGE plpgsql STABLE
AS $$
DECLARE
    r     public.lab_requests%ROWTYPE;
    i     record;
    e     jsonb;
    v_out jsonb := '[]'::jsonb;
BEGIN
    SELECT * INTO r FROM public.lab_requests WHERE id = p_id;
    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF r.doctor_id IS NULL THEN
        v_out := v_out || '{"code":"doctor"}'::jsonb;
    END IF;
    IF r.patient_id IS NULL THEN
        v_out := v_out || '{"code":"patient"}'::jsonb;
    ELSIF COALESCE(trim(r.patient_document), '') = '' AND NOT EXISTS (
              SELECT 1 FROM public.users u
               WHERE u.id = r.patient_id AND COALESCE(trim(u.identity_document), '') <> '') THEN
        v_out := v_out || '{"code":"patient_document"}'::jsonb;
    END IF;
    IF NOT r.received_at_lab AND r.sede_id IS NULL THEN
        v_out := v_out || '{"code":"sede"}'::jsonb;
    END IF;
    IF r.channel IS NULL THEN
        v_out := v_out || '{"code":"channel"}'::jsonb;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.lab_request_items WHERE request_id = p_id) THEN
        v_out := v_out || '{"code":"items"}'::jsonb;
    END IF;

    FOR i IN
        SELECT it.*, p.teeth_required, p.file_requirements,
               public.lab_request_item_line(it.id) AS line
          FROM public.lab_request_items it
          JOIN public.lab_products p ON p.id = it.product_id
         WHERE it.request_id = p_id
         ORDER BY it.sort_order, it.created_at
    LOOP
        -- Se revalida todo: el catálogo pudo cambiar después de guardar
        FOR e IN SELECT value FROM jsonb_array_elements(public.lab_line_errors(i.product_id, i.line)) LOOP
            v_out := v_out || jsonb_build_object(
                'code', 'specification', 'item_id', i.id, 'product', i.product_name,
                'attr', e ->> 'attr', 'label', e ->> 'label', 'problem', e ->> 'type');
        END LOOP;

        IF i.teeth_required AND cardinality(i.teeth) = 0 THEN
            v_out := v_out || jsonb_build_object('code', 'teeth', 'item_id', i.id, 'product', i.product_name);
        END IF;
        IF COALESCE(trim(i.indications), '') = '' THEN
            v_out := v_out || jsonb_build_object('code', 'indications', 'item_id', i.id, 'product', i.product_name);
        END IF;

        FOR e IN SELECT value FROM jsonb_array_elements(i.file_requirements)
                  WHERE (value ->> 'required')::boolean
        LOOP
            IF NOT EXISTS (
                   SELECT 1 FROM public.attachments a
                    WHERE ((a.source_name = 'lab_request' AND a.source_id = p_id::text)
                        OR (a.source_name = 'lab_request_item' AND a.source_id = i.id::text))
                      AND public.lab_file_kind(a.file_name, a.mime_type) = e ->> 'kind')
               AND NOT (e ->> 'kind' IN ('stl', 'dicom', 'link') AND EXISTS (
                   SELECT 1 FROM jsonb_array_elements(r.external_links) l
                    WHERE l ->> 'item_id' IS NULL OR l ->> 'item_id' = i.id::text)) THEN
                v_out := v_out || jsonb_build_object(
                    'code', 'file', 'item_id', i.id, 'product', i.product_name, 'kind', e ->> 'kind');
            END IF;
        END LOOP;
    END LOOP;
    RETURN v_out;
END;
$$;

-- Igual a la 198, más el estado y el odontólogo de la orden, y la cita
CREATE OR REPLACE FUNCTION public.lab_request_detail(p_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    SELECT to_jsonb(r)
        || jsonb_build_object(
            'doctor', (SELECT jsonb_build_object('id', u.id, 'name', u.name, 'phone', u.phone_number,
                                                 'email', u.email, 'segment', u.customer_segment)
                         FROM public.users u WHERE u.id = r.doctor_id),
            'patient', (SELECT jsonb_build_object('id', u.id, 'name', u.name, 'document', u.identity_document,
                                                  'phone', u.phone_number)
                          FROM public.users u WHERE u.id = r.patient_id),
            'sede_name', CASE WHEN r.received_at_lab THEN 'Laboratorio'
                              ELSE (SELECT s.name FROM public.sedes s WHERE s.id = r.sede_id) END,
            'agreement', (SELECT jsonb_build_object('id', g.id, 'code', g.code, 'name', g.name)
                            FROM public.lab_agreements g WHERE g.id = r.agreement_id),
            'study_order_number', (SELECT so.order_number FROM public.study_orders so WHERE so.id = r.study_order_id),
            'study_order_status', (SELECT so.status FROM public.study_orders so WHERE so.id = r.study_order_id),
            'study_order_doctor_name', (SELECT so.referring_doctor_name FROM public.study_orders so WHERE so.id = r.study_order_id),
            'scan_at', CASE WHEN r.status = 'pipeline' THEN public.lab_study_order_scan_at(r.study_order_id) END,
            'created_by_name',   (SELECT u.name FROM public.users u WHERE u.id = r.created_by),
            'validated_by_name', (SELECT u.name FROM public.users u WHERE u.id = r.validated_by),
            'items', COALESCE((
                SELECT jsonb_agg(
                           to_jsonb(i) - 'request_id'
                           || jsonb_build_object(
                               'product_code', p.code,
                               'family_name', f.name,
                               'articles', COALESCE((
                                   SELECT jsonb_agg(jsonb_build_object(
                                              'service_id', ia.service_id, 'code', s.code, 'name', ia.service_name,
                                              'role', ia.role, 'quantity', ia.quantity,
                                              'price', s.price, 'currency', s.currency)
                                          ORDER BY ia.role DESC, ia.id)
                                     FROM public.lab_request_item_articles ia
                                     JOIN public.service_catalog s ON s.id = ia.service_id
                                    WHERE ia.item_id = i.id), '[]'::jsonb),
                               'work_order', (
                                   SELECT jsonb_build_object(
                                              'id', w.id, 'number', w.work_order_number, 'status', w.status,
                                              'responsible_id', w.responsible_id, 'responsible_name', ru.name,
                                              'assigned_at', w.assigned_at, 'assigned_by_name', au.name)
                                     FROM public.lab_work_orders w
                                     JOIN public.users ru ON ru.id = w.responsible_id
                                     LEFT JOIN public.users au ON au.id = w.assigned_by
                                    WHERE w.request_item_id = i.id),
                               'proposal', public.lab_resolve_articles(i.product_id, public.lab_request_item_line(i.id)),
                               'attachments', COALESCE((
                                   SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM public.attachments a
                                    WHERE a.source_name = 'lab_request_item' AND a.source_id = i.id::text), '[]'::jsonb))
                           ORDER BY i.sort_order, i.created_at)
                  FROM public.lab_request_items i
                  JOIN public.lab_products p ON p.id = i.product_id
                  JOIN public.lab_product_families f ON f.id = p.family_id
                 WHERE i.request_id = r.id), '[]'::jsonb),
            'attachments', COALESCE((
                SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM public.attachments a
                 WHERE a.source_name = 'lab_request' AND a.source_id = r.id::text), '[]'::jsonb),
            'events', COALESCE((
                SELECT jsonb_agg(jsonb_build_object('id', e.id, 'type', e.event_type, 'actor_id', e.actor_id,
                                                    'actor_name', u.name, 'metadata', e.metadata,
                                                    'created_at', e.created_at) ORDER BY e.id DESC)
                  FROM public.lab_request_events e
                  LEFT JOIN public.users u ON u.id = e.actor_id
                 WHERE e.request_id = r.id), '[]'::jsonb),
            'missing', public.lab_request_missing(r.id))
      FROM public.lab_requests r
     WHERE r.id = p_id;
$$;

-- Igual a la 196, más las que no tienen odontólogo con ficha, la cita y si se anuló la orden
CREATE OR REPLACE FUNCTION public.lab_request_search(p jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    WITH args AS (
        SELECT LEAST(GREATEST(COALESCE((p ->> 'limit')::integer, 25), 1), 100) AS lim,
               GREATEST(COALESCE((p ->> 'page')::integer, 1), 1) AS page,
               lower(unaccent(trim(COALESCE(p ->> 'search', '')))) AS q,
               regexp_replace(COALESCE(p ->> 'search', ''), '\D', '', 'g') AS q_digits,
               COALESCE(jsonb_typeof(p -> 'sede_id') = 'array' AND p -> 'sede_id' <> '[]'::jsonb, false) AS by_sede,
               COALESCE((p ->> 'received_at_lab')::boolean, false) AS by_lab
    ),
    base AS (
        SELECT r.*, COALESCE(d.name, so.referring_doctor_name) AS doctor_name, d.customer_segment,
               so.status = 'cancelled' AS study_order_cancelled,
               COALESCE(pt.name, r.patient_name) AS patient_display,
               COALESCE(NULLIF(trim(pt.identity_document), ''), r.patient_document) AS document_display,
               CASE WHEN r.received_at_lab THEN 'Laboratorio' ELSE s.name END AS sede_name
          FROM public.lab_requests r
          LEFT JOIN public.users d ON d.id = r.doctor_id
          LEFT JOIN public.study_orders so ON so.id = r.study_order_id
          LEFT JOIN public.users pt ON pt.id = r.patient_id
          LEFT JOIN public.sedes s ON s.id = r.sede_id
         CROSS JOIN args a
         WHERE (COALESCE(p -> 'channel', '[]'::jsonb) IN ('[]'::jsonb, 'null'::jsonb) OR p -> 'channel' ? r.channel)
           AND ((NOT a.by_sede AND NOT a.by_lab)
                OR (a.by_lab AND r.received_at_lab)
                OR (a.by_sede AND p -> 'sede_id' @> to_jsonb(r.sede_id)))
           AND (NULLIF(p ->> 'doctor_id', '') IS NULL OR r.doctor_id = (p ->> 'doctor_id')::uuid)
           AND (NULLIF(p ->> 'from', '') IS NULL
                OR r.received_at >= (p ->> 'from')::date::timestamp AT TIME ZONE 'America/Montevideo')
           AND (NULLIF(p ->> 'to', '') IS NULL
                OR r.received_at < ((p ->> 'to')::date + 1)::timestamp AT TIME ZONE 'America/Montevideo')
           AND (a.q = ''
                OR strpos(lower(r.request_number), a.q) > 0
                OR strpos(lower(unaccent(COALESCE(d.name, so.referring_doctor_name, ''))), a.q) > 0
                OR strpos(lower(unaccent(COALESCE(pt.name, r.patient_name, ''))), a.q) > 0
                OR (length(a.q_digits) >= 4
                    AND strpos(regexp_replace(COALESCE(pt.identity_document, '') || ' ' || COALESCE(r.patient_document, ''),
                                              '\D', '', 'g'), a.q_digits) > 0))
    ),
    filtered AS (
        SELECT b.*, it.summary, it.items_count, it.next_due
          FROM base b
         CROSS JOIN LATERAL (
               SELECT jsonb_agg(jsonb_build_object('id', i.id, 'product', i.product_name,
                                                   'specifications', i.specifications_text,
                                                   'origin', i.origin, 'quantity', i.quantity,
                                                   'due_date', i.due_date)
                                ORDER BY i.sort_order, i.created_at) AS summary,
                      count(*) AS items_count, min(i.due_date) AS next_due
                 FROM public.lab_request_items i WHERE i.request_id = b.id) it
         WHERE COALESCE(p -> 'status', '[]'::jsonb) IN ('[]'::jsonb, 'null'::jsonb) OR p -> 'status' ? b.status
    ),
    ordered AS (
        SELECT f.*, row_number() OVER (ORDER BY
                   CASE WHEN p ->> 'sort' = 'due_asc' THEN f.next_due END ASC NULLS LAST,
                   CASE WHEN p ->> 'sort' = 'received_asc' THEN f.received_at END ASC,
                   f.received_at DESC, f.id) AS rn
          FROM filtered f
    )
    SELECT jsonb_build_object(
        'total', (SELECT count(*) FROM filtered),
        'page',  (SELECT page FROM args),
        'limit', (SELECT lim FROM args),
        'status_counts', COALESCE((SELECT jsonb_object_agg(status, n)
                                     FROM (SELECT status, count(*) AS n FROM base GROUP BY status) c), '{}'::jsonb),
        'items', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', o.id, 'request_number', o.request_number, 'status', o.status,
                       'received_at', o.received_at, 'required_date', o.required_date, 'next_due_date', o.next_due,
                       'doctor_id', o.doctor_id, 'doctor_name', o.doctor_name, 'doctor_segment', o.customer_segment,
                       'patient_id', o.patient_id, 'patient_name', o.patient_display, 'patient_document', o.document_display,
                       'received_at_lab', o.received_at_lab, 'sede_id', o.sede_id, 'sede_name', o.sede_name,
                       'channel', o.channel, 'study_order_id', o.study_order_id,
                       'study_order_cancelled', COALESCE(o.study_order_cancelled, false),
                       'scan_at', CASE WHEN o.status = 'pipeline' THEN public.lab_study_order_scan_at(o.study_order_id) END,
                       'clarification_reason', o.clarification_reason,
                       'clarification_days', CASE WHEN o.status = 'clarification'
                            THEN floor(extract(epoch FROM now() - o.clarification_since) / 86400)::integer END,
                       'items_count', o.items_count, 'items', COALESCE(o.summary, '[]'::jsonb),
                       'attachments_count', (
                            SELECT count(*) FROM public.attachments t
                             WHERE (t.source_name = 'lab_request' AND t.source_id = o.id::text)
                                OR (t.source_name = 'lab_request_item' AND t.source_id IN (
                                        SELECT i.id::text FROM public.lab_request_items i WHERE i.request_id = o.id))))
                   ORDER BY o.rn)
              FROM ordered o, args a
             WHERE o.rn > (a.page - 1) * a.lim AND o.rn <= a.page * a.lim), '[]'::jsonb));
$$;

-- Igual a la 197, con Pipeline: se edita y no tiene plazo estándar
CREATE OR REPLACE FUNCTION public.lab_request_save(p jsonb, p_actor uuid)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
    v_id        uuid;
    v_old       public.lab_requests%ROWTYPE;
    v_new       public.lab_requests%ROWTYPE;
    v_is_new    boolean;
    v_changed   jsonb;
    v_item      jsonb;
    v_iold      public.lab_request_items%ROWTYPE;
    v_inew      public.lab_request_items%ROWTYPE;
    v_iid       uuid;
    v_ids       uuid[] := '{}';
    v_idx       integer := 0;
    v_prod      public.lab_products%ROWTYPE;
    v_line      jsonb;
    v_errs      jsonb;
    v_agreement text;
    v_number    text;
    v_code      text;
    v_detail    text;
    v_order     public.study_orders%ROWTYPE;
    r           record;
BEGIN
    -- 6.1 Cabecera ------------------------------------------------------
    v_id := NULLIF(p ->> 'id', '')::uuid;
    IF v_id IS NOT NULL THEN
        SELECT * INTO v_old FROM public.lab_requests WHERE id = v_id FOR UPDATE;
    END IF;
    v_is_new := v_old.id IS NULL;

    IF v_is_new THEN
        v_new.id := COALESCE(v_id, gen_random_uuid());
        v_new.received_at_lab := false;
        v_new.external_links := '[]'::jsonb;
        v_new.received_at := now();
    ELSE
        IF v_old.status NOT IN ('pipeline', 'received', 'clarification') THEN
            PERFORM public.lab_request_fail('LAB_REQUEST_NOT_EDITABLE', jsonb_build_object('number', v_old.request_number));
        END IF;
        IF p ? 'version' AND (p ->> 'version')::integer IS DISTINCT FROM v_old.version THEN
            PERFORM public.lab_request_fail('LAB_REQUEST_CONFLICT', jsonb_build_object('number', v_old.request_number));
        END IF;
        v_new := v_old;
    END IF;

    IF p ? 'doctor_id'      THEN v_new.doctor_id      := NULLIF(p ->> 'doctor_id', '')::uuid; END IF;
    IF p ? 'patient_id'     THEN v_new.patient_id     := NULLIF(p ->> 'patient_id', '')::uuid; END IF;
    IF p ? 'patient_name'   THEN v_new.patient_name   := NULLIF(trim(p ->> 'patient_name'), ''); END IF;
    IF p ? 'patient_document' THEN v_new.patient_document := NULLIF(trim(p ->> 'patient_document'), ''); END IF;
    IF p ? 'received_at_lab'  THEN v_new.received_at_lab  := COALESCE((p ->> 'received_at_lab')::boolean, false); END IF;
    IF p ? 'sede_id'        THEN v_new.sede_id        := NULLIF(p ->> 'sede_id', '')::integer; END IF;
    IF p ? 'channel'        THEN v_new.channel        := NULLIF(p ->> 'channel', ''); END IF;
    IF p ? 'study_order_id' THEN v_new.study_order_id := NULLIF(p ->> 'study_order_id', '')::uuid; END IF;
    IF p ? 'agreement_id'   THEN v_new.agreement_id   := NULLIF(p ->> 'agreement_id', '')::integer; END IF;
    IF p ? 'required_date'  THEN v_new.required_date  := NULLIF(p ->> 'required_date', '')::date; END IF;
    IF p ? 'internal_notes' THEN v_new.internal_notes := NULLIF(trim(p ->> 'internal_notes'), ''); END IF;
    IF p ? 'external_links' THEN v_new.external_links := COALESCE(NULLIF(p -> 'external_links', 'null'::jsonb), '[]'::jsonb); END IF;

    -- La clínica puede confirmar una orden sin odontólogo con ficha: se completa antes de validar
    IF v_new.doctor_id IS NULL AND v_new.study_order_id IS NULL THEN
        PERFORM public.lab_request_fail('LAB_REQUEST_DOCTOR_REQUIRED');
    END IF;
    IF v_new.received_at_lab THEN
        v_new.sede_id := NULL;
    END IF;
    IF jsonb_typeof(v_new.external_links) <> 'array' THEN
        PERFORM public.lab_request_fail('LAB_REQUEST_INVALID_LINK');
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_new.external_links) l
                WHERE COALESCE(l ->> 'url', '') !~* '^https?://') THEN
        PERFORM public.lab_request_fail('LAB_REQUEST_INVALID_LINK');
    END IF;
    IF v_new.patient_id IS NOT NULL AND v_new.patient_id IS DISTINCT FROM v_old.patient_id THEN
        -- Copia de la ficha, salvo que el cliente mande los datos tal como llegaron
        SELECT CASE WHEN p ? 'patient_name' THEN v_new.patient_name ELSE u.name END,
               CASE WHEN p ? 'patient_document' THEN v_new.patient_document ELSE u.identity_document END
          INTO v_new.patient_name, v_new.patient_document
          FROM public.users u WHERE u.id = v_new.patient_id;
    END IF;
    -- La orden de Clínica Imagen: confirmada, y con el mismo odontólogo y paciente. Sólo si cambió
    -- alguno de los tres: una solicitud ya cargada se puede seguir editando aunque después se anule.
    IF v_new.study_order_id IS NOT NULL
       AND (v_is_new
            OR v_new.study_order_id IS DISTINCT FROM v_old.study_order_id
            OR v_new.doctor_id IS DISTINCT FROM v_old.doctor_id
            OR v_new.patient_id IS DISTINCT FROM v_old.patient_id) THEN
        SELECT * INTO v_order FROM public.study_orders WHERE id = v_new.study_order_id;
        IF v_order.id IS NULL OR v_order.status IN ('draft', 'cancelled') THEN
            PERFORM public.lab_request_fail('LAB_REQUEST_STUDY_ORDER_INVALID',
                                            jsonb_build_object('number', COALESCE(v_order.order_number, '')));
        END IF;
        IF (v_order.doctor_id IS NOT NULL AND v_order.doctor_id IS DISTINCT FROM v_new.doctor_id)
           OR (v_order.patient_id IS NOT NULL AND v_order.patient_id IS DISTINCT FROM v_new.patient_id) THEN
            PERFORM public.lab_request_fail('LAB_REQUEST_STUDY_ORDER_MISMATCH',
                                            jsonb_build_object('number', v_order.order_number));
        END IF;
    END IF;
    IF v_new.study_order_id IS NOT NULL THEN
        SELECT request_number INTO v_number FROM public.lab_requests
         WHERE study_order_id = v_new.study_order_id AND status <> 'cancelled' AND id <> v_new.id LIMIT 1;
        IF FOUND THEN
            PERFORM public.lab_request_fail('LAB_REQUEST_STUDY_ORDER_TAKEN', jsonb_build_object('number', v_number));
        END IF;
    END IF;

    IF v_is_new THEN
        INSERT INTO public.lab_requests (id, doctor_id, patient_id, patient_name, patient_document, received_at_lab,
                                         sede_id, channel, study_order_id, agreement_id, required_date,
                                         internal_notes, external_links, received_at, created_by, updated_by)
        VALUES (v_new.id, v_new.doctor_id, v_new.patient_id, v_new.patient_name, v_new.patient_document,
                v_new.received_at_lab, v_new.sede_id, v_new.channel, v_new.study_order_id, v_new.agreement_id,
                v_new.required_date, v_new.internal_notes, v_new.external_links, v_new.received_at, p_actor, p_actor)
        RETURNING * INTO v_new;
        INSERT INTO public.lab_request_events (request_id, event_type, actor_id) VALUES (v_new.id, 'created', p_actor);
    ELSE
        SELECT COALESCE(jsonb_agg(n.key), '[]'::jsonb) INTO v_changed
          FROM jsonb_each(to_jsonb(v_new)) n
          JOIN jsonb_each(to_jsonb(v_old)) o USING (key)
         WHERE n.value IS DISTINCT FROM o.value;
        UPDATE public.lab_requests
           SET doctor_id = v_new.doctor_id, patient_id = v_new.patient_id, patient_name = v_new.patient_name,
               patient_document = v_new.patient_document, received_at_lab = v_new.received_at_lab,
               sede_id = v_new.sede_id, channel = v_new.channel, study_order_id = v_new.study_order_id,
               agreement_id = v_new.agreement_id, required_date = v_new.required_date,
               internal_notes = v_new.internal_notes, external_links = v_new.external_links,
               version = version + 1, updated_by = p_actor
         WHERE id = v_new.id;
        IF v_changed <> '[]'::jsonb THEN
            INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
            VALUES (v_new.id, 'updated', p_actor, jsonb_build_object('fields', v_changed));
        END IF;
    END IF;

    SELECT code INTO v_agreement FROM public.lab_agreements WHERE id = v_new.agreement_id;

    -- Si cambió la orden, las líneas ya no vienen de la anterior
    IF NOT v_is_new AND v_new.study_order_id IS DISTINCT FROM v_old.study_order_id THEN
        UPDATE public.lab_request_items SET study_order_item_id = NULL
         WHERE request_id = v_new.id AND study_order_item_id IS NOT NULL;
    END IF;

    -- 6.2 Líneas --------------------------------------------------------
    IF jsonb_typeof(p -> 'items') = 'array' THEN
        FOR v_item IN SELECT value FROM jsonb_array_elements(p -> 'items') LOOP
            v_idx  := v_idx + 1;
            v_iid  := NULLIF(v_item ->> 'id', '')::uuid;
            v_iold := NULL;
            IF v_iid IS NOT NULL THEN
                SELECT * INTO v_iold FROM public.lab_request_items WHERE id = v_iid;
                IF v_iold.id IS NOT NULL AND v_iold.request_id <> v_new.id THEN
                    PERFORM public.lab_request_fail('LAB_REQUEST_INVALID_DATA', jsonb_build_object('field', 'items.id'));
                END IF;
            END IF;
            v_iid := COALESCE(v_iid, gen_random_uuid());

            SELECT * INTO v_prod FROM public.lab_products WHERE id = (v_item ->> 'product_id')::integer;
            -- Un producto desactivado sólo se admite en una línea que ya lo tenía
            IF v_prod.id IS NULL OR (NOT v_prod.is_active AND v_iold.product_id IS DISTINCT FROM v_prod.id) THEN
                PERFORM public.lab_request_fail('LAB_REQUEST_INVALID_PRODUCT', jsonb_build_object('line', v_idx));
            END IF;

            v_inew := v_iold;
            v_inew.id             := v_iid;
            v_inew.product_id     := v_prod.id;
            v_inew.product_name   := CASE WHEN v_iold.product_id = v_prod.id THEN v_iold.product_name ELSE v_prod.name END;
            v_inew.origin         := COALESCE(NULLIF(v_item ->> 'origin', ''), 'new');
            v_inew.quantity       := COALESCE((v_item ->> 'quantity')::smallint, 1);
            v_inew.indications    := NULLIF(trim(v_item ->> 'indications'), '');
            v_inew.sort_order     := v_idx;
            v_inew.teeth          := '{}';
            -- Línea de la orden de la que sale: sólo vale si es de la orden vinculada
            IF v_item ? 'study_order_item_id' THEN
                v_inew.study_order_item_id := NULLIF(v_item ->> 'study_order_item_id', '')::uuid;
            END IF;
            IF NOT EXISTS (SELECT 1 FROM public.study_order_items si
                            WHERE si.id = v_inew.study_order_item_id
                              AND si.study_order_id = v_new.study_order_id) THEN
                v_inew.study_order_item_id := NULL;
            END IF;
            IF v_prod.allows_teeth AND jsonb_typeof(v_item -> 'teeth') = 'array' THEN
                SELECT COALESCE(array_agg(DISTINCT t::smallint ORDER BY t::smallint), '{}') INTO v_inew.teeth
                  FROM jsonb_array_elements_text(v_item -> 'teeth') t;
            END IF;

            v_line := jsonb_build_object(
                'specifications', CASE WHEN jsonb_typeof(v_item -> 'specifications') = 'object'
                                       THEN v_item -> 'specifications' ELSE '{}'::jsonb END,
                'origin', v_inew.origin, 'agreement', v_agreement,
                'teeth_count', cardinality(v_inew.teeth), 'quantity', v_inew.quantity);
            v_inew.specifications := public.lab_line_clean(v_prod.id, v_line);
            v_line := v_line || jsonb_build_object('specifications', v_inew.specifications);

            SELECT value INTO v_errs
              FROM jsonb_array_elements(public.lab_line_errors(v_prod.id, v_line))
             WHERE value ->> 'type' <> 'missing' LIMIT 1;
            IF FOUND THEN
                PERFORM public.lab_request_fail('LAB_REQUEST_INVALID_OPTION', jsonb_build_object(
                    'line', v_idx, 'product', v_prod.name, 'attribute', v_errs ->> 'label'));
            END IF;
            v_inew.specifications_text := public.lab_specs_text(v_prod.id, v_inew.specifications);

            -- Fecha de entrega
            IF v_item ? 'due_date' THEN
                v_inew.due_date := NULLIF(v_item ->> 'due_date', '')::date;
                v_inew.due_date_manual := v_inew.due_date IS NOT NULL;
            END IF;
            v_inew.due_date_manual := COALESCE(v_inew.due_date_manual, false);
            IF NOT v_inew.due_date_manual THEN
                -- En Pipeline el plazo estándar todavía no corre: empieza al recibirla
                v_inew.due_date := COALESCE(v_new.required_date, CASE WHEN v_new.status <> 'pipeline' THEN public.lab_due_date(
                    v_new.received_at, v_prod.standard_turnaround_hours, v_prod.turnaround_business_hours) END);
            END IF;

            IF v_item ? 'articles' THEN
                v_inew.articles_manual := jsonb_typeof(v_item -> 'articles') = 'array';
            END IF;
            -- Si cambia el producto, una corrección manual anterior ya no vale
            IF v_iold.id IS NULL OR v_iold.product_id <> v_prod.id THEN
                v_inew.articles_manual := COALESCE(jsonb_typeof(v_item -> 'articles') = 'array', false);
            END IF;

            IF v_iold.id IS NULL THEN
                INSERT INTO public.lab_request_items (id, request_id, product_id, product_name, specifications,
                        specifications_text, origin, quantity, teeth, indications, due_date, due_date_manual,
                        articles_manual, sort_order, study_order_item_id, created_by, updated_by)
                VALUES (v_iid, v_new.id, v_inew.product_id, v_inew.product_name, v_inew.specifications,
                        v_inew.specifications_text, v_inew.origin, v_inew.quantity, v_inew.teeth, v_inew.indications,
                        v_inew.due_date, v_inew.due_date_manual, v_inew.articles_manual, v_idx,
                        v_inew.study_order_item_id, p_actor, p_actor);
                IF NOT v_is_new THEN
                    INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
                    VALUES (v_new.id, 'item_added', p_actor, jsonb_build_object('product', v_inew.product_name));
                END IF;
            ELSIF to_jsonb(v_inew) IS DISTINCT FROM to_jsonb(v_iold) THEN
                UPDATE public.lab_request_items
                   SET product_id = v_inew.product_id, product_name = v_inew.product_name,
                       specifications = v_inew.specifications, specifications_text = v_inew.specifications_text,
                       origin = v_inew.origin, quantity = v_inew.quantity, teeth = v_inew.teeth,
                       indications = v_inew.indications, due_date = v_inew.due_date,
                       due_date_manual = v_inew.due_date_manual, articles_manual = v_inew.articles_manual,
                       sort_order = v_idx, study_order_item_id = v_inew.study_order_item_id, updated_by = p_actor
                 WHERE id = v_iid;
                IF to_jsonb(v_inew) - 'sort_order' IS DISTINCT FROM to_jsonb(v_iold) - 'sort_order' THEN
                    INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
                    VALUES (v_new.id, 'item_updated', p_actor, jsonb_build_object('product', v_inew.product_name));
                END IF;
            END IF;
            v_ids := v_ids || v_iid;

            -- Corrección manual de los artículos
            IF jsonb_typeof(v_item -> 'articles') = 'array' THEN
                DELETE FROM public.lab_request_item_articles WHERE item_id = v_iid;
                INSERT INTO public.lab_request_item_articles (item_id, service_id, service_name, role, quantity)
                SELECT v_iid, s.id, s.name, COALESCE(a ->> 'role', 'main'), COALESCE((a ->> 'quantity')::numeric, 1)
                  FROM jsonb_array_elements(v_item -> 'articles') WITH ORDINALITY AS x(a, o)
                  JOIN public.service_catalog s ON s.id = (a ->> 'service_id')::integer
                 ORDER BY x.o;
            END IF;
        END LOOP;

        -- Líneas quitadas: sus archivos no se pierden, pasan a la NP
        FOR r IN SELECT id, product_name FROM public.lab_request_items
                  WHERE request_id = v_new.id AND NOT id = ANY (v_ids) LOOP
            UPDATE public.attachments SET source_name = 'lab_request', source_id = v_new.id::text
             WHERE source_name = 'lab_request_item' AND source_id = r.id::text;
            -- Un link de la línea pasa a ser de la NP
            UPDATE public.lab_requests q
               SET external_links = (SELECT COALESCE(jsonb_agg(
                        CASE WHEN l ->> 'item_id' = r.id::text THEN l - 'item_id' ELSE l END), '[]'::jsonb)
                      FROM jsonb_array_elements(q.external_links) l)
             WHERE q.id = v_new.id AND q.external_links @> jsonb_build_array(jsonb_build_object('item_id', r.id));
            DELETE FROM public.lab_request_items WHERE id = r.id;
            INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
            VALUES (v_new.id, 'item_removed', p_actor, jsonb_build_object('product', r.product_name));
        END LOOP;
    ELSIF NOT v_is_new AND v_new.required_date IS DISTINCT FROM v_old.required_date THEN
        -- Cambió sólo la fecha requerida: recalcular las entregas no manuales
        UPDATE public.lab_request_items i
           SET due_date = COALESCE(v_new.required_date, CASE WHEN v_new.status <> 'pipeline' THEN public.lab_due_date(
                   v_new.received_at, lp.standard_turnaround_hours, lp.turnaround_business_hours) END),
               updated_by = p_actor
          FROM public.lab_products lp
         WHERE lp.id = i.product_id AND i.request_id = v_new.id AND NOT i.due_date_manual;
    END IF;

    -- 6.3 Artículos propuestos (también si cambió el convenio)
    FOR r IN SELECT id FROM public.lab_request_items WHERE request_id = v_new.id AND NOT articles_manual LOOP
        PERFORM public.lab_request_item_auto_articles(r.id);
    END LOOP;

    RETURN jsonb_build_object('ok', true, 'id', v_new.id, 'request', public.lab_request_detail(v_new.id));
EXCEPTION
    WHEN SQLSTATE 'LB001' THEN
        GET STACKED DIAGNOSTICS v_code = MESSAGE_TEXT, v_detail = PG_EXCEPTION_DETAIL;
        RETURN jsonb_build_object('ok', false, 'error_code', v_code, 'params', v_detail::jsonb);
    WHEN unique_violation THEN
        -- Dos altas a la vez para la misma orden de estudio, o un id repetido
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_CONFLICT',
                                  'params', jsonb_build_object('number', ''), 'detail', SQLERRM);
    WHEN check_violation OR foreign_key_violation OR not_null_violation
         OR data_exception THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_INVALID_DATA',
                                  'params', '{}'::jsonb, 'detail', SQLERRM);
END;
$$;

-- Igual a la 201, con Pipeline
CREATE OR REPLACE FUNCTION public.lab_request_change_status(
    p_id uuid, p_status text, p_reason text, p_note text, p_actor uuid)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
    v_req     public.lab_requests%ROWTYPE;
    v_missing jsonb;
BEGIN
    SELECT * INTO v_req FROM public.lab_requests WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_NOT_FOUND', 'params', '{}'::jsonb);
    END IF;

    -- Repetir la misma acción (doble clic, reintento) no es un error
    IF v_req.status = p_status AND p_status IN ('received', 'validated', 'cancelled') THEN
        RETURN jsonb_build_object('ok', true, 'id', p_id, 'request', public.lab_request_detail(p_id));
    END IF;

    IF p_status IS NULL OR NOT (CASE v_req.status
            WHEN 'pipeline'      THEN p_status IN ('received', 'cancelled')
            WHEN 'received'      THEN p_status IN ('clarification', 'validated', 'cancelled')
            WHEN 'clarification' THEN p_status IN ('clarification', 'received', 'validated', 'cancelled')
            WHEN 'validated'     THEN p_status = 'received'
            ELSE false END) THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_INVALID_STATUS',
                                  'params', jsonb_build_object('number', v_req.request_number));
    END IF;

    IF p_status = 'clarification' AND COALESCE(p_reason, '') NOT IN
            ('missing_scan', 'missing_indications', 'missing_data', 'missing_payer', 'other') THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_REASON_REQUIRED', 'params', '{}'::jsonb);
    END IF;
    -- "Otro motivo" solo no dice nada: hay que explicarlo
    IF (p_status = 'cancelled' OR (p_status = 'clarification' AND p_reason = 'other'))
       AND COALESCE(trim(p_note), '') = '' THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_REASON_REQUIRED', 'params', '{}'::jsonb);
    END IF;
    IF p_status = 'validated' THEN
        v_missing := public.lab_request_missing(p_id);
        IF v_missing <> '[]'::jsonb THEN
            RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_INCOMPLETE',
                                      'params', jsonb_build_object('count', jsonb_array_length(v_missing)),
                                      'missing', v_missing);
        END IF;
    END IF;

    UPDATE public.lab_requests
       SET status = p_status,
           -- El plazo estándar corre desde que se recibe, no desde que la clínica confirmó la orden
           received_at = CASE WHEN v_req.status = 'pipeline' AND p_status = 'received' THEN now() ELSE received_at END,
           clarification_reason = CASE WHEN p_status = 'clarification' THEN p_reason END,
           clarification_note   = CASE WHEN p_status = 'clarification' THEN NULLIF(trim(p_note), '') END,
           -- Cambiar el motivo no reinicia la espera
           clarification_since  = CASE WHEN p_status = 'clarification' THEN COALESCE(clarification_since, now()) END,
           validated_at = CASE WHEN p_status = 'validated' THEN now() END,
           validated_by = CASE WHEN p_status = 'validated' THEN p_actor END,
           cancelled_at = CASE WHEN p_status = 'cancelled' THEN now() END,
           cancelled_by = CASE WHEN p_status = 'cancelled' THEN p_actor END,
           cancellation_reason = CASE WHEN p_status = 'cancelled' THEN trim(p_note) END,
           version = version + 1,
           updated_by = p_actor
     WHERE id = p_id;

    IF v_req.status = 'pipeline' AND p_status = 'received' THEN
        UPDATE public.lab_request_items i
           SET due_date = COALESCE(v_req.required_date, public.lab_due_date(
                   now(), lp.standard_turnaround_hours, lp.turnaround_business_hours)),
               updated_by = p_actor
          FROM public.lab_products lp
         WHERE lp.id = i.product_id AND i.request_id = p_id AND NOT i.due_date_manual;
    END IF;

    INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
    VALUES (p_id,
            CASE p_status
                WHEN 'clarification' THEN 'clarification_requested'
                WHEN 'validated'     THEN 'validated'
                WHEN 'cancelled'     THEN 'cancelled'
                ELSE CASE v_req.status WHEN 'validated' THEN 'reopened' WHEN 'pipeline' THEN 'received' ELSE 'clarification_resolved' END
            END,
            p_actor,
            jsonb_strip_nulls(jsonb_build_object('from', v_req.status, 'reason', NULLIF(p_reason, ''),
                                                 'note', NULLIF(trim(p_note), ''))));

    RETURN jsonb_build_object('ok', true, 'id', p_id, 'request', public.lab_request_detail(p_id));
END;
$$;

-- ---------------------------------------------------------------------
-- 4. Crear la solicitud de una orden confirmada
--    {"ok": true, "id": …}, {"ok": true, "id": null} si no hay nada que derivar,
--    o el error de lab_request_save.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lab_request_from_study_order(p_order_id uuid, p_actor uuid)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
    v_ref jsonb := public.lab_study_order_referral(p_order_id);
    v_ord jsonb := v_ref -> 'order';
    v_res jsonb;
    v_id  uuid;
BEGIN
    -- Sin trabajos de laboratorio, o ya derivada
    IF NOT COALESCE((v_ref ->> 'can_refer')::boolean, false) THEN
        RETURN jsonb_build_object('ok', true, 'id', v_ref -> 'request' -> 'id');
    END IF;

    v_res := public.lab_request_save(jsonb_build_object(
        'channel', 'ci_referral', 'study_order_id', p_order_id,
        'doctor_id', v_ord -> 'doctor_id', 'sede_id', v_ord -> 'sede_id',
        'patient_id', v_ord -> 'patient_id', 'patient_name', v_ord -> 'patient_name',
        'patient_document', v_ord -> 'patient_document',
        'items', v_ref -> 'items'), p_actor);
    IF NOT (v_res ->> 'ok')::boolean THEN
        RETURN v_res;
    END IF;
    v_id := (v_res ->> 'id')::uuid;

    UPDATE public.lab_requests SET status = 'pipeline' WHERE id = v_id;
    -- El plazo estándar empieza a correr cuando se recibe
    UPDATE public.lab_request_items SET due_date = NULL WHERE request_id = v_id AND NOT due_date_manual;
    UPDATE public.lab_request_events
       SET metadata = jsonb_build_object('automatic', true, 'study_order_number', v_ord ->> 'order_number')
     WHERE request_id = v_id AND event_type = 'created';
    RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$;

-- ---------------------------------------------------------------------
-- 5. La orden mueve a su solicitud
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

        IF NEW.preferred_sede_id IS NOT NULL AND v_req.sede_id IS NULL AND NOT v_req.received_at_lab
           AND v_req.status IN ('pipeline', 'received', 'clarification') THEN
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
    'Crea, recibe o cancela la solicitud de laboratorio según el estado de su orden. Nunca hace fallar el cambio de la orden.';

-- El nombre va después de trg_study_order_status_log: se disparan por orden alfabético
DROP TRIGGER IF EXISTS trg_study_order_to_lab ON public.study_orders;
CREATE TRIGGER trg_study_order_to_lab
    AFTER UPDATE OF status, preferred_sede_id ON public.study_orders
    FOR EACH ROW WHEN (OLD.status IS DISTINCT FROM NEW.status
                       OR (OLD.preferred_sede_id IS DISTINCT FROM NEW.preferred_sede_id AND NEW.status <> 'draft'))
    EXECUTE FUNCTION public.study_order_to_lab();

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '202_20261215_lab-request-pipeline.sql',
    'v1',
    'Imagen Lab: solicitud en Pipeline al confirmar una orden de Clínica Imagen con trabajos de laboratorio (trigger en study_orders); pasa a Recibida al completarse y se cancela si se anula'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
