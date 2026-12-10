-- =====================================================================
-- Imagen Lab — Catálogo de productos del laboratorio
--
--   Diseño: docs/imagenlab-solicitud-pedido-diseno.md §4.
--
--   Separa tres conceptos que FacturApp mezcla en una lista plana de
--   artículos:
--     · PRODUCTO       lo que el taller fabrica (DOE, Contención…). Define
--                      qué especificaciones y archivos pide y su plazo.
--     · ESPECIFICACIÓN dato que distingue un trabajo de otro del mismo
--                      producto (maxilar, grosor, corte, piezas…).
--     · ARTÍCULO       el artículo de FacturApp que se factura
--                      (service_catalog, importado por la 189). Se elige
--                      con reglas: producto + origen + convenio +
--                      especificaciones + cantidad de piezas.
--
--   1. Tablas:
--        · lab_product_families     agrupación comercial (Placas oclusales…)
--        · lab_products             producto, plazo estándar y archivos
--        · lab_attributes           diccionario global de especificaciones
--        · lab_attribute_options    opciones de las de tipo select/multiselect
--        · lab_product_attributes   matriz producto × especificación (GAP-01):
--                                   obligatoria, opciones permitidas,
--                                   visible_when y option_rules
--        · lab_agreements           convenios (SETIF, RedDentis…)
--        · lab_product_articles     producto → artículo de FacturApp, con
--                                   condición, prioridad y rol main/extra
--        · facturapp_classifications nombres de ramo/familia/grupo de
--                                   FacturApp (la API sólo da ids)
--
--   2. Condiciones (visible_when, option_rules[].when y
--      lab_product_articles.condition), todas con la misma sintaxis:
--        {}                                         siempre
--        {"all": [c, …]} | {"any": [c, …]}          combinación
--        {"attr":  "<código>", <op>: <valor>}       especificación de la línea
--        {"field": "origin|agreement|teeth_count|quantity", <op>: <valor>}
--        <op>: eq (escalar) | in (lista) | between ([mín, máx]) | present (bool)
--      Una especificación multiselect cumple eq/in si ALGUNO de sus valores
--      coincide.
--      La línea que se evalúa tiene esta forma:
--        {"specifications": {"maxilar": "superior", "grosor": "1.5"},
--         "origin": "new|repeat|reprint", "agreement": "<código>|null",
--         "teeth_count": 3, "quantity": 1}
--
--   3. Funciones:
--        · lab_condition_is_valid(jsonb)          forma de una condición
--        · lab_condition_matches(jsonb, jsonb)    condición × línea
--        · lab_condition_weight(jsonb)            cantidad de hojas (desempate)
--        · lab_condition_ref_error(jsonb)         referencias inexistentes
--        · lab_resolve_articles(product, line)    artículo principal + extras
--        · lab_catalog_tree(include_inactive)     todo el catálogo para la
--                                                 cascada y la administración
--      Los triggers validan códigos de opciones y referencias: una opción
--      que no existe no puede quedar guardada en el catálogo.
--
--   4. Auditoría con log_changes_function (audit_log) en las tablas del
--      catálogo: cambiar una regla cambia lo que se factura.
--
--   5. Permiso LAB_CATALOG_MANAGE (administrador, gerente).
--
--   No reutiliza service_catalog.is_lab (167): ese flag es "trabajo que la
--   clínica manda a un laboratorio externo" (módulo lab_orders).
--   Las funciones de alta/edición del catálogo van con su pantalla.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 0. Funciones de validación (las usan los CHECK de las tablas)
-- ---------------------------------------------------------------------

-- Códigos: minúsculas, dígitos, separados por guion o punto ("doe",
-- "guia-precision", "1.5", "0.75").
CREATE OR REPLACE FUNCTION public.lab_code_is_valid(p_code text)
RETURNS boolean
LANGUAGE sql IMMUTABLE
AS $$
    SELECT p_code ~ '^[a-z0-9]+([.-][a-z0-9]+)*$' AND length(p_code) <= 60;
$$;

CREATE OR REPLACE FUNCTION public.lab_condition_is_valid(p_cond jsonb)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
    v_keys   text[];
    v_target text;
    v_op     text;
    v_val    jsonb;
    v_item   jsonb;
BEGIN
    IF p_cond IS NULL OR jsonb_typeof(p_cond) <> 'object' THEN
        RETURN false;
    END IF;
    IF p_cond = '{}'::jsonb THEN
        RETURN true;
    END IF;

    SELECT array_agg(k ORDER BY k) INTO v_keys FROM jsonb_object_keys(p_cond) AS k;

    -- Combinación: {"all": [...]} o {"any": [...]}
    IF v_keys = ARRAY['all'] OR v_keys = ARRAY['any'] THEN
        v_val := p_cond -> v_keys[1];
        IF jsonb_typeof(v_val) <> 'array' OR jsonb_array_length(v_val) = 0 THEN
            RETURN false;
        END IF;
        FOR v_item IN SELECT value FROM jsonb_array_elements(v_val) LOOP
            IF NOT public.lab_condition_is_valid(v_item) THEN
                RETURN false;
            END IF;
        END LOOP;
        RETURN true;
    END IF;

    -- Hoja: exactamente un destino (attr | field) y un operador
    IF array_length(v_keys, 1) <> 2 THEN
        RETURN false;
    END IF;
    IF 'attr' = ANY (v_keys) AND NOT 'field' = ANY (v_keys) THEN
        v_target := 'attr';
        IF jsonb_typeof(p_cond -> 'attr') <> 'string'
           OR NOT public.lab_code_is_valid(p_cond ->> 'attr') THEN
            RETURN false;
        END IF;
    ELSIF 'field' = ANY (v_keys) AND NOT 'attr' = ANY (v_keys) THEN
        v_target := 'field';
        IF (p_cond ->> 'field') NOT IN ('origin', 'agreement', 'teeth_count', 'quantity') THEN
            RETURN false;
        END IF;
    ELSE
        RETURN false;
    END IF;

    SELECT k INTO v_op FROM unnest(v_keys) AS k WHERE k <> v_target;
    v_val := p_cond -> v_op;

    -- IF anidados: en SQL el AND no garantiza el orden y jsonb_array_elements
    -- o el cast fallarían sobre un valor del tipo equivocado.
    IF v_op = 'eq' THEN
        RETURN jsonb_typeof(v_val) IN ('string', 'number', 'boolean');
    ELSIF v_op = 'in' THEN
        IF jsonb_typeof(v_val) <> 'array' OR jsonb_array_length(v_val) = 0 THEN
            RETURN false;
        END IF;
        RETURN NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_val) e
                            WHERE jsonb_typeof(e) NOT IN ('string', 'number', 'boolean'));
    ELSIF v_op = 'between' THEN
        IF jsonb_typeof(v_val) <> 'array' OR jsonb_array_length(v_val) <> 2
           OR jsonb_typeof(v_val -> 0) <> 'number' OR jsonb_typeof(v_val -> 1) <> 'number' THEN
            RETURN false;
        END IF;
        RETURN (v_val ->> 0)::numeric <= (v_val ->> 1)::numeric;
    ELSIF v_op = 'present' THEN
        RETURN jsonb_typeof(v_val) = 'boolean';
    END IF;
    RETURN false;
