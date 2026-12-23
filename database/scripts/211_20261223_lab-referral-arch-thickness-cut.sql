-- =====================================================================
-- Imagen Lab — Maxilar, grosor y corte de la orden de estudio
--
--   Requiere 188 (formulario de órdenes), 197 (derivación) y 209-210.
--
--   1. Placas de blanqueamiento: RECTO / FESTONEADO pasa a la especificación
--      Corte (antes llegaba solo como texto en las indicaciones).
--   2. Orden de estudio: SUPERIOR / INFERIOR opcional en DOE, Diseño de
--      sonrisa y Modelos de trabajo, y pasa a la especificación Maxilar.
--   3. Biomodelo: «Maxilar» cuando se imprime maxilar / mandíbula, para
--      distinguir cuál pidieron. No cambia los artículos.
--   4. lab_study_order_referral: si marcaron dos valores del mismo dato (1mm y
--      1.5mm), no elige: el dato queda pendiente y los dos van a indicaciones.
--
--   Idempotente: se puede re-ejecutar. No pisa equivalencias editadas a mano.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Corte de las placas de blanqueamiento
-- ---------------------------------------------------------------------
UPDATE public.lab_referral_products r
   SET rules = r.rules || '[{"when":["placas-recto"],"set":{"corte":"recto"}},
                            {"when":["placas-festoneado"],"set":{"corte":"festoneado"}}]'::jsonb
  FROM public.lab_products p
 WHERE p.id = r.product_id AND p.code = 'placa-blanqueamiento'
   AND NOT jsonb_path_exists(r.rules, '$[*].set.corte');

-- ---------------------------------------------------------------------
-- 2. Superior / inferior en DOE, Diseño de sonrisa y Modelos de trabajo
-- ---------------------------------------------------------------------
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, is_active, external_id)
SELECT 'modifier', v.code, v.label, v.section, s.service_id, 'arcada', 'checkbox', v.sort, true, 'ci-orden:opt:' || v.code
  FROM (VALUES
    ('doe-superior',             'SUPERIOR', 'OTROS-SRV', 'doe',            46),
    ('doe-inferior',             'INFERIOR', 'OTROS-SRV', 'doe',            47),
    ('sonrisa-superior',         'SUPERIOR', 'OTROS-SRV', 'diseno-sonrisa', 48),
    ('sonrisa-inferior',         'INFERIOR', 'OTROS-SRV', 'diseno-sonrisa', 49),
    ('modelos-trabajo-superior', 'SUPERIOR', 'MOD-DIG',   'modelo-trabajo', 50),
    ('modelos-trabajo-inferior', 'INFERIOR', 'MOD-DIG',   'modelo-trabajo', 51)
  ) AS v (code, label, section, product, sort)
 CROSS JOIN LATERAL (
       SELECT r.service_id
         FROM public.lab_referral_products r
         JOIN public.lab_products p ON p.id = r.product_id
        WHERE p.code = v.product AND r.is_active
        ORDER BY r.sort_order, r.id
        LIMIT 1) s
ON CONFLICT (external_id) DO NOTHING;

UPDATE public.lab_referral_products r
   SET rules = r.rules || jsonb_build_array(
           jsonb_build_object('when', jsonb_build_array(v.prefix || '-superior'), 'set', '{"maxilar":"superior"}'::jsonb),
           jsonb_build_object('when', jsonb_build_array(v.prefix || '-inferior'), 'set', '{"maxilar":"inferior"}'::jsonb),
           jsonb_build_object('when', jsonb_build_array(v.prefix || '-superior', v.prefix || '-inferior'),
                              'set', '{"maxilar":"bimaxilar"}'::jsonb))
  FROM (VALUES ('doe', 'doe'), ('diseno-sonrisa', 'sonrisa'), ('modelo-trabajo', 'modelos-trabajo')) AS v (product, prefix)
  JOIN public.lab_products p ON p.code = v.product
 WHERE p.id = r.product_id
   AND NOT jsonb_path_exists(r.rules, '$[*].set.maxilar')
   AND EXISTS (SELECT 1 FROM public.study_order_options o
                WHERE o.code = v.prefix || '-superior' AND o.service_id = r.service_id);

-- ---------------------------------------------------------------------
-- 3. Biomodelo: maxilar superior o mandíbula
-- ---------------------------------------------------------------------
INSERT INTO public.lab_product_attributes
       (product_id, attribute_id, is_required, allowed_option_codes, visible_when, sort_order)
SELECT p.id, a.id, true, '{superior,inferior,bimaxilar}',
       '{"attr":"estructura","eq":"maxilar-mandibula"}'::jsonb,
       (SELECT COALESCE(max(x.sort_order), 0) + 10 FROM public.lab_product_attributes x WHERE x.product_id = p.id)
  FROM public.lab_products p
  JOIN public.lab_attributes a ON a.code = 'maxilar'
 WHERE p.code = 'biomodelo'
   AND NOT EXISTS (SELECT 1 FROM public.lab_product_attributes pa
                    WHERE pa.product_id = p.id AND pa.attribute_id = a.id);

