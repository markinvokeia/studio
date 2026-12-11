-- =====================================================================
-- Imagen Lab — Derivar al laboratorio desde la orden de estudio
--
--   Requiere 188 (formulario de órdenes), 194-196 (catálogo y solicitudes).
--
--   1. lab_request_items.study_order_item_id: de qué línea de la orden de
--      Clínica Imagen sale cada trabajo.
--   2. lab_referral_products: qué producto del laboratorio corresponde a cada
--      casilla del formulario de órdenes. BORRADOR: lo tiene que validar el
--      Lab. Lo que no está acá (tomografías, escaneos…) no se deriva.
--   3. lab_study_order_referral(orden): la solicitud ya derivada o, si no hay,
--      los datos para precargarla.
--   4. lab_request_save: comprueba que la orden esté confirmada y que tenga el
--      mismo odontólogo y paciente; guarda la línea de origen. El resto es
--      igual a la 196.
--   5. DAM: plazo estándar de 5 días (especificación v5, ajuste de CI).
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Línea de origen
-- ---------------------------------------------------------------------
ALTER TABLE public.lab_request_items
    ADD COLUMN IF NOT EXISTS study_order_item_id uuid REFERENCES public.study_order_items(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_lab_request_items_study_order_item
    ON public.lab_request_items (study_order_item_id) WHERE study_order_item_id IS NOT NULL;
COMMENT ON COLUMN public.lab_request_items.study_order_item_id IS
    'Línea de la orden de Clínica Imagen de la que sale el trabajo. NULL = pedido directo o agregado a mano.';

-- ---------------------------------------------------------------------
-- 2. Equivalencias
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lab_referral_products (
    id                 serial PRIMARY KEY,
    service_id         integer     NOT NULL REFERENCES public.service_catalog(id) ON DELETE CASCADE,
    product_id         integer     NOT NULL REFERENCES public.lab_products(id) ON DELETE CASCADE,
    required_modifier  varchar(60),
    specifications     jsonb       NOT NULL DEFAULT '{}'::jsonb,
    rules              jsonb       NOT NULL DEFAULT '[]'::jsonb,
    text_specs         jsonb       NOT NULL DEFAULT '{}'::jsonb,
    text_codes         text[]      NOT NULL DEFAULT '{}',
    sort_order         smallint    NOT NULL DEFAULT 0,
    is_active          boolean     NOT NULL DEFAULT true,
    created_at         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT lab_referral_products_key UNIQUE (service_id, product_id),
    CONSTRAINT chk_lab_referral_products_specs CHECK (jsonb_typeof(specifications) = 'object'
                                                  AND jsonb_typeof(text_specs) = 'object'),
    CONSTRAINT chk_lab_referral_products_rules CHECK (jsonb_typeof(rules) = 'array')
);
COMMENT ON TABLE public.lab_referral_products IS
    'Imagen Lab: producto que corresponde a cada casilla de la orden de Clínica Imagen. Un servicio sin fila no se deriva al laboratorio.';
COMMENT ON COLUMN public.lab_referral_products.required_modifier IS
    'Sólo si en la casilla se marcó esta opción (study_order_options.code). NULL = siempre.';
COMMENT ON COLUMN public.lab_referral_products.rules IS
    'Especificaciones según las opciones marcadas: [{"when":["placas-superior"],"set":{"maxilar":"superior"}}]. En orden; la última que se cumple gana.';
COMMENT ON COLUMN public.lab_referral_products.text_specs IS
    'Especificaciones que salen de un texto de la orden: {"color":"color-protector"}.';
COMMENT ON COLUMN public.lab_referral_products.text_codes IS
    'Textos de la orden que se copian a las indicaciones (study_order_options.code).';

-- La casilla se busca por external_id o, si la clínica ya tenía el servicio
-- (la 188 sólo lo renombra), por nombre dentro de su sección.
INSERT INTO public.lab_referral_products (service_id, product_id, required_modifier, specifications, rules, text_specs, text_codes, sort_order)
SELECT s.id, p.id, v.modifier, COALESCE(v.specs, '{}')::jsonb, COALESCE(v.rules, '[]')::jsonb,
       COALESCE(v.text_specs, '{}')::jsonb, COALESCE(string_to_array(v.texts, ' '), '{}'), v.ord
  FROM (VALUES
    -- casilla, nombre, sección, producto, opción, especificaciones, reglas, textos→especificación, textos→indicaciones, orden
    ('DOE', 'Placa neuromiorelajante/DOE', 'OTROS-SRV', 'doe', NULL, NULL, NULL, NULL, NULL, 10),
    ('DAM', 'Dispositivo avance mandibular (DAM)', 'OTROS-SRV', 'dam', NULL, NULL, NULL, NULL, NULL, 20),
    ('protector-bucal', 'Protector bucal', 'OTROS-SRV', 'protector-bucal', NULL, NULL, NULL, '{"color":"color-protector"}', NULL, 30),
    ('placas-blanqueamiento', 'Placas de blanqueamiento', 'OTROS-SRV', 'placa-blanqueamiento', NULL, NULL,
     '[{"when":["placas-superior"],"set":{"maxilar":"superior"}},
       {"when":["placas-inferior"],"set":{"maxilar":"inferior"}},
       {"when":["placas-superior","placas-inferior"],"set":{"maxilar":"bimaxilar"}}]', NULL, NULL, 40),
    ('escaneo-ortodoncia-placas', 'Escaneo final de ortodoncia + placas de contención', 'OTROS-SRV', 'contencion', NULL, NULL,
     '[{"when":["escaneo-superior"],"set":{"maxilar":"superior"}},
       {"when":["escaneo-inferior"],"set":{"maxilar":"inferior"}},
       {"when":["escaneo-superior","escaneo-inferior"],"set":{"maxilar":"bimaxilar"}},
       {"when":["escaneo-placa-040"],"set":{"grosor":"0.4"}},
       {"when":["escaneo-placa-060"],"set":{"grosor":"0.6"}},
       {"when":["escaneo-placa-75"],"set":{"grosor":"0.75"}},
       {"when":["escaneo-placa-1"],"set":{"grosor":"1"}},
       {"when":["escaneo-placa-15"],"set":{"grosor":"1.5"}},
       {"when":["escaneo-recto"],"set":{"corte":"recto"}},
       {"when":["escaneo-festoneado"],"set":{"corte":"festoneado"}}]', NULL, NULL, 50),
    ('diseno-sonrisa', 'Diseño sonrisa e impresión en resina mockup', 'OTROS-SRV', 'diseno-sonrisa', NULL, NULL, NULL, NULL, NULL, 60),
    ('perioguide', 'Perioguide para cirugía gingival', 'OTROS-SRV', 'perioguia', NULL, NULL, NULL, NULL, NULL, 70),
    ('endoguide', 'Endoguide', 'OTROS-SRV', 'endoguia', NULL, NULL, NULL, NULL, NULL, 80),
    ('cirugia-ortognatica', 'Planeamiento cirugía ortognática', 'OTROS-SRV', 'guia-ortognatica', NULL, NULL, NULL, NULL, NULL, 90),
    ('guia-precision', 'Guía de precisión', 'CIR-GUIA', 'guia-precision', NULL, NULL, NULL, NULL, 'implante-marca implante-ubicacion implante-fecha-cirugia', 100),
    ('guia-fresa', 'Guía de fresa iniciadora', 'CIR-GUIA', 'guia-iniciadora', NULL, NULL, NULL, NULL, 'implante-marca implante-ubicacion implante-fecha-cirugia', 110),
    ('modelos-trabajo', 'Impresión de modelos de trabajo', 'MOD-DIG', 'modelo-trabajo', NULL, NULL, NULL, NULL, NULL, 120),
    ('modelos-trabajo', 'Impresión de modelos de trabajo', 'MOD-DIG', 'mordida-constructiva', 'mordida-constructiva', NULL, NULL, NULL, NULL, 130),
    ('modelo-zocalados', 'Impresión de modelos zocalados', 'MOD-DIG', 'modelo-zocalado', NULL, NULL, NULL, NULL, NULL, 140),
    ('modelo-articulado', 'Modelos articulados con bisagra posterior', 'MOD-DIG', 'modelo-articulado', NULL, NULL, NULL, NULL, NULL, 150),
    ('duplicado-yeso', 'Duplicado en yeso', 'MOD-DIG', 'duplicado-yeso', NULL, NULL, NULL, NULL, NULL, 160),
    ('ortodoncia-bimaxilar', 'Bimaxilar', 'ALINEA', 'planificacion-alineadores', NULL, '{"maxilar":"bimaxilar"}', NULL, NULL, 'ortodoncia-marca ortodoncia-info-clinica', 170),
    ('ortodoncia-maxilar', 'Maxilar', 'ALINEA', 'planificacion-alineadores', NULL, '{"maxilar":"superior"}', NULL, NULL, 'ortodoncia-marca ortodoncia-info-clinica', 180),
    ('ortodoncia-mandibula', 'Mandíbula', 'ALINEA', 'planificacion-alineadores', NULL, '{"maxilar":"inferior"}', NULL, NULL, 'ortodoncia-marca ortodoncia-info-clinica', 190),
    ('bio-maxilar', 'Biomodelo maxilar superior', 'IMP-3D', 'biomodelo', NULL, '{"estructura":"maxilar-mandibula"}', NULL, NULL, NULL, 200),
    ('bio-mandibula', 'Biomodelo mandíbula', 'IMP-3D', 'biomodelo', NULL, '{"estructura":"maxilar-mandibula"}', NULL, NULL, NULL, 210),
    ('bio-region', 'Biomodelo región de interés', 'IMP-3D', 'biomodelo', NULL, NULL, NULL, NULL, NULL, 220),
    ('bio-craneo', 'Biomodelo cráneo completo', 'IMP-3D', 'biomodelo', NULL, '{"estructura":"craneo"}', NULL, NULL, NULL, 230)
  ) AS v(key, name, section, product, modifier, specs, rules, text_specs, texts, ord)
  JOIN public.lab_products p ON p.code = v.product
 CROSS JOIN LATERAL (
       SELECT sc.id
         FROM public.service_catalog sc
         LEFT JOIN public.miscellaneous_categories mc ON mc.id = sc.category_id
        WHERE sc.external_id = 'ci-orden:svc:' || v.key
           OR (mc.external_id = 'ci-orden:cat:' || v.section
               AND lower(btrim(sc.name)) IN (lower(v.name), lower(v.name || ' (' || mc.name || ')')))
        ORDER BY (sc.external_id = 'ci-orden:svc:' || v.key) DESC NULLS LAST, sc.id
        LIMIT 1) s
ON CONFLICT (service_id, product_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- 3. Datos para derivar una orden
--    {"order": {…}, "request": {id, request_number, status} | null,
--     "can_refer": bool, "items": [{"study_order_item_id", "service_name",
--     "product_id", "product_name", "specifications", "quantity", "indications"}]}
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lab_study_order_referral(p_order_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    WITH so AS (
        SELECT o.*, d.name AS doctor_name, d.customer_segment, pt.name AS patient_record_name,
               pt.identity_document AS patient_record_document
          FROM public.study_orders o
          LEFT JOIN public.users d  ON d.id = o.doctor_id
          LEFT JOIN public.users pt ON pt.id = o.patient_id
         WHERE o.id = p_order_id
    ),
    lines AS (
        SELECT i.id, i.service_name, i.quantity, i.sort_order, i.notes, i.service_id,
               COALESCE((SELECT array_agg(m.code)
                           FROM jsonb_each(i.modifiers) g
                          CROSS JOIN LATERAL jsonb_array_elements_text(
                                CASE WHEN jsonb_typeof(g.value) = 'array' THEN g.value ELSE '[]'::jsonb END) AS m(code)),
                        '{}') AS codes
          FROM public.study_order_items i
         WHERE i.study_order_id = p_order_id AND NOT i.is_cancelled
    ),
    works AS (
        SELECT l.id, l.sort_order, l.service_name, l.quantity, m.sort_order AS map_order, p.id AS product_id, p.name AS product_name,
               m.specifications
               || COALESCE((SELECT jsonb_object_agg(kv.key, kv.value ORDER BY r.ord)
                              FROM jsonb_array_elements(m.rules) WITH ORDINALITY AS r(rule, ord)
                             CROSS JOIN LATERAL jsonb_each(r.rule -> 'set') kv
                             WHERE to_jsonb(l.codes) @> (r.rule -> 'when')), '{}'::jsonb)
               || COALESCE((SELECT jsonb_object_agg(ts.key, trim(so.texts ->> ts.value))
                              FROM jsonb_each_text(m.text_specs) ts
                             WHERE COALESCE(trim(so.texts ->> ts.value), '') <> ''), '{}'::jsonb) AS specifications,
               -- Lo que pidió el odontólogo y no quedó como especificación
               NULLIF(concat_ws(E'\n',
                   NULLIF(trim(l.notes), ''),
                   (SELECT string_agg(DISTINCT o.label, ', ')
                      FROM public.study_order_options o
                     WHERE o.code = ANY (l.codes) AND o.option_kind = 'modifier'
                       AND (o.service_id IS NULL OR o.service_id = l.service_id)
                       AND o.code IS DISTINCT FROM m.required_modifier
                       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(m.rules) r WHERE r -> 'when' ? o.code)
                       -- Opción que va en otro trabajo de la misma casilla
                       AND NOT EXISTS (SELECT 1 FROM public.lab_referral_products m2
                                        WHERE m2.service_id = l.service_id AND m2.required_modifier = o.code AND m2.is_active)),
                   (SELECT string_agg(o.label || ': ' || trim(so.texts ->> o.code), E'\n' ORDER BY o.sort_order)
                      FROM public.study_order_options o
                     WHERE o.option_kind = 'text' AND o.code = ANY (m.text_codes)
                       AND COALESCE(trim(so.texts ->> o.code), '') <> ''),
                   NULLIF(trim(so.texts ->> 'aclaracion'), ''),
                   CASE WHEN trim(so.clinical_notes) IS DISTINCT FROM trim(so.texts ->> 'aclaracion')
                        THEN NULLIF(trim(so.clinical_notes), '') END), '') AS indications
          FROM lines l
         CROSS JOIN so
          JOIN public.lab_referral_products m ON m.service_id = l.service_id AND m.is_active
          JOIN public.lab_products p ON p.id = m.product_id AND p.is_active
          JOIN public.lab_product_families f ON f.id = p.family_id AND f.is_active
         WHERE m.required_modifier IS NULL OR m.required_modifier = ANY (l.codes)
    ),
    req AS (
        SELECT jsonb_build_object('id', r.id, 'request_number', r.request_number, 'status', r.status) AS data
          FROM public.lab_requests r
         WHERE r.study_order_id = p_order_id AND r.status <> 'cancelled'
         LIMIT 1
    ),
    items AS (
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
                   'study_order_item_id', w.id, 'service_name', w.service_name,
                   'product_id', w.product_id, 'product_name', w.product_name,
                   'specifications', w.specifications, 'quantity', w.quantity, 'indications', w.indications)
                   ORDER BY w.sort_order, w.map_order), '[]'::jsonb) AS data
          FROM works w
    )
    SELECT jsonb_build_object(
        'order', jsonb_build_object(
            'id', so.id, 'order_number', so.order_number, 'status', so.status,
            'doctor_id', so.doctor_id, 'doctor_name', so.doctor_name, 'doctor_segment', so.customer_segment,
            'patient_id', so.patient_id,
            'patient_name', COALESCE(so.patient_record_name, so.patient_name),
            'patient_document', COALESCE(NULLIF(trim(so.patient_record_document), ''), so.patient_document),
            'sede_id', so.preferred_sede_id),
        'request', (SELECT data FROM req),
        'can_refer', so.status NOT IN ('draft', 'cancelled')
                     AND NOT EXISTS (SELECT 1 FROM req) AND items.data <> '[]'::jsonb,
        'items', items.data)
      FROM so CROSS JOIN items;