END;
$$;

-- Hojas de una condición (para contar y para validar referencias)
CREATE OR REPLACE FUNCTION public.lab_condition_leaves(p_cond jsonb)
RETURNS SETOF jsonb
LANGUAGE sql IMMUTABLE
AS $$
    WITH RECURSIVE t(node) AS (
        SELECT p_cond
        UNION ALL
        SELECT e.value
          FROM t
         CROSS JOIN LATERAL jsonb_array_elements(
               COALESCE(t.node -> 'all', t.node -> 'any')) AS e(value)
         WHERE jsonb_typeof(t.node) = 'object'
           AND (t.node ? 'all' OR t.node ? 'any')
    )
    SELECT node FROM t
     WHERE jsonb_typeof(node) = 'object'
       AND (node ? 'attr' OR node ? 'field');
$$;

-- Especificidad: cuántas hojas tiene (desempata reglas de igual prioridad)
CREATE OR REPLACE FUNCTION public.lab_condition_weight(p_cond jsonb)
RETURNS integer
LANGUAGE sql IMMUTABLE
AS $$
    SELECT count(*)::integer FROM public.lab_condition_leaves(p_cond);
$$;

-- [{"when": <condición>, "allowed": ["código", …]}]
CREATE OR REPLACE FUNCTION public.lab_option_rules_valid(p_rules jsonb)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
    r jsonb;
BEGIN
    IF p_rules IS NULL OR jsonb_typeof(p_rules) <> 'array' THEN
        RETURN false;
    END IF;
    FOR r IN SELECT value FROM jsonb_array_elements(p_rules) LOOP
        IF jsonb_typeof(r) <> 'object' OR NOT (r ? 'when') OR NOT (r ? 'allowed')
           OR NOT public.lab_condition_is_valid(r -> 'when')
           OR jsonb_typeof(r -> 'allowed') <> 'array' THEN
            RETURN false;
        END IF;
        IF jsonb_array_length(r -> 'allowed') = 0
           OR EXISTS (SELECT 1 FROM jsonb_array_elements(r -> 'allowed') a
                       WHERE jsonb_typeof(a) <> 'string') THEN
            RETURN false;
        END IF;
    END LOOP;
    RETURN true;
END;
$$;

-- [{"kind": "stl", "required": true, "label": "…"}], kinds sin repetir
CREATE OR REPLACE FUNCTION public.lab_file_requirements_valid(p_req jsonb)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
    f      jsonb;
    v_seen text[] := '{}';
BEGIN
    IF p_req IS NULL OR jsonb_typeof(p_req) <> 'array' THEN
        RETURN false;
    END IF;
    FOR f IN SELECT value FROM jsonb_array_elements(p_req) LOOP
        IF jsonb_typeof(f) <> 'object'
           OR (f ->> 'kind') IS NULL
           OR (f ->> 'kind') NOT IN ('stl', 'photo', 'pdf', 'dicom', 'link')
           OR jsonb_typeof(f -> 'required') IS DISTINCT FROM 'boolean'
           OR (f ->> 'kind') = ANY (v_seen) THEN
            RETURN false;
        END IF;
        IF f ? 'label' AND jsonb_typeof(f -> 'label') <> 'string' THEN
            RETURN false;
        END IF;
        v_seen := v_seen || (f ->> 'kind');
    END LOOP;
    RETURN true;
END;
$$;

-- ---------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.lab_product_families (
    id          serial PRIMARY KEY,
    code        varchar(60)  NOT NULL,
    name        varchar(120) NOT NULL,
    sort_order  smallint     NOT NULL DEFAULT 0,
    is_active   boolean      NOT NULL DEFAULT true,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    created_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_product_families_code_key UNIQUE (code),
    CONSTRAINT chk_lab_product_families_code CHECK (public.lab_code_is_valid(code))
);

COMMENT ON TABLE public.lab_product_families IS
    'Imagen Lab: agrupación comercial de productos (Placas oclusales, Ortodoncia, Guías quirúrgicas…). Propia de Invoke: la familia/grupo de FacturApp no sirven como catálogo.';

CREATE TABLE IF NOT EXISTS public.lab_products (
    id                        serial PRIMARY KEY,
    family_id                 integer      NOT NULL
                              REFERENCES public.lab_product_families(id) ON DELETE RESTRICT,
    code                      varchar(60)  NOT NULL,
    name                      varchar(160) NOT NULL,
    description               text,
    standard_turnaround_hours integer,
    turnaround_business_hours boolean      NOT NULL DEFAULT false,
    file_requirements         jsonb        NOT NULL DEFAULT '[]'::jsonb,
    allows_teeth              boolean      NOT NULL DEFAULT false,
    teeth_required            boolean      NOT NULL DEFAULT false,
    sort_order                smallint     NOT NULL DEFAULT 0,
    is_active                 boolean      NOT NULL DEFAULT true,
    created_at                timestamptz  NOT NULL DEFAULT now(),
    updated_at                timestamptz  NOT NULL DEFAULT now(),
    created_by                uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by                uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_products_code_key UNIQUE (code),
    CONSTRAINT chk_lab_products_code CHECK (public.lab_code_is_valid(code)),
    CONSTRAINT chk_lab_products_turnaround CHECK (standard_turnaround_hours IS NULL OR standard_turnaround_hours > 0),
    CONSTRAINT chk_lab_products_teeth CHECK (allows_teeth OR NOT teeth_required),
    CONSTRAINT chk_lab_products_files CHECK (public.lab_file_requirements_valid(file_requirements))
);

