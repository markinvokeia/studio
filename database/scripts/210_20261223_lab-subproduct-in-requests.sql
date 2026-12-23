-- =====================================================================
-- Imagen Lab — El subproducto en las solicitudes
--
--   Requiere la 202 y la 209.
--
--   Un trabajo se valida y se entrega según su subproducto (lab_subproducts,
--   209), que puede tener distinto de su producto:
--     · las especificaciones: qué opciones admite, si es obligatoria o si no
--       se pide (lab_effective_attributes)
--     · el plazo de entrega (lab_turnaround_hours)
--
--   lab_line_clean y lab_line_errors son las de la 196, y lab_request_save y
--   lab_request_change_status las de la 202: sólo cambia de dónde salen esos
--   datos.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- El subproducto de un trabajo, según la opción elegida
CREATE OR REPLACE FUNCTION public.lab_subproduct_id(p_product_id integer, p_specs jsonb)
RETURNS integer
LANGUAGE sql STABLE
AS $$
    SELECT sp.id
      FROM public.lab_product_attributes pa
      JOIN public.lab_attributes a ON a.id = pa.attribute_id
      JOIN public.lab_attribute_options o ON o.attribute_id = a.id AND o.code = p_specs ->> a.code
      JOIN public.lab_subproducts sp ON sp.product_id = pa.product_id AND sp.option_id = o.id
     WHERE pa.product_id = p_product_id AND pa.is_subproduct AND sp.is_active;
$$;

-- Las especificaciones que pide un trabajo: las del producto, con lo que cambia
-- su subproducto. is_hidden = ese subproducto no la pide.
CREATE OR REPLACE FUNCTION public.lab_effective_attributes(p_product_id integer, p_specs jsonb)
RETURNS TABLE (id integer, attribute_id integer, is_hidden boolean, is_required boolean, allowed_option_codes text[],
               visible_when jsonb, option_rules jsonb, sort_order integer)
LANGUAGE sql STABLE
AS $$
    SELECT pa.id, pa.attribute_id, COALESCE(sa.is_hidden, false), COALESCE(sa.is_required, pa.is_required),
           COALESCE(sa.allowed_option_codes, pa.allowed_option_codes), pa.visible_when, pa.option_rules, pa.sort_order::integer
      FROM public.lab_product_attributes pa
      LEFT JOIN public.lab_subproduct_attributes sa
             ON sa.attribute_id = pa.attribute_id AND NOT pa.is_subproduct
            AND sa.subproduct_id = public.lab_subproduct_id(p_product_id, p_specs)
     WHERE pa.product_id = p_product_id;
$$;

CREATE OR REPLACE FUNCTION public.lab_line_clean(p_product_id integer, p_line jsonb)
RETURNS jsonb
LANGUAGE plpgsql STABLE
AS $$
DECLARE
    v_specs jsonb;
    v_next  jsonb;
BEGIN
    SELECT COALESCE(jsonb_object_agg(key, value), '{}'::jsonb) INTO v_specs
      FROM jsonb_each(COALESCE(p_line -> 'specifications', '{}'::jsonb))
     WHERE value NOT IN ('null'::jsonb, '""'::jsonb, '[]'::jsonb);

    FOR i IN 1 .. 10 LOOP
        SELECT COALESCE(jsonb_object_agg(e.key, e.value), '{}'::jsonb) INTO v_next
          FROM jsonb_each(v_specs) e
         WHERE NOT EXISTS (
               SELECT 1 FROM public.lab_effective_attributes(p_product_id, v_specs) pa
                 JOIN public.lab_attributes a ON a.id = pa.attribute_id
                WHERE a.code = e.key
                  AND (pa.is_hidden OR NOT public.lab_condition_matches(
                          pa.visible_when, p_line || jsonb_build_object('specifications', v_specs))));
        EXIT WHEN v_next = v_specs;
        v_specs := v_next;
    END LOOP;
    RETURN v_specs;
END;
$$;

CREATE OR REPLACE FUNCTION public.lab_line_errors(p_product_id integer, p_line jsonb)
RETURNS jsonb
LANGUAGE plpgsql STABLE
AS $$
DECLARE
    v_specs jsonb := COALESCE(p_line -> 'specifications', '{}'::jsonb);
    v_out   jsonb := '[]'::jsonb;
    v_val   jsonb;
    v_ok    boolean;
    r       record;
    k       text;
