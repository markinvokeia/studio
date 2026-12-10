-- =====================================================================
-- Imagen Lab — Solicitudes de pedido (NP)
--
--   Requiere 194 (catálogo). Diseño: docs/imagenlab-solicitud-pedido-diseno.md §5-6.
--
--   1. Tablas:
--        · lab_requests               la NP: odontólogo, paciente, sede, canal,
--                                     convenio, fecha requerida, estado
--        · lab_request_items          un trabajo (producto + especificaciones)
--        · lab_request_item_articles  artículos de FacturApp de cada trabajo
--        · lab_request_events         historial
--        · users.customer_segment     segmento del odontólogo (solo lectura en la NP)
--
--      SEDE y CANAL son dos datos distintos. "Laboratorio" no es una fila de
--      sedes (aparecería en la agenda y en el portal): received_at_lab = true
--      significa que lo recibe el laboratorio, y sede_id queda en NULL.
--
--      Adjuntos: tabla attachments con source_name 'lab_request' (source_id =
--      id de la NP) o 'lab_request_item' (source_id = id del trabajo).
--
--   2. Funciones para n8n. Las que escriben devuelven siempre
--        {"ok": true, "id": …, "request": <detalle>}  o
--        {"ok": false, "error_code": "LAB_REQUEST_…", "params": {…}}
--      y si devuelven error no guardan nada.
--        · lab_request_save(data, actor)                       alta y edición
--        · lab_request_change_status(id, estado, motivo, nota, actor)
--        · lab_request_detail(id)
--        · lab_request_search(filtros)
--        · lab_request_missing(id)          qué falta para validar
--
--      La NP se guarda incompleta, pero NUNCA con una opción incompatible
--      con el producto. Para validarla no puede faltar nada.
--
--   3. Permisos LAB_REQUESTS_*.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Tablas
-- ---------------------------------------------------------------------
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS customer_segment varchar(20);
ALTER TABLE public.users DROP CONSTRAINT IF EXISTS chk_users_customer_segment;
ALTER TABLE public.users ADD CONSTRAINT chk_users_customer_segment
    CHECK (customer_segment IN ('vip', 'preferred_high', 'preferred', 'active', 'occasional'));
COMMENT ON COLUMN public.users.customer_segment IS
    'Imagen Lab: segmento comercial del odontólogo. Se muestra en la solicitud de pedido. NULL = sin segmento.';

-- Piezas FDI: permanentes 11-48, temporales 51-85
CREATE OR REPLACE FUNCTION public.lab_teeth_valid(p_teeth smallint[])
RETURNS boolean
LANGUAGE sql IMMUTABLE
AS $$
    SELECT NOT EXISTS (
        SELECT 1 FROM unnest(p_teeth) AS t(n)
         WHERE n IS NULL
            OR NOT ((n / 10 BETWEEN 1 AND 4 AND n % 10 BETWEEN 1 AND 8)
                 OR (n / 10 BETWEEN 5 AND 8 AND n % 10 BETWEEN 1 AND 5)));
$$;

CREATE SEQUENCE IF NOT EXISTS public.lab_requests_number_seq;