CREATE INDEX IF NOT EXISTS idx_lab_products_family ON public.lab_products (family_id);

COMMENT ON TABLE public.lab_products IS
    'Imagen Lab: producto que fabrica el taller (DOE, Contención, Guía de precisión…). Define especificaciones (lab_product_attributes), archivos y plazo estándar; se factura como uno o más artículos (lab_product_articles).';
COMMENT ON COLUMN public.lab_products.standard_turnaround_hours IS
    'Plazo estándar en horas. Se usa cuando la solicitud no trae fecha requerida. NULL = sin plazo definido.';
COMMENT ON COLUMN public.lab_products.turnaround_business_hours IS
    'true = el plazo se cuenta en horas hábiles (p. ej. DOE 72 h hábiles).';
COMMENT ON COLUMN public.lab_products.file_requirements IS
    'Archivos que pide el producto: [{"kind":"stl|photo|pdf|dicom|link","required":bool,"label":"…"}].';
COMMENT ON COLUMN public.lab_products.teeth_required IS
    'Sin piezas no se puede validar la solicitud (requiere allows_teeth).';
COMMENT ON COLUMN public.lab_products.allows_teeth IS
    'La línea admite piezas dentarias (FDI). Habilita teeth_count en las condiciones.';

CREATE TABLE IF NOT EXISTS public.lab_attributes (
    id          serial PRIMARY KEY,
    code        varchar(60)  NOT NULL,
    label       varchar(120) NOT NULL,
    input_type  varchar(20)  NOT NULL DEFAULT 'select',
    unit        varchar(10),
    min_value   numeric(12,3),
    max_value   numeric(12,3),
    is_active   boolean      NOT NULL DEFAULT true,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    created_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_attributes_code_key UNIQUE (code),
    CONSTRAINT chk_lab_attributes_code CHECK (public.lab_code_is_valid(code)),
    CONSTRAINT chk_lab_attributes_input_type CHECK (input_type IN ('select', 'multiselect', 'number', 'text', 'date')),
    CONSTRAINT chk_lab_attributes_range CHECK (
        (min_value IS NULL AND max_value IS NULL)
        OR (input_type = 'number' AND (min_value IS NULL OR max_value IS NULL OR min_value <= max_value)))
);

COMMENT ON TABLE public.lab_attributes IS
    'Imagen Lab: diccionario global de especificaciones (maxilar, grosor, corte, sistema de implante…). Se comparten entre productos.';
COMMENT ON COLUMN public.lab_attributes.code IS
    'Clave en lab_request_items.specifications y en las condiciones ({"attr":"<code>"}).';

CREATE TABLE IF NOT EXISTS public.lab_attribute_options (
    id            serial PRIMARY KEY,
    attribute_id  integer      NOT NULL
                  REFERENCES public.lab_attributes(id) ON DELETE CASCADE,
    code          varchar(60)  NOT NULL,
    label         varchar(120) NOT NULL,
    sort_order    smallint     NOT NULL DEFAULT 0,
    is_active     boolean      NOT NULL DEFAULT true,
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT lab_attribute_options_code_key UNIQUE (attribute_id, code),
    CONSTRAINT chk_lab_attribute_options_code CHECK (public.lab_code_is_valid(code))
);

COMMENT ON TABLE public.lab_attribute_options IS
    'Imagen Lab: opciones de una especificación select/multiselect. Una opción en uso se desactiva (is_active), no se borra: las solicitudes guardan su código.';

CREATE TABLE IF NOT EXISTS public.lab_product_attributes (
    id                    serial PRIMARY KEY,
    product_id            integer  NOT NULL
                          REFERENCES public.lab_products(id) ON DELETE CASCADE,
    attribute_id          integer  NOT NULL
                          REFERENCES public.lab_attributes(id) ON DELETE RESTRICT,
    is_required           boolean  NOT NULL DEFAULT false,
    allowed_option_codes  text[],
    visible_when          jsonb    NOT NULL DEFAULT '{}'::jsonb,
    option_rules          jsonb    NOT NULL DEFAULT '[]'::jsonb,
    help_text             text,
    sort_order            smallint NOT NULL DEFAULT 0,
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now(),
    created_by            uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by            uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_product_attributes_key UNIQUE (product_id, attribute_id),
    CONSTRAINT chk_lab_product_attributes_allowed CHECK (
        allowed_option_codes IS NULL OR cardinality(allowed_option_codes) > 0),
    CONSTRAINT chk_lab_product_attributes_visible CHECK (public.lab_condition_is_valid(visible_when)),
    CONSTRAINT chk_lab_product_attributes_rules CHECK (public.lab_option_rules_valid(option_rules))
);

CREATE INDEX IF NOT EXISTS idx_lab_product_attributes_attribute
    ON public.lab_product_attributes (attribute_id);

COMMENT ON TABLE public.lab_product_attributes IS
    'Imagen Lab: matriz producto × especificación (GAP-01). Qué pide cada producto, si es obligatorio y qué opciones admite.';
COMMENT ON COLUMN public.lab_product_attributes.allowed_option_codes IS
    'Subconjunto de opciones que admite el producto. NULL = todas las de la especificación.';
COMMENT ON COLUMN public.lab_product_attributes.visible_when IS
    'Condición para pedir la especificación ({} = siempre). Si no se cumple, no se pide ni es obligatoria.';
COMMENT ON COLUMN public.lab_product_attributes.option_rules IS
    'Opciones que dependen de otra especificación: [{"when": <condición>, "allowed": ["1","1.5"]}]. Si se cumplen varias reglas, valen las opciones comunes a todas.';

