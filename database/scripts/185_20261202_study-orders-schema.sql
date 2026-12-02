-- =====================================================================
-- Órdenes de estudio (1/3) — esquema
--
--   Tablas, columnas, claves, índices y triggers de fecha/auditoría del
--   módulo, ya en su forma final. Compacta las migraciones sueltas del módulo
--   (071–183 de esta rama) para instalarlo de una vez sobre una base al día con
--   main. Se corren estas tres, en orden:
--
--     185_..._study-orders-schema.sql   (este)
--     186_..._study-orders-states.sql   nueve estados, matriz, sync y vista del tablero
--     187_..._study-orders-access.sql   roles, permisos, notificaciones y configuración
--
--   Qué NO incluye, a propósito:
--     · 073 (carga del catálogo de la orden): se corre aparte y sólo si la
--       clínica no tiene su catálogo. Clínica Imagen ya lo tiene curado
--       (servicios borrados y renombrados) y recargarlo recrearía lo borrado.
--       Las opciones de la sección 11 se atan sólo a los servicios que existen.
--     · La antigua corrección de zona horaria: recreaba la vista del tablero
--       con los estados viejos — es lo que hacía "desaparecer" las órdenes al
--       cambiar de estado.
--     · La reescritura entera de get_users_filtered: pisaba la versión actual
--       de la función. La 187 le agrega sólo la rama OPERADOR.
--     · Backfills y conversiones de datos: la base no tiene órdenes.
--     · 132 (chatter): la función está apagada en el frontend y no está en DEV.
--       Si se enciende, correrla después de estas tres.
--
--   Fechas automáticas en hora de pared de la clínica (America/Montevideo),
--   como dejó la 180: las columnas son timestamp sin zona.
--
-- Requiere: users, sedes, service_catalog, appointments, whatsapp_inbound_buffer,
--           whatsapp_conversation_messages, update_updated_at_column(),
--           stamp_actor_columns() y log_changes_function() (084).
--
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- =====================================================================

BEGIN;

-- -----------------------------------------------------------------------
-- 1. Orden de estudio
-- -----------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.study_orders_number_seq;

CREATE TABLE IF NOT EXISTS public.study_orders (
    id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number          varchar(20)  NOT NULL
                          DEFAULT ('OE-' || to_char(now(), 'YYYY') || '-' ||
                                   lpad(nextval('public.study_orders_number_seq')::text, 6, '0')),
    doctor_id             uuid,
    patient_id            uuid,
    patient_name          varchar(255) NOT NULL,
    patient_document      varchar(50),
    patient_email         varchar(255),
    patient_phone         varchar(50),
    status                varchar(20)  NOT NULL DEFAULT 'draft',
    regions               jsonb        NOT NULL DEFAULT '{}'::jsonb,
    section_modifiers     jsonb        NOT NULL DEFAULT '{}'::jsonb,
    texts                 jsonb        NOT NULL DEFAULT '{}'::jsonb,
    delivery_methods      jsonb        NOT NULL DEFAULT '[]'::jsonb,
    clinical_notes        text,
    preferred_sede_id     integer,
    submitted_at          timestamp without time zone,
    acknowledged_at       timestamp without time zone,
    acknowledged_by       uuid,
    completed_at          timestamp without time zone,
    cancelled_at          timestamp without time zone,
    cancellation_reason   text,
    created_by            uuid,
    created_at            timestamp without time zone NOT NULL DEFAULT (now() AT TIME ZONE 'America/Montevideo'),
    updated_at            timestamp without time zone NOT NULL DEFAULT (now() AT TIME ZONE 'America/Montevideo'),
    source                varchar(20)  NOT NULL DEFAULT 'portal',
    referring_doctor_name varchar(255),
    source_intake_id      uuid,
    review_items          jsonb        NOT NULL DEFAULT '[]'::jsonb,
    assigned_to           uuid,
    assigned_at           timestamp without time zone,
    assigned_by           uuid,
    delivered_at          timestamp without time zone,
    delivered_by          uuid,
    CONSTRAINT study_orders_order_number_key UNIQUE (order_number),
    CONSTRAINT study_orders_status_check
        CHECK (status IN ('draft', 'confirmed', 'pending_scheduling', 'scheduled', 'patient_present',
                          'in_execution', 'completed', 'delivered', 'cancelled')),
    CONSTRAINT study_orders_source_check CHECK (source IN ('portal', 'whatsapp')),
    CONSTRAINT study_orders_review_items_array_check CHECK (jsonb_typeof(review_items) = 'array')
);

