-- =====================================================================
-- Imagen Lab — Catálogo en cuatro niveles y tiempos por etapa
--
--   Requiere la 194 y la 195. Diseño: docs/imagenlab-solicitud-pedido-diseno.md §4.
--
--   1. Cuatro niveles sin duplicar artículos:
--        FAMILIA            lab_product_families   Placas oclusales
--        PRODUCTO MAESTRO   lab_products           DOE
--        SUBPRODUCTO        lab_subproducts        DOE superior
--        ESPECIFICACIÓN     se elige en cada       Grosor 1,5 mm
--                           pedido
--      El subproducto se carga en el catálogo. Hereda todo de su producto y
--      sólo guarda lo que cambia: nombre, especificaciones, plazo y tiempos
--      por etapa. Sale de las opciones de una especificación (is_subproduct), y la solicitud
--      sigue guardando esa opción: {"maxilar": "superior"}. No es un artículo
--      de FacturApp.
--
--   2. Etapas del taller y tiempo estándar de cada producto en cada etapa:
--        · lab_production_stages   Diseño (Exportar, Para revisar),
--                                  Impresión / Fresado, Preparación,
--                                  Terminación, Control de calidad
--        · lab_product_stages      qué etapas lleva un producto y cuánto dura
--                                  cada una, de inicio a fin. NULL = la lleva,
--                                  pero el Lab todavía no definió el tiempo.
--      El tiempo de una subetapa está incluido en el de su etapa. El plazo del
--      producto (standard_turnaround_hours) es otro dato: no es la suma.
--      No reutiliza lab_stages (167): esas son las de los trabajos que la
--      clínica manda a laboratorios externos.
--
--   3. lab_catalog_tree suma is_subproduct, subproducts, stages, production_stages y
--      updated_at (para no pisar cambios de otra persona).
--
--   4. lab_catalog_save(entity, data, user): alta y edición desde la pantalla.
--      Nada se borra: se desactiva. Errores con código, como lab_request_save.
--
--   5. Datos (sólo la primera vez que corre, para no pisar lo que se edite
--      después en la pantalla):
--        · un subproducto por maxilar en los productos que lo piden
--        · grosor opcional en DOE; grosor y corte opcionales en Placa de
--          blanqueamiento (formulario de la clínica y planilla del Lab)
--        · tiempos por etapa del documento v5 §2.3; de un rango, el máximo
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Subproducto
-- ---------------------------------------------------------------------
ALTER TABLE public.lab_product_attributes
    ADD COLUMN IF NOT EXISTS is_subproduct boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.lab_product_attributes.is_subproduct IS
    'true = sus opciones son los subproductos (DOE superior / DOE inferior, lab_subproducts). Una por producto, de tipo select. Las demás se eligen en cada pedido.';

CREATE UNIQUE INDEX IF NOT EXISTS uq_lab_product_attributes_subproduct
    ON public.lab_product_attributes (product_id) WHERE is_subproduct;

CREATE OR REPLACE FUNCTION public.lab_product_attributes_subproduct_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.is_subproduct AND NOT EXISTS (
           SELECT 1 FROM public.lab_attributes a
            WHERE a.id = NEW.attribute_id AND a.input_type = 'select') THEN
        RAISE EXCEPTION 'El subproducto sólo puede salir de una especificación de opción única'
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lab_product_attributes_subproduct ON public.lab_product_attributes;
CREATE TRIGGER trg_lab_product_attributes_subproduct
    BEFORE INSERT OR UPDATE ON public.lab_product_attributes
    FOR EACH ROW EXECUTE FUNCTION public.lab_product_attributes_subproduct_check();