BEGIN
    FOR k IN SELECT jsonb_object_keys(v_specs) LOOP
        IF NOT EXISTS (SELECT 1 FROM public.lab_product_attributes pa
                         JOIN public.lab_attributes a ON a.id = pa.attribute_id
                        WHERE pa.product_id = p_product_id AND a.code = k) THEN
            v_out := v_out || jsonb_build_object('type', 'unknown', 'attr', k, 'label', k);
        END IF;
    END LOOP;

    FOR r IN
        SELECT a.id, a.code, a.label, a.input_type, a.min_value, a.max_value,
               pa.is_required, pa.allowed_option_codes, pa.option_rules
          FROM public.lab_effective_attributes(p_product_id, v_specs) pa
          JOIN public.lab_attributes a ON a.id = pa.attribute_id
         WHERE NOT pa.is_hidden
           AND (a.is_active OR v_specs ? a.code)
           AND public.lab_condition_matches(pa.visible_when, p_line)
         ORDER BY pa.sort_order, pa.id
    LOOP
        v_val := v_specs -> r.code;
        IF v_val IS NULL OR v_val IN ('null'::jsonb, '""'::jsonb, '[]'::jsonb) THEN
            IF r.is_required THEN
                v_out := v_out || jsonb_build_object('type', 'missing', 'attr', r.code, 'label', r.label);
            END IF;
            CONTINUE;
        END IF;

        v_ok := false;
        IF r.input_type IN ('select', 'multiselect') THEN
            IF jsonb_typeof(v_val) = (CASE r.input_type WHEN 'select' THEN 'string' ELSE 'array' END) THEN
                SELECT NOT EXISTS (
                    SELECT 1
                      FROM jsonb_array_elements(CASE jsonb_typeof(v_val) WHEN 'array' THEN v_val
                                                     ELSE jsonb_build_array(v_val) END) AS e(v)
                     WHERE jsonb_typeof(e.v) <> 'string'
                        OR NOT EXISTS (SELECT 1 FROM public.lab_attribute_options o
                                        WHERE o.attribute_id = r.id AND o.code = e.v #>> '{}')
                        OR (r.allowed_option_codes IS NOT NULL
                            AND NOT (e.v #>> '{}') = ANY (r.allowed_option_codes))
                        OR EXISTS (SELECT 1 FROM jsonb_array_elements(r.option_rules) rule
                                    WHERE public.lab_condition_matches(rule -> 'when', p_line)
                                      AND NOT (rule -> 'allowed') ? (e.v #>> '{}'))
                ) INTO v_ok;
            END IF;
        ELSIF r.input_type = 'number' THEN
            IF jsonb_typeof(v_val) = 'number' THEN
                v_ok := (r.min_value IS NULL OR (v_val #>> '{}')::numeric >= r.min_value)
                    AND (r.max_value IS NULL OR (v_val #>> '{}')::numeric <= r.max_value);
            END IF;
        ELSIF r.input_type = 'date' THEN
            IF jsonb_typeof(v_val) = 'string' AND (v_val #>> '{}') ~ '^\d{4}-\d{2}-\d{2}$' THEN
                BEGIN
                    PERFORM (v_val #>> '{}')::date;
                    v_ok := true;
                EXCEPTION WHEN datetime_field_overflow THEN
                    v_ok := false;
                END;
            END IF;
        ELSE
            v_ok := jsonb_typeof(v_val) = 'string';
        END IF;

        IF NOT v_ok THEN
            v_out := v_out || jsonb_build_object('type', 'invalid', 'attr', r.code, 'label', r.label);
        END IF;
    END LOOP;
    RETURN v_out;
END;
$$;

-- El plazo en horas de un trabajo, según su subproducto
CREATE OR REPLACE FUNCTION public.lab_turnaround_hours(p_product_id integer, p_specs jsonb)
RETURNS integer
LANGUAGE sql STABLE
AS $$
    SELECT COALESCE(
           (SELECT sp.standard_turnaround_hours FROM public.lab_subproducts sp WHERE sp.id = public.lab_subproduct_id(p_product_id, p_specs)),
           (SELECT p.standard_turnaround_hours FROM public.lab_products p WHERE p.id = p_product_id));
$$;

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
                    v_new.received_at, public.lab_turnaround_hours(v_prod.id, v_inew.specifications), v_prod.turnaround_business_hours) END);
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
                   v_new.received_at, public.lab_turnaround_hours(lp.id, i.specifications), lp.turnaround_business_hours) END),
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
                   now(), public.lab_turnaround_hours(lp.id, i.specifications), lp.turnaround_business_hours)),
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

INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '210_20261223_lab-subproduct-in-requests.sql',
    'v1',
    'Imagen Lab: las especificaciones y la entrega de un trabajo salen de su subproducto (lab_effective_attributes, lab_turnaround_hours)'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