COMMENT ON TABLE  public.study_orders IS
    'Orden de estudio que un odontólogo derivador envía a la clínica. Reemplaza el formulario web suelto de clinicaimagen.uy/ordenes.';
COMMENT ON COLUMN public.study_orders.doctor_id IS
    'Odontólogo derivador (users.id), OPCIONAL. Cuando existe es el mismo valor que va a appointments.assignee_id de las citas que genere. Nulo en las órdenes del agente de WhatsApp: el nombre del papel queda en referring_doctor_name.';
COMMENT ON COLUMN public.study_orders.patient_name IS
    'Nombre tal como lo escribió el derivador. Se conserva denormalizado para que la orden impresa sobreviva a cambios en la ficha del paciente.';
COMMENT ON COLUMN public.study_orders.status IS
    'Estado de la orden (9 valores, ver study_order_transition_allowed). Desde "scheduled" hasta "completed" lo mueven las citas vía study_order_sync(); el resto, una persona.';
COMMENT ON COLUMN public.study_orders.regions IS
    'Piezas dentarias por sección: {"RX-INTRA":["16","17"],"CONEBEAM":["36"]}.';
COMMENT ON COLUMN public.study_orders.section_modifiers IS
    'Modificadores de alcance sección: {"CONEBEAM":{"indicacion_clinica":["est-tipo-implante"]}}. Los códigos se validan contra study_order_options.';
COMMENT ON COLUMN public.study_orders.texts IS
    'Campos de texto libre del formulario, indexados por code de study_order_options.';
COMMENT ON COLUMN public.study_orders.preferred_sede_id IS
    'Sede de la orden. Opcional en el borrador; al agendar la completa study_order_sync() con la sede de la cita.';
COMMENT ON COLUMN public.study_orders.submitted_at IS
    'Cuándo se confirmó la orden (salió de borrador).';
COMMENT ON COLUMN public.study_orders.source IS
    'Canal por el que entró la orden: portal (la crea un usuario en Invoke) o whatsapp (la crea el agente a partir de una foto o PDF).';
COMMENT ON COLUMN public.study_orders.referring_doctor_name IS
    'Nombre del doctor tal como figura en la orden en papel. Sólo referencia: NO está vinculado a ningún usuario.';
COMMENT ON COLUMN public.study_orders.source_intake_id IS
    'whatsapp_order_intakes de donde salió la orden (fotos originales, extracción y validación). Nulo para las órdenes cargadas a mano.';
COMMENT ON COLUMN public.study_orders.review_items IS
    'Puntos a revisar que dejó el asistente al leer la orden: [{id, kind, field, detail, resolved_at, resolved_by}].';
COMMENT ON COLUMN public.study_orders.assigned_to IS
    'Responsable de la clínica que revisa y lleva adelante la orden (users.id).';
COMMENT ON COLUMN public.study_orders.delivered_at IS
    'Cuándo se marcó como entregada (hora de Montevideo).';
COMMENT ON COLUMN public.study_orders.delivered_by IS
    'Quién la marcó como entregada (users.id).';

-- -----------------------------------------------------------------------
-- 2. Líneas de la orden
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_order_items (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    study_order_id      uuid         NOT NULL,
    service_id          integer      NOT NULL,
    service_name        varchar(255) NOT NULL,
    section_code        varchar(30)  NOT NULL,
    sort_order          smallint     NOT NULL DEFAULT 0,
    quantity            smallint     NOT NULL DEFAULT 1,
    modifiers           jsonb        NOT NULL DEFAULT '{}'::jsonb,
    notes               text,
    is_cancelled        boolean      NOT NULL DEFAULT false,
    cancellation_reason text,
    created_at          timestamp without time zone NOT NULL DEFAULT (now() AT TIME ZONE 'America/Montevideo'),
    updated_at          timestamp without time zone NOT NULL DEFAULT (now() AT TIME ZONE 'America/Montevideo'),
    CONSTRAINT study_order_items_order_service_key UNIQUE (study_order_id, service_id),
    CONSTRAINT study_order_items_quantity_check CHECK (quantity > 0)
);

COMMENT ON TABLE  public.study_order_items IS
    'Un servicio pedido dentro de una orden. Apunta a service_catalog, el mismo catálogo que usan la agenda y la facturación.';
