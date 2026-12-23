-- =====================================================================
-- Imagen Lab — «Se factura como»: reglas de facturación del producto
--
--   Requiere la 194 y la 209. Diseño: docs/imagenlab-solicitud-pedido-diseno.md §4.5.
--   No cambia ningún flujo de n8n.
--
--   1. lab_product_articles:
--        · service_id NULL en una regla main = «no se factura»
--        · quantity_by: la cantidad del artículo por unidad de la línea se
--          multiplica por las piezas, por las piezas desde la segunda (sólo
--          adicionales: «implante extra») o por una especificación numérica
--
--   2. lab_resolve_articles:
--        · una repetición no se cobra, salvo que una regla nombre el origen.
--          Sus adicionales quedan para elegir a mano
--        · si gana una regla cuyo artículo está dado de baja en FacturApp, no
--          se usa otra: se devuelve en "inactive" para corregirla
--        · suma "no_charge" e "inactive"; default_quantity ya viene con las
--          piezas o la especificación incluidas (falta multiplicar por la
--          cantidad de la línea, como antes)
--
--   3. lab_catalog_tree trae las reglas con lo nuevo y lab_catalog_save las
--      guarda con el producto ("articles"). Sin esa clave no se tocan.
--
--   4. Datos (sólo la primera vez): se quita de las condiciones «origen =
--      nuevo o reimpresión», que ahora sobra. No cambia lo que se propone.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Reglas
-- ---------------------------------------------------------------------
ALTER TABLE public.lab_product_articles ALTER COLUMN service_id DROP NOT NULL;
ALTER TABLE public.lab_product_articles
    ADD COLUMN IF NOT EXISTS quantity_by varchar(20) NOT NULL DEFAULT 'unit',
    ADD COLUMN IF NOT EXISTS quantity_attribute_id integer
        REFERENCES public.lab_attributes(id) ON DELETE RESTRICT;

ALTER TABLE public.lab_product_articles
    DROP CONSTRAINT IF EXISTS chk_lab_product_articles_no_charge,
    DROP CONSTRAINT IF EXISTS chk_lab_product_articles_quantity_by;
ALTER TABLE public.lab_product_articles
    ADD CONSTRAINT chk_lab_product_articles_no_charge CHECK (service_id IS NOT NULL OR role = 'main'),
    ADD CONSTRAINT chk_lab_product_articles_quantity_by CHECK (
        quantity_by IN ('unit', 'teeth', 'teeth_after_first', 'attribute')
        AND (quantity_by = 'attribute') = (quantity_attribute_id IS NOT NULL)
        AND (quantity_by <> 'teeth_after_first' OR role = 'extra'));

COMMENT ON COLUMN public.lab_product_articles.service_id IS
    'Artículo de FacturApp. NULL (sólo main) = cuando se cumple la condición, el trabajo no se factura.';
COMMENT ON COLUMN public.lab_product_articles.quantity_by IS
    'Por qué se multiplica default_quantity en cada unidad de la línea: unit (nada), teeth (piezas), teeth_after_first (piezas menos una; sólo extra) o attribute (el número de quantity_attribute_id).';

DROP INDEX IF EXISTS public.uq_lab_product_articles_rule;
CREATE UNIQUE INDEX uq_lab_product_articles_rule
    ON public.lab_product_articles (product_id, role, COALESCE(service_id, 0), md5(condition::text));

CREATE OR REPLACE FUNCTION public.lab_product_articles_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_err text;
BEGIN
    v_err := public.lab_condition_ref_error(NEW.condition);
    IF v_err IS NOT NULL THEN
        RAISE EXCEPTION 'Condición inválida: %', v_err USING ERRCODE = 'check_violation';
    END IF;
    IF NEW.quantity_attribute_id IS NOT NULL AND NOT EXISTS (
           SELECT 1 FROM public.lab_attributes a
            WHERE a.id = NEW.quantity_attribute_id AND a.input_type = 'number') THEN
        RAISE EXCEPTION 'La cantidad sólo puede salir de una especificación numérica'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------