CREATE TABLE IF NOT EXISTS public.lab_agreements (
    id          serial PRIMARY KEY,
    code        varchar(60)  NOT NULL,
    name        varchar(120) NOT NULL,
    is_active   boolean      NOT NULL DEFAULT true,
    created_at  timestamptz  NOT NULL DEFAULT now(),
    updated_at  timestamptz  NOT NULL DEFAULT now(),
    created_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by  uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_agreements_code_key UNIQUE (code),
    CONSTRAINT chk_lab_agreements_code CHECK (public.lab_code_is_valid(code))
);

COMMENT ON TABLE public.lab_agreements IS
    'Imagen Lab: convenios que cambian el artículo que se factura (SETIF, Seguro Americano, RedDentis, Fondo Social de la Construcción…).';

CREATE TABLE IF NOT EXISTS public.lab_product_articles (
    id                serial PRIMARY KEY,
    product_id        integer       NOT NULL
                      REFERENCES public.lab_products(id) ON DELETE CASCADE,
    service_id        integer       NOT NULL
                      REFERENCES public.service_catalog(id) ON DELETE RESTRICT,
    role              varchar(10)   NOT NULL DEFAULT 'main',
    condition         jsonb         NOT NULL DEFAULT '{}'::jsonb,
    priority          smallint      NOT NULL DEFAULT 0,
    extra_mode        varchar(10),
    choice_group      varchar(60),
    default_quantity  numeric(10,3) NOT NULL DEFAULT 1,
    notes             text,
    is_active         boolean       NOT NULL DEFAULT true,
    created_at        timestamptz   NOT NULL DEFAULT now(),
    updated_at        timestamptz   NOT NULL DEFAULT now(),
    created_by        uuid REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by        uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT chk_lab_product_articles_role CHECK (role IN ('main', 'extra')),
    CONSTRAINT chk_lab_product_articles_extra CHECK (
        (role = 'main'  AND extra_mode IS NULL AND choice_group IS NULL)
     OR (role = 'extra' AND extra_mode IS NOT NULL AND extra_mode IN ('suggested', 'optional', 'required'))),
    CONSTRAINT chk_lab_product_articles_choice_group CHECK (
        choice_group IS NULL OR public.lab_code_is_valid(choice_group)),
    CONSTRAINT chk_lab_product_articles_quantity CHECK (default_quantity > 0),
    CONSTRAINT chk_lab_product_articles_condition CHECK (public.lab_condition_is_valid(condition))
);

-- La misma regla no puede repetirse (jsonb::text es canónico)
CREATE UNIQUE INDEX IF NOT EXISTS uq_lab_product_articles_rule
    ON public.lab_product_articles (product_id, role, service_id, md5(condition::text));
CREATE INDEX IF NOT EXISTS idx_lab_product_articles_service
    ON public.lab_product_articles (service_id);

COMMENT ON TABLE public.lab_product_articles IS
    'Imagen Lab: con qué artículo de FacturApp (service_catalog) se factura un producto. main = el trabajo; extra = componente o accesorio (pilar, estuche…). El operador puede corregir el resultado en cada línea.';
COMMENT ON COLUMN public.lab_product_articles.condition IS
    'Cuándo aplica ({} = siempre). Ver lab_condition_matches.';
COMMENT ON COLUMN public.lab_product_articles.priority IS
    'Entre reglas main que se cumplen gana la de mayor prioridad y, a igual prioridad, la condición con más hojas. Si aún empatan artículos distintos, el resultado es ambiguo y lo elige el operador.';
COMMENT ON COLUMN public.lab_product_articles.extra_mode IS
    'Sólo extra: suggested (se propone marcado), optional (se ofrece) o required (no se valida sin él).';
COMMENT ON COLUMN public.lab_product_articles.choice_group IS
    'Sólo extra: los extras con el mismo grupo son alternativas y se elige uno (p. ej. los pilares de un sistema de implante).';

CREATE TABLE IF NOT EXISTS public.facturapp_classifications (
    kind         varchar(10)  NOT NULL,
    external_id  text         NOT NULL,
    name         varchar(120) NOT NULL,
    updated_at   timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT facturapp_classifications_pkey PRIMARY KEY (kind, external_id),
    CONSTRAINT chk_facturapp_classifications_kind CHECK (kind IN ('branch', 'family', 'group'))
);

COMMENT ON TABLE public.facturapp_classifications IS
    'Nombres de ramo (branch), familia (family) y grupo (group) de FacturApp, por id. La API sólo trae los ids (service_catalog.external_branch_id/_family_id/_group_id). Los nombres se repiten entre ids distintos ("Lab" son 8 grupos) y no hay jerarquía estricta: un mismo grupo aparece en varias familias.';

-- ---------------------------------------------------------------------
-- 2. Validación de referencias (triggers)
-- ---------------------------------------------------------------------

-- Primer problema de una condición, o NULL si está bien: forma inválida,
-- especificaciones (attr) o convenios (agreement) inexistentes, valores de
-- origen inválidos o between sobre algo que no es numérico.
-- Los triggers BEFORE corren antes que los CHECK: por eso la forma se
-- valida acá primero, para no recorrer una condición mal armada.
CREATE OR REPLACE FUNCTION public.lab_condition_ref_error(p_cond jsonb)
RETURNS text
LANGUAGE plpgsql STABLE
AS $$
DECLARE
    v_msg text;