COMMENT ON COLUMN public.study_order_items.service_name IS
    'Nombre del servicio al momento del pedido. Denormalizado a propósito: si se renombra el servicio, la orden impresa sigue diciendo lo que el doctor pidió.';
COMMENT ON CONSTRAINT study_order_items_order_service_key ON public.study_order_items IS
    'Un servicio aparece una sola vez por orden: hace unívoco el cruce línea<->cita vía appointment_service_catalog.';

-- -----------------------------------------------------------------------
-- 3. Opciones del formulario (modificadores, textos, entrega, odontogramas)
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_order_options (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    option_kind   varchar(20)  NOT NULL,
    code          varchar(60)  NOT NULL,
    label         varchar(160) NOT NULL,
    section_code  varchar(30),
    service_id    integer,
    group_code    varchar(40),
    input_type    varchar(20)  NOT NULL DEFAULT 'checkbox',
    sort_order    smallint     NOT NULL DEFAULT 0,
    is_active     boolean      NOT NULL DEFAULT true,
    external_id   varchar(120),
    created_at    timestamp without time zone NOT NULL DEFAULT (now() AT TIME ZONE 'America/Montevideo'),
    updated_at    timestamp without time zone NOT NULL DEFAULT (now() AT TIME ZONE 'America/Montevideo'),
    CONSTRAINT study_order_options_external_id_key UNIQUE (external_id),
    CONSTRAINT study_order_options_kind_check
        CHECK (option_kind IN ('modifier', 'text', 'region_group', 'delivery')),
    CONSTRAINT study_order_options_input_check
        CHECK (input_type IN ('checkbox', 'radio', 'text', 'textarea', 'date'))
);

COMMENT ON TABLE  public.study_order_options IS
    'Vocabulario del formulario de orden: modificadores, campos de texto, odontogramas y medios de entrega.';
COMMENT ON COLUMN public.study_order_options.external_id IS
    'Clave de idempotencia del seed: ci-orden:opt:<code>.';

-- -----------------------------------------------------------------------
-- 4. Links de auto-agendamiento del paciente
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_order_booking_tokens (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    study_order_id uuid        NOT NULL,
    token_hash     varchar(64) NOT NULL,
    expires_at     timestamp without time zone NOT NULL,
    max_uses       smallint    NOT NULL DEFAULT 1,
    used_count     smallint    NOT NULL DEFAULT 0,
    last_used_at   timestamp without time zone,
    revoked_at     timestamp without time zone,
    created_by     uuid,
    created_at     timestamp without time zone NOT NULL DEFAULT (now() AT TIME ZONE 'America/Montevideo'),
    CONSTRAINT study_order_booking_tokens_hash_key UNIQUE (token_hash),
    CONSTRAINT study_order_booking_tokens_uses_check CHECK (max_uses > 0)
);

COMMENT ON COLUMN public.study_order_booking_tokens.token_hash IS
    'sha256 del token en hexadecimal. El token en claro se devuelve UNA sola vez al generarlo y nunca se guarda.';

-- -----------------------------------------------------------------------
-- 5. Historial de la orden
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_order_events (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    study_order_id uuid        NOT NULL,
    event_type     varchar(40) NOT NULL,
    actor_id       uuid,
    actor_kind     varchar(20) NOT NULL DEFAULT 'user',
    appointment_id integer,
    metadata       jsonb       NOT NULL DEFAULT '{}'::jsonb,
    created_at     timestamp without time zone NOT NULL DEFAULT (now() AT TIME ZONE 'America/Montevideo'),
    CONSTRAINT study_order_events_type_check CHECK (event_type IN (
        'created', 'updated', 'submitted', 'acknowledged', 'scheduled', 'rescheduled',
        'appointment_updated', 'appointment_cancelled', 'session_saved', 'completed',
        'reopened', 'cancelled', 'link_created', 'patient_booked', 'review_updated',
        'assigned', 'unassigned', 'status_changed'
    )),
    CONSTRAINT study_order_events_actor_kind_check CHECK (actor_kind IN ('user', 'patient', 'system'))
);

COMMENT ON TABLE public.study_order_events IS
    'Historial de la orden: una fila por hecho, con quién y cuándo. status_changed lo escribe el trigger trg_study_order_status_log.';
COMMENT ON COLUMN public.study_order_events.actor_id IS
    'Usuario que provocó el evento. NULL con actor_kind patient (link público) o system.';