-- 2. Artículos de una línea
-- ---------------------------------------------------------------------

-- Por cuánto se multiplica la cantidad de la regla. NULL = falta el dato.
CREATE OR REPLACE FUNCTION public.lab_rule_quantity_base(p_by text, p_attribute text, p_line jsonb)
RETURNS numeric
LANGUAGE sql IMMUTABLE
AS $$
    SELECT CASE p_by
        WHEN 'unit' THEN 1
        WHEN 'teeth' THEN NULLIF((p_line ->> 'teeth_count')::numeric, 0)
        WHEN 'teeth_after_first' THEN NULLIF((p_line ->> 'teeth_count')::numeric, 0) - 1
        WHEN 'attribute' THEN CASE
            WHEN p_line -> 'specifications' ->> p_attribute ~ '^[0-9]+(\.[0-9]+)?$'
            THEN NULLIF((p_line -> 'specifications' ->> p_attribute)::numeric, 0) END
    END;
$$;

-- main = la regla main que se cumple con mayor prioridad y, a igual
-- prioridad, con más hojas. Si en ese nivel hay resultados distintos,
-- main = null, ambiguous = true y candidates los lista.
-- no_charge = no se factura (regla sin artículo, o repetición sin regla).
-- inactive  = artículos de las reglas que ganan, dados de baja en FacturApp.
CREATE OR REPLACE FUNCTION public.lab_resolve_articles(p_product_id integer, p_line jsonb)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    WITH matched AS (
        SELECT pa.id, pa.role, pa.priority, pa.service_id, pa.choice_group, pa.default_quantity,
               s.code, s.name, s.price, s.currency,
               s.id IS NULL OR s.is_active IS NOT FALSE AS article_active,
               public.lab_condition_weight(pa.condition) AS weight,
               public.lab_rule_quantity_base(pa.quantity_by, qa.code, p_line) AS base,
               pa.quantity_by,
               -- En una repetición sólo cuentan las reglas que hablan del origen
               (p_line ->> 'origin') IS NOT DISTINCT FROM 'repeat' AND NOT EXISTS (
                   SELECT 1 FROM public.lab_condition_leaves(pa.condition) l WHERE l ->> 'field' = 'origin') AS is_waived,
               pa.extra_mode
          FROM public.lab_product_articles pa
          LEFT JOIN public.service_catalog s ON s.id = pa.service_id
          LEFT JOIN public.lab_attributes qa ON qa.id = pa.quantity_attribute_id
         WHERE pa.product_id = p_product_id
           AND pa.is_active
           AND public.lab_condition_matches(pa.condition, p_line)
    ),
    rules AS (
        SELECT m.*, x.mode,
               jsonb_build_object(
                   'rule_id',          m.id,
                   'service_id',       m.service_id,
                   'code',             m.code,
                   'name',             m.name,
                   'price',            m.price,
                   'currency',         m.currency,
                   'priority',         m.priority,
                   'weight',           m.weight,
                   'extra_mode',       x.mode,
                   'choice_group',     m.choice_group,
                   'default_quantity', m.default_quantity * COALESCE(m.base, 1),
                   'quantity_missing', m.base IS NULL
               ) AS article
          FROM matched m
         CROSS JOIN LATERAL (SELECT CASE WHEN m.is_waived AND m.role = 'extra' THEN 'optional' ELSE m.extra_mode END AS mode) x
         WHERE NOT (m.is_waived AND m.role = 'main')
           -- «Implante extra» con una sola pieza (o ninguna): no va
           AND NOT (m.quantity_by = 'teeth_after_first' AND COALESCE(m.base, 0) <= 0)
    ),
    top_main AS (
        SELECT r.*
          FROM rules r
         WHERE r.role = 'main'
           AND (r.priority, r.weight) = (
               SELECT priority, weight FROM rules WHERE role = 'main'
                ORDER BY priority DESC, weight DESC LIMIT 1)
    ),
    top AS (
        SELECT count(DISTINCT COALESCE(service_id, 0)) AS n,
               bool_and(service_id IS NULL) AS none,
               bool_and(article_active) AS active
          FROM top_main
    )
    SELECT jsonb_build_object(
        'main',       CASE WHEN top.n = 1 AND top.active AND NOT top.none
                           THEN (SELECT article FROM top_main ORDER BY id LIMIT 1) END,
        'no_charge',  CASE WHEN top.n = 0 THEN (p_line ->> 'origin') IS NOT DISTINCT FROM 'repeat'
                           ELSE top.none END,
        'ambiguous',  top.n > 1,
        'candidates', CASE WHEN top.n > 1
                           THEN COALESCE((SELECT jsonb_agg(article ORDER BY id) FROM top_main
                                           WHERE service_id IS NOT NULL AND article_active), '[]'::jsonb)
                           ELSE '[]'::jsonb END,
        'inactive',   COALESCE((SELECT jsonb_agg(i.article ORDER BY i.id) FROM (
                           SELECT id, article FROM top_main WHERE NOT article_active
                           UNION ALL
                           SELECT id, article FROM rules
                            WHERE role = 'extra' AND NOT article_active AND mode IN ('required', 'suggested')) i), '[]'::jsonb),
        'extras',     COALESCE((SELECT jsonb_agg(article ORDER BY choice_group NULLS FIRST, priority DESC, id)
                                  FROM rules WHERE role = 'extra' AND article_active), '[]'::jsonb)
    )
      FROM top;