BEGIN
    IF NOT public.lab_condition_is_valid(p_cond) THEN
        RETURN 'condición mal formada: ' || COALESCE(p_cond::text, 'null');
    END IF;

    SELECT msg INTO v_msg FROM (
        SELECT 'especificación inexistente: ' || (l ->> 'attr') AS msg
          FROM public.lab_condition_leaves(p_cond) l
         WHERE l ? 'attr'
           AND NOT EXISTS (SELECT 1 FROM public.lab_attributes a WHERE a.code = l ->> 'attr')
        UNION ALL
        SELECT 'convenio inexistente: ' || v.val
          FROM public.lab_condition_leaves(p_cond) l
         CROSS JOIN LATERAL (
               SELECT l ->> 'eq' AS val WHERE l ? 'eq'
               UNION ALL
               SELECT e FROM jsonb_array_elements_text(CASE WHEN l ? 'in' THEN l -> 'in' ELSE '[]'::jsonb END) e
         ) v
         WHERE l ->> 'field' = 'agreement'
           AND NOT EXISTS (SELECT 1 FROM public.lab_agreements g WHERE g.code = v.val)
        UNION ALL
        SELECT 'origen inválido: ' || v.val
          FROM public.lab_condition_leaves(p_cond) l
         CROSS JOIN LATERAL (
               SELECT l ->> 'eq' AS val WHERE l ? 'eq'
               UNION ALL
               SELECT e FROM jsonb_array_elements_text(CASE WHEN l ? 'in' THEN l -> 'in' ELSE '[]'::jsonb END) e
         ) v
         WHERE l ->> 'field' = 'origin'
           AND v.val NOT IN ('new', 'repeat', 'reprint')
        UNION ALL
        SELECT 'operador "between" sólo para teeth_count, quantity o especificaciones numéricas: '
               || COALESCE(l ->> 'field', l ->> 'attr')
          FROM public.lab_condition_leaves(p_cond) l
         WHERE l ? 'between'
           AND (l ->> 'field' IN ('origin', 'agreement')
                OR EXISTS (SELECT 1 FROM public.lab_attributes a
                            WHERE a.code = l ->> 'attr' AND a.input_type <> 'number'))
    ) x
    LIMIT 1;

    RETURN v_msg;
END;
$$;

CREATE OR REPLACE FUNCTION public.lab_attribute_options_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_type text;
    v_code text;
BEGIN
    SELECT input_type, code INTO v_type, v_code FROM public.lab_attributes WHERE id = NEW.attribute_id;
    IF v_type NOT IN ('select', 'multiselect') THEN
        RAISE EXCEPTION 'La especificación % es de tipo % y no admite opciones', v_code, v_type
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lab_attribute_options_check ON public.lab_attribute_options;
CREATE TRIGGER trg_lab_attribute_options_check
    BEFORE INSERT OR UPDATE OF attribute_id ON public.lab_attribute_options
    FOR EACH ROW EXECUTE FUNCTION public.lab_attribute_options_check();

-- Una especificación con opciones no puede pasar a un tipo sin opciones
CREATE OR REPLACE FUNCTION public.lab_attributes_type_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.input_type NOT IN ('select', 'multiselect')
       AND EXISTS (SELECT 1 FROM public.lab_attribute_options WHERE attribute_id = NEW.id) THEN
        RAISE EXCEPTION 'La especificación % tiene opciones: no puede pasar a tipo %', NEW.code, NEW.input_type
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lab_attributes_type_check ON public.lab_attributes;
CREATE TRIGGER trg_lab_attributes_type_check
    BEFORE UPDATE OF input_type ON public.lab_attributes
    FOR EACH ROW EXECUTE FUNCTION public.lab_attributes_type_check();

-- Un código de especificación no se renombra: lo usan las condiciones y las
-- solicitudes guardadas. Lo mismo con las opciones y los convenios.
CREATE OR REPLACE FUNCTION public.lab_code_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.code IS DISTINCT FROM OLD.code THEN
        RAISE EXCEPTION 'El código % no se puede cambiar (lo usan reglas y solicitudes guardadas)', OLD.code
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lab_attributes_code_immutable ON public.lab_attributes;
CREATE TRIGGER trg_lab_attributes_code_immutable
    BEFORE UPDATE OF code ON public.lab_attributes
    FOR EACH ROW EXECUTE FUNCTION public.lab_code_immutable();

DROP TRIGGER IF EXISTS trg_lab_attribute_options_code_immutable ON public.lab_attribute_options;
CREATE TRIGGER trg_lab_attribute_options_code_immutable
    BEFORE UPDATE OF code ON public.lab_attribute_options
    FOR EACH ROW EXECUTE FUNCTION public.lab_code_immutable();

DROP TRIGGER IF EXISTS trg_lab_agreements_code_immutable ON public.lab_agreements;
CREATE TRIGGER trg_lab_agreements_code_immutable
    BEFORE UPDATE OF code ON public.lab_agreements
    FOR EACH ROW EXECUTE FUNCTION public.lab_code_immutable();

DROP TRIGGER IF EXISTS trg_lab_products_code_immutable ON public.lab_products;
CREATE TRIGGER trg_lab_products_code_immutable
    BEFORE UPDATE OF code ON public.lab_products
    FOR EACH ROW EXECUTE FUNCTION public.lab_code_immutable();

-- Matriz: opciones permitidas y reglas sólo con códigos existentes de la
-- especificación; condiciones con referencias existentes.
CREATE OR REPLACE FUNCTION public.lab_product_attributes_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_attr   public.lab_attributes%ROWTYPE;
    v_bad    text;
    v_err    text;