-- -----------------------------------------------------------------------
-- 6. Órdenes que entran por WhatsApp o por "Importar orden"
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.whatsapp_order_intakes (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    phone            text,
    sender_user_id   uuid,
    patient_id       uuid,
    status           varchar(30) NOT NULL DEFAULT 'extracting',
    handoff_reason   varchar(30),
    handoff_detail   text,
    media            jsonb       NOT NULL DEFAULT '[]'::jsonb,
    extraction       jsonb,
    validation       jsonb,
    extraction_meta  jsonb       NOT NULL DEFAULT '{}'::jsonb,
    study_order_id   uuid,
    chosen_sede_id   integer,
    slots_offered    jsonb,
    appointment_id   integer,
    booking_attempts smallint    NOT NULL DEFAULT 0,
    resolved_at      timestamptz,
    resolved_by      uuid,
    resolution_note  text,
    expires_at       timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now(),
    channel          varchar(20) NOT NULL DEFAULT 'whatsapp',
    created_by       uuid,
    sender_kind      varchar(20) NOT NULL DEFAULT 'patient',
    CONSTRAINT whatsapp_order_intakes_status_check
        CHECK (status IN ('extracting', 'needs_input', 'awaiting_confirmation',
                          'order_created', 'booked', 'handed_off', 'abandoned', 'failed')),
    CONSTRAINT whatsapp_order_intakes_handoff_reason_check
        CHECK (handoff_reason IS NULL OR handoff_reason IN
               ('service_not_found', 'unreadable', 'low_confidence', 'patient_mismatch',
                'booking_failed', 'user_request', 'system_error', 'order_changed',
                'missing_patient_data')),
    CONSTRAINT whatsapp_order_intakes_handoff_check
        CHECK ((status = 'handed_off') = (handoff_reason IS NOT NULL)),
    CONSTRAINT whatsapp_order_intakes_channel_check CHECK (channel IN ('whatsapp', 'import')),
    CONSTRAINT whatsapp_order_intakes_phone_check CHECK (channel <> 'whatsapp' OR phone IS NOT NULL),
    CONSTRAINT whatsapp_order_intakes_sender_kind_check CHECK (sender_kind IN ('patient', 'doctor')),
    CONSTRAINT whatsapp_order_intakes_doctor_sender_check
        CHECK (sender_kind <> 'doctor' OR sender_user_id IS NOT NULL)
);

COMMENT ON TABLE public.whatsapp_order_intakes IS
    'Una orden de estudio leída de una foto o PDF, de WhatsApp (channel whatsapp) o de "Importar orden" (channel import). Conserva los originales, la extracción cruda, la validación y el resultado. Las filas no se borran.';
COMMENT ON COLUMN public.whatsapp_order_intakes.media IS
    'Archivos recibidos: [{wamid, kind, mime, size, sha256, file_name, caption, received_at, attachment_id, status, reject_reason?}]. Los originales están en attachments (source_name = whatsapp_order_intake, source_id = id de este registro).';
COMMENT ON COLUMN public.whatsapp_order_intakes.extraction IS
    'Salida cruda del modelo de visión, sin modificar.';

DROP TRIGGER IF EXISTS set_updated_at ON public.whatsapp_order_intakes;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.whatsapp_order_intakes
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Adjuntos en las tablas de WhatsApp que ya existen.
ALTER TABLE public.whatsapp_inbound_buffer
    ADD COLUMN IF NOT EXISTS media_kind     text,
    ADD COLUMN IF NOT EXISTS media_id       text,
    ADD COLUMN IF NOT EXISTS media_url      text,
    ADD COLUMN IF NOT EXISTS media_mime     text,
    ADD COLUMN IF NOT EXISTS media_sha256   text,
    ADD COLUMN IF NOT EXISTS media_filename text,
    ADD COLUMN IF NOT EXISTS media_caption  text;
ALTER TABLE public.whatsapp_inbound_buffer
    DROP CONSTRAINT IF EXISTS whatsapp_inbound_buffer_media_kind_check;
ALTER TABLE public.whatsapp_inbound_buffer
    ADD CONSTRAINT whatsapp_inbound_buffer_media_kind_check
    CHECK (media_kind IS NULL OR media_kind IN ('image', 'document', 'audio', 'video', 'other'));

ALTER TABLE public.whatsapp_conversation_messages
    ADD COLUMN IF NOT EXISTS media_kind          text,
    ADD COLUMN IF NOT EXISTS media_attachment_id integer;