$$;

COMMENT ON FUNCTION public.lab_resolve_articles(integer, jsonb) IS
    'Imagen Lab: con qué se factura una línea según lab_product_articles: artículo principal, adicionales, si no se cobra (no_charge) y artículos dados de baja que hay que corregir (inactive). Misma lógica que resolveLabArticleRules en src/lib/lab-billing.ts.';

-- ---------------------------------------------------------------------
-- 3. Catálogo: las reglas con lo nuevo (el resto, igual que la 209)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lab_catalog_tree(p_include_inactive boolean DEFAULT false)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    SELECT jsonb_build_object(
        'families', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', f.id, 'code', f.code, 'name', f.name,
                       'sort_order', f.sort_order, 'is_active', f.is_active, 'updated_at', f.updated_at,
                       'products', COALESCE((
                           SELECT jsonb_agg(jsonb_build_object(
                                      'id', p.id, 'code', p.code, 'name', p.name,
                                      'description', p.description,
                                      'standard_turnaround_hours', p.standard_turnaround_hours,
                                      'turnaround_business_hours', p.turnaround_business_hours,
                                      'file_requirements', p.file_requirements,
                                      'allows_teeth', p.allows_teeth,
                                      'teeth_required', p.teeth_required,
                                      'sort_order', p.sort_order, 'is_active', p.is_active, 'updated_at', p.updated_at,
                                      'stages', COALESCE((
                                          SELECT jsonb_agg(jsonb_build_object(
                                                     'stage_id', ps.stage_id,
                                                     'standard_minutes', ps.standard_minutes)
                                                 ORDER BY st.sort_order, st.id)
                                            FROM public.lab_product_stages ps
                                            JOIN public.lab_production_stages st ON st.id = ps.stage_id
                                           WHERE ps.product_id = p.id
                                             AND (p_include_inactive OR st.is_active)), '[]'::jsonb),
                                      'subproducts', COALESCE((
                                          SELECT jsonb_agg(jsonb_build_object(
                                                     'id', sp.id,
                                                     'option_code', o.code,
                                                     'name', sp.name,
                                                     'standard_turnaround_hours', sp.standard_turnaround_hours,
                                                     'is_active', sp.is_active,
                                                     'attributes', COALESCE((
                                                         SELECT jsonb_agg(jsonb_build_object(
                                                                    'attribute_id', sa.attribute_id,
                                                                    'is_hidden', sa.is_hidden,
                                                                    'is_required', sa.is_required,
                                                                    'allowed_option_codes', to_jsonb(sa.allowed_option_codes))
                                                                ORDER BY sa.attribute_id)
                                                           FROM public.lab_subproduct_attributes sa
                                                          WHERE sa.subproduct_id = sp.id), '[]'::jsonb),
                                                     'stages', COALESCE((
                                                         SELECT jsonb_agg(jsonb_build_object(
                                                                    'stage_id', ss.stage_id,
                                                                    'standard_minutes', ss.standard_minutes)
                                                                ORDER BY ss.stage_id)
                                                           FROM public.lab_subproduct_stages ss
                                                          WHERE ss.subproduct_id = sp.id), '[]'::jsonb))
                                                 ORDER BY o.sort_order, o.id)
                                            FROM public.lab_subproducts sp
                                            JOIN public.lab_attribute_options o ON o.id = sp.option_id
                                            JOIN public.lab_product_attributes pa
                                              ON pa.product_id = sp.product_id AND pa.attribute_id = o.attribute_id AND pa.is_subproduct
                                           WHERE sp.product_id = p.id
                                             AND (p_include_inactive OR (sp.is_active AND o.is_active))), '[]'::jsonb),
                                      'attributes', COALESCE((
                                          SELECT jsonb_agg(jsonb_build_object(
                                                     'id', pa.id,
                                                     'attribute_id', a.id,
                                                     'code', a.code,
                                                     'is_required', pa.is_required,
                                                     'is_subproduct', pa.is_subproduct,
                                                     'allowed_option_codes', to_jsonb(pa.allowed_option_codes),
                                                     'visible_when', pa.visible_when,
                                                     'option_rules', pa.option_rules,
                                                     'help_text', pa.help_text,
                                                     'sort_order', pa.sort_order)
                                                 ORDER BY pa.sort_order, a.label)
                                            FROM public.lab_product_attributes pa
                                            JOIN public.lab_attributes a ON a.id = pa.attribute_id
                                           WHERE pa.product_id = p.id
                                             AND (p_include_inactive OR a.is_active)), '[]'::jsonb),
                                      'articles', COALESCE((
                                          SELECT jsonb_agg(jsonb_build_object(
                                                     'id', pa.id,
                                                     'service_id', s.id,
                                                     'code', s.code,
                                                     'name', s.name,
                                                     'price', s.price,
                                                     'currency', s.currency,
                                                     'service_is_active', s.is_active IS NOT FALSE,
                                                     'quantity_by', pa.quantity_by,
                                                     'quantity_attribute_id', pa.quantity_attribute_id,
                                                     'role', pa.role,
                                                     'condition', pa.condition,
                                                     'priority', pa.priority,
                                                     'extra_mode', pa.extra_mode,
                                                     'choice_group', pa.choice_group,
                                                     'default_quantity', pa.default_quantity,
                                                     'notes', pa.notes,
                                                     'is_active', pa.is_active)
                                                 ORDER BY pa.role DESC, pa.priority DESC, pa.id)
                                            FROM public.lab_product_articles pa
                                            LEFT JOIN public.service_catalog s ON s.id = pa.service_id
                                           WHERE pa.product_id = p.id
                                             AND (p_include_inactive OR (pa.is_active AND s.is_active IS NOT FALSE))), '[]'::jsonb))
                                  ORDER BY p.sort_order, p.name)
                             FROM public.lab_products p
                            WHERE p.family_id = f.id
                              AND (p_include_inactive OR p.is_active)), '[]'::jsonb))
                   ORDER BY f.sort_order, f.name)
              FROM public.lab_product_families f
             WHERE p_include_inactive OR f.is_active), '[]'::jsonb),
        'attributes', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', a.id, 'code', a.code, 'label', a.label,
                       'input_type', a.input_type, 'unit', a.unit,
                       'min_value', a.min_value, 'max_value', a.max_value,
                       'is_active', a.is_active, 'updated_at', a.updated_at,
                       'options', COALESCE((
                           SELECT jsonb_agg(jsonb_build_object(
                                      'id', o.id, 'code', o.code, 'label', o.label,
                                      'sort_order', o.sort_order, 'is_active', o.is_active)
                                  ORDER BY o.sort_order, o.label)
                             FROM public.lab_attribute_options o
                            WHERE o.attribute_id = a.id
                              AND (p_include_inactive OR o.is_active)), '[]'::jsonb))
                   ORDER BY a.label)
              FROM public.lab_attributes a
             WHERE p_include_inactive OR a.is_active), '[]'::jsonb),
        'production_stages', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', st.id, 'parent_id', st.parent_id, 'code', st.code, 'name', st.name,
                       'sort_order', st.sort_order, 'is_active', st.is_active, 'updated_at', st.updated_at)
                   ORDER BY st.sort_order, st.id)
              FROM public.lab_production_stages st
             WHERE p_include_inactive OR st.is_active), '[]'::jsonb),
        'agreements', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', g.id, 'code', g.code, 'name', g.name, 'is_active', g.is_active)
                   ORDER BY g.name)
              FROM public.lab_agreements g
             WHERE p_include_inactive OR g.is_active), '[]'::jsonb),
        'origins', '["new", "repeat", "reprint"]'::jsonb
    );