-- Quién cambió una opción: la auditoría lee updated_by / created_by de la fila
ALTER TABLE public.lab_attribute_options
    ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES public.users(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- 2. Etapas del taller y tiempos
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lab_production_stages (
    id          serial PRIMARY KEY,
    parent_id   integer REFERENCES public.lab_production_stages(id) ON DELETE RESTRICT,
    code        varchar(60)  NOT NULL,
    name        varchar(120) NOT NULL,
    sort_order  smallint     NOT NULL DEFAULT 0,
    is_active   boolean      NOT NULL DEFAULT true,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    created_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_production_stages_code_key UNIQUE (code),
    CONSTRAINT chk_lab_production_stages_code CHECK (public.lab_code_is_valid(code)),
    CONSTRAINT chk_lab_production_stages_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

COMMENT ON TABLE public.lab_production_stages IS
    'Imagen Lab: etapas del taller (Diseño, Impresión / Fresado, Terminación…). parent_id = subetapa (un solo nivel). Distintas de lab_stages, que son las de los trabajos enviados a laboratorios externos.';

CREATE TABLE IF NOT EXISTS public.lab_product_stages (
    id                serial PRIMARY KEY,
    product_id        integer NOT NULL REFERENCES public.lab_products(id) ON DELETE CASCADE,
    stage_id          integer NOT NULL REFERENCES public.lab_production_stages(id) ON DELETE RESTRICT,
    standard_minutes  integer,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    created_by        uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by        uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_product_stages_key UNIQUE (product_id, stage_id),
    CONSTRAINT chk_lab_product_stages_minutes CHECK (standard_minutes IS NULL OR standard_minutes > 0)
);

CREATE INDEX IF NOT EXISTS idx_lab_product_stages_stage ON public.lab_product_stages (stage_id);

COMMENT ON TABLE public.lab_product_stages IS
    'Imagen Lab: etapas que lleva un producto. Sin fila = el producto no pasa por esa etapa.';
COMMENT ON COLUMN public.lab_product_stages.standard_minutes IS
    'Tiempo estándar por trabajo, de inicio a fin de la etapa (incluye esperas de máquina). NULL = sin definir. En una subetapa, está incluido en el de su etapa.';

-- Subproductos: una fila por opción de la especificación que los define
CREATE TABLE IF NOT EXISTS public.lab_subproducts (
    id                         serial PRIMARY KEY,
    product_id                 integer NOT NULL REFERENCES public.lab_products(id) ON DELETE CASCADE,
    option_id                  integer NOT NULL REFERENCES public.lab_attribute_options(id) ON DELETE RESTRICT,
    name                       varchar(200) NOT NULL,
    standard_turnaround_hours  integer,
    is_active                  boolean     NOT NULL DEFAULT true,
    created_at                 timestamptz NOT NULL DEFAULT now(),
    updated_at                 timestamptz NOT NULL DEFAULT now(),
    created_by                 uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by                 uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_subproducts_key UNIQUE (product_id, option_id),
    CONSTRAINT chk_lab_subproducts_turnaround CHECK (standard_turnaround_hours IS NULL OR standard_turnaround_hours > 0)
);

COMMENT ON TABLE public.lab_subproducts IS
    'Imagen Lab: subproductos de un producto maestro (DOE superior). option_id = la opción que lo define. Los activos son los que se pueden pedir: lab_product_attributes.allowed_option_codes se mantiene igual a ellos.';
COMMENT ON COLUMN public.lab_subproducts.standard_turnaround_hours IS
    'Plazo propio. NULL = el del producto. Los días hábiles o corridos son siempre los del producto.';

CREATE TABLE IF NOT EXISTS public.lab_subproduct_stages (
    id                serial PRIMARY KEY,
    subproduct_id     integer NOT NULL REFERENCES public.lab_subproducts(id) ON DELETE CASCADE,
    stage_id          integer NOT NULL REFERENCES public.lab_production_stages(id) ON DELETE RESTRICT,
    standard_minutes  integer NOT NULL,
    created_at        timestamptz NOT NULL DEFAULT now(),
    updated_at        timestamptz NOT NULL DEFAULT now(),
    created_by        uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by        uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_subproduct_stages_key UNIQUE (subproduct_id, stage_id),
    CONSTRAINT chk_lab_subproduct_stages_minutes CHECK (standard_minutes > 0)
);

COMMENT ON TABLE public.lab_subproduct_stages IS
    'Imagen Lab: tiempos del subproducto que son distintos a los de su producto (lab_product_stages). Sin fila = el del producto.';

CREATE TABLE IF NOT EXISTS public.lab_subproduct_attributes (
    id                    serial PRIMARY KEY,
    subproduct_id         integer NOT NULL REFERENCES public.lab_subproducts(id) ON DELETE CASCADE,
    attribute_id          integer NOT NULL REFERENCES public.lab_attributes(id) ON DELETE RESTRICT,
    is_hidden             boolean     NOT NULL DEFAULT false,
    is_required           boolean,
    allowed_option_codes  text[],
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now(),
    created_by            uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by            uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_subproduct_attributes_key UNIQUE (subproduct_id, attribute_id),
    CONSTRAINT chk_lab_subproduct_attributes_allowed CHECK (allowed_option_codes IS NULL OR cardinality(allowed_option_codes) > 0),
    CONSTRAINT chk_lab_subproduct_attributes_change CHECK (
        is_hidden OR is_required IS NOT NULL OR allowed_option_codes IS NOT NULL)
);

COMMENT ON TABLE public.lab_subproduct_attributes IS
    'Imagen Lab: especificaciones que un subproducto pide distinto que su producto (lab_product_attributes). Sin fila = igual. is_hidden = no se pide; is_required y allowed_option_codes en NULL = lo del producto.';

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['lab_production_stages', 'lab_product_stages', 'lab_subproducts', 'lab_subproduct_stages',
                             'lab_subproduct_attributes'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON public.%I', t);
        EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I
                        FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t);
        IF to_regproc('public.log_changes_function') IS NOT NULL THEN
            EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_generic ON public.%I', t);
            EXECUTE format('CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.%I
                            FOR EACH ROW EXECUTE FUNCTION public.log_changes_function(''id'')', t);
        END IF;
    END LOOP;
END $$;

DROP TRIGGER IF EXISTS trg_lab_production_stages_code_immutable ON public.lab_production_stages;
CREATE TRIGGER trg_lab_production_stages_code_immutable
    BEFORE UPDATE OF code ON public.lab_production_stages
    FOR EACH ROW EXECUTE FUNCTION public.lab_code_immutable();

-- ---------------------------------------------------------------------
-- 3. Todo el catálogo (la función de la 194 más los niveles, las etapas y
--    updated_at)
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
                                            JOIN public.service_catalog s ON s.id = pa.service_id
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
-- 4. Alta y edición
-- ---------------------------------------------------------------------

-- Código a partir del nombre: "0,8 mm" → 0.8 · "Guía de precisión" →
-- guia-de-precision. Si está tomado, suma -2, -3…
CREATE OR REPLACE FUNCTION public.lab_catalog_code(p_name text, p_taken text[])
RETURNS text
LANGUAGE plpgsql STABLE
AS $$
DECLARE
    v_base text := lower(public.unaccent(trim(p_name)));
    v_code text;
    v_n    integer := 1;
BEGIN
    v_base := regexp_replace(v_base, '([0-9]),([0-9])', '\1.\2', 'g');
    v_base := regexp_replace(v_base, '^([0-9.]+)\s*mm$', '\1');
    v_base := regexp_replace(v_base, '[^a-z0-9.]+', '-', 'g');
    -- El punto sólo vale entre dígitos
    v_base := regexp_replace(v_base, '(?<![0-9])\.|\.(?![0-9])', '-', 'g');
    v_base := trim(BOTH '-' FROM regexp_replace(v_base, '-+', '-', 'g'));
    v_base := trim(BOTH '-.' FROM left(v_base, 50));
    IF v_base = '' THEN
        v_base := 'item';
    END IF;
    v_code := v_base;
    WHILE v_code = ANY (COALESCE(p_taken, '{}')) LOOP
        v_n := v_n + 1;
        v_code := v_base || '-' || v_n;
    END LOOP;
    RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.lab_catalog_fail(p_code text, p_params jsonb DEFAULT '{}'::jsonb)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION USING ERRCODE = 'LB001', MESSAGE = p_code, DETAIL = p_params::text;
END;
$$;

-- El nombre, sin espacios de más; obligatorio y distinto de los que ya hay
CREATE OR REPLACE FUNCTION public.lab_catalog_name(p_name text, p_others text[])
RETURNS text
LANGUAGE plpgsql STABLE
AS $$
DECLARE
    v_name text := trim(regexp_replace(COALESCE(p_name, ''), '\s+', ' ', 'g'));
BEGIN
    IF v_name = '' THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_NAME_REQUIRED');
    END IF;
    IF EXISTS (SELECT 1 FROM unnest(p_others) o
                WHERE lower(public.unaccent(o)) = lower(public.unaccent(v_name))) THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_DUPLICATE_NAME', jsonb_build_object('name', v_name));
    END IF;
    RETURN v_name;
END;
$$;

-- La versión que tenía abierta quien guarda
CREATE OR REPLACE FUNCTION public.lab_catalog_check_version(p_current timestamptz, p_data jsonb)
RETURNS void
LANGUAGE plpgsql STABLE
AS $$
BEGIN
    IF p_current IS NULL THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_NOT_FOUND');
    END IF;
    IF (p_data ->> 'updated_at')::timestamptz IS DISTINCT FROM p_current THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_CONFLICT');
    END IF;
END;
$$;

-- ¿Alguna regla del producto depende de la especificación? (qué se pide, qué
-- opciones admite otra, o con qué artículo se factura)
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
         WHERE a.id = p_attribute_id AND l ->> 'attr' = a.code);
$$;

-- { id?, updated_at, name, is_active }
CREATE OR REPLACE FUNCTION public.lab_catalog_save_family(p_data jsonb, p_user uuid)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    v_id   integer := (p_data ->> 'id')::integer;
    v_name text;
BEGIN
    v_name := public.lab_catalog_name(p_data ->> 'name',
        ARRAY(SELECT name FROM public.lab_product_families WHERE id IS DISTINCT FROM v_id));
    IF v_id IS NULL THEN
        INSERT INTO public.lab_product_families (code, name, sort_order, created_by, updated_by)
        SELECT public.lab_catalog_code(v_name, array_agg(code)), v_name, COALESCE(max(sort_order), 0) + 10, p_user, p_user
          FROM public.lab_product_families
        RETURNING id INTO v_id;
        RETURN v_id;
    END IF;
    PERFORM public.lab_catalog_check_version((SELECT updated_at FROM public.lab_product_families WHERE id = v_id), p_data);
    UPDATE public.lab_product_families
       SET name = v_name, is_active = COALESCE((p_data ->> 'is_active')::boolean, is_active), updated_by = p_user
     WHERE id = v_id;
    RETURN v_id;
END;
$$;

-- { id?, updated_at, label, input_type (sólo al crear), unit, min_value, max_value, is_active,
--   options: [{ id?, label, is_active }] en su orden }
CREATE OR REPLACE FUNCTION public.lab_catalog_save_attribute(p_data jsonb, p_user uuid)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    v_id      integer := (p_data ->> 'id')::integer;
    v_label   text;
    v_type    text;
    v_active  boolean := COALESCE((p_data ->> 'is_active')::boolean, true);
    v_names   text[] := '{}';
    v_opt     record;
    v_opt_id  integer;
    v_name    text;
BEGIN
    v_label := public.lab_catalog_name(p_data ->> 'label',
        ARRAY(SELECT label FROM public.lab_attributes WHERE id IS DISTINCT FROM v_id));

    IF v_id IS NULL THEN
        v_type := p_data ->> 'input_type';
        INSERT INTO public.lab_attributes (code, label, input_type, created_by, updated_by)
        SELECT public.lab_catalog_code(v_label, array_agg(code)), v_label, v_type, p_user, p_user
          FROM public.lab_attributes
        RETURNING id INTO v_id;
    ELSE
        PERFORM public.lab_catalog_check_version((SELECT updated_at FROM public.lab_attributes WHERE id = v_id), p_data);
        SELECT input_type INTO v_type FROM public.lab_attributes WHERE id = v_id;
    END IF;

    IF NOT v_active AND EXISTS (SELECT 1 FROM public.lab_products p
                                 WHERE p.is_active AND public.lab_attribute_in_rules(p.id, v_id)) THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_ATTRIBUTE_IN_RULE', jsonb_build_object('attribute', v_label));
    END IF;

    UPDATE public.lab_attributes
       SET label      = v_label,
           unit       = NULLIF(trim(p_data ->> 'unit'), ''),
           min_value  = CASE WHEN v_type = 'number' THEN (p_data ->> 'min_value')::numeric END,
           max_value  = CASE WHEN v_type = 'number' THEN (p_data ->> 'max_value')::numeric END,
           is_active  = v_active,
           updated_by = p_user
     WHERE id = v_id;

    IF v_type NOT IN ('select', 'multiselect') THEN
        RETURN v_id;
    END IF;

    FOR v_opt IN
        SELECT e.value AS o, e.ordinality::integer AS pos
          FROM jsonb_array_elements(COALESCE(p_data -> 'options', '[]'::jsonb)) WITH ORDINALITY e
         ORDER BY e.ordinality
    LOOP
        v_name := public.lab_catalog_name(v_opt.o ->> 'label', v_names);
        v_names := v_names || v_name;
        v_opt_id := (v_opt.o ->> 'id')::integer;
        IF v_opt_id IS NULL THEN
            INSERT INTO public.lab_attribute_options (attribute_id, code, label, sort_order, is_active, created_by, updated_by)
            SELECT v_id, public.lab_catalog_code(v_name, array_agg(code)), v_name, v_opt.pos * 10,
                   COALESCE((v_opt.o ->> 'is_active')::boolean, true), p_user, p_user
              FROM public.lab_attribute_options WHERE attribute_id = v_id;
        ELSE
            UPDATE public.lab_attribute_options
               SET label = v_name, sort_order = v_opt.pos * 10,
                   is_active = COALESCE((v_opt.o ->> 'is_active')::boolean, is_active), updated_by = p_user
             WHERE id = v_opt_id AND attribute_id = v_id;
            IF NOT FOUND THEN
                PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
            END IF;
        END IF;
    END LOOP;

    -- Ni la especificación ni ningún producto que la pide pueden quedar sin nada para elegir
    IF v_active AND (
        NOT EXISTS (SELECT 1 FROM public.lab_attribute_options WHERE attribute_id = v_id AND is_active)
        OR EXISTS (
            SELECT 1 FROM public.lab_product_attributes pa
              JOIN public.lab_products p ON p.id = pa.product_id
             WHERE pa.attribute_id = v_id AND p.is_active AND pa.allowed_option_codes IS NOT NULL
               AND NOT EXISTS (SELECT 1 FROM public.lab_attribute_options o
                                WHERE o.attribute_id = v_id AND o.is_active AND o.code = ANY (pa.allowed_option_codes)))
        OR EXISTS (
            SELECT 1 FROM public.lab_subproduct_attributes sa
              JOIN public.lab_subproducts sp ON sp.id = sa.subproduct_id
              JOIN public.lab_products p ON p.id = sp.product_id
              JOIN public.lab_product_attributes pa ON pa.product_id = p.id AND pa.attribute_id = v_id
             WHERE sa.attribute_id = v_id AND sp.is_active AND p.is_active AND sa.allowed_option_codes IS NOT NULL
               AND NOT EXISTS (SELECT 1 FROM public.lab_attribute_options o
                                WHERE o.attribute_id = v_id AND o.is_active AND o.code = ANY (sa.allowed_option_codes)))) THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_NO_OPTIONS', jsonb_build_object('attribute', v_label));
    END IF;
    RETURN v_id;
END;
$$;

-- { id?, updated_at, family_id, name, description, standard_turnaround_hours, turnaround_business_hours,
--   allows_teeth, teeth_required, file_requirements, is_active,
--   attributes: [{ attribute_id, is_required, is_subproduct, allowed_option_codes | null, help_text }] en su orden,
--   subproducts: [{ option_code, name, is_active, standard_turnaround_hours | null, stages: [{ stage_id, standard_minutes }],
--                  attributes: [{ attribute_id, is_hidden, is_required | null, allowed_option_codes | null }] }],
--   stages: [{ stage_id, standard_minutes | null }] }
-- En la especificación que define los subproductos, las opciones que admite son los subproductos activos.
-- visible_when y option_rules no se editan en la pantalla: se conservan.
CREATE OR REPLACE FUNCTION public.lab_catalog_save_product(p_data jsonb, p_user uuid)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    v_id     integer := (p_data ->> 'id')::integer;
    v_family integer := (p_data ->> 'family_id')::integer;
    v_attrs  jsonb   := COALESCE(p_data -> 'attributes', '[]'::jsonb);
    v_stages jsonb   := COALESCE(p_data -> 'stages', '[]'::jsonb);
    v_subs   jsonb   := COALESCE(p_data -> 'subproducts', '[]'::jsonb);
    v_name   text;
    v_label  text;
    v_attr   integer;
    v_names  text[] := '{}';
    v_sub    record;
    v_option integer;
    v_sub_id integer;
    v_own    jsonb;
BEGIN
    v_name := public.lab_catalog_name(p_data ->> 'name',
        ARRAY(SELECT name FROM public.lab_products WHERE id IS DISTINCT FROM v_id));

    IF v_id IS NULL THEN
        INSERT INTO public.lab_products (family_id, code, name, sort_order, created_by, updated_by)
        SELECT v_family, public.lab_catalog_code(v_name, array_agg(code)), v_name,
               COALESCE(max(sort_order) FILTER (WHERE family_id = v_family), 0) + 10, p_user, p_user
          FROM public.lab_products
        RETURNING id INTO v_id;
    ELSE
        PERFORM public.lab_catalog_check_version((SELECT updated_at FROM public.lab_products WHERE id = v_id), p_data);
    END IF;

    UPDATE public.lab_products
       SET family_id                 = v_family,
           name                      = v_name,
           description               = NULLIF(trim(p_data ->> 'description'), ''),
           standard_turnaround_hours = (p_data ->> 'standard_turnaround_hours')::integer,
           turnaround_business_hours = COALESCE((p_data ->> 'turnaround_business_hours')::boolean, false),
           allows_teeth              = COALESCE((p_data ->> 'allows_teeth')::boolean, false),
           teeth_required            = COALESCE((p_data ->> 'teeth_required')::boolean, false),
           file_requirements         = COALESCE(p_data -> 'file_requirements', '[]'::jsonb),
           is_active                 = COALESCE((p_data ->> 'is_active')::boolean, true),
           updated_by                = p_user
     WHERE id = v_id;

    -- Especificaciones ------------------------------------------------
    IF (SELECT count(*) <> count(DISTINCT e ->> 'attribute_id') FROM jsonb_array_elements(v_attrs) e) THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
    END IF;
    IF (SELECT count(*) FROM jsonb_array_elements(v_attrs) e WHERE (e ->> 'is_subproduct')::boolean) > 1
       OR EXISTS (SELECT 1 FROM jsonb_array_elements(v_attrs) e
                    JOIN public.lab_attributes a ON a.id = (e ->> 'attribute_id')::integer
                   WHERE (e ->> 'is_subproduct')::boolean AND a.input_type <> 'select') THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_SUBPRODUCT_INVALID');
    END IF;
    SELECT (e ->> 'attribute_id')::integer INTO v_attr
      FROM jsonb_array_elements(v_attrs) e WHERE (e ->> 'is_subproduct')::boolean;
    IF v_attr IS NULL THEN
        v_subs := '[]'::jsonb;
    ELSE
        SELECT jsonb_agg(CASE WHEN (e.value ->> 'attribute_id')::integer = v_attr
                              THEN e.value || jsonb_build_object('allowed_option_codes', (
                                       SELECT COALESCE(jsonb_agg(x.value -> 'option_code' ORDER BY x.ordinality), '[]'::jsonb)
                                         FROM jsonb_array_elements(v_subs) WITH ORDINALITY x
                                        WHERE COALESCE((x.value ->> 'is_active')::boolean, true)))
                              ELSE e.value END ORDER BY e.ordinality)
          INTO v_attrs
          FROM jsonb_array_elements(v_attrs) WITH ORDINALITY e;
    END IF;

    SELECT a.label INTO v_label
      FROM jsonb_array_elements(v_attrs) e
      JOIN public.lab_attributes a ON a.id = (e ->> 'attribute_id')::integer
     WHERE a.is_active AND a.input_type IN ('select', 'multiselect')
       AND NOT EXISTS (SELECT 1 FROM public.lab_attribute_options o
                        WHERE o.attribute_id = a.id AND o.is_active
                          AND (jsonb_typeof(e -> 'allowed_option_codes') IS DISTINCT FROM 'array'
                               OR (e -> 'allowed_option_codes') ? o.code))
     LIMIT 1;
    IF v_label IS NOT NULL THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_NO_OPTIONS', jsonb_build_object('attribute', v_label));
    END IF;

    -- updated_by antes de borrar: la auditoría toma de la fila quién fue
    UPDATE public.lab_product_attributes pa SET updated_by = p_user
     WHERE pa.product_id = v_id
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_attrs) e WHERE (e ->> 'attribute_id')::integer = pa.attribute_id);
    SELECT a.label INTO v_label
      FROM public.lab_attributes a
     WHERE a.id IN (
               SELECT pa.attribute_id FROM public.lab_product_attributes pa
                WHERE pa.product_id = v_id
                  AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_attrs) e WHERE (e ->> 'attribute_id')::integer = pa.attribute_id))
       AND public.lab_attribute_in_rules(v_id, a.id)
     LIMIT 1;
    IF v_label IS NOT NULL THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_ATTRIBUTE_IN_RULE', jsonb_build_object('attribute', v_label));
    END IF;
    DELETE FROM public.lab_product_attributes pa
     WHERE pa.product_id = v_id
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_attrs) e WHERE (e ->> 'attribute_id')::integer = pa.attribute_id);

    -- El subproducto anterior se libera primero: el índice admite uno solo
    UPDATE public.lab_product_attributes pa SET is_subproduct = false, updated_by = p_user
     WHERE pa.product_id = v_id AND pa.is_subproduct
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_attrs) e
                        WHERE (e ->> 'attribute_id')::integer = pa.attribute_id AND (e ->> 'is_subproduct')::boolean);

    INSERT INTO public.lab_product_attributes AS pa
           (product_id, attribute_id, is_required, is_subproduct, allowed_option_codes, help_text, sort_order, created_by, updated_by)
    SELECT v_id, (e.value ->> 'attribute_id')::integer,
           COALESCE((e.value ->> 'is_required')::boolean, false),
           COALESCE((e.value ->> 'is_subproduct')::boolean, false),
           CASE WHEN jsonb_typeof(e.value -> 'allowed_option_codes') = 'array'
                THEN ARRAY(SELECT jsonb_array_elements_text(e.value -> 'allowed_option_codes')) END,
           NULLIF(trim(e.value ->> 'help_text'), ''),
           e.ordinality * 10, p_user, p_user
      FROM jsonb_array_elements(v_attrs) WITH ORDINALITY e
    ON CONFLICT (product_id, attribute_id) DO UPDATE
       SET is_required = EXCLUDED.is_required, is_subproduct = EXCLUDED.is_subproduct,
           allowed_option_codes = EXCLUDED.allowed_option_codes, help_text = EXCLUDED.help_text,
           sort_order = EXCLUDED.sort_order, updated_by = EXCLUDED.updated_by
     WHERE (pa.is_required, pa.is_subproduct, pa.allowed_option_codes, pa.help_text, pa.sort_order)
           IS DISTINCT FROM
           (EXCLUDED.is_required, EXCLUDED.is_subproduct, EXCLUDED.allowed_option_codes, EXCLUDED.help_text, EXCLUDED.sort_order);

    -- Etapas ----------------------------------------------------------
    -- Una subetapa va con su etapa y no puede durar más que ella
    SELECT s.name INTO v_label
      FROM jsonb_array_elements(v_stages) e
      JOIN public.lab_production_stages s ON s.id = (e ->> 'stage_id')::integer
     WHERE s.parent_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_stages) x WHERE (x ->> 'stage_id')::integer = s.parent_id)
     LIMIT 1;
    IF v_label IS NOT NULL THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_STAGE_PARENT', jsonb_build_object('stage', v_label));
    END IF;
    SELECT s.name INTO v_label
      FROM jsonb_array_elements(v_stages) e
      JOIN public.lab_production_stages s ON s.id = (e ->> 'stage_id')::integer
      JOIN jsonb_array_elements(v_stages) x ON (x ->> 'stage_id')::integer = s.parent_id
     WHERE (e ->> 'standard_minutes')::integer > (x ->> 'standard_minutes')::integer
     LIMIT 1;
    IF v_label IS NOT NULL THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_SUBSTAGE_TOO_LONG', jsonb_build_object('stage', v_label));
    END IF;

    UPDATE public.lab_product_stages ps SET updated_by = p_user
     WHERE ps.product_id = v_id
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_stages) e WHERE (e ->> 'stage_id')::integer = ps.stage_id);
    DELETE FROM public.lab_product_stages ps
     WHERE ps.product_id = v_id
       AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_stages) e WHERE (e ->> 'stage_id')::integer = ps.stage_id);
    INSERT INTO public.lab_product_stages AS ps (product_id, stage_id, standard_minutes, created_by, updated_by)
    SELECT v_id, (e ->> 'stage_id')::integer, (e ->> 'standard_minutes')::integer, p_user, p_user
      FROM jsonb_array_elements(v_stages) e
    ON CONFLICT (product_id, stage_id) DO UPDATE
       SET standard_minutes = EXCLUDED.standard_minutes, updated_by = EXCLUDED.updated_by
     WHERE ps.standard_minutes IS DISTINCT FROM EXCLUDED.standard_minutes;

    -- Subproductos ----------------------------------------------------
    UPDATE public.lab_subproducts sp SET is_active = false, updated_by = p_user
      FROM public.lab_attribute_options o
     WHERE o.id = sp.option_id AND sp.product_id = v_id AND sp.is_active
       AND NOT (o.attribute_id IS NOT DISTINCT FROM v_attr
                AND EXISTS (SELECT 1 FROM jsonb_array_elements(v_subs) e WHERE e ->> 'option_code' = o.code));

    FOR v_sub IN SELECT value AS s, COALESCE((value ->> 'is_active')::boolean, true) AS active
                   FROM jsonb_array_elements(v_subs) WITH ORDINALITY ORDER BY ordinality LOOP
        SELECT id INTO v_option FROM public.lab_attribute_options
         WHERE attribute_id = v_attr AND code = v_sub.s ->> 'option_code';
        IF v_option IS NULL THEN
            PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
        END IF;
        -- Una opción que el producto nunca ofreció no se carga
        CONTINUE WHEN NOT v_sub.active AND NOT EXISTS (
            SELECT 1 FROM public.lab_subproducts WHERE product_id = v_id AND option_id = v_option);
        v_name  := public.lab_catalog_name(v_sub.s ->> 'name', v_names);
        v_names := v_names || v_name;

        INSERT INTO public.lab_subproducts AS sp
               (product_id, option_id, name, standard_turnaround_hours, is_active, created_by, updated_by)
        VALUES (v_id, v_option, v_name, (v_sub.s ->> 'standard_turnaround_hours')::integer, v_sub.active, p_user, p_user)
        ON CONFLICT (product_id, option_id) DO UPDATE
           SET name = EXCLUDED.name, standard_turnaround_hours = EXCLUDED.standard_turnaround_hours,
               is_active = EXCLUDED.is_active, updated_by = EXCLUDED.updated_by
         WHERE (sp.name, sp.standard_turnaround_hours, sp.is_active)
               IS DISTINCT FROM (EXCLUDED.name, EXCLUDED.standard_turnaround_hours, EXCLUDED.is_active);
        SELECT id INTO v_sub_id FROM public.lab_subproducts WHERE product_id = v_id AND option_id = v_option;

        -- Especificaciones: sólo las que cambian, y de las que pide el producto
        SELECT COALESCE(jsonb_agg(e), '[]'::jsonb) INTO v_own
          FROM jsonb_array_elements(COALESCE(v_sub.s -> 'attributes', '[]'::jsonb)) e
         WHERE (e ->> 'is_hidden')::boolean OR e ->> 'is_required' IS NOT NULL
            OR jsonb_typeof(e -> 'allowed_option_codes') = 'array';
        IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_own) e
                    WHERE NOT EXISTS (SELECT 1 FROM public.lab_product_attributes pa
                                       WHERE pa.product_id = v_id AND NOT pa.is_subproduct
                                         AND pa.attribute_id = (e ->> 'attribute_id')::integer)
                       OR (jsonb_typeof(e -> 'allowed_option_codes') = 'array' AND EXISTS (
                           SELECT 1 FROM jsonb_array_elements_text(e -> 'allowed_option_codes') c
                            WHERE NOT EXISTS (SELECT 1 FROM public.lab_attribute_options o
                                               WHERE o.attribute_id = (e ->> 'attribute_id')::integer AND o.code = c)))) THEN
            PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
        END IF;
        SELECT v_name || ': ' || a.label INTO v_label
          FROM jsonb_array_elements(v_own) e
          JOIN public.lab_attributes a ON a.id = (e ->> 'attribute_id')::integer AND a.is_active
         WHERE NOT COALESCE((e ->> 'is_hidden')::boolean, false)
           AND jsonb_typeof(e -> 'allowed_option_codes') = 'array'
           AND NOT EXISTS (SELECT 1 FROM public.lab_attribute_options o
                            WHERE o.attribute_id = a.id AND o.is_active AND (e -> 'allowed_option_codes') ? o.code)
         LIMIT 1;
        IF v_label IS NOT NULL THEN
            PERFORM public.lab_catalog_fail('LAB_CATALOG_NO_OPTIONS', jsonb_build_object('attribute', v_label));
        END IF;
        UPDATE public.lab_subproduct_attributes sa SET updated_by = p_user
         WHERE sa.subproduct_id = v_sub_id
           AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_own) e WHERE (e ->> 'attribute_id')::integer = sa.attribute_id);
        DELETE FROM public.lab_subproduct_attributes sa
         WHERE sa.subproduct_id = v_sub_id
           AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_own) e WHERE (e ->> 'attribute_id')::integer = sa.attribute_id);
        INSERT INTO public.lab_subproduct_attributes AS sa
               (subproduct_id, attribute_id, is_hidden, is_required, allowed_option_codes, created_by, updated_by)
        SELECT v_sub_id, (e ->> 'attribute_id')::integer, h.hidden,
               CASE WHEN NOT h.hidden THEN (e ->> 'is_required')::boolean END,
               CASE WHEN NOT h.hidden AND jsonb_typeof(e -> 'allowed_option_codes') = 'array'
                    THEN ARRAY(SELECT jsonb_array_elements_text(e -> 'allowed_option_codes')) END,
               p_user, p_user
          FROM jsonb_array_elements(v_own) e
         CROSS JOIN LATERAL (SELECT COALESCE((e ->> 'is_hidden')::boolean, false) AS hidden) h
        ON CONFLICT (subproduct_id, attribute_id) DO UPDATE
           SET is_hidden = EXCLUDED.is_hidden, is_required = EXCLUDED.is_required,
               allowed_option_codes = EXCLUDED.allowed_option_codes, updated_by = EXCLUDED.updated_by
         WHERE (sa.is_hidden, sa.is_required, sa.allowed_option_codes)
               IS DISTINCT FROM (EXCLUDED.is_hidden, EXCLUDED.is_required, EXCLUDED.allowed_option_codes);

        -- Sólo tiempos de etapas que lleva el producto
        IF EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(v_sub.s -> 'stages', '[]'::jsonb)) e
                    WHERE NOT EXISTS (SELECT 1 FROM public.lab_product_stages ps
                                       WHERE ps.product_id = v_id AND ps.stage_id = (e ->> 'stage_id')::integer)) THEN
            PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
        END IF;
        UPDATE public.lab_subproduct_stages ss SET updated_by = p_user
         WHERE ss.subproduct_id = v_sub_id
           AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(v_sub.s -> 'stages', '[]'::jsonb)) e
                            WHERE (e ->> 'stage_id')::integer = ss.stage_id);
        DELETE FROM public.lab_subproduct_stages ss
         WHERE ss.subproduct_id = v_sub_id
           AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(v_sub.s -> 'stages', '[]'::jsonb)) e
                            WHERE (e ->> 'stage_id')::integer = ss.stage_id);
        INSERT INTO public.lab_subproduct_stages AS ss (subproduct_id, stage_id, standard_minutes, created_by, updated_by)
        SELECT v_sub_id, (e ->> 'stage_id')::integer, (e ->> 'standard_minutes')::integer, p_user, p_user
          FROM jsonb_array_elements(COALESCE(v_sub.s -> 'stages', '[]'::jsonb)) e
        ON CONFLICT (subproduct_id, stage_id) DO UPDATE
           SET standard_minutes = EXCLUDED.standard_minutes, updated_by = EXCLUDED.updated_by
         WHERE ss.standard_minutes IS DISTINCT FROM EXCLUDED.standard_minutes;

        -- La subetapa no puede durar más que su etapa, contando lo que hereda
        SELECT v_name || ': ' || st.name INTO v_label
          FROM public.lab_product_stages c
          JOIN public.lab_production_stages st ON st.id = c.stage_id AND st.parent_id IS NOT NULL
          JOIN public.lab_product_stages p ON p.product_id = c.product_id AND p.stage_id = st.parent_id
          LEFT JOIN public.lab_subproduct_stages cs ON cs.subproduct_id = v_sub_id AND cs.stage_id = c.stage_id
          LEFT JOIN public.lab_subproduct_stages ps ON ps.subproduct_id = v_sub_id AND ps.stage_id = p.stage_id
         WHERE c.product_id = v_id
           AND COALESCE(cs.standard_minutes, c.standard_minutes) > COALESCE(ps.standard_minutes, p.standard_minutes)
         LIMIT 1;
        IF v_label IS NOT NULL THEN
            PERFORM public.lab_catalog_fail('LAB_CATALOG_SUBSTAGE_TOO_LONG', jsonb_build_object('stage', v_label));
        END IF;
    END LOOP;

    RETURN v_id;