CREATE TABLE IF NOT EXISTS public.lab_requests (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_number        varchar(20)  NOT NULL
                          DEFAULT ('NP-' || to_char(now(), 'YYYY') || '-' ||
                                   lpad(nextval('public.lab_requests_number_seq')::text, 6, '0')),
    doctor_id             uuid         NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    patient_id            uuid         REFERENCES public.users(id) ON DELETE RESTRICT,
    patient_name          varchar(255),
    patient_document      varchar(50),
    received_at_lab       boolean      NOT NULL DEFAULT false,
    sede_id               integer      REFERENCES public.sedes(id) ON DELETE RESTRICT,
    channel               varchar(20),
    study_order_id        uuid         REFERENCES public.study_orders(id) ON DELETE SET NULL,
    agreement_id          integer      REFERENCES public.lab_agreements(id) ON DELETE RESTRICT,
    required_date         date,
    status                varchar(20)  NOT NULL DEFAULT 'received',
    clarification_reason  varchar(30),
    clarification_note    text,
    clarification_since   timestamptz,
    internal_notes        text,
    external_links        jsonb        NOT NULL DEFAULT '[]'::jsonb,
    received_at           timestamptz  NOT NULL DEFAULT now(),
    validated_at          timestamptz,
    validated_by          uuid         REFERENCES public.users(id) ON DELETE SET NULL,
    cancelled_at          timestamptz,
    cancelled_by          uuid         REFERENCES public.users(id) ON DELETE SET NULL,
    cancellation_reason   text,
    version               integer      NOT NULL DEFAULT 1,
    created_at            timestamptz  NOT NULL DEFAULT now(),
    updated_at            timestamptz  NOT NULL DEFAULT now(),
    created_by            uuid         REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by            uuid         REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT lab_requests_number_key UNIQUE (request_number),
    CONSTRAINT chk_lab_requests_status CHECK (status IN ('received', 'clarification', 'validated', 'cancelled')),
    CONSTRAINT chk_lab_requests_channel CHECK (channel IN ('whatsapp', 'phone', 'email', 'in_person', 'ci_referral')),
    CONSTRAINT chk_lab_requests_sede CHECK (NOT (received_at_lab AND sede_id IS NOT NULL)),
    CONSTRAINT chk_lab_requests_clarification CHECK (
        clarification_reason IN ('missing_scan', 'missing_indications', 'missing_data', 'missing_payer', 'other')),
    CONSTRAINT chk_lab_requests_clarification_set CHECK (
        status <> 'clarification' OR (clarification_reason IS NOT NULL AND clarification_since IS NOT NULL)),
    CONSTRAINT chk_lab_requests_links CHECK (jsonb_typeof(external_links) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_lab_requests_status   ON public.lab_requests (status, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_lab_requests_received ON public.lab_requests (received_at DESC);
CREATE INDEX IF NOT EXISTS idx_lab_requests_doctor   ON public.lab_requests (doctor_id);
CREATE INDEX IF NOT EXISTS idx_lab_requests_patient  ON public.lab_requests (patient_id);
-- Una derivación de Clínica Imagen genera una única NP vigente (L01.2)
CREATE UNIQUE INDEX IF NOT EXISTS uq_lab_requests_study_order
    ON public.lab_requests (study_order_id) WHERE study_order_id IS NOT NULL AND status <> 'cancelled';

COMMENT ON TABLE public.lab_requests IS
    'Imagen Lab: solicitud de pedido (NP). Se escribe con lab_request_save / lab_request_change_status.';
COMMENT ON COLUMN public.lab_requests.received_at_lab IS
    'true = la recibe el laboratorio (sede_id NULL). false = la recibe la sede sede_id.';
COMMENT ON COLUMN public.lab_requests.channel IS
    'Por dónde llegó: whatsapp, phone, email, in_person o ci_referral (formulario de derivación de Clínica Imagen). Distinto de la sede.';
COMMENT ON COLUMN public.lab_requests.required_date IS
    'Fecha que pidió el odontólogo. NULL = plazo estándar de cada producto.';
COMMENT ON COLUMN public.lab_requests.version IS
    'Sube en cada guardado. Si el cliente manda una versión vieja, lab_request_save responde LAB_REQUEST_CONFLICT.';

CREATE TABLE IF NOT EXISTS public.lab_request_items (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id           uuid         NOT NULL REFERENCES public.lab_requests(id) ON DELETE CASCADE,
    product_id           integer      NOT NULL REFERENCES public.lab_products(id) ON DELETE RESTRICT,
    product_name         varchar(160) NOT NULL,
    specifications       jsonb        NOT NULL DEFAULT '{}'::jsonb,
    specifications_text  text,
    origin               varchar(10)  NOT NULL DEFAULT 'new',
    quantity             smallint     NOT NULL DEFAULT 1,
    teeth                smallint[]   NOT NULL DEFAULT '{}',
    indications          text,
    due_date             date,
    due_date_manual      boolean      NOT NULL DEFAULT false,
    articles_manual      boolean      NOT NULL DEFAULT false,
    sort_order           smallint     NOT NULL DEFAULT 0,
    created_at           timestamptz  NOT NULL DEFAULT now(),
    updated_at           timestamptz  NOT NULL DEFAULT now(),
    created_by           uuid         REFERENCES public.users(id) ON DELETE SET NULL,
    updated_by           uuid         REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT chk_lab_request_items_origin CHECK (origin IN ('new', 'repeat', 'reprint')),
    CONSTRAINT chk_lab_request_items_quantity CHECK (quantity BETWEEN 1 AND 500),
    CONSTRAINT chk_lab_request_items_specs CHECK (jsonb_typeof(specifications) = 'object'),
    CONSTRAINT chk_lab_request_items_teeth CHECK (public.lab_teeth_valid(teeth))
);

CREATE INDEX IF NOT EXISTS idx_lab_request_items_request ON public.lab_request_items (request_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_lab_request_items_product ON public.lab_request_items (product_id);

COMMENT ON COLUMN public.lab_request_items.due_date IS
    'Entrega: fecha requerida de la NP o recepción + plazo estándar del producto. due_date_manual = la fijó el operador.';
COMMENT ON COLUMN public.lab_request_items.articles_manual IS
    'true = el operador corrigió los artículos propuestos: no se recalculan al guardar.';

CREATE TABLE IF NOT EXISTS public.lab_request_item_articles (
    id            serial PRIMARY KEY,
    item_id       uuid          NOT NULL REFERENCES public.lab_request_items(id) ON DELETE CASCADE,
    service_id    integer       NOT NULL REFERENCES public.service_catalog(id) ON DELETE RESTRICT,
    service_name  varchar(255)  NOT NULL,
    role          varchar(10)   NOT NULL,
    quantity      numeric(10,3) NOT NULL DEFAULT 1,
    created_at    timestamptz   NOT NULL DEFAULT now(),
    CONSTRAINT lab_request_item_articles_key UNIQUE (item_id, service_id),
    CONSTRAINT chk_lab_request_item_articles_role CHECK (role IN ('main', 'extra')),
    CONSTRAINT chk_lab_request_item_articles_quantity CHECK (quantity > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_lab_request_item_articles_main
    ON public.lab_request_item_articles (item_id) WHERE role = 'main';
COMMENT ON TABLE public.lab_request_item_articles IS
    'Imagen Lab: con qué artículos de FacturApp se factura cada trabajo. Sin precio: sale del artículo al facturar.';

CREATE TABLE IF NOT EXISTS public.lab_request_events (
    id          bigserial PRIMARY KEY,
    request_id  uuid        NOT NULL REFERENCES public.lab_requests(id) ON DELETE CASCADE,
    event_type  varchar(30) NOT NULL,
    actor_id    uuid        REFERENCES public.users(id) ON DELETE SET NULL,
    metadata    jsonb       NOT NULL DEFAULT '{}'::jsonb,
    created_at  timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_lab_request_events_type CHECK (event_type IN (
        'created', 'updated', 'item_added', 'item_updated', 'item_removed',
        'clarification_requested', 'clarification_resolved', 'validated', 'reopened', 'cancelled',
        'attachment_added', 'attachment_removed'))
);
CREATE INDEX IF NOT EXISTS idx_lab_request_events_request ON public.lab_request_events (request_id, id);

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['lab_requests', 'lab_request_items'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON public.%I', t);
        EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.%I
                        FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column()', t);
        IF to_regproc('public.log_changes_function') IS NOT NULL THEN
            EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_generic ON public.%I', t);
            EXECUTE format('CREATE TRIGGER trg_audit_generic AFTER INSERT OR UPDATE OR DELETE ON public.%I
                            FOR EACH ROW EXECUTE FUNCTION public.log_changes_function(''id'')', t);
        END IF;
    END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 2. Reglas de una línea (línea = la misma forma que usan las condiciones
--    de la 194: {specifications, origin, agreement, teeth_count, quantity})
-- ---------------------------------------------------------------------

-- Especificaciones sin valores vacíos ni las que no corresponde pedir
-- (visible_when). Se repite porque quitar una puede ocultar otra.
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
               SELECT 1 FROM public.lab_product_attributes pa
                 JOIN public.lab_attributes a ON a.id = pa.attribute_id
                WHERE pa.product_id = p_product_id AND a.code = e.key
                  AND NOT public.lab_condition_matches(
                          pa.visible_when, p_line || jsonb_build_object('specifications', v_specs)));
        EXIT WHEN v_next = v_specs;
        v_specs := v_next;
    END LOOP;
    RETURN v_specs;
END;
$$;

-- Problemas de las especificaciones: [{"type": "missing|invalid|unknown",
-- "attr": código, "label": nombre}]. "missing" permite guardar; el resto no.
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
          FROM public.lab_product_attributes pa
          JOIN public.lab_attributes a ON a.id = pa.attribute_id
         WHERE pa.product_id = p_product_id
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

-- "Maxilar: Superior · Grosor: 1,5 mm · Corte: Festoneado"
CREATE OR REPLACE FUNCTION public.lab_specs_text(p_product_id integer, p_specs jsonb)
RETURNS text
LANGUAGE sql STABLE
AS $$
    SELECT string_agg(a.label || ': ' || v.txt, ' · ' ORDER BY pa.sort_order, pa.id)
      FROM public.lab_product_attributes pa
      JOIN public.lab_attributes a ON a.id = pa.attribute_id
     CROSS JOIN LATERAL (
           SELECT CASE
               WHEN a.input_type IN ('select', 'multiselect') THEN (
                   SELECT string_agg(COALESCE(o.label, e.code), ', ' ORDER BY o.sort_order)
                     FROM jsonb_array_elements_text(
                              CASE jsonb_typeof(p_specs -> a.code) WHEN 'array' THEN p_specs -> a.code
                                   ELSE jsonb_build_array(p_specs -> a.code) END) AS e(code)
                     LEFT JOIN public.lab_attribute_options o
                       ON o.attribute_id = a.id AND o.code = e.code)
               WHEN a.input_type = 'date'   THEN to_char((p_specs ->> a.code)::date, 'DD/MM/YYYY')
               WHEN a.input_type = 'number' THEN replace(p_specs ->> a.code, '.', ',') || COALESCE(' ' || a.unit, '')
               ELSE p_specs ->> a.code
           END AS txt) v
     WHERE pa.product_id = p_product_id
       AND p_specs ? a.code;
$$;

-- Recepción + plazo estándar. Horas hábiles = días de lunes a viernes (sin
-- feriados: la fecha se puede corregir en la línea). NULL = sin plazo.
CREATE OR REPLACE FUNCTION public.lab_due_date(p_received timestamptz, p_hours integer, p_business boolean)
RETURNS date
LANGUAGE plpgsql STABLE
AS $$
DECLARE
    v_date date := (p_received AT TIME ZONE 'America/Montevideo')::date;
    v_left integer := ceil(p_hours / 24.0);
BEGIN
    IF p_hours IS NULL THEN
        RETURN NULL;
    END IF;
    IF NOT p_business THEN
        RETURN v_date + v_left;
    END IF;
    WHILE v_left > 0 LOOP
        v_date := v_date + 1;
        IF extract(isodow FROM v_date) < 6 THEN
            v_left := v_left - 1;
        END IF;
    END LOOP;
    RETURN v_date;
END;
$$;

-- Línea guardada, en la forma que usan las condiciones
CREATE OR REPLACE FUNCTION public.lab_request_item_line(p_item_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    SELECT jsonb_build_object(
               'specifications', i.specifications, 'origin', i.origin, 'agreement', g.code,
               'teeth_count', cardinality(i.teeth), 'quantity', i.quantity)
      FROM public.lab_request_items i
      JOIN public.lab_requests r ON r.id = i.request_id
      LEFT JOIN public.lab_agreements g ON g.id = r.agreement_id
     WHERE i.id = p_item_id;
$$;

-- Tipo de archivo de un adjunto, para file_requirements
CREATE OR REPLACE FUNCTION public.lab_file_kind(p_name text, p_mime text)
RETURNS text
LANGUAGE sql IMMUTABLE
AS $$
    SELECT CASE
        WHEN lower(p_name) ~ '\.(stl|ply|obj)$'                          THEN 'stl'
        WHEN lower(p_name) ~ '\.(dcm|dicom|zip|rar|7z)$'                 THEN 'dicom'
        WHEN lower(p_name) ~ '\.pdf$' OR p_mime = 'application/pdf'      THEN 'pdf'
        WHEN lower(p_name) ~ '\.(jpe?g|png|webp|heic)$' OR p_mime LIKE 'image/%' THEN 'photo'
    END;
$$;

-- ---------------------------------------------------------------------
-- 3. Qué falta para validar una NP
--    [{"code": "doctor|patient|patient_document|sede|channel|items|
--               specification|teeth|file|indications",
--      "item_id"?, "product"?, "attr"?, "label"?, "kind"?}]
--    Un link externo (Imagen Cloud) de la NP o de la línea vale como
--    escaneo o tomografía. Un adjunto de la NP vale para todas sus líneas.
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 4. Detalle
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 5. Búsqueda (bandeja)
--    p: {"status": [..], "channel": [..], "sede_id": [..], "received_at_lab": bool,
--        "doctor_id", "from", "to" (días de recepción), "search",
--        "sort": "received_desc|received_asc|due_asc", "page": 1, "limit": 25}
--    sede_id y received_at_lab se suman (laboratorio O esas sedes).
-- ---------------------------------------------------------------------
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
        SELECT r.*, d.name AS doctor_name, d.customer_segment,
               COALESCE(pt.name, r.patient_name) AS patient_display,
               COALESCE(NULLIF(trim(pt.identity_document), ''), r.patient_document) AS document_display,
               CASE WHEN r.received_at_lab THEN 'Laboratorio' ELSE s.name END AS sede_name
          FROM public.lab_requests r
          JOIN public.users d ON d.id = r.doctor_id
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
                OR strpos(lower(unaccent(d.name)), a.q) > 0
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

CREATE INDEX IF NOT EXISTS idx_attachments_source ON public.attachments (source_name, source_id);

-- ---------------------------------------------------------------------
-- 6. Alta y edición
--    data: {"id"?, "version"?, cabecera…, "items"?: [{"id"?, "product_id",
--           "specifications", "origin", "quantity", "teeth", "indications",
--           "due_date"?, "articles"?: [{"service_id","role","quantity"}]}]}
--
--    · Cabecera: sólo se tocan las claves que vienen.
--    · "id" que no existe = alta con ese id (reintentar un alta no duplica).
--    · "items" ausente = no se tocan las líneas; si viene, es la lista
--      completa (las que faltan se quitan y sus adjuntos pasan a la NP).
--    · "articles" ausente = propuesta automática (o se conserva la
--      corrección manual); lista = corrección manual; null = volver a la
--      propuesta. "due_date" funciona igual.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.lab_request_fail(p_code text, p_params jsonb DEFAULT '{}'::jsonb)
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION USING ERRCODE = 'LB001', MESSAGE = p_code, DETAIL = p_params::text;
END;
$$;

-- Artículos propuestos: el principal y los extras obligatorios o sugeridos
-- (uno por choice_group)
CREATE OR REPLACE FUNCTION public.lab_request_item_auto_articles(p_item_id uuid)
RETURNS void
LANGUAGE plpgsql
AS $$
DECLARE
    v_item public.lab_request_items%ROWTYPE;
    v_res  jsonb;
BEGIN
    SELECT * INTO v_item FROM public.lab_request_items WHERE id = p_item_id;
    v_res := public.lab_resolve_articles(v_item.product_id, public.lab_request_item_line(p_item_id));

    DELETE FROM public.lab_request_item_articles WHERE item_id = p_item_id;
    INSERT INTO public.lab_request_item_articles (item_id, service_id, service_name, role, quantity)
    SELECT p_item_id, (a ->> 'service_id')::integer, a ->> 'name', x.role,
           (a ->> 'default_quantity')::numeric * v_item.quantity
      FROM (
          SELECT 'main' AS role, v_res -> 'main' AS a WHERE jsonb_typeof(v_res -> 'main') = 'object'
          UNION ALL
          (SELECT DISTINCT ON (COALESCE(e ->> 'choice_group', e ->> 'rule_id')) 'extra', e
             FROM jsonb_array_elements(v_res -> 'extras') e
            WHERE e ->> 'extra_mode' IN ('required', 'suggested')
            ORDER BY COALESCE(e ->> 'choice_group', e ->> 'rule_id'),
                     (e ->> 'extra_mode' = 'required') DESC, (e ->> 'priority')::integer DESC)
      ) x
    ON CONFLICT (item_id, service_id) DO NOTHING;
END;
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
    v_resched   boolean;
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
                        articles_manual, sort_order, created_by, updated_by)
                VALUES (v_iid, v_new.id, v_inew.product_id, v_inew.product_name, v_inew.specifications,
                        v_inew.specifications_text, v_inew.origin, v_inew.quantity, v_inew.teeth, v_inew.indications,
                        v_inew.due_date, v_inew.due_date_manual, v_inew.articles_manual, v_idx, p_actor, p_actor);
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
                       sort_order = v_idx, updated_by = p_actor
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
-- 7. Estados
--    received → clarification (motivo obligatorio) | validated | cancelled
--    clarification → received | validated | cancelled
--    validated → received (reabrir para corregir)
-- ---------------------------------------------------------------------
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
    IF p_status = 'cancelled' AND COALESCE(trim(p_note), '') = '' THEN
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

    INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
    VALUES (p_id,
            CASE p_status
                WHEN 'clarification' THEN 'clarification_requested'
                WHEN 'validated'     THEN 'validated'
                WHEN 'cancelled'     THEN 'cancelled'
                ELSE CASE v_req.status WHEN 'validated' THEN 'reopened' ELSE 'clarification_resolved' END
            END,
            p_actor,
            jsonb_strip_nulls(jsonb_build_object('from', v_req.status, 'reason', NULLIF(p_reason, ''),
                                                 'note', NULLIF(trim(p_note), ''))));

    RETURN jsonb_build_object('ok', true, 'id', p_id, 'request', public.lab_request_detail(p_id));
END;
$$;

-- ---------------------------------------------------------------------
-- 8. Permisos
-- ---------------------------------------------------------------------
INSERT INTO public.permissions (name, description, code, module, submenu, permission_type)
VALUES
    ('Ver Solicitudes del Laboratorio', 'Ver la bandeja y el detalle de las solicitudes de pedido de Imagen Lab',
     'LAB_REQUESTS_VIEW_MENU', 'imagen_lab', 'lab-requests', 'view'),
    ('Crear Solicitud del Laboratorio', 'Cargar una solicitud de pedido',
     'LAB_REQUESTS_CREATE', 'imagen_lab', 'lab-requests', 'write'),
    ('Editar Solicitud del Laboratorio', 'Editar una solicitud, sus adjuntos y pedir una aclaración',
     'LAB_REQUESTS_UPDATE', 'imagen_lab', 'lab-requests', 'write'),
    ('Validar Solicitud del Laboratorio', 'Validar una solicitud completa y reabrirla',
     'LAB_REQUESTS_VALIDATE', 'imagen_lab', 'lab-requests', 'write'),
    ('Cancelar Solicitud del Laboratorio', 'Cancelar una solicitud, con motivo',
     'LAB_REQUESTS_CANCEL', 'imagen_lab', 'lab-requests', 'write')
ON CONFLICT (code) DO NOTHING;

-- Sólo administración por ahora: no hay un rol de Ventas del laboratorio y
-- recepcionista es personal de las sedes de la clínica.
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p ON p.code LIKE 'LAB\_REQUESTS\_%'
 WHERE lower(trim(r.name)) IN ('administrador', 'gerente')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '196_20261210_lab-requests.sql',
    'v1',
    'Imagen Lab: solicitudes de pedido (NP): lab_requests, lab_request_items, artículos e historial; lab_request_save/change_status/detail/search/missing; users.customer_segment; permisos LAB_REQUESTS_*'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