BEGIN
    SELECT * INTO v_attr FROM public.lab_attributes WHERE id = NEW.attribute_id;

    -- Este trigger corre antes que los CHECK: validar la forma primero
    IF NOT public.lab_option_rules_valid(NEW.option_rules) THEN
        RAISE EXCEPTION 'Reglas de opciones mal formadas en %: %', v_attr.code, NEW.option_rules
            USING ERRCODE = 'check_violation';
    END IF;

    IF v_attr.input_type NOT IN ('select', 'multiselect') THEN
        IF NEW.allowed_option_codes IS NOT NULL OR NEW.option_rules <> '[]'::jsonb THEN
            RAISE EXCEPTION 'La especificación % es de tipo % y no admite opciones permitidas ni reglas de opciones',
                v_attr.code, v_attr.input_type USING ERRCODE = 'check_violation';
        END IF;
    ELSE
        SELECT string_agg(c, ', ') INTO v_bad
          FROM (
              SELECT unnest(NEW.allowed_option_codes) AS c
              UNION
              SELECT jsonb_array_elements_text(r -> 'allowed')
                FROM jsonb_array_elements(NEW.option_rules) r
          ) x
         WHERE NOT EXISTS (SELECT 1 FROM public.lab_attribute_options o
                            WHERE o.attribute_id = NEW.attribute_id AND o.code = x.c);
        IF v_bad IS NOT NULL THEN
            RAISE EXCEPTION 'Opciones inexistentes en %: %', v_attr.code, v_bad
                USING ERRCODE = 'check_violation';
        END IF;
    END IF;

    v_err := public.lab_condition_ref_error(NEW.visible_when);
    IF v_err IS NULL THEN
        SELECT public.lab_condition_ref_error(r -> 'when') INTO v_err
          FROM jsonb_array_elements(NEW.option_rules) r
         WHERE public.lab_condition_ref_error(r -> 'when') IS NOT NULL
         LIMIT 1;
    END IF;
    IF v_err IS NOT NULL THEN
        RAISE EXCEPTION 'Condición inválida en %: %', v_attr.code, v_err USING ERRCODE = 'check_violation';
    END IF;

    IF EXISTS (SELECT 1 FROM public.lab_condition_leaves(NEW.visible_when) l
                WHERE l ->> 'attr' = v_attr.code) THEN
        RAISE EXCEPTION 'La especificación % no puede depender de sí misma', v_attr.code
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lab_product_attributes_check ON public.lab_product_attributes;
CREATE TRIGGER trg_lab_product_attributes_check
    BEFORE INSERT OR UPDATE ON public.lab_product_attributes
    FOR EACH ROW EXECUTE FUNCTION public.lab_product_attributes_check();

-- Una opción usada en la matriz no se borra (se desactiva)
CREATE OR REPLACE FUNCTION public.lab_attribute_options_delete_check()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM public.lab_product_attributes pa
         WHERE pa.attribute_id = OLD.attribute_id
           AND (OLD.code = ANY (pa.allowed_option_codes)
                OR EXISTS (SELECT 1 FROM jsonb_array_elements(pa.option_rules) r
                            WHERE r -> 'allowed' ? OLD.code))) THEN
        RAISE EXCEPTION 'La opción % está en uso en productos: desactivarla en lugar de borrarla', OLD.code
            USING ERRCODE = 'foreign_key_violation';
    END IF;
    RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_lab_attribute_options_delete_check ON public.lab_attribute_options;
CREATE TRIGGER trg_lab_attribute_options_delete_check
    BEFORE DELETE ON public.lab_attribute_options
    FOR EACH ROW EXECUTE FUNCTION public.lab_attribute_options_delete_check();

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
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_lab_product_articles_check ON public.lab_product_articles;
CREATE TRIGGER trg_lab_product_articles_check
    BEFORE INSERT OR UPDATE ON public.lab_product_articles
    FOR EACH ROW EXECUTE FUNCTION public.lab_product_articles_check();