$$;

-- ---------------------------------------------------------------------
-- 4. Guardar las reglas con el producto
-- ---------------------------------------------------------------------

-- ¿Alguna regla del producto depende de la especificación? Suma a la 209 la
-- especificación que da la cantidad.
CREATE OR REPLACE FUNCTION public.lab_attribute_in_rules(p_product_id integer, p_attribute_id integer)
RETURNS boolean
LANGUAGE sql STABLE
AS $$
    SELECT EXISTS (
        SELECT 1
          FROM public.lab_attributes a
         CROSS JOIN LATERAL (
               SELECT pa.visible_when AS cond
                 FROM public.lab_product_attributes pa
                WHERE pa.product_id = p_product_id AND pa.attribute_id <> a.id
               UNION ALL
               SELECT r -> 'when'
                 FROM public.lab_product_attributes pa
                CROSS JOIN LATERAL jsonb_array_elements(pa.option_rules) r
                WHERE pa.product_id = p_product_id AND pa.attribute_id <> a.id
               UNION ALL
               SELECT ar.condition
                 FROM public.lab_product_articles ar
                WHERE ar.product_id = p_product_id AND ar.is_active) c
         CROSS JOIN LATERAL public.lab_condition_leaves(c.cond) l
         WHERE a.id = p_attribute_id AND l ->> 'attr' = a.code)
        OR EXISTS (
        SELECT 1 FROM public.lab_product_articles ar
         WHERE ar.product_id = p_product_id AND ar.is_active AND ar.quantity_attribute_id = p_attribute_id);
