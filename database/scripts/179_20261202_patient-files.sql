-- =====================================================================
-- Fotos y archivos del paciente: nombre propio, fecha de subida, etiquetas,
-- anotaciones y versiones editadas.
--
-- Ticket: docs/tickets/archivos-paciente-linea-de-tiempo.md
--
-- Los archivos siguen en Google Drive (carpeta del paciente, flujo "Documents
-- CRUD"); acá se guardan sus datos. Un archivo sin fila (los subidos antes de
-- esta migración) se muestra con el nombre y la fecha de Drive; la fila se crea
-- la primera vez que se le cambia algo.
--
--   1. patient_files → una fila por archivo: del perfil (source 'profile',
--      file_ref = id de Drive) o adjunto de una sesión clínica (source 'session',
--      file_ref = id del adjunto). Nombre dado, nombre original, quién y cuándo lo
--      subió, edición y versiones anteriores (previous_refs: quedan en Drive,
--      ocultas, por trazabilidad clínica).
--   2. patient_file_tags → etiquetas libres.
--   3. patient_file_annotations → marcas sobre la imagen (punto, recta, círculo,
--      área) con coordenadas relativas a la imagen (0..1) y el texto de qué se anota.
--   4. Permiso CLINICAL_DOCS_EDIT (renombrar, etiquetar, anotar, editar), dado a
--      los roles que ya tienen CLINICAL_DOCS_UPLOAD.
--
-- Endpoints (flujo n8n "Patient Files", docs/n8n-flows/flow-patient-files.json,
-- generado por scripts/n8n/generate-patient-files-workflow.mjs).
--
-- Las funciones lanzan 'FILES:<CODIGO>|<detalle>'; el flujo lo traduce a
-- 400 { success:false, code, detail }.
--
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- =====================================================================

BEGIN;