UPDATE public.lab_referral_products r
   SET specifications = r.specifications || jsonb_build_object('maxilar', v.maxilar)
  FROM (VALUES ('bio-maxilar', 'Biomodelo maxilar superior', 'superior'),
               ('bio-mandibula', 'Biomodelo mandíbula', 'inferior')) AS v (key, name, maxilar)
  JOIN public.service_catalog sc ON sc.external_id = 'ci-orden:svc:' || v.key OR lower(btrim(sc.name)) = lower(v.name)
 WHERE sc.id = r.service_id
   AND r.specifications ->> 'estructura' = 'maxilar-mandibula'
   AND NOT r.specifications ? 'maxilar'
   AND EXISTS (SELECT 1 FROM public.lab_products p WHERE p.id = r.product_id AND p.code = 'biomodelo');

-- Trabajos ya derivados: la casilla de la orden dice cuál era
UPDATE public.lab_request_items i
   SET specifications = i.specifications || jsonb_build_object('maxilar', r.specifications ->> 'maxilar')
  FROM public.study_order_items si
  JOIN public.lab_referral_products r ON r.service_id = si.service_id
  JOIN public.lab_products p ON p.id = r.product_id AND p.code = 'biomodelo'
 WHERE si.id = i.study_order_item_id AND i.product_id = p.id
   AND r.specifications ? 'maxilar'
   AND i.specifications ->> 'estructura' = 'maxilar-mandibula'
   AND NOT i.specifications ? 'maxilar';

-- ---------------------------------------------------------------------
-- 4. Datos para derivar una orden (197 + valores contradictorios)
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
               || rs.specs
               || COALESCE((SELECT jsonb_object_agg(ts.key, trim(so.texts ->> ts.value))
                              FROM jsonb_each_text(m.text_specs) ts
                             WHERE COALESCE(trim(so.texts ->> ts.value), '') <> ''), '{}'::jsonb) AS specifications,
               -- Lo que pidió el odontólogo y no quedó como especificación
               NULLIF(concat_ws(E'\n',
                   NULLIF(trim(l.notes), ''),
                   rs.doubts,
                   (SELECT string_agg(DISTINCT o.label, ', ')
                      FROM public.study_order_options o
                     WHERE o.code = ANY (l.codes) AND o.option_kind = 'modifier'
                       AND (o.service_id IS NULL OR o.service_id = l.service_id)
                       AND o.code IS DISTINCT FROM m.required_modifier
                       -- Opción que ya leyó este trabajo u otro de la misma casilla
                       AND NOT EXISTS (SELECT 1
                                         FROM public.lab_referral_products m3
                                        CROSS JOIN LATERAL jsonb_array_elements(m3.rules) r(rule)
                                        WHERE m3.service_id = l.service_id AND m3.is_active
                                          AND (m3.required_modifier IS NULL OR m3.required_modifier = ANY (l.codes))
                                          AND r.rule -> 'when' ? o.code)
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
         CROSS JOIN LATERAL (
               WITH hit AS (
                   SELECT kv.key, kv.value, r.rule -> 'when' AS codes
                     FROM jsonb_array_elements(m.rules) AS r(rule)
                    CROSS JOIN LATERAL jsonb_each(r.rule -> 'set') kv
                    WHERE to_jsonb(l.codes) @> (r.rule -> 'when')
               ),
               -- Superior + inferior es más específica que superior sola: gana
               best AS (
                   SELECT h.* FROM hit h
                    WHERE NOT EXISTS (SELECT 1 FROM hit o
                                       WHERE o.key = h.key AND o.codes @> h.codes AND NOT h.codes @> o.codes)
               ),
               per_key AS (
                   SELECT key, count(DISTINCT value) AS options, min(value::text)::jsonb AS value
                     FROM best GROUP BY key
               )
               SELECT COALESCE((SELECT jsonb_object_agg(k.key, k.value) FROM per_key k WHERE k.options = 1),
                               '{}'::jsonb) AS specs,
                      -- Dos valores para el mismo dato: no se elige ninguno
                      (SELECT string_agg(format('%s: en la orden marcaron %s', d.label, d.marked), E'\n' ORDER BY d.label)
                         FROM (SELECT COALESCE(a.label, k.key) AS label,
                                      string_agg(DISTINCT o.label, ' y ') AS marked
                                 FROM per_key k
                                 JOIN best b ON b.key = k.key
                                CROSS JOIN LATERAL jsonb_array_elements_text(b.codes) c(code)
                                 JOIN public.study_order_options o ON o.code = c.code AND o.option_kind = 'modifier'
                                  AND (o.service_id IS NULL OR o.service_id = l.service_id)
                                 LEFT JOIN public.lab_attributes a ON a.code = k.key
                                WHERE k.options > 1
                                GROUP BY k.key, a.label) d) AS doubts
         ) rs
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

COMMENT ON COLUMN public.lab_referral_products.rules IS
    'Especificaciones según las opciones marcadas: [{"when":["placas-superior"],"set":{"maxilar":"superior"}}]. Gana la que pide más opciones; si quedan dos valores distintos, no se elige ninguno y van a las indicaciones.';

INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '211_20261223_lab-referral-arch-thickness-cut.sql',
    'v1',
    'Imagen Lab: corte de blanqueamiento, superior/inferior en DOE, sonrisa y modelos, maxilar del biomodelo y opciones contradictorias al derivar'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