$$;

CREATE OR REPLACE FUNCTION public.lab_catalog_article_rows(p_articles jsonb)
RETURNS TABLE (pos bigint, service_id integer, role varchar, condition jsonb, priority smallint, extra_mode varchar,
               choice_group varchar, default_quantity numeric, quantity_by varchar, quantity_attribute_id integer, notes text)
LANGUAGE sql IMMUTABLE
AS $$
    SELECT e.ordinality,
           (e.value ->> 'service_id')::integer,
           e.value ->> 'role',
           COALESCE(e.value -> 'condition', '{}'::jsonb),
           COALESCE((e.value ->> 'priority')::smallint, 0::smallint),
           CASE WHEN e.value ->> 'role' = 'extra' THEN e.value ->> 'extra_mode' END,
           CASE WHEN e.value ->> 'role' = 'extra' THEN NULLIF(e.value ->> 'choice_group', '') END,
           round(COALESCE((e.value ->> 'default_quantity')::numeric, 1), 3),
           COALESCE(e.value ->> 'quantity_by', 'unit'),
           CASE WHEN e.value ->> 'quantity_by' = 'attribute' THEN (e.value ->> 'quantity_attribute_id')::integer END,
           NULLIF(trim(e.value ->> 'notes'), '')
      FROM jsonb_array_elements(p_articles) WITH ORDINALITY e;