-- -----------------------------------------------------------------------
-- 7. Citas: de qué orden nacieron y qué técnico las ejecuta
-- -----------------------------------------------------------------------
ALTER TABLE public.appointments
    ADD COLUMN IF NOT EXISTS study_order_id uuid,
    ADD COLUMN IF NOT EXISTS technician_id  uuid;

COMMENT ON COLUMN public.appointments.study_order_id IS
    'Orden de estudio que originó la cita. Qué servicios cubre cada cita se deriva cruzando esta columna con appointment_service_catalog.';
COMMENT ON COLUMN public.appointments.technician_id IS
    'Técnico u operador que ejecuta la cita. NO confundir con assignee_id, que es el odontólogo derivador. Nulo mientras nadie la haya tomado.';

-- -----------------------------------------------------------------------
-- 8. Claves foráneas
-- -----------------------------------------------------------------------
DO $$
DECLARE fk record;
BEGIN
    FOR fk IN
        SELECT * FROM (VALUES
            ('study_orders',               'fk_study_orders_doctor',             'doctor_id',         'users (id)',                  'RESTRICT'),
            ('study_orders',               'fk_study_orders_patient',            'patient_id',        'users (id)',                  'SET NULL'),
            ('study_orders',               'fk_study_orders_sede',               'preferred_sede_id', 'sedes (id)',                  'SET NULL'),
            ('study_orders',               'fk_study_orders_source_intake',      'source_intake_id',  'whatsapp_order_intakes (id)', 'SET NULL'),
            ('study_orders',               'study_orders_assigned_to_fkey',      'assigned_to',       'users (id)',                  'SET NULL'),
            ('study_orders',               'study_orders_assigned_by_fkey',      'assigned_by',       'users (id)',                  'SET NULL'),
            ('study_orders',               'study_orders_delivered_by_fkey',     'delivered_by',      'users (id)',                  'SET NULL'),
            ('study_order_items',          'fk_study_order_items_order',         'study_order_id',    'study_orders (id)',           'CASCADE'),
            ('study_order_items',          'fk_study_order_items_service',       'service_id',        'service_catalog (id)',        'RESTRICT'),
            ('study_order_options',        'fk_study_order_options_service',     'service_id',        'service_catalog (id)',        'CASCADE'),
            ('study_order_booking_tokens', 'fk_study_order_tokens_order',        'study_order_id',    'study_orders (id)',           'CASCADE'),
            ('study_order_events',         'fk_study_order_events_order',        'study_order_id',    'study_orders (id)',           'CASCADE'),
            ('study_order_events',         'fk_study_order_events_actor',        'actor_id',          'users (id)',                  'SET NULL'),
            ('whatsapp_order_intakes',     'fk_whatsapp_order_intakes_sender',   'sender_user_id',    'users (id)',                  'SET NULL'),
            ('whatsapp_order_intakes',     'fk_whatsapp_order_intakes_patient',  'patient_id',        'users (id)',                  'SET NULL'),
            ('whatsapp_order_intakes',     'fk_whatsapp_order_intakes_resolver', 'resolved_by',       'users (id)',                  'SET NULL'),
            ('whatsapp_order_intakes',     'fk_whatsapp_order_intakes_order',    'study_order_id',    'study_orders (id)',           'SET NULL'),
            ('whatsapp_order_intakes',     'fk_whatsapp_order_intakes_sede',     'chosen_sede_id',    'sedes (id)',                  'SET NULL'),
            ('whatsapp_order_intakes',     'fk_whatsapp_order_intakes_created_by','created_by',       'users (id)',                  'SET NULL'),
            ('appointments',               'fk_appointments_study_order',        'study_order_id',    'study_orders (id)',           'SET NULL'),
            ('appointments',               'fk_appointments_technician',         'technician_id',     'users (id)',                  'SET NULL')
        ) AS t(tbl, name, col, ref, on_delete)
    LOOP
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = fk.name) THEN
            EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I) REFERENCES public.%s ON DELETE %s',
                           fk.tbl, fk.name, fk.col, fk.ref, fk.on_delete);
        END IF;
    END LOOP;
END $$;