-- updated_at
DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['lab_product_families', 'lab_products', 'lab_attributes', 'lab_attribute_options',
                             'lab_product_attributes', 'lab_agreements', 'lab_product_articles',
                             'facturapp_classifications'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON public.%I', t);
        EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I
                        FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 3. Evaluación de condiciones y resolución de artículos
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lab_condition_matches(p_cond jsonb, p_line jsonb)
RETURNS boolean
LANGUAGE plpgsql IMMUTABLE
AS $$
DECLARE
    v_val    jsonb;
    v_text   text;
    v_num    numeric;
    v_item   jsonb;
    v_any    boolean;
BEGIN
    IF p_cond IS NULL OR p_cond = '{}'::jsonb THEN
        RETURN true;
    END IF;

    IF p_cond ? 'all' THEN
        FOR v_item IN SELECT value FROM jsonb_array_elements(p_cond -> 'all') LOOP
            IF NOT public.lab_condition_matches(v_item, p_line) THEN
                RETURN false;
            END IF;
        END LOOP;
        RETURN true;
    END IF;

    IF p_cond ? 'any' THEN
        FOR v_item IN SELECT value FROM jsonb_array_elements(p_cond -> 'any') LOOP
            IF public.lab_condition_matches(v_item, p_line) THEN
                RETURN true;
            END IF;
        END LOOP;
        RETURN false;
    END IF;

    -- Valor de la línea
    IF p_cond ? 'attr' THEN
        v_val := p_line -> 'specifications' -> (p_cond ->> 'attr');
    ELSE
        v_val := p_line -> (p_cond ->> 'field');
    END IF;
    IF v_val = 'null'::jsonb OR v_val = '""'::jsonb OR v_val = '[]'::jsonb THEN
        v_val := NULL;
    END IF;

    IF p_cond ? 'present' THEN
        RETURN (v_val IS NOT NULL) = (p_cond ->> 'present')::boolean;
    END IF;

    IF v_val IS NULL THEN
        RETURN false;
    END IF;

    IF p_cond ? 'eq' OR p_cond ? 'in' THEN
        -- multiselect: alcanza con que coincida uno de sus valores
        SELECT bool_or(lv.t IN (SELECT ct FROM jsonb_array_elements_text(
                   CASE WHEN p_cond ? 'eq' THEN jsonb_build_array(p_cond -> 'eq') ELSE p_cond -> 'in' END) ct))
          INTO v_any
          FROM (SELECT jsonb_array_elements_text(
                       CASE WHEN jsonb_typeof(v_val) = 'array' THEN v_val ELSE jsonb_build_array(v_val) END) AS t) lv;
        RETURN COALESCE(v_any, false);
    END IF;

    IF p_cond ? 'between' THEN
        v_text := v_val #>> '{}';
        IF v_text !~ '^-?[0-9]+(\.[0-9]+)?$' THEN
            RETURN false;
        END IF;
        v_num := v_text::numeric;
        RETURN v_num BETWEEN (p_cond -> 'between' ->> 0)::numeric AND (p_cond -> 'between' ->> 1)::numeric;
    END IF;

    RETURN false;
END;
$$;

COMMENT ON FUNCTION public.lab_condition_matches(jsonb, jsonb) IS
    'Evalúa una condición del catálogo de Imagen Lab contra una línea {"specifications":{…},"origin","agreement","teeth_count","quantity"}. {} = siempre.';

-- Artículos de una línea:
--   {"main": {…}|null, "ambiguous": bool, "candidates": [{…}], "extras": [{…}]}
-- main = la regla main que se cumple con mayor prioridad y, a igual
-- prioridad, con más hojas. Si en ese nivel hay artículos distintos,
-- main = null, ambiguous = true y candidates los lista.
CREATE OR REPLACE FUNCTION public.lab_resolve_articles(p_product_id integer, p_line jsonb)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    WITH rules AS (
        SELECT pa.*,
               public.lab_condition_weight(pa.condition) AS weight,
               jsonb_build_object(
                   'rule_id',          pa.id,
                   'service_id',       s.id,
                   'code',             s.code,
                   'name',             s.name,
                   'price',            s.price,
                   'currency',         s.currency,
                   'priority',         pa.priority,
                   'weight',           public.lab_condition_weight(pa.condition),
                   'extra_mode',       pa.extra_mode,
                   'choice_group',     pa.choice_group,
                   'default_quantity', pa.default_quantity
               ) AS article
          FROM public.lab_product_articles pa
          JOIN public.service_catalog s ON s.id = pa.service_id
         WHERE pa.product_id = p_product_id
           AND pa.is_active
           AND s.is_active IS NOT FALSE
           AND public.lab_condition_matches(pa.condition, p_line)
    ),
    top_main AS (
        SELECT r.*
          FROM rules r
         WHERE r.role = 'main'
           AND (r.priority, r.weight) = (
               SELECT priority, weight FROM rules WHERE role = 'main'
                ORDER BY priority DESC, weight DESC LIMIT 1)
    ),
    top_count AS (
        SELECT count(DISTINCT service_id) AS n FROM top_main
    )
    SELECT jsonb_build_object(
        'main',       CASE WHEN (SELECT n FROM top_count) = 1
                           THEN (SELECT article FROM top_main ORDER BY id LIMIT 1) END,
        'ambiguous',  (SELECT n FROM top_count) > 1,
        'candidates', CASE WHEN (SELECT n FROM top_count) > 1
                           THEN (SELECT jsonb_agg(article ORDER BY id) FROM top_main)
                           ELSE '[]'::jsonb END,
        'extras',     COALESCE((SELECT jsonb_agg(article ORDER BY choice_group NULLS FIRST, priority DESC, id)
                                  FROM rules WHERE role = 'extra'), '[]'::jsonb)
    );
$$;

COMMENT ON FUNCTION public.lab_resolve_articles(integer, jsonb) IS
    'Imagen Lab: artículo principal y extras que corresponden a una línea según lab_product_articles. Sólo reglas y artículos activos.';

-- Todo el catálogo:
--   {"families":[{…,"products":[{…,"attributes":[config…],"articles":[…]}]}],
--    "attributes":[{…,"options":[…]}], "agreements":[…], "origins":[…]}
-- Sin p_include_inactive: sólo familias, productos, especificaciones,
-- opciones, reglas y convenios activos (lo que usa la carga de solicitudes).
CREATE OR REPLACE FUNCTION public.lab_catalog_tree(p_include_inactive boolean DEFAULT false)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    SELECT jsonb_build_object(
        'families', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', f.id, 'code', f.code, 'name', f.name,
                       'sort_order', f.sort_order, 'is_active', f.is_active,
                       'products', COALESCE((
                           SELECT jsonb_agg(jsonb_build_object(
                                      'id', p.id, 'code', p.code, 'name', p.name,
                                      'description', p.description,
                                      'standard_turnaround_hours', p.standard_turnaround_hours,
                                      'turnaround_business_hours', p.turnaround_business_hours,
                                      'file_requirements', p.file_requirements,
                                      'allows_teeth', p.allows_teeth,
                                      'teeth_required', p.teeth_required,
                                      'sort_order', p.sort_order, 'is_active', p.is_active,
                                      'attributes', COALESCE((
                                          SELECT jsonb_agg(jsonb_build_object(
                                                     'id', pa.id,
                                                     'attribute_id', a.id,
                                                     'code', a.code,
                                                     'is_required', pa.is_required,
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
                       'is_active', a.is_active,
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
        'agreements', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', g.id, 'code', g.code, 'name', g.name, 'is_active', g.is_active)
                   ORDER BY g.name)
              FROM public.lab_agreements g
             WHERE p_include_inactive OR g.is_active), '[]'::jsonb),
        'origins', '["new", "repeat", "reprint"]'::jsonb
    );
$$;

COMMENT ON FUNCTION public.lab_catalog_tree(boolean) IS
    'Imagen Lab: catálogo completo (familias → productos → configuración de especificaciones y artículos; diccionario de especificaciones con opciones; convenios). La cascada aplica allowed_option_codes, option_rules y visible_when del lado del cliente con la misma lógica que lab_condition_matches.';

-- ---------------------------------------------------------------------
-- 4. Auditoría
-- ---------------------------------------------------------------------
DO $$
DECLARE
    t text;
BEGIN
    IF to_regproc('public.log_changes_function') IS NULL THEN
        RAISE NOTICE 'log_changes_function no existe: el catálogo queda sin auditoría';
        RETURN;
    END IF;
    FOREACH t IN ARRAY ARRAY['lab_product_families', 'lab_products', 'lab_attributes', 'lab_attribute_options',
                             'lab_product_attributes', 'lab_agreements', 'lab_product_articles'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_generic ON public.%I', t);
        EXECUTE format('CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.%I
                        FOR EACH ROW EXECUTE FUNCTION public.log_changes_function(''id'')', t);
    END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 5. Nombres de ramo, familia y grupo de FacturApp
--    (exports Articulos_09122026_71/541/773: ramos Imagen Labs, Sin asignar
--    e Imagen; faltan los ramos 2, 5, 14 y 15)
-- ---------------------------------------------------------------------
INSERT INTO public.facturapp_classifications (kind, external_id, name)
VALUES
    ('branch', '1',  'Sin asignar'),
    ('branch', '3',  'Imagen'),
    ('branch', '13', 'Imagen Labs'),
    ('family', '1',  'Sin asignar'),
    ('family', '3',  'Digital e Impreso'),
    ('family', '4',  'Digital'),
    ('family', '5',  'Clinica'),
    ('family', '8',  'Digital e Imp'),
    ('family', '10', 'Envio'),
    ('family', '11', 'Impreso'),
    ('family', '13', 'Dig y lab'),
    ('family', '33', 'Laboratorio'),
    ('family', '37', 'RESTAURACIONES'),
    ('family', '38', 'CORONAS'),
    ('family', '40', 'Clinica'),
    ('family', '41', 'Sin asignar'),
    ('family', '43', 'Sin asignar'),
    ('family', '49', 'Dig y Lab'),
    ('family', '50', 'Lab'),
    ('family', '52', 'Protesis'),
    ('family', '54', 'IMAGEN'),
    ('family', '55', 'Alineadores'),
    ('family', '56', 'Digital'),
    ('family', '57', 'Cardiologia'),
    ('family', '58', 'Cradiologia'),
    ('family', '59', 'FRANQUICIA DIGITAL'),
    ('group',  '1',  'Sin asignar'),
    ('group',  '3',  'Trazado'),
    ('group',  '4',  'Trazado'),
    ('group',  '6',  'Clinica'),
    ('group',  '9',  'Impreso'),
    ('group',  '11', 'Envio'),
    ('group',  '12', 'Digital'),
    ('group',  '13', 'Lab'),
    ('group',  '17', 'Fotos'),
    ('group',  '18', 'Fotos'),
    ('group',  '19', 'Lab'),
    ('group',  '21', 'Impreso'),
    ('group',  '25', 'Peri'),
    ('group',  '26', 'Peri'),
    ('group',  '28', 'Envio Colonia'),
    ('group',  '29', 'Envio Carrasco'),
    ('group',  '30', 'Envio Caudillos'),
    ('group',  '34', 'Lab'),
    ('group',  '43', 'Lab'),
    ('group',  '44', 'Lab'),
    ('group',  '52', 'Clinica'),
    ('group',  '53', 'Lab'),
    ('group',  '57', 'Clinica'),
    ('group',  '59', 'Clinica'),
    ('group',  '65', 'Impreso'),
    ('group',  '66', 'Impreso'),
    ('group',  '67', 'Impreso'),
    ('group',  '68', 'Lab'),
    ('group',  '69', 'Imagen/Lab'),
    ('group',  '70', 'Imagen/Lab'),
    ('group',  '71', 'Imagen/Lab'),
    ('group',  '72', 'Impreso'),
    ('group',  '73', 'Lab'),
    ('group',  '75', 'Lab'),
    ('group',  '77', 'Imagen'),
    ('group',  '78', 'Lab'),
    ('group',  '79', 'Lab'),
    ('group',  '80', 'Cardiologia'),
    ('group',  '81', 'Cardiologia'),
    ('group',  '82', 'Impreso'),
    ('group',  '83', 'ORG'),
    ('group',  '85', 'DIGITAL'),
    ('group',  '86', 'Sin asignar'),
    ('group',  '87', 'Sin asignar'),
    ('group',  '94', 'Lab'),
    ('group',  '98', 'Digital'),
    ('group',  '99', 'Sin asignar'),
    ('group',  '101', 'Sin asignar')
ON CONFLICT (kind, external_id) DO UPDATE
    SET name = EXCLUDED.name
  WHERE facturapp_classifications.name IS DISTINCT FROM EXCLUDED.name;

-- ---------------------------------------------------------------------
-- 6. Permiso
-- ---------------------------------------------------------------------
INSERT INTO public.permissions (name, description, code, module, submenu, permission_type)
VALUES ('Administrar Catálogo del Laboratorio',
        'Familias, productos, especificaciones, convenios y artículos de facturación de Imagen Lab',
        'LAB_CATALOG_MANAGE', 'imagen_lab', 'lab-catalog', 'write')
ON CONFLICT (code) DO NOTHING;

-- Por nombre de rol (un rol que no existe en el cliente no recibe nada)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p ON p.code = 'LAB_CATALOG_MANAGE'
 WHERE lower(trim(r.name)) IN ('administrador', 'gerente')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '194_20261210_lab-product-catalog.sql',
    'v1',
    'Imagen Lab: catálogo de productos (familias, productos, especificaciones y opciones, matriz producto × especificación, convenios, producto → artículo de FacturApp con condiciones), lab_condition_matches/lab_resolve_articles/lab_catalog_tree, facturapp_classifications, permiso LAB_CATALOG_MANAGE'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- Rollback manual (sólo si todavía no hay solicitudes que usen el catálogo):
--   DELETE FROM public.role_permissions
--    WHERE permission_id = (SELECT id FROM public.permissions WHERE code = 'LAB_CATALOG_MANAGE');
--   DELETE FROM public.permissions WHERE code = 'LAB_CATALOG_MANAGE';
--   DROP FUNCTION IF EXISTS public.lab_catalog_tree(boolean);
--   DROP FUNCTION IF EXISTS public.lab_resolve_articles(integer, jsonb);
--   DROP TABLE IF EXISTS public.lab_product_articles, public.lab_agreements,
--       public.lab_product_attributes, public.lab_attribute_options,
--       public.lab_attributes, public.lab_products, public.lab_product_families,
--       public.facturapp_classifications;
--   DROP FUNCTION IF EXISTS public.lab_condition_matches(jsonb, jsonb),
--       public.lab_condition_ref_error(jsonb), public.lab_product_articles_check(),
--       public.lab_product_attributes_check(), public.lab_attribute_options_check(),
--       public.lab_attribute_options_delete_check(), public.lab_attributes_type_check(),
--       public.lab_code_immutable(), public.lab_file_requirements_valid(jsonb),
--       public.lab_option_rules_valid(jsonb), public.lab_condition_weight(jsonb),
--       public.lab_condition_leaves(jsonb), public.lab_condition_is_valid(jsonb),
--       public.lab_code_is_valid(text);
-- =====================================================================