$$;

-- La lista completa de reglas del producto. Las que no cambian no se tocan;
-- una que cambia se borra y se crea (nada guarda su id).
CREATE OR REPLACE FUNCTION public.lab_catalog_save_articles(p_product_id integer, p_articles jsonb, p_user uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
    v_label text;
BEGIN
    IF jsonb_typeof(p_articles) IS DISTINCT FROM 'array' THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
    END IF;
    IF EXISTS (SELECT 1 FROM public.lab_catalog_article_rows(p_articles) r
                WHERE r.service_id IS NOT NULL
                  AND NOT EXISTS (SELECT 1 FROM public.service_catalog s WHERE s.id = r.service_id)) THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
    END IF;
    SELECT COALESCE(max(s.code || ' · ' || s.name), '—') INTO v_label
      FROM public.lab_catalog_article_rows(p_articles) r
      LEFT JOIN public.service_catalog s ON s.id = r.service_id
     GROUP BY r.role, r.service_id, r.condition
    HAVING count(*) > 1
     LIMIT 1;
    IF v_label IS NOT NULL THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_ARTICLE_DUPLICATE', jsonb_build_object('article', v_label));
    END IF;

    -- updated_by antes de borrar: la auditoría toma de la fila quién fue
    WITH gone AS (
        SELECT pa.id FROM public.lab_product_articles pa
         WHERE pa.product_id = p_product_id
           AND NOT (pa.is_active AND EXISTS (
               SELECT 1 FROM public.lab_catalog_article_rows(p_articles) r
                WHERE (r.service_id, r.role, r.condition, r.priority, r.extra_mode, r.choice_group,
                       r.default_quantity, r.quantity_by, r.quantity_attribute_id, r.notes)
                      IS NOT DISTINCT FROM
                      (pa.service_id, pa.role, pa.condition, pa.priority, pa.extra_mode, pa.choice_group,
                       pa.default_quantity, pa.quantity_by, pa.quantity_attribute_id, pa.notes))))
    UPDATE public.lab_product_articles pa SET updated_by = p_user, is_active = false
      FROM gone WHERE gone.id = pa.id;
    DELETE FROM public.lab_product_articles WHERE product_id = p_product_id AND NOT is_active;

    INSERT INTO public.lab_product_articles
           (product_id, service_id, role, condition, priority, extra_mode, choice_group,
            default_quantity, quantity_by, quantity_attribute_id, notes, created_by, updated_by)
    SELECT p_product_id, r.service_id, r.role, r.condition, r.priority, r.extra_mode, r.choice_group,
           r.default_quantity, r.quantity_by, r.quantity_attribute_id, r.notes, p_user, p_user
      FROM public.lab_catalog_article_rows(p_articles) r
     WHERE NOT EXISTS (
               SELECT 1 FROM public.lab_product_articles pa
                WHERE pa.product_id = p_product_id AND pa.role = r.role
                  AND pa.service_id IS NOT DISTINCT FROM r.service_id AND pa.condition = r.condition)
     ORDER BY r.pos;
END;
$$;

-- Igual que la 209, más las reglas de facturación del producto
CREATE OR REPLACE FUNCTION public.lab_catalog_save(p_entity text, p_data jsonb, p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
    v_id     integer;
    v_code   text;
    v_params text;
    v_label  text;
BEGIN
    -- De a un guardado por vez: nombres, códigos y orden se comprueban contra los demás
    PERFORM pg_advisory_xact_lock(hashtext('lab_catalog'));
    IF p_entity = 'family' THEN
        v_id := public.lab_catalog_save_family(p_data, p_user);
    ELSIF p_entity = 'product' THEN
        -- Antes que el producto: así se puede quitar una especificación junto con la regla que la usaba
        IF p_data ? 'articles' AND EXISTS (SELECT 1 FROM public.lab_products WHERE id = (p_data ->> 'id')::integer) THEN
            PERFORM public.lab_catalog_save_articles((p_data ->> 'id')::integer, p_data -> 'articles', p_user);
        END IF;
        v_id := public.lab_catalog_save_product(p_data, p_user);
        IF p_data ? 'articles' THEN
            IF (p_data ->> 'id') IS NULL THEN
                PERFORM public.lab_catalog_save_articles(v_id, p_data -> 'articles', p_user);
            END IF;
            -- Una regla sólo puede depender de lo que el producto pregunta
            SELECT a.label INTO v_label
              FROM public.lab_attributes a
             WHERE NOT EXISTS (SELECT 1 FROM public.lab_product_attributes pa
                                WHERE pa.product_id = v_id AND pa.attribute_id = a.id)
               AND public.lab_attribute_in_rules(v_id, a.id)
             LIMIT 1;
            IF v_label IS NOT NULL THEN
                PERFORM public.lab_catalog_fail('LAB_CATALOG_ATTRIBUTE_IN_RULE', jsonb_build_object('attribute', v_label));
            END IF;
        END IF;
    ELSIF p_entity = 'attribute' THEN
        v_id := public.lab_catalog_save_attribute(p_data, p_user);
    ELSIF p_entity = 'stages' THEN
        v_id := public.lab_catalog_save_stages(p_data, p_user);
    ELSE
        PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
    END IF;
    RETURN jsonb_build_object('ok', true, 'data', jsonb_build_object('id', v_id));
EXCEPTION
    WHEN SQLSTATE 'LB001' THEN
        GET STACKED DIAGNOSTICS v_code = MESSAGE_TEXT, v_params = PG_EXCEPTION_DETAIL;
        RETURN jsonb_build_object('ok', false, 'error_code', v_code, 'params', v_params::jsonb);
    WHEN data_exception OR integrity_constraint_violation THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_CATALOG_INVALID_DATA', 'params', '{}'::jsonb);
END;
$$;

-- ---------------------------------------------------------------------
-- 5. Datos (sólo la primera vez): «nuevo o reimpresión» ahora es lo normal
-- ---------------------------------------------------------------------
DO $$
DECLARE
    v_leaf constant jsonb := '{"in": ["new", "reprint"], "field": "origin"}';
BEGIN
    IF EXISTS (SELECT 1 FROM public.db_migrations WHERE script_name = '212_20261223_lab-billing-rules.sql') THEN
        RAISE NOTICE 'La 212 ya se había aplicado: no se tocan las reglas';
        RETURN;
    END IF;
    UPDATE public.lab_product_articles pa
       SET condition = CASE
               WHEN pa.condition = v_leaf THEN '{}'::jsonb
               WHEN jsonb_array_length(k.rest) = 1 THEN k.rest -> 0
               ELSE jsonb_build_object('all', k.rest) END
      FROM (SELECT x.id, COALESCE(jsonb_agg(e.value ORDER BY e.ordinality) FILTER (WHERE e.value <> v_leaf), '[]'::jsonb) AS rest
              FROM public.lab_product_articles x
              LEFT JOIN LATERAL jsonb_array_elements(x.condition -> 'all') WITH ORDINALITY e ON true
             GROUP BY x.id) k
     WHERE k.id = pa.id
       AND (pa.condition = v_leaf OR (pa.condition -> 'all' @> jsonb_build_array(v_leaf) AND jsonb_array_length(k.rest) > 0));
END $$;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '212_20261223_lab-billing-rules.sql',
    'v1',
    'Imagen Lab: reglas de facturación del producto editables (no se factura, cantidad por pieza o especificación, repeticiones sin cargo, aviso de artículo dado de baja)'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