END;
$$;

-- { stages: [{ id?, updated_at, name, is_active, children: [{ id?, updated_at, name, is_active }] }] }
-- en su orden. Las que no vienen quedan como están.
CREATE OR REPLACE FUNCTION public.lab_catalog_save_stages(p_data jsonb, p_user uuid)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    v_top    record;
    v_sub    record;
    v_parent integer;
    v_child  integer;
    v_names  text[] := '{}';
    v_subs   text[];
BEGIN
    FOR v_top IN SELECT value AS s, ordinality::integer AS pos
                   FROM jsonb_array_elements(p_data -> 'stages') WITH ORDINALITY ORDER BY ordinality LOOP
        v_parent := public.lab_catalog_save_stage(v_top.s, NULL, true, v_top.pos * 100, v_names, p_user);
        v_names  := v_names || (SELECT name::text FROM public.lab_production_stages WHERE id = v_parent);
        v_subs   := '{}';
        FOR v_sub IN SELECT value AS s, ordinality::integer AS pos
                       FROM jsonb_array_elements(COALESCE(v_top.s -> 'children', '[]'::jsonb)) WITH ORDINALITY ORDER BY ordinality LOOP
            v_child := public.lab_catalog_save_stage(v_sub.s, v_parent, COALESCE((v_top.s ->> 'is_active')::boolean, true),
                                                     v_top.pos * 100 + v_sub.pos, v_subs, p_user);
            v_subs  := v_subs || (SELECT name::text FROM public.lab_production_stages WHERE id = v_child);
        END LOOP;
    END LOOP;
    RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.lab_catalog_save_stage(
    p_stage jsonb, p_parent_id integer, p_parent_active boolean, p_order integer, p_names text[], p_user uuid)