-- -----------------------------------------------------------------------
-- 9. Índices
-- -----------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_study_orders_doctor
    ON public.study_orders (doctor_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_study_orders_board
    ON public.study_orders (status, submitted_at DESC) WHERE status <> 'draft';
CREATE INDEX IF NOT EXISTS idx_study_orders_pending_ack
    ON public.study_orders (submitted_at DESC) WHERE status = 'confirmed' AND acknowledged_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_study_orders_patient
    ON public.study_orders (patient_id) WHERE patient_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_study_orders_patient_name
    ON public.study_orders (lower(patient_name) varchar_pattern_ops);
CREATE INDEX IF NOT EXISTS idx_study_orders_assigned_to
    ON public.study_orders (assigned_to) WHERE assigned_to IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_study_order_items_order
    ON public.study_order_items (study_order_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_study_order_items_service
    ON public.study_order_items (service_id);
CREATE INDEX IF NOT EXISTS idx_study_order_options_lookup
    ON public.study_order_options (option_kind, section_code, service_id) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_study_order_tokens_order
    ON public.study_order_booking_tokens (study_order_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_study_order_events_order
    ON public.study_order_events (study_order_id, created_at);

CREATE UNIQUE INDEX IF NOT EXISTS uq_whatsapp_order_intakes_active_phone
    ON public.whatsapp_order_intakes (phone)
    WHERE status IN ('extracting', 'needs_input', 'awaiting_confirmation', 'order_created');
CREATE INDEX IF NOT EXISTS idx_whatsapp_order_intakes_handed_off
    ON public.whatsapp_order_intakes (created_at DESC) WHERE status = 'handed_off';
CREATE INDEX IF NOT EXISTS idx_whatsapp_order_intakes_pending_handoff
    ON public.whatsapp_order_intakes (created_at DESC) WHERE status = 'handed_off' AND resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_whatsapp_order_intakes_study_order
    ON public.whatsapp_order_intakes (study_order_id) WHERE study_order_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_appointments_study_order
    ON public.appointments (study_order_id) WHERE study_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_appointments_technician
    ON public.appointments (technician_id, start_datetime) WHERE technician_id IS NOT NULL;

-- Remitente de WhatsApp por teléfono, con o sin prefijo (+598).
CREATE OR REPLACE FUNCTION public.normalize_phone_uy(p text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
    SELECT CASE WHEN length(n) BETWEEN 10 AND 15 THEN '+' || n END
      FROM (
        SELECT CASE
                 WHEN d ~ '^0[0-9]{8}$'     THEN '598' || substr(d, 2)
                 WHEN d ~ '^[2-9][0-9]{7}$' THEN '598' || d
                 ELSE d
               END AS n
          FROM (SELECT regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') AS d) s
      ) t;
$$;

CREATE INDEX IF NOT EXISTS idx_users_phone_normalized
    ON public.users (public.normalize_phone_uy(phone_number));

-- -----------------------------------------------------------------------
-- 10. updated_at en hora de la clínica + auditoría (created_by/updated_by)
-- -----------------------------------------------------------------------
-- update_updated_at_column() usa now() a secas y guardaría UTC.
CREATE OR REPLACE FUNCTION public.set_study_order_updated_at()
RETURNS trigger AS $fn$
BEGIN
    NEW.updated_at := now() AT TIME ZONE 'America/Montevideo';
    RETURN NEW;
END;
$fn$ LANGUAGE plpgsql;

-- Lo mismo que hace la 084 con las tablas clínicas; en el repo de despliegue
-- (su 099) esas tablas se sacaron de la lista porque todavía no existían.
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['study_orders', 'study_order_items', 'study_order_options'] LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I', t, t);
        EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I
                        FOR EACH ROW EXECUTE FUNCTION public.set_study_order_updated_at()', t, t);

        EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.users(id) ON DELETE SET NULL', t);
        EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL', t);
        EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (created_by)', 'idx_' || t || '_created_by', t);
        EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (updated_by)', 'idx_' || t || '_updated_by', t);
        EXECUTE format('DROP TRIGGER IF EXISTS trg_stamp_actor ON public.%I', t);
        EXECUTE format('CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns()', t);
        EXECUTE format('DROP TRIGGER IF EXISTS trg_audit_generic ON public.%I', t);
        EXECUTE format('CREATE TRIGGER trg_audit_generic AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.log_changes_function(''id'')', t);
    END LOOP;
END $$;

-- -----------------------------------------------------------------------
-- 11. Opciones del formulario
-- -----------------------------------------------------------------------
-- Las que van atadas a un servicio se resuelven por service_catalog.external_id:
-- si el cliente no tiene ese servicio, la opción no se crea (y no hace falta).
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'telerradio-frontal-analisis', 'Con analisis', 'RX-EXTRA', sc.id, NULL, 'checkbox', 0, 'ci-orden:opt:telerradio-frontal-analisis'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:telerradio-frontal'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'frankfort', 'Plano de Frankfort', 'RX-EXTRA', sc.id, 'tecnica', 'checkbox', 1, 'ci-orden:opt:frankfort'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:telerradio-perfil'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'horizontal-verdadero', 'Horizontal verdadero', 'RX-EXTRA', sc.id, 'tecnica', 'checkbox', 2, 'ci-orden:opt:horizontal-verdadero'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:telerradio-perfil'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'labios-reposo', 'Labios en reposo', 'RX-EXTRA', sc.id, 'tecnica', 'checkbox', 3, 'ci-orden:opt:labios-reposo'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:telerradio-perfil'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'labios-contacto', 'Labios en contacto', 'RX-EXTRA', sc.id, 'tecnica', 'checkbox', 4, 'ci-orden:opt:labios-contacto'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:telerradio-perfil'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'mordida-constructiva', 'Mordida constructiva', 'MOD-DIG', sc.id, NULL, 'checkbox', 5, 'ci-orden:opt:mordida-constructiva'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:modelos-trabajo'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'escaneo-superior', 'SUPERIOR', 'OTROS-SRV', sc.id, 'arcada', 'checkbox', 6, 'ci-orden:opt:escaneo-superior'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:escaneo-ortodoncia-placas'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'escaneo-inferior', 'INFERIOR', 'OTROS-SRV', sc.id, 'arcada', 'checkbox', 7, 'ci-orden:opt:escaneo-inferior'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:escaneo-ortodoncia-placas'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'escaneo-placa-75', '0.75mm', 'OTROS-SRV', sc.id, 'espesor', 'checkbox', 8, 'ci-orden:opt:escaneo-placa-75'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:escaneo-ortodoncia-placas'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'escaneo-placa-1', '1mm', 'OTROS-SRV', sc.id, 'espesor', 'checkbox', 9, 'ci-orden:opt:escaneo-placa-1'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:escaneo-ortodoncia-placas'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'escaneo-placa-15', '1.5mm', 'OTROS-SRV', sc.id, 'espesor', 'checkbox', 10, 'ci-orden:opt:escaneo-placa-15'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:escaneo-ortodoncia-placas'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'escaneo-recto', 'RECTO', 'OTROS-SRV', sc.id, 'borde', 'checkbox', 11, 'ci-orden:opt:escaneo-recto'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:escaneo-ortodoncia-placas'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'escaneo-festoneado', 'FESTONEADO', 'OTROS-SRV', sc.id, 'borde', 'checkbox', 12, 'ci-orden:opt:escaneo-festoneado'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:escaneo-ortodoncia-placas'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'placas-superior', 'SUPERIOR', 'OTROS-SRV', sc.id, 'arcada', 'checkbox', 13, 'ci-orden:opt:placas-superior'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:placas-blanqueamiento'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
SELECT 'modifier', 'placas-inferior', 'INFERIOR', 'OTROS-SRV', sc.id, 'arcada', 'checkbox', 14, 'ci-orden:opt:placas-inferior'
  FROM public.service_catalog sc WHERE sc.external_id = 'ci-orden:svc:placas-blanqueamiento'
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('modifier', 'tomo-sin-separacion', 'Sin separación de tejidos blandos', 'CONEBEAM', NULL, NULL, 'checkbox', 15, 'ci-orden:opt:tomo-sin-separacion')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('modifier', 'est-tipo-implante', 'Implante', 'CONEBEAM', NULL, 'indicacion_clinica', 'checkbox', 16, 'ci-orden:opt:est-tipo-implante')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('modifier', 'est-tipo-endodoncia', 'Endodoncia', 'CONEBEAM', NULL, 'indicacion_clinica', 'checkbox', 17, 'ci-orden:opt:est-tipo-endodoncia')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('modifier', 'est-tipo-cirugia', 'Cirugía', 'CONEBEAM', NULL, 'indicacion_clinica', 'checkbox', 18, 'ci-orden:opt:est-tipo-cirugia')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('modifier', 'est-tipo-ortodoncia', 'Ortodoncia', 'CONEBEAM', NULL, 'indicacion_clinica', 'checkbox', 19, 'ci-orden:opt:est-tipo-ortodoncia')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('modifier', 'est-tipo-periodoncia', 'Periodoncia', 'CONEBEAM', NULL, 'indicacion_clinica', 'checkbox', 20, 'ci-orden:opt:est-tipo-periodoncia')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('modifier', 'est-tipo-atm', 'ATM', 'CONEBEAM', NULL, 'indicacion_clinica', 'checkbox', 21, 'ci-orden:opt:est-tipo-atm')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'indiacion-opt', 'Indicación de la OPT', 'RX-EXTRA', NULL, NULL, 'text', 22, 'ci-orden:opt:indiacion-opt')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'estudio-cefalo-compu-otros', 'Otro estudio cefalométrico (texto libre)', 'CEFALO', NULL, NULL, 'text', 23, 'ci-orden:opt:estudio-cefalo-compu-otros')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'fotografia-interes', 'Interés de la foto en dinámica', 'FOTO', NULL, NULL, 'text', 24, 'ci-orden:opt:fotografia-interes')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'ortodoncia-marca', 'Marca o sistema de alineadores', 'ALINEA', NULL, NULL, 'text', 25, 'ci-orden:opt:ortodoncia-marca')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'ortodoncia-info-clinica', 'Información clínica de alineadores', 'ALINEA', NULL, NULL, 'textarea', 26, 'ci-orden:opt:ortodoncia-info-clinica')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'tomo-elementos-sueltos', 'Cone Beam · elementos sueltos', 'CONEBEAM', NULL, NULL, 'text', 27, 'ci-orden:opt:tomo-elementos-sueltos')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'interes-estudio-tomo', 'Interés del estudio Cone Beam', 'CONEBEAM', NULL, NULL, 'textarea', 28, 'ci-orden:opt:interes-estudio-tomo')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'implante-marca', 'Marca del implante', 'CIR-GUIA', NULL, NULL, 'text', 29, 'ci-orden:opt:implante-marca')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'implante-ubicacion', 'Ubicación del implante', 'CIR-GUIA', NULL, NULL, 'text', 30, 'ci-orden:opt:implante-ubicacion')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'implante-fecha-cirugia', 'Fecha probable de cirugía', 'CIR-GUIA', NULL, NULL, 'date', 31, 'ci-orden:opt:implante-fecha-cirugia')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'eco-interes', 'Interés del estudio ecográfico', 'ECO', NULL, NULL, 'text', 32, 'ci-orden:opt:eco-interes')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'solo-escaneo-interes', 'Interés del escaneo', 'OTROS-SRV', NULL, NULL, 'text', 33, 'ci-orden:opt:solo-escaneo-interes')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'color-protector', 'Color del protector bucal', 'OTROS-SRV', NULL, NULL, 'text', 34, 'ci-orden:opt:color-protector')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('text', 'aclaracion', 'Aclaración del profesional', NULL, NULL, NULL, 'textarea', 35, 'ci-orden:opt:aclaracion')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('delivery', 'impreso', 'Impreso', NULL, NULL, NULL, 'checkbox', 36, 'ci-orden:opt:impreso')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('delivery', 'imagencloud', 'Imagen Cloud', NULL, NULL, NULL, 'checkbox', 37, 'ci-orden:opt:imagencloud')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('delivery', 'email-medio', 'Mail', NULL, NULL, NULL, 'checkbox', 38, 'ci-orden:opt:email-medio')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('delivery', 'medcloud', 'Medcloud', NULL, NULL, NULL, 'checkbox', 39, 'ci-orden:opt:medcloud')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('region_group', 'intraoral_odontogram', 'Indique región de interés', 'RX-INTRA', NULL, NULL, 'checkbox', 40, 'ci-orden:opt:intraoral_odontogram')
ON CONFLICT (external_id) DO NOTHING;
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, external_id)
VALUES ('region_group', 'conebeam_odontogram', 'Indique región de interés', 'CONEBEAM', NULL, NULL, 'checkbox', 41, 'ci-orden:opt:conebeam_odontogram')
ON CONFLICT (external_id) DO NOTHING;

-- -----------------------------------------------------------------------
-- Registro de migración
-- -----------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '185_20261202_study-orders-schema.sql',
    'v1',
    'Órdenes de estudio (1/3) — tablas, columnas, claves, índices, triggers de fecha/auditoría y opciones del formulario (compacta las migraciones sueltas del módulo)'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