$$;

-- ---------------------------------------------------------------------
-- 4. Alta y edición (196 + orden de origen)
-- ---------------------------------------------------------------------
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
        IF v_old.status NOT IN ('received', 'clarification') THEN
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

    IF v_new.doctor_id IS NULL THEN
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
        IF (v_order.doctor_id IS NOT NULL AND v_order.doctor_id <> v_new.doctor_id)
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
                v_inew.due_date := COALESCE(v_new.required_date, public.lab_due_date(
                    v_new.received_at, v_prod.standard_turnaround_hours, v_prod.turnaround_business_hours));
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
           SET due_date = COALESCE(v_new.required_date, public.lab_due_date(
                   v_new.received_at, lp.standard_turnaround_hours, lp.turnaround_business_hours)),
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

-- ---------------------------------------------------------------------
-- 5. Plazo del DAM: de 3 a 5 días. Si el Lab ya lo cambió, no se toca.
-- ---------------------------------------------------------------------
UPDATE public.lab_products
   SET standard_turnaround_hours = 120
 WHERE code = 'dam' AND standard_turnaround_hours = 72;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '197_20261211_lab-referral.sql',
    'v1',
    'Imagen Lab: derivar desde la orden de estudio (lab_referral_products, lab_study_order_referral, lab_request_items.study_order_item_id); lab_request_save comprueba la orden; DAM a 5 días'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