RETURNS integer
LANGUAGE plpgsql
AS $$
DECLARE
    v_id     integer := (p_stage ->> 'id')::integer;
    v_name   text    := public.lab_catalog_name(p_stage ->> 'name', p_names);
    -- Una etapa desactivada arrastra a sus subetapas
    v_active boolean := COALESCE((p_stage ->> 'is_active')::boolean, true) AND p_parent_active;
BEGIN
    IF v_id IS NULL THEN
        INSERT INTO public.lab_production_stages (parent_id, code, name, sort_order, is_active, created_by, updated_by)
        SELECT p_parent_id, public.lab_catalog_code(v_name, array_agg(code)), v_name, p_order, v_active, p_user, p_user
          FROM public.lab_production_stages
        RETURNING id INTO v_id;
        RETURN v_id;
    END IF;
    PERFORM public.lab_catalog_check_version((SELECT updated_at FROM public.lab_production_stages WHERE id = v_id), p_stage);
    UPDATE public.lab_production_stages
       SET name = v_name, sort_order = p_order, is_active = v_active, updated_by = p_user
     WHERE id = v_id AND parent_id IS NOT DISTINCT FROM p_parent_id;
    IF NOT FOUND THEN
        PERFORM public.lab_catalog_fail('LAB_CATALOG_INVALID_DATA');
    END IF;
    RETURN v_id;