-- ─── 1. Archivos ─────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.patient_files (
    id             bigserial PRIMARY KEY,
    patient_id     uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    source         varchar(10) NOT NULL CHECK (source IN ('profile', 'session')),
    -- profile: id del archivo en Drive (cambia al reemplazar por una versión editada)
    -- session: id del adjunto de la sesión clínica
    file_ref       text NOT NULL,
    display_name   varchar(120),
    original_name  text,
    mime_type      text,
    size_bytes     bigint,
    -- Nulo en archivos anteriores a esta migración: se usa la fecha de Drive o del adjunto
    uploaded_at    timestamptz,
    uploaded_by    uuid,
    -- Versiones anteriores (ids de Drive), de la más vieja a la más nueva
    previous_refs  text[] NOT NULL DEFAULT '{}',
    edited_at      timestamptz,
    edited_by      uuid,
    created_at     timestamptz NOT NULL DEFAULT NOW(),
    created_by     uuid,
    updated_at     timestamptz NOT NULL DEFAULT NOW(),
    updated_by     uuid,
    deleted_at     timestamptz,
    deleted_by     uuid,
    CONSTRAINT patient_files_display_name_not_blank CHECK (display_name IS NULL OR length(btrim(display_name)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_patient_files_ref ON public.patient_files (source, file_ref);
CREATE INDEX IF NOT EXISTS idx_patient_files_patient ON public.patient_files (patient_id);

COMMENT ON TABLE public.patient_files IS 'Datos de las fotos y archivos del paciente (el binario está en Google Drive): nombre dado, subida, edición y versiones anteriores.';
COMMENT ON COLUMN public.patient_files.previous_refs IS 'Ids de Drive de las versiones reemplazadas por una edición. Se conservan ocultas por trazabilidad clínica.';

-- ─── 2. Etiquetas ────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.patient_file_tags (
    file_id  bigint NOT NULL REFERENCES public.patient_files(id) ON DELETE CASCADE,
    tag      varchar(60) NOT NULL CHECK (length(btrim(tag)) > 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_patient_file_tags ON public.patient_file_tags (file_id, lower(tag));
CREATE INDEX IF NOT EXISTS idx_patient_file_tags_tag ON public.patient_file_tags (lower(tag));

-- ─── 3. Anotaciones ──────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS public.patient_file_annotations (
    id          bigserial PRIMARY KEY,
    file_id     bigint NOT NULL REFERENCES public.patient_files(id) ON DELETE CASCADE,
    kind        varchar(10) NOT NULL CHECK (kind IN ('point', 'line', 'circle', 'area')),
    -- point/circle: {"x":0.4,"y":0.3[,"r":0.1]} (r relativo al ancho)
    -- line/area:    {"points":[[x,y],…]}
    geometry    jsonb NOT NULL,
    label       varchar(500) NOT NULL CHECK (length(btrim(label)) > 0),
    color       varchar(20) NOT NULL DEFAULT '#ef4444',
    created_at  timestamptz NOT NULL DEFAULT NOW(),
    created_by  uuid,
    updated_at  timestamptz NOT NULL DEFAULT NOW(),
    updated_by  uuid,
    deleted_at  timestamptz
);

CREATE INDEX IF NOT EXISTS idx_patient_file_annotations_file
    ON public.patient_file_annotations (file_id)
    WHERE deleted_at IS NULL;

-- ─── Funciones ───────────────────────────────────────────────────────────────

-- Un archivo con la forma del frontend (camelCase)
CREATE OR REPLACE FUNCTION public.patient_file_json(p_id bigint)
RETURNS jsonb
LANGUAGE sql STABLE AS $$
    SELECT jsonb_build_object(
        'id', f.id::text,
        'patientId', f.patient_id,
        'source', f.source,
        'fileRef', f.file_ref,
        'displayName', f.display_name,
        'originalName', f.original_name,
        'mimeType', f.mime_type,
        'sizeBytes', f.size_bytes,
        'uploadedAt', f.uploaded_at,
        'uploadedByName', ub.name,
        'editedAt', f.edited_at,
        'editedByName', eb.name,
        'previousRefs', to_jsonb(f.previous_refs),
        'tags', COALESCE((
            SELECT jsonb_agg(t.tag ORDER BY lower(t.tag))
            FROM public.patient_file_tags t WHERE t.file_id = f.id
        ), '[]'::jsonb),
        'annotations', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', a.id::text,
                'kind', a.kind,
                'geometry', a.geometry,
                'label', a.label,
                'color', a.color,
                'createdAt', a.created_at,
                'createdByName', ab.name
            ) ORDER BY a.created_at, a.id)
            FROM public.patient_file_annotations a
            LEFT JOIN public.users ab ON ab.id = a.created_by
            WHERE a.file_id = f.id AND a.deleted_at IS NULL
        ), '[]'::jsonb)
    )
    FROM public.patient_files f
    LEFT JOIN public.users ub ON ub.id = f.uploaded_by
    LEFT JOIN public.users eb ON eb.id = f.edited_by
    WHERE f.id = p_id;
$$;

-- Datos de los archivos del paciente y los ids de Drive que no se muestran
-- (versiones anteriores y archivos borrados).
CREATE OR REPLACE FUNCTION public.patient_files_list(p_patient_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE AS $$
    SELECT jsonb_build_object(
        'files', COALESCE((
            SELECT jsonb_agg(public.patient_file_json(f.id) ORDER BY f.id)
            FROM public.patient_files f
            WHERE f.patient_id = p_patient_id AND f.deleted_at IS NULL
        ), '[]'::jsonb),
        'hidden', COALESCE((
            SELECT jsonb_agg(DISTINCT x.ref)
            FROM (
                SELECT unnest(f.previous_refs) AS ref
                FROM public.patient_files f
                WHERE f.patient_id = p_patient_id AND f.source = 'profile'
                UNION ALL
                SELECT f.file_ref
                FROM public.patient_files f
                WHERE f.patient_id = p_patient_id AND f.source = 'profile' AND f.deleted_at IS NOT NULL
            ) x
        ), '[]'::jsonb)
    );
$$;

-- Fila del archivo (la crea si todavía no existe). No revive una borrada.
CREATE OR REPLACE FUNCTION public.patient_file_ensure(p_patient_id uuid, p_source text, p_ref text, p_user uuid)
RETURNS bigint
LANGUAGE plpgsql AS $$
DECLARE
    v_id      bigint;
    v_patient uuid;
    v_deleted timestamptz;
BEGIN
    IF p_patient_id IS NULL THEN
        RAISE EXCEPTION 'FILES:PATIENT_REQUIRED|';
    END IF;
    IF p_source IS NULL OR p_source NOT IN ('profile', 'session') THEN
        RAISE EXCEPTION 'FILES:INVALID_SOURCE|%', p_source;
    END IF;
    IF p_ref IS NULL OR btrim(p_ref) = '' THEN
        RAISE EXCEPTION 'FILES:FILE_REQUIRED|';
    END IF;
    SELECT f.id, f.patient_id, f.deleted_at INTO v_id, v_patient, v_deleted
    FROM public.patient_files f WHERE f.source = p_source AND f.file_ref = p_ref;
    IF v_id IS NOT NULL THEN
        IF v_patient <> p_patient_id THEN
            RAISE EXCEPTION 'FILES:FILE_NOT_FOUND|%', p_ref;
        END IF;
        IF v_deleted IS NOT NULL THEN
            RAISE EXCEPTION 'FILES:FILE_DELETED|%', p_ref;
        END IF;
        RETURN v_id;
    END IF;
    INSERT INTO public.patient_files (patient_id, source, file_ref, created_by, updated_by)
    VALUES (p_patient_id, p_source, p_ref, p_user, p_user)
    RETURNING id INTO v_id;
    RETURN v_id;
END;
$$;

-- Reemplaza las etiquetas del archivo (sin repetidas, sin vacías, hasta 20)
CREATE OR REPLACE FUNCTION public.patient_file_set_tags(p_file_id bigint, p_tags jsonb)
RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
    IF p_tags IS NULL OR jsonb_typeof(p_tags) <> 'array' THEN
        RETURN;
    END IF;
    IF jsonb_array_length(p_tags) > 20 THEN
        RAISE EXCEPTION 'FILES:TOO_MANY_TAGS|%', jsonb_array_length(p_tags);
    END IF;
    DELETE FROM public.patient_file_tags WHERE file_id = p_file_id;
    INSERT INTO public.patient_file_tags (file_id, tag)
    SELECT DISTINCT ON (lower(btrim(value))) p_file_id, left(btrim(value), 60)
    FROM jsonb_array_elements_text(p_tags)
    WHERE btrim(value) <> ''
    ON CONFLICT DO NOTHING;
END;
$$;

CREATE OR REPLACE FUNCTION public.patient_file_check_name(p_name text)
RETURNS text
LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
    IF p_name IS NULL OR btrim(p_name) = '' THEN
        RAISE EXCEPTION 'FILES:NAME_REQUIRED|';
    END IF;
    IF length(btrim(p_name)) > 120 THEN
        RAISE EXCEPTION 'FILES:NAME_TOO_LONG|%', length(btrim(p_name));
    END IF;
    RETURN btrim(p_name);
END;
$$;

-- Archivo recién subido a la carpeta del paciente
CREATE OR REPLACE FUNCTION public.patient_file_register(
    p_patient_id uuid, p_ref text, p_display_name text, p_original_name text,
    p_mime_type text, p_size bigint, p_tags jsonb, p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_id bigint;
BEGIN
    v_id := public.patient_file_ensure(p_patient_id, 'profile', p_ref, p_user);
    UPDATE public.patient_files f SET
        display_name  = public.patient_file_check_name(p_display_name),
        original_name = NULLIF(p_original_name, ''),
        mime_type     = NULLIF(p_mime_type, ''),
        size_bytes    = p_size,
        uploaded_at   = NOW(),
        uploaded_by   = p_user,
        updated_at    = NOW(),
        updated_by    = p_user
    WHERE f.id = v_id;
    PERFORM public.patient_file_set_tags(v_id, p_tags);
    RETURN public.patient_file_json(v_id);
END;
$$;

-- Nombre y/o etiquetas de un archivo: { patient_id, source, file_ref, display_name?, tags? }
CREATE OR REPLACE FUNCTION public.patient_file_update(p_payload jsonb, p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_id bigint;
BEGIN
    v_id := public.patient_file_ensure(
        NULLIF(p_payload->>'patient_id', '')::uuid, p_payload->>'source', p_payload->>'file_ref', p_user);
    IF p_payload ? 'display_name' THEN
        UPDATE public.patient_files f
        SET display_name = public.patient_file_check_name(p_payload->>'display_name'),
            updated_at = NOW(), updated_by = p_user
        WHERE f.id = v_id;
    END IF;
    IF p_payload ? 'tags' THEN
        PERFORM public.patient_file_set_tags(v_id, p_payload->'tags');
        UPDATE public.patient_files f SET updated_at = NOW(), updated_by = p_user WHERE f.id = v_id;
    END IF;
    RETURN public.patient_file_json(v_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.patient_file_check_annotation(p_kind text, p_geometry jsonb, p_label text)
RETURNS void
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    v_points integer;
BEGIN
    IF p_kind IS NULL OR p_kind NOT IN ('point', 'line', 'circle', 'area') THEN
        RAISE EXCEPTION 'FILES:INVALID_ANNOTATION|kind %', p_kind;
    END IF;
    IF p_label IS NULL OR btrim(p_label) = '' THEN
        RAISE EXCEPTION 'FILES:ANNOTATION_LABEL_REQUIRED|';
    END IF;
    IF length(btrim(p_label)) > 500 THEN
        RAISE EXCEPTION 'FILES:ANNOTATION_LABEL_TOO_LONG|%', length(btrim(p_label));
    END IF;
    IF p_geometry IS NULL OR jsonb_typeof(p_geometry) <> 'object' THEN
        RAISE EXCEPTION 'FILES:INVALID_ANNOTATION|geometry';
    END IF;
    IF p_kind IN ('point', 'circle') THEN
        IF jsonb_typeof(p_geometry->'x') <> 'number' OR jsonb_typeof(p_geometry->'y') <> 'number' THEN
            RAISE EXCEPTION 'FILES:INVALID_ANNOTATION|x,y';
        END IF;
        IF p_kind = 'circle' AND (jsonb_typeof(p_geometry->'r') <> 'number' OR (p_geometry->>'r')::numeric <= 0) THEN
            RAISE EXCEPTION 'FILES:INVALID_ANNOTATION|r';
        END IF;
    ELSE
        IF jsonb_typeof(p_geometry->'points') <> 'array' THEN
            RAISE EXCEPTION 'FILES:INVALID_ANNOTATION|points';
        END IF;
        v_points := jsonb_array_length(p_geometry->'points');
        IF (p_kind = 'line' AND v_points <> 2) OR (p_kind = 'area' AND v_points < 3) THEN
            RAISE EXCEPTION 'FILES:INVALID_ANNOTATION|% puntos', v_points;
        END IF;
    END IF;
END;
$$;

-- Crea o cambia una anotación:
-- { patient_id, source, file_ref, annotation: { id?, kind, geometry, label, color? } }
CREATE OR REPLACE FUNCTION public.patient_file_annotation_save(p_payload jsonb, p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_file_id bigint;
    v_note    jsonb := p_payload->'annotation';
    v_id      bigint := NULLIF(v_note->>'id', '')::bigint;
    v_color   text := COALESCE(NULLIF(left(v_note->>'color', 20), ''), '#ef4444');
BEGIN
    v_file_id := public.patient_file_ensure(
        NULLIF(p_payload->>'patient_id', '')::uuid, p_payload->>'source', p_payload->>'file_ref', p_user);
    PERFORM public.patient_file_check_annotation(v_note->>'kind', v_note->'geometry', v_note->>'label');
    IF v_id IS NULL THEN
        INSERT INTO public.patient_file_annotations (file_id, kind, geometry, label, color, created_by, updated_by)
        VALUES (v_file_id, v_note->>'kind', v_note->'geometry', btrim(v_note->>'label'), v_color, p_user, p_user);
    ELSE
        UPDATE public.patient_file_annotations a
        SET kind = v_note->>'kind', geometry = v_note->'geometry', label = btrim(v_note->>'label'),
            color = v_color, updated_at = NOW(), updated_by = p_user
        WHERE a.id = v_id AND a.file_id = v_file_id AND a.deleted_at IS NULL;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'FILES:ANNOTATION_NOT_FOUND|%', v_id;
        END IF;
    END IF;
    RETURN public.patient_file_json(v_file_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.patient_file_annotation_delete(p_id bigint, p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_file_id bigint;
BEGIN
    UPDATE public.patient_file_annotations a
    SET deleted_at = NOW(), updated_at = NOW(), updated_by = p_user
    WHERE a.id = p_id AND a.deleted_at IS NULL
    RETURNING a.file_id INTO v_file_id;
    IF v_file_id IS NULL THEN
        RAISE EXCEPTION 'FILES:ANNOTATION_NOT_FOUND|%', p_id;
    END IF;
    RETURN public.patient_file_json(v_file_id);
END;
$$;

-- La imagen editada reemplaza a la anterior: el archivo apunta al nuevo id de Drive
-- y el anterior queda en previous_refs. Las anotaciones llegan ya ajustadas al
-- recorte; las que no vienen se borran (quedaban fuera de la imagen).
-- p_annotations: [{ id, geometry }]
CREATE OR REPLACE FUNCTION public.patient_file_replace(
    p_id bigint, p_patient_id uuid, p_new_ref text, p_mime_type text, p_size bigint,
    p_annotations jsonb, p_user uuid)
RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_old_ref text;
BEGIN
    SELECT f.file_ref INTO v_old_ref
    FROM public.patient_files f
    WHERE f.id = p_id AND f.patient_id = p_patient_id AND f.source = 'profile' AND f.deleted_at IS NULL;
    IF v_old_ref IS NULL THEN
        RAISE EXCEPTION 'FILES:FILE_NOT_FOUND|%', p_id;
    END IF;
    IF p_new_ref IS NULL OR btrim(p_new_ref) = '' THEN
        RAISE EXCEPTION 'FILES:FILE_REQUIRED|';
    END IF;
    UPDATE public.patient_files f SET
        file_ref      = p_new_ref,
        previous_refs = f.previous_refs || v_old_ref,
        mime_type     = COALESCE(NULLIF(p_mime_type, ''), f.mime_type),
        size_bytes    = COALESCE(p_size, f.size_bytes),
        edited_at     = NOW(),
        edited_by     = p_user,
        updated_at    = NOW(),
        updated_by    = p_user
    WHERE f.id = p_id;

    IF p_annotations IS NOT NULL AND jsonb_typeof(p_annotations) = 'array' THEN
        UPDATE public.patient_file_annotations a
        SET geometry = n.geometry, updated_at = NOW(), updated_by = p_user
        FROM (
            SELECT (e->>'id')::bigint AS id, e->'geometry' AS geometry
            FROM jsonb_array_elements(p_annotations) e
            WHERE NULLIF(e->>'id', '') IS NOT NULL
        ) n
        WHERE a.id = n.id AND a.file_id = p_id AND a.deleted_at IS NULL;

        UPDATE public.patient_file_annotations a
        SET deleted_at = NOW(), updated_at = NOW(), updated_by = p_user
        WHERE a.file_id = p_id AND a.deleted_at IS NULL
          AND a.id::text NOT IN (SELECT e->>'id' FROM jsonb_array_elements(p_annotations) e WHERE e ? 'id');
    END IF;

    RETURN public.patient_file_json(p_id);
END;
$$;

-- Borrado lógico. Devuelve el id de Drive a borrar (sólo archivos del perfil;
-- los adjuntos de sesión se borran desde su sesión).
CREATE OR REPLACE FUNCTION public.patient_file_delete(p_patient_id uuid, p_source text, p_ref text, p_user uuid)
RETURNS TABLE (id bigint, drive_file_id text)
LANGUAGE plpgsql AS $$
DECLARE
    v_id bigint;
BEGIN
    IF p_source <> 'profile' THEN
        RAISE EXCEPTION 'FILES:SESSION_ATTACHMENT|%', p_ref;
    END IF;
    v_id := public.patient_file_ensure(p_patient_id, p_source, p_ref, p_user);
    UPDATE public.patient_files f
    SET deleted_at = NOW(), deleted_by = p_user, updated_at = NOW(), updated_by = p_user
    WHERE f.id = v_id;
    RETURN QUERY SELECT v_id, p_ref;
END;
$$;

-- Etiquetas ya usadas en la clínica, para autocompletar
CREATE OR REPLACE FUNCTION public.patient_file_tags_catalog()
RETURNS jsonb
LANGUAGE sql STABLE AS $$
    SELECT COALESCE(jsonb_agg(jsonb_build_object('tag', x.tag, 'count', x.uses) ORDER BY x.uses DESC, lower(x.tag)), '[]'::jsonb)
    FROM (
        SELECT min(t.tag) AS tag, count(*) AS uses
        FROM public.patient_file_tags t
        JOIN public.patient_files f ON f.id = t.file_id AND f.deleted_at IS NULL
        GROUP BY lower(t.tag)
        ORDER BY count(*) DESC
        LIMIT 200
    ) x;
$$;

-- ─── 4. Permisos ─────────────────────────────────────────────────────────────

INSERT INTO public.permissions (name, description, code, module, submenu, permission_type)
VALUES
    ('Editar imágenes y archivos', 'Renombrar, etiquetar, anotar, recortar y editar las fotos y archivos del paciente',
     'CLINICAL_DOCS_EDIT', 'Pacientes', 'Historia Clínica > Imágenes y archivos', 'FUNCIONAL')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT rp.role_id, p_new.id
FROM public.permissions p_old
JOIN public.role_permissions rp ON rp.permission_id = p_old.id
JOIN public.permissions p_new ON p_new.code = 'CLINICAL_DOCS_EDIT'
WHERE p_old.code = 'CLINICAL_DOCS_UPLOAD'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ─── Registro de migración ────────────────────────────────────────────────────

DO $$
BEGIN
    IF to_regclass('public.db_migrations') IS NOT NULL THEN
        INSERT INTO public.db_migrations (script_name, version_tag, notes)
        VALUES ('179_20261202_patient-files.sql', 'v1',
                'Archivos del paciente: patient_files, patient_file_tags, patient_file_annotations, funciones patient_file* y permiso CLINICAL_DOCS_EDIT')
        ON CONFLICT (script_name) DO UPDATE
            SET applied_at = NOW(), version_tag = EXCLUDED.version_tag, notes = EXCLUDED.notes;
    END IF;
END $$;

COMMIT;