END;
$$;

-- p_entity: family | product | attribute | stages
-- → { ok: true, data: { id } } | { ok: false, error_code, params }
CREATE OR REPLACE FUNCTION public.lab_catalog_save(p_entity text, p_data jsonb, p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
    v_id     integer;
    v_code   text;
    v_params text;
BEGIN
    -- De a un guardado por vez: nombres, códigos y orden se comprueban contra los demás
    PERFORM pg_advisory_xact_lock(hashtext('lab_catalog'));
    IF p_entity = 'family' THEN
        v_id := public.lab_catalog_save_family(p_data, p_user);
    ELSIF p_entity = 'product' THEN
        v_id := public.lab_catalog_save_product(p_data, p_user);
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

COMMENT ON FUNCTION public.lab_catalog_save(text, jsonb, uuid) IS
    'Imagen Lab: alta y edición del catálogo (family, product, attribute, stages). El permiso lo comprueba el flujo "Lab Catalog".';

-- ---------------------------------------------------------------------
-- 5. Datos (sólo la primera vez)
-- ---------------------------------------------------------------------
DO $$
DECLARE
    v_bad text;
BEGIN
    IF EXISTS (SELECT 1 FROM public.db_migrations WHERE script_name = '209_20261223_lab-catalog-levels-stages.sql') THEN
        RAISE NOTICE 'La 209 ya se había aplicado: no se tocan los datos del catálogo';
        RETURN;
    END IF;

    UPDATE public.lab_product_attributes pa SET is_subproduct = true
      FROM public.lab_attributes a
     WHERE a.id = pa.attribute_id AND a.code = 'maxilar';

    -- «DOE (dispositivo…)» + «Superior» → «DOE superior»; «Alineadores superiores»
    INSERT INTO public.lab_subproducts (product_id, option_id, name)
    SELECT pa.product_id, o.id,
           b.base || ' ' || lower(o.label) || CASE WHEN split_part(b.base, ' ', 1) ~ '[^i]s$' THEN 'es' ELSE '' END
      FROM public.lab_product_attributes pa
      JOIN public.lab_products p ON p.id = pa.product_id
      JOIN public.lab_attribute_options o ON o.attribute_id = pa.attribute_id AND o.is_active
           AND (pa.allowed_option_codes IS NULL OR o.code = ANY (pa.allowed_option_codes))
     CROSS JOIN LATERAL (SELECT trim(regexp_replace(p.name, '\s*\([^)]*\)', '', 'g')) AS base) b
     WHERE pa.is_subproduct;
    UPDATE public.lab_product_attributes pa
       SET allowed_option_codes = ARRAY(
               SELECT o.code::text FROM public.lab_subproducts sp JOIN public.lab_attribute_options o ON o.id = sp.option_id
                WHERE sp.product_id = pa.product_id ORDER BY o.sort_order, o.id)
     WHERE pa.is_subproduct;

    INSERT INTO public.lab_product_attributes (product_id, attribute_id, is_required, sort_order)
    SELECT p.id, a.id, false, v.sort_order
      FROM (VALUES ('doe', 'grosor', 15), ('placa-blanqueamiento', 'grosor', 20), ('placa-blanqueamiento', 'corte', 30))
           AS v(product, attr, sort_order)
      JOIN public.lab_products p ON p.code = v.product
      JOIN public.lab_attributes a ON a.code = v.attr
    ON CONFLICT (product_id, attribute_id) DO NOTHING;

    INSERT INTO public.lab_production_stages (code, name, sort_order) VALUES
        ('diseno',          'Diseño',              100),
        ('impresion',       'Impresión / Fresado', 200),
        ('preparacion',     'Preparación',         300),
        ('terminacion',     'Terminación',         400),
        ('control-calidad', 'Control de calidad',  500);
    INSERT INTO public.lab_production_stages (parent_id, code, name, sort_order)
    SELECT d.id, v.code, v.name, v.sort_order
      FROM (VALUES ('exportar', 'Exportar', 101), ('para-revisar', 'Para revisar', 102)) AS v(code, name, sort_order)
      JOIN public.lab_production_stages d ON d.code = 'diseno';

    -- Minutos. NULL = lleva la etapa, sin tiempo definido por el Lab.
    -- Preparación y Control de calidad no tienen tiempo en el documento.
    CREATE TEMP TABLE tmp_lab_times (product text, stage text, minutes integer) ON COMMIT DROP;
    INSERT INTO tmp_lab_times
    SELECT t.product, s.stage, s.minutes
      FROM (VALUES
               --                        diseño  impresión  terminación
               ('doe',                       20,   480,    15),
               ('contencion',                10,   300,    15),
               ('placa-blanqueamiento',      10,   300,    15),
               ('dam',                     1440,   300,    30),
               ('mordida-constructiva',      10,   300,    10),
               -- Guías: 24 h, 5 h, 24 h (las que tienen el plazo de 3 días)
               ('guia-iniciadora',         1440,   300,  1440),
               ('guia-precision',          1440,   300,  1440),
               ('guia-sin-anillos',        1440,   300,  1440),
               ('endoguia',                1440,   300,  1440),
               ('perioguia',               1440,   300,  1440),
               ('guia-elevacion-sinusal',  1440,   300,  1440),
               ('guia-descubierta',        1440,   300,  1440),
               ('guia-remodelado-oseo',    1440,   300,  1440),
               ('guia-tallado',            1440,   300,  1440),
               -- Coronas: el fresado lleva una semana
               ('corona',                  1440, 10080,  1440),
               ('carilla',                 1440, 10080,  1440),
               ('incrustacion',            1440, 10080,  1440),
               ('endocrown',               1440, 10080,  1440)
           ) AS t(product, design, print, finish)
     CROSS JOIN LATERAL (VALUES ('diseno', t.design), ('impresion', t.print), ('preparacion', NULL),
                                ('terminacion', t.finish), ('control-calidad', NULL)) AS s(stage, minutes);
    INSERT INTO tmp_lab_times VALUES
        -- El diseño de los alineadores es la planificación (48 a 72 h), que es otro producto
        ('planificacion-alineadores', 'diseno', 4320),
        ('planificacion-alineadores', 'exportar', NULL),
        ('alineadores', 'impresion', 300),
        ('alineadores', 'preparacion', NULL),
        ('alineadores', 'terminacion', 1440),
        ('alineadores', 'control-calidad', NULL),
        ('diseno-sonrisa', 'diseno', 1440),
        ('diseno-sonrisa', 'impresion', 300);
    -- Para revisar: sólo en las guías quirúrgicas
    INSERT INTO tmp_lab_times
    SELECT p.code, 'para-revisar', NULL
      FROM public.lab_products p
      JOIN public.lab_product_families f ON f.id = p.family_id AND f.code = 'guias-quirurgicas'
     WHERE EXISTS (SELECT 1 FROM tmp_lab_times t WHERE t.product = p.code AND t.stage = 'diseno');

    SELECT string_agg(DISTINCT t.product, ', ') INTO v_bad
      FROM tmp_lab_times t
     WHERE NOT EXISTS (SELECT 1 FROM public.lab_products p WHERE p.code = t.product);
    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'Productos inexistentes en los tiempos por etapa: %', v_bad;
    END IF;

    INSERT INTO public.lab_product_stages (product_id, stage_id, standard_minutes)
    SELECT p.id, s.id, t.minutes
      FROM tmp_lab_times t
      JOIN public.lab_products p ON p.code = t.product
      JOIN public.lab_production_stages s ON s.code = t.stage;
END $$;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '209_20261223_lab-catalog-levels-stages.sql',
    'v1',
    'Imagen Lab: subproductos (lab_subproducts), etapas del taller y tiempo estándar por producto (lab_production_stages, lab_product_stages), lab_catalog_tree ampliado y lab_catalog_save'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
