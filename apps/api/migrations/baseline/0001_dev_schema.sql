-- Esquema inicial de Alembic (0001_baseline): el esquema de la base de DEV al 14/12/2026,
-- volcado con pg_dump --schema-only --no-owner --no-privileges --schema=public, sin las tablas de
-- control de las migraciones viejas (databasechangeloglock, db_migrations) ni los comandos de psql.
-- No se edita: los cambios de esquema van en revisiones nuevas de Alembic.

CREATE EXTENSION IF NOT EXISTS plpgsql;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;
--
-- PostgreSQL database dump
--


-- Dumped from database version 17.11 (Debian 17.11-1.pgdg13+2)
-- Dumped by pg_dump version 17.12 (Debian 17.12-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: adjustment_category_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.adjustment_category_enum AS ENUM (
    'bono',
    'adelanto',
    'descuento',
    'correccion',
    'otro',
    'hora_extra'
);


--
-- Name: adjustment_type_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.adjustment_type_enum AS ENUM (
    'addition',
    'deduction'
);


--
-- Name: ausencia_estado_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.ausencia_estado_enum AS ENUM (
    'pendiente',
    'aprobada',
    'rechazada'
);


--
-- Name: ausencia_tipo_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.ausencia_tipo_enum AS ENUM (
    'vacaciones',
    'licencia_medica',
    'licencia_especial',
    'licencia_estudio',
    'ausencia_justificada',
    'ausencia_injustificada',
    'suspension',
    'otro'
);


--
-- Name: calculation_type_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.calculation_type_enum AS ENUM (
    'fijo',
    'por_hora',
    'porcentaje',
    'fijo_porcentaje',
    'por_prestacion'
);


--
-- Name: color_hex; Type: DOMAIN; Schema: public; Owner: -
--

CREATE DOMAIN public.color_hex AS character varying(9)
	CONSTRAINT color_hex_valido CHECK (((VALUE)::text ~* '^#[0-9a-f]{6}([0-9a-f]{2})?$'::text));


--
-- Name: contract_type_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.contract_type_enum AS ENUM (
    'dependencia',
    'arrendamiento',
    'honorarios',
    'empresa_unipersonal',
    'pasante',
    'termino',
    'suplencia'
);


--
-- Name: document_type_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.document_type_enum AS ENUM (
    'invoice',
    'quote',
    'order',
    'payment',
    'credit_note',
    'purchase_order',
    'miscellaneous'
);


--
-- Name: family_charge_tipo_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.family_charge_tipo_enum AS ENUM (
    'conyuge',
    'hijo',
    'hijo_discapacidad'
);


--
-- Name: fonasa_family_situation_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.fonasa_family_situation_enum AS ENUM (
    'sin_conyuge_sin_hijos',
    'con_hijos',
    'con_conyuge',
    'con_conyuge_e_hijos'
);


--
-- Name: honorarios_estado_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.honorarios_estado_enum AS ENUM (
    'pendiente',
    'validada',
    'autorizada',
    'pagada',
    'rechazada'
);


--
-- Name: honorarios_modalidad_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.honorarios_modalidad_enum AS ENUM (
    'honorarios',
    'empresa_unipersonal',
    'sociedad'
);


--
-- Name: irpf_deduction_tipo_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.irpf_deduction_tipo_enum AS ENUM (
    'bhu_anv',
    'caja_profesional',
    'alimentos',
    'alquiler',
    'otro'
);


--
-- Name: modalidad_jornada_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.modalidad_jornada_enum AS ENUM (
    'mensual',
    'jornal',
    'horario'
);


--
-- Name: payroll_concept_tipo_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payroll_concept_tipo_enum AS ENUM (
    'haber',
    'descuento',
    'provision',
    'informativo'
);


--
-- Name: payroll_document_estado_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payroll_document_estado_enum AS ENUM (
    'pendiente',
    'generado',
    'error',
    'no_procede'
);


--
-- Name: payroll_document_tipo_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payroll_document_tipo_enum AS ENUM (
    'planilla_sueldos',
    'bps_nomina',
    'bps_gafi',
    'dgi_irpf',
    'bank_file',
    'accounting',
    'receipts',
    'cost_center',
    'mtss'
);


--
-- Name: payroll_entry_status_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payroll_entry_status_enum AS ENUM (
    'draft',
    'approved',
    'paid'
);


--
-- Name: payroll_period_status_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.payroll_period_status_enum AS ENUM (
    'draft',
    'calculated',
    'approved',
    'paid',
    'closed'
);


--
-- Name: percentage_basis_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.percentage_basis_enum AS ENUM (
    'sobre_cobrado',
    'sobre_realizado'
);


--
-- Name: recurrence_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.recurrence_type AS ENUM (
    'daily',
    'weekly',
    'biweekly',
    'monthly'
);


--
-- Name: reset_period_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.reset_period_enum AS ENUM (
    'never',
    'yearly',
    'monthly',
    'daily'
);


--
-- Name: sex_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.sex_type AS ENUM (
    'male',
    'female'
);


--
-- Name: tipo_aporte_bps_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_aporte_bps_enum AS ENUM (
    'industria_comercio',
    'civil'
);


--
-- Name: work_calendar_tipo_enum; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.work_calendar_tipo_enum AS ENUM (
    'feriado_no_laborable',
    'feriado_comun',
    'cierre_clinica'
);


--
-- Name: aesthetic_consent_save(bigint, jsonb, text, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_consent_save(p_session_id bigint, p_payload jsonb, p_drive_file_id text, p_mime_type text, p_user uuid) RETURNS TABLE(consent jsonb, previous_drive_file_id character varying)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_previous varchar;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.aesthetic_sessions s WHERE s.id = p_session_id AND s.deleted_at IS NULL) THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_NOT_FOUND|%', p_session_id;
    END IF;
    IF TRIM(COALESCE(p_payload->>'signerName', '')) = '' THEN
        RAISE EXCEPTION 'AESTHETIC:SIGNER_REQUIRED|';
    END IF;

    SELECT c.signature_drive_file_id INTO v_previous
    FROM public.aesthetic_consents c WHERE c.session_id = p_session_id;

    INSERT INTO public.aesthetic_consents AS c
        (session_id, signer_name, procedure, text, allows_clinical_photos, allows_marketing_photos,
         signature_drive_file_id, signature_mime_type, signed_at, signed_by)
    VALUES (p_session_id,
            TRIM(p_payload->>'signerName'),
            COALESCE(p_payload->>'procedure', ''),
            COALESCE(p_payload->>'text', ''),
            COALESCE((p_payload->>'allowsClinicalPhotos')::boolean, true),
            COALESCE((p_payload->>'allowsMarketingPhotos')::boolean, false),
            p_drive_file_id,
            COALESCE(NULLIF(p_mime_type, ''), 'image/png'),
            COALESCE(NULLIF(p_payload->>'signedAt', '')::timestamp, NOW()::timestamp),
            p_user)
    ON CONFLICT ON CONSTRAINT aesthetic_consents_pkey DO UPDATE
        SET signer_name = EXCLUDED.signer_name,
            procedure = EXCLUDED.procedure,
            text = EXCLUDED.text,
            allows_clinical_photos = EXCLUDED.allows_clinical_photos,
            allows_marketing_photos = EXCLUDED.allows_marketing_photos,
            signature_drive_file_id = EXCLUDED.signature_drive_file_id,
            signature_mime_type = EXCLUDED.signature_mime_type,
            signed_at = EXCLUDED.signed_at,
            signed_by = EXCLUDED.signed_by;

    RETURN QUERY SELECT public.aesthetic_session_json(p_session_id)->'consent', v_previous;
END;
$$;


--
-- Name: aesthetic_consents_sign(bigint, jsonb, text, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_consents_sign(p_session_id bigint, p_payload jsonb, p_drive_file_id text, p_mime_type text, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_patient   uuid;
    v_file      varchar := NULLIF(p_drive_file_id, '');
    v_mime      varchar := COALESCE(NULLIF(p_mime_type, ''), 'image/png');
    v_source    varchar := 'drawn';
    v_reused    bigint;
    v_signature bigint;
    v_consent   jsonb;
    v_service   integer;
    v_clinical  boolean := COALESCE((p_payload->>'allowsClinicalPhotos')::boolean, true);
    v_marketing boolean := COALESCE((p_payload->>'allowsMarketingPhotos')::boolean, false);
    v_last_clinical  boolean;
    v_last_marketing boolean;
BEGIN
    SELECT s.patient_id INTO v_patient
    FROM public.aesthetic_sessions s WHERE s.id = p_session_id AND s.deleted_at IS NULL;
    IF v_patient IS NULL THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_NOT_FOUND|%', p_session_id;
    END IF;
    PERFORM public.aesthetic_session_guard_open(p_session_id);
    IF TRIM(COALESCE(p_payload->>'signerName', '')) = '' THEN
        RAISE EXCEPTION 'AESTHETIC:SIGNER_REQUIRED|';
    END IF;
    IF jsonb_typeof(p_payload->'consents') IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload->'consents') = 0 THEN
        RAISE EXCEPTION 'AESTHETIC:CONSENT_SERVICES_REQUIRED|';
    END IF;

    IF v_file IS NULL THEN
        -- La firma original de la que se reutiliza (si ya era reutilizada, la que ella reutilizaba).
        -- Los permisos, en cambio, son los de la firma elegida: una reutilizada puede tener otros.
        SELECT COALESCE(sig.reused_from_id, sig.id), sig.signature_drive_file_id, sig.signature_mime_type,
               sig.allows_clinical_photos, sig.allows_marketing_photos
        INTO v_reused, v_file, v_mime, v_clinical, v_marketing
        FROM public.aesthetic_consent_signatures sig
        WHERE sig.id = NULLIF(p_payload->>'reuseSignatureId', '')::bigint AND sig.patient_id = v_patient;
        IF v_reused IS NULL THEN
            RAISE EXCEPTION 'AESTHETIC:SIGNATURE_NOT_FOUND|%', p_payload->>'reuseSignatureId';
        END IF;
        v_source := 'reused';

        -- Reutilizar no cambia lo que el paciente ya decidió en esta sesión
        SELECT sig.allows_clinical_photos, sig.allows_marketing_photos
        INTO v_last_clinical, v_last_marketing
        FROM public.aesthetic_consent_signatures sig
        WHERE sig.session_id = p_session_id
        ORDER BY sig.signed_at DESC, sig.id DESC
        LIMIT 1;
        IF FOUND THEN
            v_clinical := v_last_clinical;
            v_marketing := v_last_marketing;
        END IF;
    END IF;

    INSERT INTO public.aesthetic_consent_signatures
        (session_id, patient_id, signer_name, signature_drive_file_id, signature_mime_type, source, reused_from_id,
         allows_clinical_photos, allows_marketing_photos, signed_at, signed_by)
    VALUES (p_session_id, v_patient, TRIM(p_payload->>'signerName'), v_file, v_mime, v_source, v_reused,
            v_clinical,
            v_marketing,
            COALESCE(NULLIF(p_payload->>'signedAt', '')::timestamp, NOW()::timestamp),
            p_user)
    RETURNING id INTO v_signature;

    FOR v_consent IN SELECT * FROM jsonb_array_elements(p_payload->'consents') LOOP
        v_service := NULLIF(v_consent->>'serviceId', '')::integer;
        IF v_service IS NULL OR NOT EXISTS (
            SELECT 1 FROM public.aesthetic_layers l WHERE l.session_id = p_session_id AND l.service_id = v_service
        ) THEN
            RAISE EXCEPTION 'AESTHETIC:CONSENT_SERVICE_NOT_IN_SESSION|%', v_consent->>'serviceId';
        END IF;
        IF TRIM(COALESCE(v_consent->>'text', '')) = '' THEN
            RAISE EXCEPTION 'AESTHETIC:CONSENT_TEXT_REQUIRED|%', v_service;
        END IF;

        INSERT INTO public.aesthetic_service_consents AS c
            (session_id, service_id, signature_id, service_name, title, text, template_updated_at)
        VALUES (p_session_id, v_service, v_signature,
                COALESCE(v_consent->>'serviceName', ''),
                COALESCE(v_consent->>'title', ''),
                v_consent->>'text',
                NULLIF(v_consent->>'templateUpdatedAt', '')::timestamp)
        ON CONFLICT ON CONSTRAINT aesthetic_service_consents_pkey DO UPDATE
            SET signature_id = EXCLUDED.signature_id,
                service_name = EXCLUDED.service_name,
                title = EXCLUDED.title,
                text = EXCLUDED.text,
                template_updated_at = EXCLUDED.template_updated_at;
    END LOOP;

    RETURN public.aesthetic_session_json(p_session_id);
END;
$$;


--
-- Name: aesthetic_file_get(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_file_get(p_file_id text) RETURNS TABLE(drive_file_id character varying, mime_type character varying)
    LANGUAGE sql STABLE
    AS $_$
    SELECT p.drive_file_id, p.mime_type
    FROM public.aesthetic_photos p
    JOIN public.aesthetic_sessions s ON s.id = p.session_id AND s.deleted_at IS NULL
    WHERE p_file_id ~ '^photo_[0-9]+$' AND p.id = public.aesthetic_photo_id(p_file_id)
    UNION ALL
    SELECT c.signature_drive_file_id, c.signature_mime_type
    FROM public.aesthetic_consents c
    JOIN public.aesthetic_sessions s ON s.id = c.session_id AND s.deleted_at IS NULL
    WHERE p_file_id ~ '^signature_[0-9]+$' AND c.session_id = substring(p_file_id FROM 11)::bigint
    UNION ALL
    -- Una firma reutilizada se puede ver aunque la sesión donde se dibujó se haya borrado
    SELECT sig.signature_drive_file_id, sig.signature_mime_type
    FROM public.aesthetic_consent_signatures sig
    WHERE p_file_id ~ '^consentsig_[0-9]+$' AND sig.id = substring(p_file_id FROM 12)::bigint;
$_$;


--
-- Name: aesthetic_note_add(bigint, jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_note_add(p_session_id bigint, p_payload jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status varchar;
    v_kind   varchar := COALESCE(NULLIF(p_payload->>'kind', ''), 'note');
    v_body   text := TRIM(COALESCE(p_payload->>'body', ''));
BEGIN
    SELECT s.status INTO v_status FROM public.aesthetic_sessions s WHERE s.id = p_session_id AND s.deleted_at IS NULL;
    IF v_status IS NULL THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_NOT_FOUND|%', p_session_id;
    END IF;
    IF v_body = '' THEN
        RAISE EXCEPTION 'AESTHETIC:NOTE_REQUIRED|';
    END IF;
    IF v_kind NOT IN ('note', 'amendment') THEN
        RAISE EXCEPTION 'AESTHETIC:INVALID_NOTE_KIND|%', v_kind;
    END IF;
    IF v_status = 'void' OR (v_status = 'closed' AND v_kind <> 'amendment') OR (v_status <> 'closed' AND v_kind = 'amendment') THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_CLOSED|%', v_status;
    END IF;

    INSERT INTO public.aesthetic_session_notes (session_id, body, kind, created_by)
    VALUES (p_session_id, v_body, v_kind, p_user);
    INSERT INTO public.aesthetic_session_events (session_id, type, payload, actor)
    VALUES (p_session_id, CASE WHEN v_kind = 'amendment' THEN 'amendment_added' ELSE 'note_added' END, '{}'::jsonb, p_user);
    RETURN public.aesthetic_session_json(p_session_id);
END;
$$;


--
-- Name: aesthetic_photo_add(bigint, text, text, text, text, text, text, jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_photo_add(p_session_id bigint, p_kind text, p_view text, p_file_name text, p_mime_type text, p_drive_file_id text, p_web_view_link text, p_alignment jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id bigint;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.aesthetic_sessions s WHERE s.id = p_session_id AND s.deleted_at IS NULL) THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_NOT_FOUND|%', p_session_id;
    END IF;
    INSERT INTO public.aesthetic_photos
        (session_id, kind, view, file_name, mime_type, drive_file_id, web_view_link, alignment, created_by)
    VALUES (p_session_id, p_kind, p_view, COALESCE(p_file_name, ''), COALESCE(p_mime_type, ''),
            p_drive_file_id, p_web_view_link, NULLIF(p_alignment, 'null'::jsonb), p_user)
    RETURNING id INTO v_id;

    RETURN (SELECT jsonb_strip_nulls(jsonb_build_object(
        'id', 'photo_' || p.id::text, 'kind', p.kind, 'view', p.view, 'fileName', p.file_name, 'mimeType', p.mime_type,
        'createdAt', to_char(p.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'), 'alignment', p.alignment))
        FROM public.aesthetic_photos p WHERE p.id = v_id);
END;
$$;


--
-- Name: aesthetic_photo_add(bigint, text, text, text, text, text, text, jsonb, uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_photo_add(p_session_id bigint, p_kind text, p_view text, p_file_name text, p_mime_type text, p_drive_file_id text, p_web_view_link text, p_alignment jsonb, p_user uuid, p_source text) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id bigint;
    v_source varchar := NULLIF(p_source, '');
BEGIN
    PERFORM public.aesthetic_session_guard_open(p_session_id);
    IF v_source IS NOT NULL AND v_source NOT IN ('camera', 'upload', 'qr') THEN
        v_source := 'upload';
    END IF;
    INSERT INTO public.aesthetic_photos
        (session_id, kind, view, file_name, mime_type, drive_file_id, web_view_link, alignment, source, taken_at, created_by)
    VALUES (p_session_id, p_kind, p_view, COALESCE(p_file_name, ''), COALESCE(p_mime_type, ''),
            p_drive_file_id, p_web_view_link, NULLIF(p_alignment, 'null'::jsonb), v_source, NOW(), p_user)
    RETURNING id INTO v_id;

    RETURN (SELECT jsonb_strip_nulls(jsonb_build_object(
        'id', 'photo_' || p.id::text, 'kind', p.kind, 'view', p.view, 'fileName', p.file_name, 'mimeType', p.mime_type,
        'source', p.source, 'takenAt', to_char(p.taken_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
        'createdAt', to_char(p.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'), 'alignment', p.alignment))
        FROM public.aesthetic_photos p WHERE p.id = v_id);
END;
$$;


--
-- Name: aesthetic_photo_delete(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_photo_delete(p_id text) RETURNS TABLE(id text, previous_drive_file_id character varying)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_session bigint;
BEGIN
    SELECT p.session_id INTO v_session FROM public.aesthetic_photos p WHERE p.id = public.aesthetic_photo_id(p_id);
    IF v_session IS NULL THEN
        RAISE EXCEPTION 'AESTHETIC:PHOTO_NOT_FOUND|%', p_id;
    END IF;
    PERFORM public.aesthetic_session_guard_open(v_session);
    RETURN QUERY DELETE FROM public.aesthetic_photos p WHERE p.id = public.aesthetic_photo_id(p_id)
        RETURNING 'photo_' || p.id::text, p.drive_file_id;
END;
$$;


--
-- Name: aesthetic_photo_id(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_photo_id(p_photo_id text) RETURNS bigint
    LANGUAGE sql IMMUTABLE
    AS $_$
    SELECT CASE WHEN p_photo_id ~ '^(photo_)?[0-9]+$' THEN regexp_replace(p_photo_id, '^photo_', '')::bigint END;
$_$;


--
-- Name: aesthetic_photo_set_alignment(text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_photo_set_alignment(p_id text, p_alignment jsonb) RETURNS TABLE(id text, alignment jsonb)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_session bigint;
BEGIN
    SELECT p.session_id INTO v_session FROM public.aesthetic_photos p WHERE p.id = public.aesthetic_photo_id(p_id);
    IF v_session IS NULL THEN
        RAISE EXCEPTION 'AESTHETIC:PHOTO_NOT_FOUND|%', p_id;
    END IF;
    PERFORM public.aesthetic_session_guard_open(v_session);
    RETURN QUERY UPDATE public.aesthetic_photos p
        SET alignment = NULLIF(p_alignment, 'null'::jsonb)
        WHERE p.id = public.aesthetic_photo_id(p_id)
        RETURNING 'photo_' || p.id::text, p.alignment;
END;
$$;


--
-- Name: aesthetic_photos_after_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_photos_after_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.aesthetic_session_events (session_id, type, payload, actor)
        VALUES (NEW.session_id, 'photo_added', jsonb_build_object('view', NEW.view, 'source', NEW.source), NEW.created_by);
        PERFORM public.aesthetic_session_recompute(NEW.session_id);
        RETURN NEW;
    END IF;
    -- Borrada en cascada con su sesión: no queda dónde registrarla
    IF NOT EXISTS (SELECT 1 FROM public.aesthetic_sessions s WHERE s.id = OLD.session_id) THEN
        RETURN OLD;
    END IF;
    INSERT INTO public.aesthetic_session_events (session_id, type, payload)
    VALUES (OLD.session_id, 'photo_removed', jsonb_build_object('view', OLD.view));
    PERFORM public.aesthetic_session_recompute(OLD.session_id);
    RETURN OLD;
END;
$$;


--
-- Name: aesthetic_service_consent_hash(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_service_consent_hash() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.content_sha256 := encode(sha256(convert_to(COALESCE(NEW.title, '') || E'\n' || COALESCE(NEW.text, ''), 'UTF8')), 'hex');
    RETURN NEW;
END;
$$;


--
-- Name: aesthetic_service_consents_after_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_service_consents_after_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    INSERT INTO public.aesthetic_session_events (session_id, type, payload, actor)
    SELECT NEW.session_id, 'consent_signed',
           jsonb_build_object('serviceId', NEW.service_id::text, 'serviceName', NEW.service_name, 'source', sig.source, 'sha256', NEW.content_sha256),
           sig.signed_by
    FROM public.aesthetic_consent_signatures sig WHERE sig.id = NEW.signature_id;
    PERFORM public.aesthetic_session_recompute(NEW.session_id);
    RETURN NEW;
END;
$$;


--
-- Name: aesthetic_session_close(bigint, jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_session_close(p_id bigint, p_payload jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status varchar;
BEGIN
    PERFORM public.aesthetic_session_guard_open(p_id);
    PERFORM public.aesthetic_session_recompute(p_id);
    SELECT s.status INTO v_status FROM public.aesthetic_sessions s WHERE s.id = p_id;
    IF v_status <> 'ready_to_close' THEN
        RAISE EXCEPTION 'AESTHETIC:NOT_READY_TO_CLOSE|%', v_status;
    END IF;

    UPDATE public.aesthetic_sessions s
    SET notes = CASE WHEN p_payload ? 'notes' THEN COALESCE(p_payload->>'notes', '') ELSE s.notes END,
        closed_at = NOW(),
        closed_by = p_user,
        updated_at = NOW(),
        updated_by = p_user
    WHERE s.id = p_id;

    INSERT INTO public.aesthetic_session_events (session_id, type, actor) VALUES (p_id, 'closed', p_user);
    PERFORM public.aesthetic_session_recompute(p_id);
    RETURN public.aesthetic_session_json(p_id);
END;
$$;


--
-- Name: aesthetic_session_delete(bigint, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_session_delete(p_id bigint, p_user uuid) RETURNS TABLE(id bigint, deleted boolean)
    LANGUAGE plpgsql
    AS $$
BEGIN
    PERFORM public.aesthetic_session_guard_open(p_id);
    UPDATE public.aesthetic_sessions s
    SET deleted_at = NOW(), updated_at = NOW(), updated_by = p_user
    WHERE s.id = p_id AND s.deleted_at IS NULL;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_NOT_FOUND|%', p_id;
    END IF;
    RETURN QUERY SELECT p_id, true;
END;
$$;


--
-- Name: aesthetic_session_guard_open(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_session_guard_open(p_session_id bigint) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status varchar;
BEGIN
    SELECT s.status INTO v_status FROM public.aesthetic_sessions s WHERE s.id = p_session_id AND s.deleted_at IS NULL;
    IF v_status IS NULL THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_NOT_FOUND|%', p_session_id;
    END IF;
    IF v_status IN ('closed', 'void') THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_CLOSED|%', v_status;
    END IF;
END;
$$;


--
-- Name: aesthetic_session_json(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_session_json(p_session_id bigint) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
    SELECT jsonb_build_object(
        'id', s.id::text,
        'patientId', s.patient_id::text,
        'date', to_char(s.session_date, 'YYYY-MM-DD'),
        'title', s.title,
        'doctorId', s.doctor_id::text,
        'doctorName', NULLIF(TRIM(COALESCE(d.name, '')), ''),
        'appointmentId', s.appointment_id::text,
        'notes', s.notes,
        'bodyFigure', s.body_figure,
        'status', s.status,
        'completeness', s.completeness,
        'flowVersion', s.flow_version,
        'closedAt', to_char(s.closed_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
        'closedByName', NULLIF(TRIM(COALESCE(cb.name, '')), ''),
        'voidedAt', to_char(s.voided_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
        'voidReason', s.void_reason,
        'invoice', (
            SELECT jsonb_build_object(
                'id', i.id::text,
                'docNo', COALESCE(NULLIF(i.doc_no, ''), i.invoice_ref),
                'total', i.total,
                'paidAmount', COALESCE(i.paid_amount, 0),
                'currency', i.currency,
                'status', i.status,
                'paymentState', i.payment_state,
                'createdAt', to_char(i.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                'serviceIds', COALESCE((
                    SELECT jsonb_agg(DISTINCT ii.service_id::text)
                    FROM public.invoice_items ii
                    WHERE ii.invoice_id = i.id AND ii.service_id IS NOT NULL
                ), '[]'::jsonb)
            )
            FROM public.invoices i
            WHERE i.id = s.invoice_id
        ),
        'createdAt', to_char(s.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
        'updatedAt', to_char(s.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
        'layers', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', l.id::text,
                'serviceId', l.service_id::text,
                'serviceName', COALESCE(NULLIF(sc.name, ''), l.service_name),
                'color', sc.color,
                'productName', l.product_name,
                'unitId', l.unit_id::text,
                'unitSymbol', COALESCE(u.symbol, ''),
                'unitStep', COALESCE(u.step, 1),
                'markingTool', l.marking_tool,
                'lot', l.lot,
                'lotExpiry', to_char(l.lot_expiry, 'YYYY-MM-DD'),
                'depth', l.depth,
                'technique', l.technique,
                'notes', l.notes,
                'marks', COALESCE((
                    SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                        'id', m.id::text,
                        'kind', m.kind,
                        'view', m.view,
                        'x', m.x,
                        'y', m.y,
                        'polygon', m.polygon,
                        'zone', m.zone,
                        'quantity', m.quantity,
                        'productName', m.product_name,
                        'lot', m.lot,
                        'lotExpiry', to_char(m.lot_expiry, 'YYYY-MM-DD'),
                        'depth', m.depth,
                        'technique', m.technique,
                        'notes', m.notes,
                        'createdAt', to_char(m.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                        'createdBy', m.created_by::text
                    )) || jsonb_build_object('zone', m.zone, 'quantity', m.quantity)
                    ORDER BY m.sort_order, m.id)
                    FROM public.aesthetic_marks m WHERE m.layer_id = l.id
                ), '[]'::jsonb)
            ) ORDER BY l.sort_order, l.id)
            FROM public.aesthetic_layers l
            LEFT JOIN public.service_catalog sc ON sc.id = l.service_id
            LEFT JOIN public.measurement_units u ON u.id = l.unit_id
            WHERE l.session_id = s.id
        ), '[]'::jsonb),
        'photos', COALESCE((
            SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'id', 'photo_' || p.id::text,
                'kind', p.kind,
                'view', p.view,
                'fileName', p.file_name,
                'mimeType', p.mime_type,
                'source', p.source,
                'takenAt', to_char(COALESCE(p.taken_at, p.created_at), 'YYYY-MM-DD"T"HH24:MI:SS'),
                'createdAt', to_char(p.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                'alignment', p.alignment
            )) ORDER BY p.created_at, p.id)
            FROM public.aesthetic_photos p WHERE p.session_id = s.id
        ), '[]'::jsonb),
        'consents', COALESCE((
            SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'serviceId', c.service_id::text,
                'serviceName', c.service_name,
                'title', c.title,
                'text', c.text,
                'templateUpdatedAt', to_char(c.template_updated_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                'contentSha256', c.content_sha256,
                'signatureId', sig.id::text,
                'signatureFileId', 'consentsig_' || sig.id::text,
                'signatureSource', sig.source,
                'reusedFromSignatureId', sig.reused_from_id::text,
                'signerName', sig.signer_name,
                'signedAt', to_char(sig.signed_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                'allowsClinicalPhotos', sig.allows_clinical_photos,
                'allowsMarketingPhotos', sig.allows_marketing_photos
            )) ORDER BY sig.signed_at, c.service_id)
            FROM public.aesthetic_service_consents c
            JOIN public.aesthetic_consent_signatures sig ON sig.id = c.signature_id
            WHERE c.session_id = s.id
              AND EXISTS (SELECT 1 FROM public.aesthetic_layers l WHERE l.session_id = s.id AND l.service_id = c.service_id)
        ), '[]'::jsonb),
        'photoConsent', (
            SELECT jsonb_build_object(
                'allowsClinicalPhotos', sig.allows_clinical_photos,
                'allowsMarketingPhotos', sig.allows_marketing_photos,
                'signerName', sig.signer_name,
                'signedAt', to_char(sig.signed_at, 'YYYY-MM-DD"T"HH24:MI:SS')
            )
            FROM public.aesthetic_consent_signatures sig
            WHERE sig.session_id = s.id
            ORDER BY sig.signed_at DESC, sig.id DESC
            LIMIT 1
        ),
        'sessionNotes', COALESCE((
            SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'id', n.id::text,
                'body', n.body,
                'kind', n.kind,
                'createdAt', to_char(n.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                'createdByName', NULLIF(TRIM(COALESCE(nu.name, '')), '')
            )) ORDER BY n.created_at, n.id)
            FROM public.aesthetic_session_notes n
            LEFT JOIN public.users nu ON nu.id = n.created_by
            WHERE n.session_id = s.id
        ), '[]'::jsonb),
        'events', COALESCE((
            SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
                'id', e.id::text,
                'type', e.type,
                'payload', e.payload,
                'at', to_char(e.at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                'actorName', NULLIF(TRIM(COALESCE(eu.name, '')), '')
            )) ORDER BY e.at, e.id)
            FROM public.aesthetic_session_events e
            LEFT JOIN public.users eu ON eu.id = e.actor
            WHERE e.session_id = s.id
        ), '[]'::jsonb)
    )
    FROM public.aesthetic_sessions s
    LEFT JOIN public.users d ON d.id = s.doctor_id
    LEFT JOIN public.users cb ON cb.id = s.closed_by
    WHERE s.id = p_session_id AND s.deleted_at IS NULL;
$$;


--
-- Name: aesthetic_session_link_invoice(bigint, integer, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_session_link_invoice(p_id bigint, p_invoice_id integer, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status  varchar;
    v_patient uuid;
    v_current integer;
    v_doc_no  text;
BEGIN
    -- FOR UPDATE: dos cobros simultáneos no pueden dejar la sesión con la factura equivocada
    SELECT s.status, s.patient_id, s.invoice_id INTO v_status, v_patient, v_current
    FROM public.aesthetic_sessions s
    WHERE s.id = p_id AND s.deleted_at IS NULL
    FOR UPDATE;
    IF v_status IS NULL THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_NOT_FOUND|%', p_id;
    END IF;
    IF v_status = 'void' THEN
        RAISE EXCEPTION 'AESTHETIC:SESSION_CLOSED|void';
    END IF;

    SELECT COALESCE(NULLIF(i.doc_no, ''), i.invoice_ref) INTO v_doc_no
    FROM public.invoices i
    WHERE i.id = p_invoice_id AND i.is_sales = true AND i.user_id = v_patient;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'AESTHETIC:INVOICE_NOT_FOUND|%', p_invoice_id;
    END IF;

    IF v_current IS NOT NULL AND v_current <> p_invoice_id THEN
        RAISE EXCEPTION 'AESTHETIC:INVOICE_ALREADY_LINKED|%', v_current;
    END IF;

    IF v_current IS NULL THEN
        UPDATE public.aesthetic_sessions SET invoice_id = p_invoice_id WHERE id = p_id;
        INSERT INTO public.aesthetic_session_events (session_id, type, payload, actor)
        VALUES (p_id, 'invoice_linked', jsonb_build_object('docNo', v_doc_no), p_user);
    END IF;

    RETURN public.aesthetic_session_json(p_id);
END;
$$;


--
-- Name: aesthetic_session_recompute(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_session_recompute(p_session_id bigint) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_closed          boolean;
    v_voided          boolean;
    v_layers          integer;
    v_consent_ok      boolean;
    v_any_mark        boolean;
    v_all_marked      boolean;
    v_any_photo       boolean;
    v_photos_declined boolean;
    v_body_only       boolean;
    v_photos_ok       boolean;
    v_status          varchar;
BEGIN
    SELECT s.closed_at IS NOT NULL, s.voided_at IS NOT NULL INTO v_closed, v_voided
    FROM public.aesthetic_sessions s WHERE s.id = p_session_id;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT COUNT(*) INTO v_layers FROM public.aesthetic_layers l WHERE l.session_id = p_session_id;

    v_consent_ok := v_layers > 0 AND NOT EXISTS (
        SELECT 1 FROM public.aesthetic_layers l
        WHERE l.session_id = p_session_id
          AND (l.service_id IS NULL OR NOT EXISTS (
              SELECT 1 FROM public.aesthetic_service_consents c
              WHERE c.session_id = p_session_id AND c.service_id = l.service_id)));

    v_any_mark := EXISTS (
        SELECT 1 FROM public.aesthetic_marks m JOIN public.aesthetic_layers l ON l.id = m.layer_id
        WHERE l.session_id = p_session_id);

    v_all_marked := v_layers > 0 AND NOT EXISTS (
        SELECT 1 FROM public.aesthetic_layers l
        WHERE l.session_id = p_session_id
          AND NOT EXISTS (SELECT 1 FROM public.aesthetic_marks m WHERE m.layer_id = l.id AND COALESCE(m.quantity, 0) > 0));

    v_any_photo := EXISTS (SELECT 1 FROM public.aesthetic_photos p WHERE p.session_id = p_session_id);

    -- La misma firma que aesthetic_session_json() devuelve como photoConsent: la última
    v_photos_declined := COALESCE((
        SELECT sig.allows_clinical_photos = false
        FROM public.aesthetic_consent_signatures sig
        WHERE sig.session_id = p_session_id
        ORDER BY sig.signed_at DESC, sig.id DESC
        LIMIT 1
    ), false);

    v_body_only := v_any_mark AND NOT EXISTS (
        SELECT 1 FROM public.aesthetic_marks m JOIN public.aesthetic_layers l ON l.id = m.layer_id
        WHERE l.session_id = p_session_id AND m.view NOT IN ('bodyFront', 'bodyBack'));

    v_photos_ok := v_any_photo OR v_photos_declined OR v_body_only;

    v_status := CASE
        WHEN v_voided THEN 'void'
        WHEN v_closed THEN 'closed'
        WHEN v_any_mark AND v_consent_ok AND v_all_marked AND v_photos_ok THEN 'ready_to_close'
        WHEN v_any_mark THEN 'in_treatment'
        WHEN v_consent_ok THEN 'consented'
        ELSE 'draft'
    END;

    UPDATE public.aesthetic_sessions s
    SET status = v_status,
        completeness = (CASE WHEN v_consent_ok THEN 25 ELSE 0 END)
                     + (CASE WHEN v_photos_ok THEN 25 ELSE 0 END)
                     + (CASE WHEN v_all_marked THEN 25 ELSE 0 END)
                     + (CASE WHEN v_closed THEN 25 ELSE 0 END)
    WHERE s.id = p_session_id;
END;
$$;


--
-- Name: aesthetic_session_save(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_session_save(p_payload jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id       bigint := NULLIF(p_payload->>'id', '')::bigint;
    v_patient  uuid := NULLIF(p_payload->>'patientId', '')::uuid;
    v_date     date := NULLIF(p_payload->>'date', '')::date;
    v_flow     smallint;
    v_layer    jsonb;
    v_mark     jsonb;
    v_layer_id bigint;
    v_service  integer;
    v_li       integer := 0;
    v_mi       integer;
BEGIN
    IF v_patient IS NULL THEN
        RAISE EXCEPTION 'AESTHETIC:PATIENT_REQUIRED|';
    END IF;
    IF v_date IS NULL THEN
        RAISE EXCEPTION 'AESTHETIC:DATE_REQUIRED|';
    END IF;

    IF v_id IS NULL THEN
        INSERT INTO public.aesthetic_sessions
            (patient_id, doctor_id, appointment_id, session_date, title, notes, body_figure, flow_version, status, created_by, updated_by)
        VALUES (v_patient,
                NULLIF(p_payload->>'doctorId', '')::uuid,
                NULLIF(p_payload->>'appointmentId', '')::integer,
                v_date,
                COALESCE(p_payload->>'title', ''),
                COALESCE(p_payload->>'notes', ''),
                NULLIF(p_payload->>'bodyFigure', ''),
                2, 'draft',
                p_user, p_user)
        RETURNING id INTO v_id;
        INSERT INTO public.aesthetic_session_events (session_id, type, actor) VALUES (v_id, 'created', p_user);
    ELSE
        PERFORM public.aesthetic_session_guard_open(v_id);
        UPDATE public.aesthetic_sessions s
        SET doctor_id = NULLIF(p_payload->>'doctorId', '')::uuid,
            appointment_id = NULLIF(p_payload->>'appointmentId', '')::integer,
            session_date = v_date,
            title = COALESCE(p_payload->>'title', ''),
            notes = COALESCE(p_payload->>'notes', ''),
            body_figure = NULLIF(p_payload->>'bodyFigure', ''),
            updated_at = NOW(),
            updated_by = p_user
        WHERE s.id = v_id AND s.patient_id = v_patient AND s.deleted_at IS NULL;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'AESTHETIC:SESSION_NOT_FOUND|%', v_id;
        END IF;
        DELETE FROM public.aesthetic_layers l WHERE l.session_id = v_id;
    END IF;

    SELECT s.flow_version INTO v_flow FROM public.aesthetic_sessions s WHERE s.id = v_id;

    FOR v_layer IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload->'layers', '[]'::jsonb)) LOOP
        v_li := v_li + 1;
        v_service := NULLIF(v_layer->>'serviceId', '')::integer;

        -- Consentimiento primero: sin firma del servicio no se marca
        IF v_flow >= 2 AND jsonb_array_length(COALESCE(v_layer->'marks', '[]'::jsonb)) > 0 AND (
            v_service IS NULL OR NOT EXISTS (
                SELECT 1 FROM public.aesthetic_service_consents c WHERE c.session_id = v_id AND c.service_id = v_service)
        ) THEN
            RAISE EXCEPTION 'AESTHETIC:CONSENT_REQUIRED|%', COALESCE(v_layer->>'serviceName', v_layer->>'serviceId', '');
        END IF;

        BEGIN
            INSERT INTO public.aesthetic_layers
                (session_id, service_id, service_name, product_name, unit_id, marking_tool,
                 lot, lot_expiry, depth, technique, notes, sort_order)
            VALUES (v_id,
                    v_service,
                    COALESCE(v_layer->>'serviceName', ''),
                    COALESCE(v_layer->>'productName', ''),
                    NULLIF(v_layer->>'unitId', '')::integer,
                    COALESCE(NULLIF(v_layer->>'markingTool', ''), 'point'),
                    NULLIF(v_layer->>'lot', ''),
                    NULLIF(v_layer->>'lotExpiry', '')::date,
                    NULLIF(v_layer->>'depth', ''),
                    NULLIF(v_layer->>'technique', ''),
                    NULLIF(v_layer->>'notes', ''),
                    v_li)
            RETURNING id INTO v_layer_id;
        EXCEPTION WHEN unique_violation THEN
            RAISE EXCEPTION 'AESTHETIC:DUPLICATE_SERVICE_LAYER|%', v_layer->>'serviceId';
        END;

        v_mi := 0;
        FOR v_mark IN SELECT * FROM jsonb_array_elements(COALESCE(v_layer->'marks', '[]'::jsonb)) LOOP
            v_mi := v_mi + 1;
            IF v_mark->>'kind' = 'area' AND (jsonb_typeof(v_mark->'polygon') IS DISTINCT FROM 'array' OR jsonb_array_length(v_mark->'polygon') < 3) THEN
                RAISE EXCEPTION 'AESTHETIC:INVALID_AREA|capa %, marca %', v_li, v_mi;
            END IF;
            IF v_mark->>'kind' = 'line' AND (jsonb_typeof(v_mark->'polygon') IS DISTINCT FROM 'array' OR jsonb_array_length(v_mark->'polygon') <> 2) THEN
                RAISE EXCEPTION 'AESTHETIC:INVALID_LINE|capa %, marca %', v_li, v_mi;
            END IF;
            INSERT INTO public.aesthetic_marks
                (layer_id, kind, view, x, y, polygon, zone, quantity,
                 product_name, lot, lot_expiry, depth, technique, notes, sort_order, created_at, created_by)
            VALUES (v_layer_id,
                    COALESCE(NULLIF(v_mark->>'kind', ''), 'point'),
                    v_mark->>'view',
                    (v_mark->>'x')::numeric,
                    (v_mark->>'y')::numeric,
                    CASE WHEN v_mark->>'kind' IN ('area', 'line') THEN v_mark->'polygon' END,
                    NULLIF(v_mark->>'zone', ''),
                    NULLIF(v_mark->>'quantity', '')::numeric,
                    NULLIF(TRIM(v_mark->>'productName'), ''),
                    NULLIF(v_mark->>'lot', ''),
                    NULLIF(v_mark->>'lotExpiry', '')::date,
                    NULLIF(v_mark->>'depth', ''),
                    NULLIF(v_mark->>'technique', ''),
                    NULLIF(v_mark->>'notes', ''),
                    v_mi,
                    COALESCE(NULLIF(v_mark->>'createdAt', '')::timestamp, NOW()::timestamp),
                    COALESCE(NULLIF(v_mark->>'createdBy', '')::uuid, p_user));
        END LOOP;
    END LOOP;

    PERFORM public.aesthetic_session_recompute(v_id);
    RETURN public.aesthetic_session_json(v_id);
END;
$$;


--
-- Name: aesthetic_session_void(bigint, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_session_void(p_id bigint, p_reason text, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
BEGIN
    PERFORM public.aesthetic_session_guard_open(p_id);
    IF TRIM(COALESCE(p_reason, '')) = '' THEN
        RAISE EXCEPTION 'AESTHETIC:VOID_REASON_REQUIRED|';
    END IF;
    UPDATE public.aesthetic_sessions s
    SET voided_at = NOW(), voided_by = p_user, void_reason = TRIM(p_reason), updated_at = NOW(), updated_by = p_user
    WHERE s.id = p_id;
    INSERT INTO public.aesthetic_session_events (session_id, type, payload, actor)
    VALUES (p_id, 'voided', jsonb_build_object('reason', TRIM(p_reason)), p_user);
    PERFORM public.aesthetic_session_recompute(p_id);
    RETURN public.aesthetic_session_json(p_id);
END;
$$;


--
-- Name: aesthetic_sessions_list(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.aesthetic_sessions_list(p_patient_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
    SELECT COALESCE(jsonb_agg(public.aesthetic_session_json(s.id) ORDER BY s.session_date, s.created_at), '[]'::jsonb)
    FROM public.aesthetic_sessions s
    WHERE s.patient_id = p_patient_id AND s.deleted_at IS NULL;
$$;


--
-- Name: alert_gen_lab_order_past_due(date, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.alert_gen_lab_order_past_due(p_target_date date, p_rule_id integer, p_order_id integer DEFAULT NULL::integer) RETURNS TABLE(rule_id integer, reference_table text, reference_id text, user_id uuid, alert_date date, occurrence_key text, event_date timestamp without time zone, occurrence_mode text, title text, priority text, description text, details_json jsonb)
    LANGUAGE sql STABLE
    AS $$
    WITH due AS (
        SELECT a AS alert, o.id AS order_id, o.due_date,
               CASE WHEN a.repeat_every_days IS NULL THEN 0
                    ELSE ((p_target_date - o.due_date - 1) / a.repeat_every_days)
               END AS k
        FROM public.lab_stage_alerts a
        JOIN public.lab_stages s ON s.id = a.stage_id AND s.is_active AND s.kind <> 'final'
        JOIN public.lab_orders o ON o.current_stage_id = s.id AND NOT o.is_deleted
        WHERE a.trigger = 'due'
          AND o.due_date IS NOT NULL
          AND o.due_date < p_target_date
          AND (p_order_id IS NULL OR o.id = p_order_id)
    ),
    due_rows AS (
        SELECT d.*, 'due:' || to_char(d.due_date, 'YYYY-MM-DD') || ':' || d.k AS occ, to_jsonb(v) AS j
        FROM due d
        JOIN public.v_lab_orders v ON v.id = d.order_id
    )
    SELECT p_rule_id,
           'lab_orders'::text,
           r.order_id::text,
           (r.j->>'patient_id')::uuid,
           p_target_date,
           r.occ,
           r.due_date::timestamp,
           'event'::text,
           c->>'title',
           c->>'priority',
           c->>'summary',
           jsonb_build_object('data', r.j, 'trigger', 'due', 'staff_dispatch', c->'staff_dispatch')
    FROM due_rows r
    CROSS JOIN LATERAL public.lab_stage_alert_content(r.alert, r.j) AS c
    WHERE NOT EXISTS (
        SELECT 1 FROM public.alert_instances ai
        WHERE ai.rule_id = p_rule_id
          AND ai.reference_table = 'lab_orders'
          AND ai.reference_id = r.order_id::text
          AND ai.occurrence_key = r.occ);
$$;


--
-- Name: FUNCTION alert_gen_lab_order_past_due(p_target_date date, p_rule_id integer, p_order_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.alert_gen_lab_order_past_due(p_target_date date, p_rule_id integer, p_order_id integer) IS 'Generador de la regla LAB_ORDER_PAST_DUE (Alert Scheduler): órdenes con la fecha de entrega vencida, no finales, cuya etapa tiene la alerta "entrega vencida".';


--
-- Name: alert_gen_lab_stage_overdue(date, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.alert_gen_lab_stage_overdue(p_target_date date, p_rule_id integer) RETURNS TABLE(rule_id integer, reference_table text, reference_id text, user_id uuid, alert_date date, occurrence_key text, event_date timestamp without time zone, occurrence_mode text, title text, priority text, description text, details_json jsonb)
    LANGUAGE sql STABLE
    AS $$
    WITH at_t AS (
        SELECT (p_target_date::timestamp AT TIME ZONE 'America/Montevideo') AS ts
    ),
    due AS (
        SELECT a AS alert, o.id AS order_id, o.due_date, by_due.v AS by_due,
               (SELECT max(h.id) FROM public.lab_order_stage_history h
                WHERE h.lab_order_id = o.id AND h.to_stage_id = o.current_stage_id) AS hist_id,
               CASE WHEN a.repeat_every_days IS NULL THEN 0
                    WHEN by_due.v THEN (p_target_date - o.due_date - 1) / a.repeat_every_days
                    ELSE floor(extract(epoch FROM (at_t.ts - o.stage_entered_at - make_interval(days => s.overdue_days)))
                               / (86400 * a.repeat_every_days))::integer
               END AS k
        FROM public.lab_stage_alerts a
        JOIN public.lab_stages s ON s.id = a.stage_id AND s.is_active AND s.kind <> 'final'
        JOIN public.lab_orders o ON o.current_stage_id = s.id AND NOT o.is_deleted
        CROSS JOIN at_t
        -- En la etapa donde se fijó la fecha de entrega, el plazo es esa fecha.
        CROSS JOIN LATERAL (SELECT (o.due_date IS NOT NULL AND o.due_stage_id = o.current_stage_id) AS v) by_due
        WHERE a.trigger = 'dwell'
          AND CASE WHEN by_due.v THEN o.due_date < p_target_date
                   ELSE s.overdue_days IS NOT NULL
                        AND at_t.ts - o.stage_entered_at > make_interval(days => s.overdue_days)
              END
    ),
    due_rows AS (
        -- Con fecha de entrega, la fecha va en la clave: si se corre la fecha y
        -- vuelve a vencer, sale una alerta nueva.
        SELECT d.*,
               'dwell:' || COALESCE(d.hist_id, 0) || ':'
                   || CASE WHEN d.by_due THEN 'due' || to_char(d.due_date, 'YYYYMMDD') || ':' ELSE '' END
                   || d.k AS occ,
               to_jsonb(v) AS j,
               -- El texto (título, resumen, aviso) es el de "entrega vencida".
               CASE WHEN d.by_due THEN jsonb_populate_record(d.alert, '{"trigger": "due"}'::jsonb) ELSE d.alert END AS content_alert
        FROM due d
        JOIN public.v_lab_orders v ON v.id = d.order_id
    )
    SELECT p_rule_id,
           'lab_orders'::text,
           r.order_id::text,
           (r.j->>'patient_id')::uuid,
           p_target_date,
           r.occ,
           CASE WHEN r.by_due THEN r.due_date::timestamp
                ELSE (r.j->>'stage_entered_at')::timestamptz AT TIME ZONE 'UTC' END,
           'event'::text,
           c->>'title',
           c->>'priority',
           c->>'summary',
           jsonb_build_object('data', r.j, 'trigger', CASE WHEN r.by_due THEN 'due' ELSE 'dwell' END,
                              'staff_dispatch', c->'staff_dispatch')
    FROM due_rows r
    CROSS JOIN LATERAL public.lab_stage_alert_content(r.content_alert, r.j) AS c
    WHERE NOT EXISTS (
        SELECT 1 FROM public.alert_instances ai
        WHERE ai.rule_id = p_rule_id
          AND ai.reference_table = 'lab_orders'
          AND ai.reference_id = r.order_id::text
          AND ai.occurrence_key = r.occ);
$$;


--
-- Name: FUNCTION alert_gen_lab_stage_overdue(p_target_date date, p_rule_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.alert_gen_lab_stage_overdue(p_target_date date, p_rule_id integer) IS 'Generador de la regla LAB_STAGE_OVERDUE (Alert Scheduler): órdenes atrasadas en su etapa (más de overdue_days o, en la etapa donde se fijó la fecha de entrega, pasada esa fecha) con alerta "por permanencia" configurada.';


--
-- Name: alert_rules_managed_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.alert_rules_managed_guard() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF COALESCE(current_setting('invokeia.managed_alert_rules', true), '') = 'on'
       OR NULLIF(OLD.condition_config->>'managed_by', '') IS NULL THEN
        RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'ALERT_RULES:MANAGED_RULE|%', OLD.code;
    END IF;
    IF NEW.condition_config IS DISTINCT FROM OLD.condition_config
       OR NEW.source_table IS DISTINCT FROM OLD.source_table
       OR NEW.code IS DISTINCT FROM OLD.code
       OR NEW.category_id IS DISTINCT FROM OLD.category_id
       OR NEW.recurrence_type IS DISTINCT FROM OLD.recurrence_type
       OR NEW.days_before IS DISTINCT FROM OLD.days_before
       OR NEW.days_after IS DISTINCT FROM OLD.days_after
       OR NEW.auto_send_email IS DISTINCT FROM OLD.auto_send_email
       OR NEW.auto_send_sms IS DISTINCT FROM OLD.auto_send_sms THEN
        RAISE EXCEPTION 'ALERT_RULES:MANAGED_RULE|%', OLD.code;
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: alert_staff_dispatch_claim(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.alert_staff_dispatch_claim(p_local_now text DEFAULT NULL::text) RETURNS SETOF jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_ai         record;
    v_spec       jsonb;
    v_now_local  timestamp := COALESCE(NULLIF(p_local_now, '')::timestamp, now() AT TIME ZONE 'America/Montevideo');
    v_notif      jsonb;
    v_recipients jsonb;
    v_email_tpl  jsonb;
    v_wa_tpl     jsonb;
    v_category   text;
    v_cfg        jsonb;
BEGIN
    SELECT jsonb_build_object(
        'email_auto_send_enabled', COALESCE(LOWER(MAX(value) FILTER (WHERE key = 'alert_email_auto_send_enabled')), 'false') = 'true',
        'email_test_mode', COALESCE(LOWER(MAX(value) FILTER (WHERE key = 'alert_email_test_mode_enabled')), 'false') = 'true',
        'email_test_whitelist', COALESCE(MAX(value) FILTER (WHERE key = 'alert_email_test_whitelist'), ''),
        'whatsapp_test_mode', COALESCE(LOWER(MAX(value) FILTER (WHERE key = 'whatsapp_test_mode_enabled')), 'false') = 'true',
        'whatsapp_test_whitelist', COALESCE(MAX(value) FILTER (WHERE key = 'whatsapp_test_phone_whitelist'), ''))
    INTO v_cfg
    FROM public.system_configurations
    WHERE key IN ('alert_email_auto_send_enabled', 'alert_email_test_mode_enabled', 'alert_email_test_whitelist',
                  'whatsapp_test_mode_enabled', 'whatsapp_test_phone_whitelist');

    FOR v_ai IN
        WITH picked AS (
            SELECT ai.id
            FROM public.alert_instances ai
            WHERE ai.staff_dispatched_at IS NULL
              AND ai.details_json ? 'staff_dispatch'
              AND ai.status = 'PENDING'
              AND ai.created_at >= (now() AT TIME ZONE 'America/Montevideo') - interval '7 days'
            ORDER BY ai.id
            FOR UPDATE SKIP LOCKED
        )
        UPDATE public.alert_instances ai
        SET staff_dispatched_at = now()
        FROM picked
        WHERE ai.id = picked.id
        RETURNING ai.*
    LOOP
        v_spec := v_ai.details_json->'staff_dispatch';

        SELECT ac.notification_category_slug INTO v_category
        FROM public.alert_rules ar
        LEFT JOIN public.alert_categories ac ON ac.id = ar.category_id
        WHERE ar.id = v_ai.rule_id;

        -- Destinatarios: usuarios activos de los roles + usuarios sueltos, sin repetidos.
        WITH ids AS (
            SELECT ur.user_id AS uid
            FROM public.user_roles ur
            WHERE ur.role_id IN (SELECT jsonb_array_elements_text(COALESCE(v_spec->'recipient_role_ids', '[]'::jsonb))::integer)
              AND COALESCE(ur.is_active, true)
            UNION
            SELECT jsonb_array_elements_text(COALESCE(v_spec->'recipient_user_ids', '[]'::jsonb))::uuid
        ),
        r AS (
            SELECT u.id AS user_id, u.name, NULLIF(btrim(u.email), '') AS email,
                   COALESCE(u.email_bounced, false) AS email_bounced,
                   NULLIF(btrim(u.phone_number), '') AS phone
            FROM ids
            JOIN public.users u ON u.id = ids.uid
            WHERE COALESCE(u.is_active, true)
        ),
        n AS (
            INSERT INTO public.notifications (user_id, type, status, priority, patient_id, metadata, created_at, read_at)
            SELECT r.user_id,
                   v_spec->'notification'->>'type',
                   'pending',
                   COALESCE(v_spec->'notification'->>'priority', v_ai.priority, 'MEDIUM'),
                   COALESCE(NULLIF(v_spec->'notification'->>'patient_id', '')::uuid, v_ai.patient_id),
                   COALESCE(v_spec->'notification'->'metadata', '{}'::jsonb)
                       || jsonb_build_object('alert_instance_id', v_ai.id),
                   v_now_local,
                   NULL
            FROM r
            WHERE COALESCE((v_spec->'channels'->>'in_app')::boolean, false)
              AND NULLIF(v_spec->'notification'->>'type', '') IS NOT NULL
            RETURNING *
        )
        SELECT COALESCE(jsonb_agg(jsonb_build_object(
                   'user_id', r.user_id, 'name', r.name, 'email', r.email,
                   'email_bounced', r.email_bounced, 'phone', r.phone,
                   'notification', (SELECT to_jsonb(n) FROM n WHERE n.user_id = r.user_id LIMIT 1))), '[]'::jsonb)
        INTO v_recipients
        FROM r;

        SELECT to_jsonb(x) INTO v_email_tpl FROM (
            SELECT ct.id, ct.subject, ct.body_html, ct.body_text
            FROM public.communication_templates ct
            WHERE ct.id = NULLIF(v_spec->>'email_template_id', '')::integer AND ct.type = 'EMAIL' AND ct.is_active
        ) x;
        SELECT to_jsonb(x) INTO v_wa_tpl FROM (
            SELECT ct.id, ct.code, COALESCE(ct.provider_language, 'es') AS language, ct.variables_schema
            FROM public.communication_templates ct
            WHERE ct.id = NULLIF(v_spec->>'whatsapp_template_id', '')::integer AND ct.type = 'WHATSAPP' AND ct.is_active
        ) x;

        RETURN NEXT jsonb_build_object(
            'alert_instance_id', v_ai.id,
            'title', v_ai.title,
            'summary', v_ai.summary,
            'category_slug', v_category,
            'channels', COALESCE(v_spec->'channels', '{}'::jsonb),
            -- Canal por categoría: solo si la categoría tiene slug y la clínica lo apagó.
            'email_channel_enabled', v_category IS NULL OR COALESCE((
                SELECT g.is_enabled FROM public.global_notification_settings g
                WHERE g.channel_slug = 'email' AND g.category_slug = v_category LIMIT 1), true),
            'whatsapp_channel_enabled', v_category IS NULL OR COALESCE((
                SELECT g.is_enabled FROM public.global_notification_settings g
                WHERE g.channel_slug = 'whatsapp' AND g.category_slug = v_category LIMIT 1), true),
            'notification_type', v_spec->'notification'->>'type',
            'fields', COALESCE(v_spec->'fields', '{}'::jsonb),
            'lines', COALESCE(v_spec->'lines', '[]'::jsonb),
            'email_template_id', NULLIF(v_spec->>'email_template_id', '')::integer,
            'email_template', v_email_tpl,
            'whatsapp_template_id', NULLIF(v_spec->>'whatsapp_template_id', '')::integer,
            'whatsapp_template', v_wa_tpl,
            'clinic_name', (SELECT c.name FROM public.clinic c ORDER BY c.id LIMIT 1),
            'config', v_cfg,
            'recipients', v_recipients);
    END LOOP;
END;
$$;


--
-- Name: FUNCTION alert_staff_dispatch_claim(p_local_now text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.alert_staff_dispatch_claim(p_local_now text) IS 'Toma (una sola vez) las alertas PENDIENTES con details_json.staff_dispatch, crea sus notificaciones del sistema y devuelve destinatarios y plantillas para el flujo "Alert Staff Notify".';


--
-- Name: base64_encode_inline(bytea); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.base64_encode_inline(data bytea) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    AS $$
BEGIN
    RETURN REPLACE(ENCODE(data, 'base64'), E'\n', '');
END;
$$;


--
-- Name: calculate_converted_amount_misc(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.calculate_converted_amount_misc() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.exchange_rate IS NOT NULL AND NEW.exchange_rate != 1 THEN
        NEW.converted_amount := ROUND(NEW.amount * NEW.exchange_rate, 2);
    ELSE
        NEW.converted_amount := NEW.amount;
    END IF;
    
    IF NEW.transaction_currency IS NULL THEN
        NEW.transaction_currency := NEW.currency;
    END IF;
    
    RETURN NEW;
END;
$$;


--
-- Name: check_service_is_workflow(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_service_is_workflow() RETURNS trigger
    LANGUAGE plpgsql
    AS $$ BEGIN IF (SELECT service_type FROM public.service_catalog WHERE id = NEW.service_id) <> 'workflow' THEN RAISE EXCEPTION 'El servicio id=% no es de tipo workflow', NEW.service_id; END IF; RETURN NEW; END; $$;


--
-- Name: complete_miscellaneous_transaction(integer, uuid, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.complete_miscellaneous_transaction(p_transaction_id integer, p_completed_by uuid, p_cash_session_id integer, p_payment_method_id integer) RETURNS TABLE(transaction_id integer, cash_movement_id integer, success boolean, message text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_transaction RECORD;
    v_cash_mov_id INTEGER;
    v_mov_type VARCHAR(20);
    v_final_amount NUMERIC(12,2);
    v_is_return BOOLEAN;
BEGIN
    -- 1. Obtener datos de la transacción
    SELECT
        mt.*,
        mc.category_type
    INTO v_transaction
    FROM miscellaneous_transactions mt
    JOIN miscellaneous_categories mc ON mt.category_id = mc.id
    WHERE mt.id = p_transaction_id;

    -- Validaciones iniciales
    IF NOT FOUND THEN
        RETURN QUERY SELECT p_transaction_id, NULL::INTEGER, false, 'Transacción no encontrada';
        RETURN;
    END IF;

    IF v_transaction.status != 'pending' THEN
        RETURN QUERY SELECT p_transaction_id, NULL::INTEGER, false,
            'La transacción no está en estado pendiente';
        RETURN;
    END IF;

    -- 2. Determinar monto base
    v_final_amount := ABS(COALESCE(v_transaction.converted_amount, v_transaction.amount));

    -- 3. Determinar tipo y signo final
    IF v_transaction.category_type = 'income' THEN
        v_mov_type := 'income';
        -- v_final_amount se queda positivo
    ELSE
        v_mov_type := 'expense';
        v_final_amount := v_final_amount * -1; -- Forzamos negativo para gastos
    END IF;

    -- Nota: v_is_return se mantiene por si el monto original era negativo
    -- o para lógica de descripción, aunque el signo final ya está controlado.
    v_is_return := (COALESCE(v_transaction.converted_amount, v_transaction.amount) < 0);

    -- 4. Actualizar registro de la transacción
    UPDATE miscellaneous_transactions
    SET
        status = 'completed',
        completed_at = NOW(),
        cash_session_id = p_cash_session_id,
        payment_method_id = p_payment_method_id,
        updated_at = NOW()
    WHERE id = p_transaction_id;

    -- 5. Insertar en movimientos de caja
    INSERT INTO cash_movements (
        cash_session_id,
        type,
        payment_method_id,
        amount,
        description,
        user_id,
        currency,
        is_sales,
        is_trx,
        source_type,
        source_id,
        created_by,
        updated_by
    ) VALUES (
        p_cash_session_id,
        v_mov_type,
        p_payment_method_id,
        v_final_amount,
        (CASE WHEN v_is_return THEN '[DEVOLUCIÓN] ' ELSE '' END) ||
        v_transaction.description ||
        CASE WHEN v_transaction.reference_number IS NOT NULL
             THEN ' (Ref: ' || v_transaction.reference_number || ')'
             ELSE '' END,
        p_completed_by,
        v_transaction.currency,
        (v_mov_type = 'income'), -- TRUE si es income (VENTA), FALSE si es expense
        true,
        'miscellaneous',
        p_transaction_id,
        p_completed_by,
        p_completed_by
    ) RETURNING id INTO v_cash_mov_id;

    RETURN QUERY SELECT
        p_transaction_id,
        v_cash_mov_id,
        true,
        'Transacción completada exitosamente.' ||
        CASE WHEN v_is_return THEN ' (Procesada como devolución)' ELSE '' END;
END;
$$;


--
-- Name: default_phone_calling_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.default_phone_calling_code() RETURNS text
    LANGUAGE sql STABLE
    AS $$
    -- TODO: leerlo de la configuración de la clínica cuando exista el dato.
    SELECT '598'::text
$$;


--
-- Name: FUNCTION default_phone_calling_code(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.default_phone_calling_code() IS 'Código de país (sin +) que se asume para los teléfonos guardados sin prefijo internacional. Fallback 598 (Uruguay).';


--
-- Name: demo_lab_orders_cleanup(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.demo_lab_orders_cleanup() RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE
    c_seed   constant text := 'lab_orders_demo';
    v_ids    integer[];
    v_row    record;
    v_orders integer := 0;
    v_kept   integer := 0;
BEGIN
    -- 1. Órdenes (items e historial caen en cascada). También lo que se haya
    --    generado sobre ellas durante la demo: avisos y notificaciones.
    SELECT array_agg(d.row_key::integer) INTO v_ids
    FROM public.demo_seed_rows d
    WHERE d.seed = c_seed AND d.table_name = 'lab_orders';

    IF v_ids IS NOT NULL THEN
        DELETE FROM public.notifications n
        WHERE n.type = 'lab_order_alert'
          AND n.metadata->>'lab_order_id' = ANY (v_ids::text[]);

        DELETE FROM public.alert_instances ai
        WHERE ai.reference_table = 'lab_orders'
          AND ai.reference_id = ANY (v_ids::text[]);

        DELETE FROM public.lab_orders o WHERE o.id = ANY (v_ids);
        GET DIAGNOSTICS v_orders = ROW_COUNT;
    END IF;

    -- 2. Alertas de etapa creadas por el demo.
    DELETE FROM public.lab_stage_alerts a
    USING public.demo_seed_rows d
    WHERE d.seed = c_seed AND d.table_name = 'lab_stage_alerts'
      AND a.id = d.row_key::integer;

    -- 3. Etapas creadas por el demo. Si durante la demo se dejó ahí una orden
    --    real (o quedó en su historial), no se puede borrar: se desactiva.
    FOR v_row IN
        SELECT s.id, s.name FROM public.lab_stages s
        JOIN public.demo_seed_rows d
          ON d.seed = c_seed AND d.table_name = 'lab_stages' AND d.row_key = s.id::text
    LOOP
        IF EXISTS (SELECT 1 FROM public.lab_orders o WHERE o.current_stage_id = v_row.id)
           OR EXISTS (SELECT 1 FROM public.lab_order_stage_history h
                      WHERE h.to_stage_id = v_row.id OR h.from_stage_id = v_row.id) THEN
            UPDATE public.lab_stages SET is_active = false, updated_at = now() WHERE id = v_row.id;
            v_kept := v_kept + 1;
            RAISE NOTICE 'La etapa "%" tiene órdenes que no son del demo: se desactivó en lugar de borrarla.', v_row.name;
        ELSE
            DELETE FROM public.lab_stages WHERE id = v_row.id;
        END IF;
    END LOOP;

    -- 4. Etapas existentes que el demo modificó: vuelven a su valor anterior.
    UPDATE public.lab_stages s
    SET sort_order   = (d.old_value->>'sort_order')::integer,
        overdue_days = NULLIF(d.old_value->>'overdue_days', '')::integer,
        is_active    = COALESCE((d.old_value->>'is_active')::boolean, s.is_active),
        updated_at   = now()
    FROM public.demo_seed_rows d
    WHERE d.seed = c_seed AND d.table_name = 'lab_stages.update'
      AND s.id = d.row_key::integer;

    -- 5. Servicios: categoría anterior (NULL).
    UPDATE public.service_catalog sc
    SET lab_category_id = NULLIF(d.old_value->>'lab_category_id', '')::uuid
    FROM public.demo_seed_rows d
    WHERE d.seed = c_seed AND d.table_name = 'service_catalog.lab_category_id'
      AND sc.id = d.row_key::integer;

    -- 6. Laboratorios en categorías y categorías.
    DELETE FROM public.group_provider gp
    USING public.demo_seed_rows d
    WHERE d.seed = c_seed AND d.table_name = 'group_provider'
      AND d.row_key = gp.group_id::text || '|' || gp.provider_id::text;

    UPDATE public.groups_prov g
    SET is_lab_category = (d.old_value->>'is_lab_category')::boolean
    FROM public.demo_seed_rows d
    WHERE d.seed = c_seed AND d.table_name = 'groups_prov.update'
      AND g.id = d.row_key::uuid;

    DELETE FROM public.groups_prov g
    USING public.demo_seed_rows d
    WHERE d.seed = c_seed AND d.table_name = 'groups_prov'
      AND g.id = d.row_key::uuid;

    DELETE FROM public.demo_seed_rows WHERE seed = c_seed;

    RETURN format('Demo de laboratorio limpiado: %s órdenes borradas%s.', v_orders,
                  CASE WHEN v_kept > 0 THEN format(', %s etapa(s) desactivada(s) por tener órdenes reales', v_kept) ELSE '' END);
END;
$$;


--
-- Name: f_get_miscellaneous_transactions_paginated(text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.f_get_miscellaneous_transactions_paginated(p_search text DEFAULT ''::text, p_limit integer DEFAULT 10, p_page integer DEFAULT 1) RETURNS TABLE(id integer, doc_no character varying, transaction_date date, amount numeric, currency character varying, transaction_currency character varying, exchange_rate numeric, converted_amount numeric, description text, reference_number character varying, status character varying, category_id integer, category_code character varying, category_name character varying, category_type character varying, beneficiary_name character varying, created_by_name text, created_by_email text, created_at timestamp without time zone, payment_method_id integer, payment_method_name character varying, cash_session_id integer, cash_movement_id integer, tags character varying[], is_recurring boolean, recurrence_pattern character varying, completed_at timestamp without time zone, total_filtered_count bigint)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_offset INT;
BEGIN
    v_offset := (p_page - 1) * p_limit;

    RETURN QUERY
    SELECT 
        mt.id,
        mt.doc_no,
        mt.transaction_date,
        mt.amount,
        mt.currency,
        mt.transaction_currency,
        mt.exchange_rate,
        mt.converted_amount,
        mt.description,
        mt.reference_number,
        mt.status,
        mt.category_id,
        mc.code AS category_code,
        mc.name AS category_name,
        mc.category_type,
        mt.beneficiary AS beneficiary_name,
        u.name AS created_by_name,
        u.email AS created_by_email,
        mt.created_at,
        mt.payment_method_id,
        pm.name AS payment_method_name,
        mt.cash_session_id,
        cm.id AS cash_movement_id,
        mt.tags,
        mt.is_recurring,
        mt.recurrence_pattern,
        mt.completed_at,
        COUNT(*) OVER() AS total_filtered_count
    FROM public.miscellaneous_transactions mt
    INNER JOIN public.miscellaneous_categories mc ON mt.category_id = mc.id
    LEFT JOIN public.users u ON mt.created_by = u.id
    LEFT JOIN public.payment_methods pm ON mt.payment_method_id = pm.id
    LEFT JOIN public.cash_movements cm ON cm.source_id = mt.id AND cm.source_type::text = 'miscellaneous'::text
    WHERE 
        CASE 
            WHEN p_search IS NULL OR p_search = '' THEN TRUE
            ELSE (
                mt.doc_no ILIKE '%' || p_search || '%' OR
                mt.beneficiary ILIKE '%' || p_search || '%' OR
                mt.description ILIKE '%' || p_search || '%' OR
                mt.reference_number ILIKE '%' || p_search || '%' OR
                mc.name ILIKE '%' || p_search || '%' OR
                mc.code ILIKE '%' || p_search || '%' OR
                u.name ILIKE '%' || p_search || '%' OR
                u.email ILIKE '%' || p_search || '%'
            )
        END
    ORDER BY mt.transaction_date DESC, mt.id DESC
    LIMIT p_limit
    OFFSET v_offset;
END;
$$;


--
-- Name: fn_clinic_exceptions_sede_deleted(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_clinic_exceptions_sede_deleted() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    DELETE FROM public.clinic_exceptions
     WHERE COALESCE(sede_ids, ARRAY[sede_id]) <@ ARRAY[OLD.id]::integer[];

    UPDATE public.clinic_exceptions
       SET sede_ids = array_remove(sede_ids, OLD.id),
           sede_id  = CASE WHEN cardinality(array_remove(sede_ids, OLD.id)) = 1
                           THEN (array_remove(sede_ids, OLD.id))[1] END
     WHERE OLD.id = ANY(sede_ids);

    RETURN OLD;
END;
$$;


--
-- Name: fn_get_sequences_paginated(integer, integer, character varying, boolean, timestamp with time zone, timestamp with time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_get_sequences_paginated(p_page_number integer, p_limit integer, p_search_term character varying DEFAULT NULL::character varying, p_active_only boolean DEFAULT true, p_start_date timestamp with time zone DEFAULT NULL::timestamp with time zone, p_end_date timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS TABLE(id integer, name character varying, current_counter bigint, is_active boolean, created_at timestamp with time zone, updated_at timestamp with time zone, document_type public.document_type_enum, pattern character varying, reset_period public.reset_period_enum, total_count bigint)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_offset INTEGER;
BEGIN
    -- Calcular el desplazamiento (Offset)
    v_offset := (p_page_number - 1) * p_limit;

    RETURN QUERY
    WITH filtered_data AS (
        SELECT 
            s.*,
            COUNT(*) OVER() as full_count -- Cuenta el total antes de aplicar LIMIT y OFFSET
        FROM public.sequences s
        WHERE 
            -- Filtro de Activos
            (s.is_active = p_active_only)
            -- Filtro de Búsqueda (Buscamos en nombre y patrón)
            AND (
                p_search_term IS NULL 
                OR s.name ILIKE '%' || p_search_term || '%' 
                OR s.pattern ILIKE '%' || p_search_term || '%'
                OR s.document_type::TEXT ILIKE '%' || p_search_term || '%'
            )
            -- Filtro de Rango de Fechas
            AND (p_start_date IS NULL OR s.created_at >= p_start_date)
            AND (p_end_date IS NULL OR s.created_at <= p_end_date)
    )
    SELECT 
        fd.id, fd.name, fd.current_counter, fd.is_active, 
        fd.created_at, fd.updated_at, fd.document_type, 
        fd.pattern, fd.reset_period, fd.full_count
    FROM filtered_data fd
    ORDER BY fd.created_at DESC
    LIMIT p_limit
    OFFSET v_offset;
END;
$$;


--
-- Name: fn_manage_biweekly_logic(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.fn_manage_biweekly_logic() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.recurrence = 'biweekly'::recurrence_type THEN
        -- Comprobamos si ya es lunes (isodow = 1)
        IF EXTRACT(isodow FROM NEW.start_date) = 1 THEN
            NEW.biweekly_reference_date := NEW.start_date;
        ELSE
            -- Si no es lunes, truncamos al lunes de esa misma semana
            NEW.biweekly_reference_date := date_trunc('week', NEW.start_date)::date;
        END IF;
    ELSE
        NEW.biweekly_reference_date := NULL;
    END IF;

    RETURN NEW;
END;
$$;


--
-- Name: generate_misc_transaction_number(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_misc_transaction_number() RETURNS character varying
    LANGUAGE plpgsql
    AS $_$
DECLARE
    next_number INTEGER;
    year_month VARCHAR(6);
    prefix VARCHAR(10);
BEGIN
    year_month := TO_CHAR(CURRENT_DATE, 'YYYYMM');
    prefix := 'MISC' || year_month;
    
    -- Obtener el máximo número secuencial del mes/año actual
    SELECT COALESCE(MAX(
        CAST(
            SUBSTRING(
                transaction_number 
                FROM LENGTH(prefix) + 1  -- Después del prefijo MISC202411
            ) AS INTEGER
        )
    ), 0) + 1
    INTO next_number
    FROM miscellaneous_transactions
    WHERE transaction_number LIKE prefix || '%'
    AND LENGTH(transaction_number) = LENGTH(prefix) + 4  -- Asegurar que tiene el formato correcto
    AND transaction_number ~ ('^' || prefix || '[0-9]{4}$');  -- Verificar que termina en 4 dígitos
    
    RETURN prefix || LPAD(next_number::TEXT, 4, '0');
END;
$_$;


--
-- Name: generate_sequence_value(public.document_type_enum); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_sequence_value(p_document_type public.document_type_enum) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_seq RECORD;
    v_result TEXT;
    v_counter_pattern TEXT;
    v_padding INT;
    v_now TIMESTAMP := NOW();
    v_reset_needed BOOLEAN := FALSE;
BEGIN
    -- 1. Buscar la secuencia por tipo
    SELECT * INTO v_seq 
    FROM public.sequences 
    WHERE document_type = p_document_type AND is_active = true 
    FOR UPDATE;

    IF NOT FOUND THEN 
        RAISE EXCEPTION 'Secuencia para el tipo de documento % no encontrada o inactiva', p_document_type; 
    END IF;

    -- 2. Lógica de reinicio de contador
    IF v_seq.reset_period = 'yearly' AND DATE_PART('year', v_seq.updated_at) != DATE_PART('year', v_now) THEN
        v_reset_needed := TRUE;
    ELSIF v_seq.reset_period = 'monthly' AND (DATE_PART('month', v_seq.updated_at) != DATE_PART('month', v_now) OR DATE_PART('year', v_seq.updated_at) != DATE_PART('year', v_now)) THEN
        v_reset_needed := TRUE;
    END IF;

    IF v_reset_needed THEN
        v_seq.current_counter := 1;
    END IF;

    -- 3. Reemplazo de etiquetas de fecha y tipo
    v_result := v_seq.pattern;
    v_result := REPLACE(v_result, '{YYYY}', TO_CHAR(v_now, 'YYYY'));
    v_result := REPLACE(v_result, '{YY}', TO_CHAR(v_now, 'YY'));
    v_result := REPLACE(v_result, '{MM}', TO_CHAR(v_now, 'MM'));
    v_result := REPLACE(v_result, '{DD}', TO_CHAR(v_now, 'DD'));
    v_result := REPLACE(v_result, '{DOCTYPE}', v_seq.document_type::TEXT);

    -- 4. Lógica de contador con o sin padding
    v_counter_pattern := (REGEXP_MATCH(v_result, '\{COUNTER:(\d+)\}'))[1];
    IF v_counter_pattern IS NOT NULL THEN
        v_padding := v_counter_pattern::INT;
        v_result := REGEXP_REPLACE(v_result, '\{COUNTER:\d+\}', LPAD(v_seq.current_counter::TEXT, v_padding, '0'));
    ELSE
        v_result := REPLACE(v_result, '{COUNTER}', v_seq.current_counter::TEXT);
    END IF;

    -- 5. Incrementar contador en la tabla
    UPDATE public.sequences 
    SET current_counter = v_seq.current_counter + 1,
        updated_at = v_now
    WHERE id = v_seq.id;

    RETURN v_result;
END;
$$;


--
-- Name: get_available_users(timestamp with time zone, text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_available_users(utc_timestamp timestamp with time zone, clinic_timezone text, p_sede_id integer DEFAULT NULL::integer, p_exclude_appointment_id integer DEFAULT NULL::integer) RETURNS TABLE(user_id uuid, user_name text, user_email text)
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
    -- 1. Convertimos el instante UTC de n8n a la hora de la clínica (ej. 13:00Z -> 10:00)
    local_timestamp TIMESTAMP := utc_timestamp AT TIME ZONE clinic_timezone;
    local_date DATE := local_timestamp::date;
    local_time TIME := local_timestamp::time;
    local_day_of_week SMALLINT := EXTRACT(ISODOW FROM local_timestamp);
    -- clinic_schedules usa 0=domingo..6=sábado (CHECK 0-6), no ISODOW.
    local_schedule_dow SMALLINT := EXTRACT(DOW FROM local_timestamp);
    local_day_of_month SMALLINT := EXTRACT(DAY FROM local_timestamp);
    -- Lunes de la semana de local_date: base de la paridad quincenal.
    local_week_monday DATE := date_trunc('week', local_timestamp)::date;

    -- 2. Las citas guardan la hora local (timestamp sin zona): se comparan contra ella
    comparison_timestamp TIMESTAMP := local_timestamp;
BEGIN
    RETURN QUERY
    WITH is_clinic_open AS (
        SELECT EXISTS (
            SELECT 1 FROM public.clinic_exceptions ce
            WHERE ce.is_open = true
              AND (p_sede_id IS NULL
                   OR (ce.sede_ids IS NULL AND (ce.sede_id IS NULL OR ce.sede_id = p_sede_id))
                   OR p_sede_id = ANY(ce.sede_ids))
              AND local_time >= ce.start_time AND local_time < ce.end_time
              AND (
                  (ce.recurrence = 'once' AND local_date = ANY(ce.dates)) OR
                  (ce.recurrence <> 'once' AND local_date >= ce.date AND (ce.end_date IS NULL OR local_date <= ce.end_date) AND (
                      (ce.recurrence = 'monthly' AND local_day_of_month = ANY(ce.days_of_month)) OR
                      (ce.recurrence = 'weekly' AND local_day_of_week = ANY(ce.days_of_week)) OR
                      (ce.recurrence = 'biweekly' AND local_day_of_week = ANY(ce.days_of_week)
                          AND ((local_week_monday - date_trunc('week', ce.biweekly_reference_date)::date) / 7) % 2 = 0)
                  ))
              )
            UNION ALL
            SELECT 1 FROM public.clinic_schedules cs
            WHERE cs.day_of_week = local_schedule_dow
              AND (p_sede_id IS NULL OR cs.sede_id = p_sede_id)
              AND local_time >= cs.start_time AND local_time < cs.end_time
            AND NOT EXISTS (
                SELECT 1 FROM public.clinic_exceptions ce2
                WHERE ce2.is_open = false
                  AND (p_sede_id IS NULL
                       OR (ce2.sede_ids IS NULL AND (ce2.sede_id IS NULL OR ce2.sede_id = p_sede_id))
                       OR p_sede_id = ANY(ce2.sede_ids))
                  AND (ce2.start_time IS NULL OR local_time >= ce2.start_time)
                  AND (ce2.end_time IS NULL OR local_time < ce2.end_time)
                  AND (
                      (ce2.recurrence = 'once' AND local_date = ANY(ce2.dates)) OR
                      (ce2.recurrence <> 'once' AND local_date >= ce2.date AND (ce2.end_date IS NULL OR local_date <= ce2.end_date) AND (
                          (ce2.recurrence = 'monthly' AND local_day_of_month = ANY(ce2.days_of_month)) OR
                          (ce2.recurrence = 'weekly' AND local_day_of_week = ANY(ce2.days_of_week)) OR
                          (ce2.recurrence = 'biweekly' AND local_day_of_week = ANY(ce2.days_of_week)
                              AND ((local_week_monday - date_trunc('week', ce2.biweekly_reference_date)::date) / 7) % 2 = 0)
                      ))
                  )
            )
        ) AS open
    ),
    applicable_rules AS (
        SELECT r.user_id FROM public.availability_rules r
        WHERE local_date >= r.start_date AND (r.end_date IS NULL OR local_date <= r.end_date)
          AND local_time >= r.start_time AND local_time < r.end_time
          AND (
              -- 'daily' (lunes a viernes) ya no se crea: el script 139 lo pasa a weekly {1..5}.
              (r.recurrence = 'daily' AND local_day_of_week BETWEEN 1 AND 5) OR
              (r.recurrence = 'weekly' AND local_day_of_week = ANY(r.days_of_week)) OR
              (r.recurrence = 'biweekly' AND local_day_of_week = ANY(r.days_of_week)
                  AND ((local_week_monday - date_trunc('week', r.biweekly_reference_date)::date) / 7) % 2 = 0) OR
              (r.recurrence = 'monthly' AND local_day_of_month = ANY(r.days_of_month))
          )
    ),
    applicable_exceptions AS (
        SELECT e.user_id, e.is_available FROM public.availability_exceptions e
        WHERE local_date = ANY(e.dates)
          AND ((e.start_time IS NULL AND e.end_time IS NULL) OR (local_time >= e.start_time AND local_time < e.end_time))
    ),
    -- Sólo pueden estar disponibles los usuarios con una regla o una excepción
    -- "disponible" que aplique a este instante: se parte de ellos y no de users.
    candidates AS (
        SELECT ar.user_id FROM applicable_rules ar
        UNION
        SELECT ae.user_id FROM applicable_exceptions ae WHERE ae.is_available = true
    )
    SELECT u.id, u.name, u.email
    FROM candidates c
    JOIN public.users u ON u.id = c.user_id
    CROSS JOIN is_clinic_open
    WHERE u.is_active = true AND is_clinic_open.open = true
      AND (
        EXISTS (
            SELECT 1 FROM applicable_rules ar WHERE ar.user_id = u.id
            AND NOT EXISTS (SELECT 1 FROM applicable_exceptions ae WHERE ae.user_id = u.id AND ae.is_available = false)
        ) OR EXISTS (
            SELECT 1 FROM applicable_exceptions ae2 WHERE ae2.user_id = u.id AND ae2.is_available = true
        )
      )
      AND NOT EXISTS (
          SELECT 1 FROM public.appointments a
          WHERE a.assignee_id = u.id
            AND a.start_datetime <= comparison_timestamp
            AND a.end_datetime > comparison_timestamp
            AND a.status NOT IN ('cancelled', 'canceled', 'declined', 'no_show')
            AND (p_exclude_appointment_id IS NULL OR a.id <> p_exclude_appointment_id)
      );
END;
$$;


--
-- Name: FUNCTION get_available_users(utc_timestamp timestamp with time zone, clinic_timezone text, p_sede_id integer, p_exclude_appointment_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.get_available_users(utc_timestamp timestamp with time zone, clinic_timezone text, p_sede_id integer, p_exclude_appointment_id integer) IS 'Usuarios disponibles en un instante: clínica abierta (opcionalmente sólo la sede p_sede_id), regla o excepción de disponibilidad aplicable y sin cita en curso (ignorando p_exclude_appointment_id). Reglas y excepciones multi-día (arrays). Scripts 123 + 138 + 139.';


--
-- Name: get_user_primary_type(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_user_primary_type(p_user_id uuid) RETURNS text
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
    v_is_sales BOOLEAN;
BEGIN
    -- Obtener is_sales del usuario
    SELECT is_sales INTO v_is_sales FROM users WHERE id = p_user_id;
    
    -- Priorizar roles específicos
    IF user_has_role(p_user_id, 'employee') THEN
        RETURN 'employee';
    ELSIF user_has_role(p_user_id, 'owner') THEN
        RETURN 'owner';
    ELSIF user_has_role(p_user_id, 'government') THEN
        RETURN 'government';
    ELSIF user_has_role(p_user_id, 'other_party') THEN
        RETURN 'other';
    -- Si no tiene roles específicos, usar is_sales
    ELSIF v_is_sales = true THEN
        RETURN 'customer';
    ELSIF v_is_sales = false THEN
        RETURN 'supplier';
    ELSE
        RETURN 'other';
    END IF;
END;
$$;


--
-- Name: get_user_roles(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_user_roles(p_user_id uuid) RETURNS TABLE(role_id integer, role_name text, role_description text)
    LANGUAGE plpgsql STABLE
    AS $$
BEGIN
    RETURN QUERY
    SELECT r.id, r.name, r.description
    FROM user_roles ur
    JOIN roles r ON ur.role_id = r.id
    WHERE ur.user_id = p_user_id
    AND ur.is_active = true
    ORDER BY r.name;
END;
$$;


--
-- Name: get_users_by_role(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_users_by_role(p_role_name text DEFAULT NULL::text) RETURNS TABLE(id uuid, name text, email text, phone_number text, identity_document character varying, roles text[], is_active boolean)
    LANGUAGE plpgsql STABLE
    AS $$
BEGIN
    RETURN QUERY
    SELECT 
        u.id,
        u.name,
        u.email,
        u.phone_number,
        u.identity_document,
        ARRAY_AGG(r.name ORDER BY r.name) FILTER (WHERE r.name IS NOT NULL) as roles,
        u.is_active
    FROM users u
    LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
    LEFT JOIN roles r ON ur.role_id = r.id
    WHERE 
        u.is_active = true
        AND (
            p_role_name IS NULL 
            OR EXISTS (
                SELECT 1 
                FROM user_roles ur2
                JOIN roles r2 ON ur2.role_id = r2.id
                WHERE ur2.user_id = u.id 
                AND r2.name = p_role_name
                AND ur2.is_active = true
            )
        )
    GROUP BY u.id, u.name, u.email, u.phone_number, u.identity_document, u.is_active
    ORDER BY u.name;
END;
$$;


--
-- Name: get_users_filtered(text, text, timestamp without time zone, timestamp without time zone, integer, integer, boolean, boolean, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_users_filtered(p_search_term text DEFAULT ''::text, p_filter_type text DEFAULT NULL::text, p_date_from timestamp without time zone DEFAULT NULL::timestamp without time zone, p_date_to timestamp without time zone DEFAULT NULL::timestamp without time zone, p_limit integer DEFAULT 100, p_page integer DEFAULT 1, p_only_with_debt boolean DEFAULT false, p_only_active boolean DEFAULT true, p_only_staff boolean DEFAULT false) RETURNS TABLE(id uuid, email text, phone_number text, internal_id text, name text, created_at timestamp without time zone, updated_at timestamp without time zone, is_active boolean, facebook_psid text, instagram_sender_id text, linkedin_member_id text, telegram_user_id character varying, identity_document character varying, identity_document_type character varying, password text, preferred_platform_id integer, last_login_timestamp timestamp without time zone, password_setup_token character varying, token_expiry timestamp without time zone, color public.color_hex, is_sales boolean, birthday date, notes text, address text, alternative_phone text, bank_account text, mutual_society_id integer, is_dependant boolean, responsible_contact_id uuid, calendar_source_id bigint, can_browse_calendars boolean, doctor_id uuid, sex public.sex_type, active_sede_id integer, total_invoiced jsonb, total_paid jsonb, current_debt jsonb, available_balance jsonb, responsible_contact_name text, responsible_phone_number text, matched_by_responsible boolean, total bigint)
    LANGUAGE plpgsql STABLE
    AS $_$
#variable_conflict use_column
DECLARE
    v_offset    int;
    v_term      text;
    -- Dígitos del término sin ceros iniciales, solo si el término parece un teléfono
    -- (y tiene al menos 3 dígitos); NULL si no. "099 123 456" → "99123456".
    v_phone     text;
    -- Clave del término sin el código de país propio (phone_match_key), con la misma
    -- condición; NULL si no. "+598 99 123 456" → "99123456".
    v_phone_key text;
    v_cc        text;
BEGIN
    v_offset := (p_page - 1) * p_limit;
    v_term   := COALESCE(btrim(p_search_term), '');
    v_cc     := COALESCE(NULLIF(public.default_phone_calling_code(), ''), '598');
    IF v_term ~ '^[0-9\s+().-]+$' THEN
        v_phone := ltrim(regexp_replace(v_term, '\D', '', 'g'), '0');
        IF char_length(v_phone) < 3 THEN
            v_phone := NULL;
        END IF;
        v_phone_key := public.phone_match_key(v_term, v_cc);
        IF char_length(v_phone_key) < 3 THEN
            v_phone_key := NULL;
        END IF;
    END IF;

    RETURN QUERY
    SELECT
        u.id, u.email, u.phone_number, u.internal_id, u.name,
        u.created_at, u.updated_at, u.is_active, u.facebook_psid,
        u.instagram_sender_id, u.linkedin_member_id, u.telegram_user_id,
        u.identity_document, u.identity_document_type, u.password, u.preferred_platform_id,
        u.last_login_timestamp, u.password_setup_token, u.token_expiry,
        u.color, u.is_sales, u.birthday, u.notes, u.address,
        u.alternative_phone, u.bank_account, u.mutual_society_id,
        u.is_dependant,
        u.responsible_contact_id,
        u.calendar_source_id,
        u.can_browse_calendars,
        u.doctor_id,
        u.sex,
        u.active_sede_id,
        COALESCE(f.res_total_invoiced, '{}'::jsonb),
        COALESCE(f.res_total_paid, '{}'::jsonb),
        COALESCE(f.res_current_debt, '{}'::jsonb),
        COALESCE(f.res_available_balance, '{}'::jsonb),
        u.r_name,
        u.r_phone,
        (u.tutor_match AND NOT u.own_match),
        COUNT(*) OVER()
    FROM (
        -- Los flags own_match / tutor_match se calculan una sola vez por usuario
        -- y se filtran aquí mismo; el cálculo financiero (f) corre después, solo
        -- para las filas que sobreviven.
        SELECT
            u.*,
            r.name::text AS r_name,
            COALESCE(NULLIF(r.phone_number, ''), NULLIF(r.alternative_phone, ''))::text AS r_phone,
            -- COALESCE(..., false): con columnas NULL el OR da NULL, no false, y
            -- matched_by_responsible (tutor_match AND NOT own_match) quedaba NULL.
            COALESCE(
                v_term = '' OR
                unaccent(u.name) ILIKE unaccent('%' || v_term || '%') OR
                unaccent(u.email) ILIKE unaccent('%' || v_term || '%') OR
                unaccent(u.phone_number) ILIKE unaccent('%' || v_term || '%') OR
                unaccent(u.alternative_phone) ILIKE unaccent('%' || v_term || '%') OR
                unaccent(u.address) ILIKE unaccent('%' || v_term || '%') OR
                unaccent(u.id::text) ILIKE unaccent('%' || v_term || '%') OR
                unaccent(u.identity_document) ILIKE unaccent('%' || v_term || '%') OR
                (v_phone IS NOT NULL AND (
                    regexp_replace(COALESCE(u.phone_number, ''), '\D', '', 'g') LIKE '%' || v_phone || '%' OR
                    regexp_replace(COALESCE(u.alternative_phone, ''), '\D', '', 'g') LIKE '%' || v_phone || '%'
                )) OR
                (v_phone_key IS NOT NULL AND (
                    public.phone_match_key(u.phone_number, v_cc) LIKE '%' || v_phone_key || '%' OR
                    public.phone_match_key(u.alternative_phone, v_cc) LIKE '%' || v_phone_key || '%'
                )),
                false
            ) AS own_match,
            COALESCE(
                v_term <> '' AND r.id IS NOT NULL AND (
                    r.phone_number ILIKE '%' || v_term || '%' OR
                    r.alternative_phone ILIKE '%' || v_term || '%' OR
                    (v_phone IS NOT NULL AND (
                        regexp_replace(COALESCE(r.phone_number, ''), '\D', '', 'g') LIKE '%' || v_phone || '%' OR
                        regexp_replace(COALESCE(r.alternative_phone, ''), '\D', '', 'g') LIKE '%' || v_phone || '%'
                    )) OR
                    (v_phone_key IS NOT NULL AND (
                        public.phone_match_key(r.phone_number, v_cc) LIKE '%' || v_phone_key || '%' OR
                        public.phone_match_key(r.alternative_phone, v_cc) LIKE '%' || v_phone_key || '%'
                    ))
                ),
                false
            ) AS tutor_match
        FROM public.users u
        LEFT JOIN public.users r
            ON r.id = u.responsible_contact_id AND u.is_dependant IS TRUE
        WHERE p_only_active IS FALSE OR u.is_active IS TRUE
    ) u
    LEFT JOIN LATERAL (
        SELECT
            jsonb_object_agg(sub.currency, sub.t_inv) as res_total_invoiced,
            jsonb_object_agg(sub.currency, sub.t_paid) as res_total_paid,
            jsonb_object_agg(sub.currency, sub.debt) as res_current_debt,
            jsonb_object_agg(sub.currency, sub.balance) as res_available_balance,
            BOOL_OR(sub.has_debt) as user_has_debt
        FROM (
            SELECT
                m2.currency,
                SUM(CASE WHEN m2.m_type = 'invoice' THEN ABS(m2.amount) ELSE 0 END) as t_inv,
                SUM(CASE WHEN m2.m_type = 'payment' THEN ABS(m2.amount) ELSE 0 END) as t_paid,
                CASE
                    WHEN u.is_sales THEN GREATEST(SUM(m2.amount), 0)
                    ELSE ABS(LEAST(SUM(m2.amount), 0))
                END as debt,
                CASE
                    WHEN u.is_sales THEN ABS(LEAST(SUM(m2.amount), 0))
                    ELSE GREATEST(SUM(m2.amount), 0)
                END as balance,
                CASE
                    WHEN u.is_sales THEN SUM(m2.amount) > 0
                    ELSE SUM(m2.amount) < 0
                END as has_debt
            FROM (
                SELECT i.currency, 'invoice' as m_type, (CASE WHEN u.is_sales THEN i.total ELSE -i.total END) as amount
                FROM public.invoices i WHERE i.user_id = u.id AND i.status = 'booked' AND i.type = 'invoice'
                AND (p_date_from IS NULL OR i.created_at >= p_date_from) AND (p_date_to IS NULL OR i.created_at <= p_date_to)

                UNION ALL

                SELECT i.currency, 'credit_note' as m_type, (CASE WHEN u.is_sales THEN -i.total ELSE i.total END) as amount
                FROM public.invoices i WHERE i.user_id = u.id AND i.status = 'booked' AND i.type = 'credit_note'
                AND (p_date_from IS NULL OR i.created_at >= p_date_from) AND (p_date_to IS NULL OR i.created_at <= p_date_to)

                UNION ALL

                SELECT p.currency, 'payment' as m_type, -p.amount as amount
                FROM public.payments p WHERE p.user_id = u.id
                AND (p_date_from IS NULL OR p.created_at >= p_date_from) AND (p_date_to IS NULL OR p.created_at <= p_date_to)
            ) m2
            GROUP BY m2.currency
        ) sub
    ) f ON TRUE
    WHERE
        (u.own_match OR u.tutor_match)
        AND (
            (p_filter_type IS NULL OR p_filter_type = '' OR p_filter_type = 'ALL')
            OR (p_filter_type = 'DOCTOR' AND EXISTS (
                SELECT 1 FROM public.user_roles ur
                JOIN public.roles rl ON ur.role_id = rl.id
                WHERE ur.user_id = u.id AND rl.name IN ('medico', 'odontologo')
            ))
            OR (p_filter_type = 'PROVEEDOR' AND u.is_sales IS FALSE)
            OR (p_filter_type = 'PACIENTE' AND EXISTS (
                SELECT 1 FROM public.user_roles ur
                JOIN public.roles rl ON ur.role_id = rl.id
                WHERE ur.user_id = u.id AND rl.name = 'paciente'
            ))
        )
        AND (
            p_only_with_debt IS FALSE OR COALESCE(f.user_has_debt, false) IS TRUE
        )
        AND (
            p_only_staff IS FALSE OR EXISTS (
                SELECT 1 FROM public.user_roles ur
                JOIN public.roles rl ON ur.role_id = rl.id
                WHERE ur.user_id = u.id
                  AND rl.name IN ('recepcionista', 'gerente', 'administrador')
            )
        )

    ORDER BY (u.tutor_match AND NOT u.own_match), u.created_at DESC, u.id DESC
    LIMIT p_limit OFFSET v_offset;
END;
$_$;


--
-- Name: help_onboarding_compute(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.help_onboarding_compute() RETURNS TABLE(step_id text, done boolean, item_count bigint)
    LANGUAGE plpgsql STABLE
    AS $$
DECLARE
    v_count bigint;
BEGIN
    SELECT count(*) INTO v_count FROM public.clinic c WHERE NULLIF(btrim(c.name), '') IS NOT NULL;
    step_id := 'business'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    SELECT count(*) INTO v_count FROM public.sedes s WHERE COALESCE((to_jsonb(s) ->> 'is_active')::boolean, true);
    step_id := 'sedes'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    SELECT count(*) INTO v_count FROM public.clinic_schedules;
    step_id := 'schedules'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    SELECT count(*) INTO v_count FROM public.calendar_sources cs WHERE COALESCE((to_jsonb(cs) ->> 'is_active')::boolean, true);
    step_id := 'calendars'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    -- Médicos: rol 2 (igual que GET /users/doctors) o rol con nombre de profesional.
    SELECT count(DISTINCT u.id) INTO v_count
      FROM public.users u
      JOIN public.user_roles ur ON ur.user_id = u.id AND COALESCE((to_jsonb(ur) ->> 'is_active')::boolean, true)
      JOIN public.roles r ON r.id = ur.role_id
     WHERE (r.id::text = '2' OR lower(r.name) IN ('doctor', 'médico', 'medico', 'odontólogo', 'odontologo'))
       AND COALESCE((to_jsonb(u) ->> 'is_active')::boolean, true);
    step_id := 'doctors'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    SELECT count(*) INTO v_count FROM public.availability_rules ar WHERE COALESCE((to_jsonb(ar) ->> 'is_active')::boolean, true);
    step_id := 'availability'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    SELECT count(*) INTO v_count FROM public.service_catalog sc WHERE COALESCE((to_jsonb(sc) ->> 'is_active')::boolean, true);
    step_id := 'services'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    SELECT count(*) INTO v_count FROM public.appointments a
     WHERE COALESCE(a.status, '') NOT IN ('cancelled', 'canceled', 'deleted');
    step_id := 'first_appointment'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    -- Equipo: quien configura ya es un usuario administrativo; cuenta a partir del segundo.
    SELECT count(DISTINCT u.id) INTO v_count
      FROM public.users u
      JOIN public.user_roles ur ON ur.user_id = u.id AND COALESCE((to_jsonb(ur) ->> 'is_active')::boolean, true)
      JOIN public.roles r ON r.id = ur.role_id
     WHERE lower(r.name) ~ '(recepcion|secretar|administr|gerent)';
    step_id := 'staff'; item_count := v_count; done := v_count > 1; RETURN NEXT;

    SELECT count(*) INTO v_count FROM public.payment_methods pm WHERE COALESCE((to_jsonb(pm) ->> 'is_active')::boolean, true);
    step_id := 'payment_methods'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    -- WhatsApp: cumplido cuando ya pasó al menos un mensaje por el agente.
    IF to_regclass('public.whatsapp_conversation_messages') IS NOT NULL THEN
        EXECUTE 'SELECT count(*) FROM public.whatsapp_conversation_messages' INTO v_count;
    ELSE
        v_count := 0;
    END IF;
    step_id := 'whatsapp'; item_count := v_count; done := v_count > 0; RETURN NEXT;

    SELECT count(DISTINCT u.id) INTO v_count
      FROM public.users u
      JOIN public.user_roles ur ON ur.user_id = u.id
      JOIN public.roles r ON r.id = ur.role_id
     WHERE lower(r.name) = 'paciente';
    step_id := 'patients_import'; item_count := v_count; done := v_count > 0; RETURN NEXT;
END;
$$;


--
-- Name: FUNCTION help_onboarding_compute(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.help_onboarding_compute() IS 'Estado de cada paso del onboarding (ids de knowledge/onboarding/journey.json) calculado desde los datos reales. Al agregar un paso al journey, agregarlo acá.';


--
-- Name: help_refresh_schema_items(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.help_refresh_schema_items(p_version text) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_count integer;
BEGIN
    WITH cols AS (
        SELECT c.table_name,
               string_agg(
                   c.column_name || ' ' || c.data_type
                   || CASE WHEN c.is_nullable = 'NO' THEN ' NOT NULL' ELSE '' END
                   || COALESCE(' → ' || fk.ref_table || '.' || fk.ref_column, '')
                   || COALESCE(' — ' || col_description(format('public.%I', c.table_name)::regclass, c.ordinal_position::int), ''),
                   E'\n' ORDER BY c.ordinal_position
               ) AS columns_text,
               jsonb_agg(jsonb_build_object(
                   'name', c.column_name,
                   'type', c.data_type,
                   'nullable', c.is_nullable = 'YES',
                   'references', CASE WHEN fk.ref_table IS NULL THEN NULL ELSE fk.ref_table || '.' || fk.ref_column END,
                   'comment', col_description(format('public.%I', c.table_name)::regclass, c.ordinal_position::int)
               ) ORDER BY c.ordinal_position) AS columns_json
          FROM information_schema.columns c
          LEFT JOIN (
              SELECT kcu.table_name, kcu.column_name,
                     ccu.table_name AS ref_table, ccu.column_name AS ref_column
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu
                  ON kcu.constraint_name = tc.constraint_name AND kcu.table_schema = tc.table_schema
                JOIN information_schema.constraint_column_usage ccu
                  ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
               WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'
          ) fk ON fk.table_name = c.table_name AND fk.column_name = c.column_name
         WHERE c.table_schema = 'public'
         GROUP BY c.table_name
    ), tables AS (
        SELECT t.table_name,
               obj_description(format('public.%I', t.table_name)::regclass, 'pg_class') AS comment
          FROM information_schema.tables t
         WHERE t.table_schema = 'public' AND t.table_type = 'BASE TABLE'
           AND t.table_name NOT LIKE 'help\_%'
           AND t.table_name NOT IN ('db_migrations', 'databasechangelog', 'databasechangeloglock')
    ), upserted AS (
        INSERT INTO public.help_catalog_items
               (id, kind, screen_id, route, title, body, search_text, data, permissions, status, catalog_version, updated_at)
        SELECT 'table:' || t.table_name, 'table', NULL, NULL, t.table_name,
               COALESCE(t.comment || E'\n', '') || COALESCE(c.columns_text, ''),
               lower(translate(t.table_name || ' ' || replace(t.table_name, '_', ' ') || ' ' || COALESCE(t.comment, '') || ' ' || COALESCE(c.columns_text, ''),
                               'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')),
               jsonb_build_object('table', t.table_name, 'comment', t.comment, 'columns', COALESCE(c.columns_json, '[]'::jsonb)),
               '{}', CASE WHEN t.comment IS NULL THEN 'auto' ELSE 'draft' END, p_version, now()
          FROM tables t
          LEFT JOIN cols c ON c.table_name = t.table_name
        ON CONFLICT (id) DO UPDATE
            SET body = EXCLUDED.body, search_text = EXCLUDED.search_text, data = EXCLUDED.data,
                status = EXCLUDED.status, catalog_version = EXCLUDED.catalog_version, updated_at = now()
        RETURNING id
    ), staled AS (
        UPDATE public.help_catalog_items
           SET status = 'stale', updated_at = now()
         WHERE kind = 'table' AND status <> 'stale'
           AND id NOT IN (SELECT id FROM upserted)
        RETURNING id
    )
    SELECT count(*) INTO v_count FROM upserted;
    RETURN v_count;
END;
$$;


--
-- Name: FUNCTION help_refresh_schema_items(p_version text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.help_refresh_schema_items(p_version text) IS 'Vuelca las tablas de public (comentario + columnas + FKs) a help_catalog_items kind=table. Lo llama POST /help/catalog/sync.';


--
-- Name: lab_categories_list(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_categories_list() RETURNS TABLE(id uuid, name text, description text, laboratories_count integer)
    LANGUAGE sql STABLE
    AS $$
    SELECT g.id, g.name, g.description,
           (SELECT count(*)::integer
            FROM public.group_provider gp
            JOIN public.users u ON u.id = gp.provider_id AND COALESCE(u.is_active, true)
            WHERE gp.group_id = g.id) AS laboratories_count
    FROM public.groups_prov g
    WHERE g.is_lab_category AND COALESCE(g.is_active, true)
    ORDER BY lower(g.name);
$$;


--
-- Name: FUNCTION lab_categories_list(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.lab_categories_list() IS 'Categorías de laboratorio activas (grupos de proveedores con is_lab_category) y cuántos laboratorios activos tiene cada una.';


--
-- Name: lab_laboratories_search(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_laboratories_search(f jsonb) RETURNS TABLE(id uuid, name text, phone_number text, email text, categories jsonb)
    LANGUAGE sql STABLE
    AS $$
    WITH params AS (
        SELECT NULLIF(btrim(f->>'search'), '')            AS search,
               NULLIF(f->>'category_id', '')::uuid        AS category_id,
               LEAST(GREATEST(COALESCE(NULLIF(f->>'limit', '')::integer, 50), 1), 200) AS lim
    ),
    labs AS (
        SELECT u.id, u.name, u.phone_number, u.email,
               jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) ORDER BY lower(g.name)) AS categories,
               bool_or(g.id = x.category_id) AS in_category
        FROM params x
        JOIN public.group_provider gp ON true
        JOIN public.groups_prov g ON g.id = gp.group_id AND g.is_lab_category AND COALESCE(g.is_active, true)
        JOIN public.users u ON u.id = gp.provider_id
        WHERE COALESCE(u.is_active, true)
          AND u.is_sales IS FALSE
          AND (x.search IS NULL OR unaccent(u.name) ILIKE unaccent('%' || x.search || '%'))
        GROUP BY u.id, u.name, u.phone_number, u.email
    )
    SELECT l.id, l.name, l.phone_number::text, l.email::text, l.categories
    FROM labs l, params x
    WHERE x.category_id IS NULL OR l.in_category
    ORDER BY lower(l.name)
    LIMIT (SELECT lim FROM params);
$$;


--
-- Name: FUNCTION lab_laboratories_search(f jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.lab_laboratories_search(f jsonb) IS 'Laboratorios (proveedores activos en alguna categoría de laboratorio) para el selector de la orden; con category_id, solo los de esa categoría.';


--
-- Name: lab_order_alerts_resolve(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_alerts_resolve() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_deleted     boolean := NEW.is_deleted AND NOT OLD.is_deleted;
    v_moved       boolean := NEW.current_stage_id IS DISTINCT FROM OLD.current_stage_id;
    v_due_changed boolean := NEW.due_date IS DISTINCT FROM OLD.due_date;
    v_now_final   boolean;
    v_codes       text[] := ARRAY[]::text[];
BEGIN
    IF NOT (v_deleted OR v_moved OR v_due_changed) THEN
        RETURN NEW;
    END IF;

    SELECT s.kind = 'final' INTO v_now_final FROM public.lab_stages s WHERE s.id = NEW.current_stage_id;

    IF v_deleted OR v_moved THEN
        v_codes := array_append(v_codes, 'LAB_STAGE_OVERDUE');
        v_codes := array_append(v_codes, 'LAB_ORDER_READY');
    ELSIF v_due_changed THEN
        -- Se corrió la fecha de entrega: el aviso de atraso por la fecha anterior ya no vale.
        v_codes := array_append(v_codes, 'LAB_STAGE_OVERDUE');
    END IF;
    IF v_deleted OR v_due_changed OR (v_moved AND COALESCE(v_now_final, false)) THEN
        v_codes := array_append(v_codes, 'LAB_ORDER_PAST_DUE');
    END IF;
    IF v_deleted THEN
        v_codes := array_append(v_codes, 'LAB_STAGE_ENTERED');
    END IF;

    UPDATE public.alert_instances ai
    SET status = 'SUPPRESSED',
        notes = concat_ws(E'\n', NULLIF(ai.notes, ''),
                          CASE WHEN v_deleted THEN 'Cerrada: se eliminó la orden de laboratorio.'
                               WHEN v_moved AND r.code IN ('LAB_STAGE_OVERDUE', 'LAB_ORDER_READY') THEN 'Cerrada: la orden cambió de etapa.'
                               WHEN v_due_changed THEN 'Cerrada: cambió la fecha de entrega.'
                               ELSE 'Cerrada: la orden llegó a una etapa final.' END),
        updated_at = now()
    FROM public.alert_rules r
    WHERE r.id = ai.rule_id
      AND r.code = ANY (v_codes)
      AND ai.reference_table = 'lab_orders'
      AND ai.reference_id = NEW.id::text
      AND ai.status IN ('PENDING', 'SNOOZED');

    RETURN NEW;
END;
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: attachments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.attachments (
    id integer NOT NULL,
    drive_file_id character varying(255) NOT NULL,
    file_name character varying(255) NOT NULL,
    mime_type character varying(100),
    web_view_link text,
    thumbnail_link text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    source_id character varying(255) NOT NULL,
    source_name character varying(255) NOT NULL
);


--
-- Name: lab_order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_order_items (
    id integer NOT NULL,
    lab_order_id integer NOT NULL,
    service_id integer NOT NULL,
    service_name text NOT NULL,
    quantity smallint DEFAULT 1 NOT NULL,
    teeth smallint[] DEFAULT '{}'::smallint[] NOT NULL,
    notes text,
    sort_order smallint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    CONSTRAINT lab_order_items_quantity_chk CHECK (((quantity >= 1) AND (quantity <= 99)))
);


--
-- Name: TABLE lab_order_items; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.lab_order_items IS 'Servicios (trabajos de laboratorio) de cada orden. service_name es una copia del nombre al guardar.';


--
-- Name: lab_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_orders (
    id integer NOT NULL,
    patient_id uuid NOT NULL,
    doctor_id uuid,
    laboratory_id uuid,
    work_description text,
    current_stage_id integer NOT NULL,
    stage_entered_at timestamp with time zone DEFAULT now() NOT NULL,
    is_deleted boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid,
    teeth smallint[] DEFAULT '{}'::smallint[] NOT NULL,
    due_date date,
    notes text,
    is_urgent boolean DEFAULT false NOT NULL,
    due_stage_id integer
);


--
-- Name: TABLE lab_orders; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.lab_orders IS 'Trabajos enviados a laboratorios externos. current_stage_id/stage_entered_at replican la última fila de lab_order_stage_history.';


--
-- Name: COLUMN lab_orders.work_description; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.lab_orders.work_description IS 'Descripción libre del trabajo. Opcional si la orden tiene servicios (lab_order_items).';


--
-- Name: COLUMN lab_orders.teeth; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.lab_orders.teeth IS 'Piezas dentales del trabajo (numeración FDI, 11–48 y 51–85).';


--
-- Name: COLUMN lab_orders.due_date; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.lab_orders.due_date IS 'Fecha de entrega que prometió el laboratorio. Desde el día siguiente, si la orden no llegó a una etapa final, está atrasada (v_lab_orders.is_past_due) y sale la alerta "entrega vencida".';


--
-- Name: COLUMN lab_orders.is_urgent; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.lab_orders.is_urgent IS 'Orden urgente: mientras está pendiente sale primero en la lista, el tablero y la pestaña del paciente.';


--
-- Name: COLUMN lab_orders.due_stage_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.lab_orders.due_stage_id IS 'Etapa en la que se fijó due_date: mientras la orden está en ella, el atraso es la fecha de entrega (no overdue_days). Lo mantiene el trigger lab_order_due_stage.';


--
-- Name: lab_stages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_stages (
    id integer NOT NULL,
    name text NOT NULL,
    color text DEFAULT '#64748b'::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    kind text DEFAULT 'intermediate'::text NOT NULL,
    overdue_days integer,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT lab_stages_final_no_overdue_chk CHECK (((kind <> 'final'::text) OR (overdue_days IS NULL))),
    CONSTRAINT lab_stages_kind_chk CHECK ((kind = ANY (ARRAY['initial'::text, 'intermediate'::text, 'final'::text]))),
    CONSTRAINT lab_stages_overdue_chk CHECK (((overdue_days IS NULL) OR (overdue_days > 0)))
);


--
-- Name: TABLE lab_stages; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.lab_stages IS 'Etapas del circuito de órdenes de laboratorio, configurables por la clínica (Configuración → Etapas de laboratorio).';


--
-- Name: COLUMN lab_stages.overdue_days; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.lab_stages.overdue_days IS 'Días en la etapa a partir de los cuales la orden se marca atrasada. NULL = sin umbral; siempre NULL en etapas finales.';


--
-- Name: service_catalog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_catalog (
    id integer NOT NULL,
    name text NOT NULL,
    description text,
    category text,
    duration_minutes integer,
    price numeric(10,2),
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    indications text,
    currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    is_sales boolean DEFAULT true NOT NULL,
    color public.color_hex,
    category_id integer,
    service_type character varying(20) DEFAULT 'single'::character varying NOT NULL,
    specialty character varying(50),
    estimated_total_days integer,
    external_id text,
    bookable_online boolean DEFAULT false NOT NULL,
    image_filename character varying(255),
    image_mimetype character varying(100),
    image_drive_file_id character varying(255),
    image_web_view_link text,
    image_updated_at timestamp without time zone,
    unit_id integer,
    is_lab boolean DEFAULT false NOT NULL,
    lab_category_id uuid,
    CONSTRAINT chk_service_type CHECK (((service_type)::text = ANY ((ARRAY['single'::character varying, 'workflow'::character varying])::text[])))
);


--
-- Name: COLUMN service_catalog.category; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.category IS 'Campo legacy. Usar category_id en su lugar. Se mantiene para referencia histórica.';


--
-- Name: COLUMN service_catalog.category_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.category_id IS 'Referencia a miscellaneous_categories. Reemplaza al campo category (texto) con una relación formal.';


--
-- Name: COLUMN service_catalog.bookable_online; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.bookable_online IS 'TRUE ⇒ el paciente puede elegir este servicio al reservar desde el portal. FALSE (default) ⇒ sólo lo agenda el staff.';


--
-- Name: COLUMN service_catalog.image_filename; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.image_filename IS 'Nombre original del archivo de imagen subido.';


--
-- Name: COLUMN service_catalog.image_mimetype; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.image_mimetype IS 'Tipo MIME de la imagen (image/png, image/jpeg, image/webp). Máx. 1 MB, validado en el front y en n8n.';


--
-- Name: COLUMN service_catalog.image_drive_file_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.image_drive_file_id IS 'Id del archivo en Google Drive. La imagen se sirve por GET /services/image?service_id=, nunca por una URL de Drive directa.';


--
-- Name: COLUMN service_catalog.image_web_view_link; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.image_web_view_link IS 'Enlace de Drive para inspección manual. La UI no lo usa.';


--
-- Name: COLUMN service_catalog.image_updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.image_updated_at IS 'Última vez que se reemplazó la imagen. La UI lo manda como query param para invalidar la caché del navegador.';


--
-- Name: COLUMN service_catalog.unit_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.unit_id IS 'Unidad de medida del servicio (measurement_units). La usan la ficha estética y otros módulos.';


--
-- Name: COLUMN service_catalog.is_lab; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.is_lab IS 'Trabajo de laboratorio: el servicio se puede pedir en una orden de laboratorio.';


--
-- Name: COLUMN service_catalog.lab_category_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_catalog.lab_category_id IS 'Trabajo de laboratorio (is_lab): categoría de laboratorio que lo hace. Opcional; filtra el selector de laboratorio de la orden.';


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text,
    phone_number text,
    internal_id text,
    name text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_active boolean DEFAULT true,
    facebook_psid text,
    instagram_sender_id text,
    linkedin_member_id text,
    telegram_user_id character varying(60),
    identity_document character varying(20),
    password text,
    preferred_platform_id integer,
    last_login_timestamp timestamp without time zone,
    password_setup_token character varying(500) DEFAULT NULL::character varying,
    token_expiry timestamp without time zone,
    color public.color_hex,
    is_sales boolean DEFAULT true NOT NULL,
    rut text,
    drive_folder_id text,
    birthday date,
    appointment_date timestamp without time zone,
    notes text DEFAULT ''::text,
    address text,
    alternative_phone text,
    bank_account text,
    mutual_society_id integer,
    is_dependant boolean DEFAULT false NOT NULL,
    responsible_contact_id uuid,
    calendar_source_id bigint,
    doctor_id uuid,
    sex public.sex_type,
    login_code character varying(128),
    login_code_expires_at timestamp without time zone,
    login_code_attempts smallint DEFAULT 0 NOT NULL,
    login_code_sent_at timestamp without time zone,
    is_portal_user boolean DEFAULT false NOT NULL,
    can_browse_calendars boolean DEFAULT false NOT NULL,
    email_bounced boolean DEFAULT false NOT NULL,
    email_bounced_at timestamp without time zone,
    active_sede_id integer,
    signature_filename character varying(255),
    signature_mimetype character varying(100),
    signature_drive_file_id character varying(255),
    signature_web_view_link text,
    signature_updated_at timestamp without time zone,
    created_by uuid,
    updated_by uuid,
    identity_document_type character varying(20) DEFAULT 'cedula_uy'::character varying NOT NULL,
    CONSTRAINT check_dependent_has_responsible CHECK (((is_dependant IS FALSE) OR ((is_dependant IS TRUE) AND (responsible_contact_id IS NOT NULL)))),
    CONSTRAINT users_identity_document_type_check CHECK (((identity_document_type)::text = ANY ((ARRAY['cedula_uy'::character varying, 'cedula_ext'::character varying, 'pasaporte_uy'::character varying, 'pasaporte_ext'::character varying, 'dni'::character varying, 'nie'::character varying])::text[])))
);


--
-- Name: COLUMN users.login_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.login_code IS 'Hash sha256(code||user_id) del código de acceso de un solo uso del portal del paciente. Nunca el código en claro.';


--
-- Name: COLUMN users.login_code_expires_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.login_code_expires_at IS 'Vencimiento del código de acceso (10 minutos desde el envío).';


--
-- Name: COLUMN users.login_code_attempts; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.login_code_attempts IS 'Intentos fallidos de verificación del código actual. Máximo 5.';


--
-- Name: COLUMN users.login_code_sent_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.login_code_sent_at IS 'Último envío del código. Se usa para limitar reenvíos (mínimo 60 s).';


--
-- Name: COLUMN users.is_portal_user; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.is_portal_user IS 'TRUE si el paciente ya se autenticó alguna vez en el portal /my-profile.';


--
-- Name: COLUMN users.email_bounced; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.email_bounced IS 'TRUE si un correo enviado a este usuario rebotó. Señala un contacto probablemente falso creado por el registro público.';


--
-- Name: COLUMN users.email_bounced_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.email_bounced_at IS 'Momento del último rebote registrado.';


--
-- Name: COLUMN users.signature_filename; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.signature_filename IS 'Nombre original del archivo de firma subido por el doctor.';


--
-- Name: COLUMN users.signature_mimetype; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.signature_mimetype IS 'Content-Type de la firma (image/png, image/jpeg, image/webp).';


--
-- Name: COLUMN users.signature_drive_file_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.signature_drive_file_id IS 'ID del archivo de firma en Google Drive. NULL ⇒ el usuario no tiene firma cargada.';


--
-- Name: COLUMN users.signature_web_view_link; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.signature_web_view_link IS 'Enlace de Drive a la firma. Sólo referencia: el front la pide por GET /users/signature.';


--
-- Name: COLUMN users.signature_updated_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.signature_updated_at IS 'Última vez que se subió o reemplazó la firma.';


--
-- Name: COLUMN users.identity_document_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.users.identity_document_type IS 'Formato del documento guardado en identity_document: cedula_uy (con dígito verificador), dni y nie (España, con letra de control), cedula_ext, pasaporte_uy o pasaporte_ext (genéricos, sin checksum). Default cedula_uy para preservar los datos existentes.';


--
-- Name: v_lab_orders; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_lab_orders AS
 SELECT o.id,
    o.patient_id,
    p.name AS patient_name,
    o.doctor_id,
    d.name AS doctor_name,
    o.laboratory_id,
    l.name AS laboratory_name,
    o.work_description,
    o.teeth,
    o.due_date,
    o.notes,
    o.current_stage_id,
    s.name AS stage_name,
    s.color AS stage_color,
    s.kind AS stage_kind,
    s.sort_order AS stage_sort_order,
    s.overdue_days AS stage_overdue_days,
    o.stage_entered_at,
    (floor((EXTRACT(epoch FROM (now() - o.stage_entered_at)) / (86400)::numeric)))::integer AS days_in_stage,
    (s.kind <> 'final'::text) AS is_pending,
    ((s.kind <> 'final'::text) AND (((NOT dl.due_applies) AND (s.overdue_days IS NOT NULL) AND ((now() - o.stage_entered_at) > make_interval(days => s.overdue_days))) OR (dl.due_applies AND (o.due_date < ((now() AT TIME ZONE 'America/Montevideo'::text))::date)))) AS is_overdue,
    o.created_at,
    o.created_by,
    c.name AS created_by_name,
    o.updated_at,
    COALESCE(it.items, '[]'::jsonb) AS items,
    COALESCE(it.summary, o.work_description) AS work_summary,
    ((s.kind <> 'final'::text) AND (NOT dl.due_applies) AND (s.overdue_days IS NOT NULL) AND ((now() - o.stage_entered_at) > make_interval(days => s.overdue_days))) AS is_stage_overdue,
    (dl.due_applies AND (o.due_date < ((now() AT TIME ZONE 'America/Montevideo'::text))::date)) AS is_past_due,
        CASE
            WHEN (dl.due_applies AND (o.due_date < ((now() AT TIME ZONE 'America/Montevideo'::text))::date)) THEN (((now() AT TIME ZONE 'America/Montevideo'::text))::date - o.due_date)
            ELSE 0
        END AS days_past_due,
    COALESCE(it.lab_category_ids, '{}'::uuid[]) AS lab_category_ids,
    o.is_urgent,
    ( SELECT (count(*))::integer AS count
           FROM public.attachments a
          WHERE (((a.source_name)::text = 'lab_order'::text) AND ((a.source_id)::text = (o.id)::text))) AS attachments_count,
    false AS stage_at_laboratory,
    o.due_stage_id,
    dl.due_applies
   FROM (((((((public.lab_orders o
     JOIN public.lab_stages s ON ((s.id = o.current_stage_id)))
     CROSS JOIN LATERAL ( SELECT ((s.kind <> 'final'::text) AND (o.due_date IS NOT NULL) AND (o.due_stage_id = o.current_stage_id)) AS due_applies) dl)
     JOIN public.users p ON ((p.id = o.patient_id)))
     LEFT JOIN public.users d ON ((d.id = o.doctor_id)))
     LEFT JOIN public.users l ON ((l.id = o.laboratory_id)))
     LEFT JOIN public.users c ON ((c.id = o.created_by)))
     LEFT JOIN LATERAL ( SELECT jsonb_agg(jsonb_build_object('id', i.id, 'service_id', i.service_id, 'service_name', i.service_name, 'quantity', i.quantity, 'teeth', to_jsonb(i.teeth), 'notes', i.notes, 'lab_category_id', sc.lab_category_id) ORDER BY i.sort_order, i.id) AS items,
            string_agg((i.service_name ||
                CASE
                    WHEN (i.quantity > 1) THEN (' ×'::text || i.quantity)
                    ELSE ''::text
                END), ', '::text ORDER BY i.sort_order, i.id) AS summary,
            array_remove(array_agg(DISTINCT sc.lab_category_id), NULL::uuid) AS lab_category_ids
           FROM (public.lab_order_items i
             LEFT JOIN public.service_catalog sc ON ((sc.id = i.service_id)))
          WHERE (i.lab_order_id = o.id)) it ON (true))
  WHERE (NOT o.is_deleted);


--
-- Name: VIEW v_lab_orders; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.v_lab_orders IS 'Órdenes de laboratorio con nombres, etapa actual, días en la etapa, atraso (is_overdue = is_stage_overdue OR is_past_due: en la etapa donde se fijó la fecha de entrega cuenta la fecha, en las demás los días de la etapa), servicios (items), work_summary, lab_category_ids, is_urgent, attachments_count, due_stage_id y due_applies.';


--
-- Name: lab_order_change_stage(integer, integer, uuid, integer, text, uuid, date, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_change_stage(p_order_id integer, p_to_stage_id integer, p_user_id uuid, p_expected_from integer DEFAULT NULL::integer, p_note text DEFAULT NULL::text, p_laboratory_id uuid DEFAULT NULL::uuid, p_due_date date DEFAULT NULL::date, p_effective_date date DEFAULT NULL::date) RETURNS SETOF public.v_lab_orders
    LANGUAGE plpgsql
    AS $$
#variable_conflict use_column
DECLARE
    v_from        integer;
    v_from_kind   text;
    v_entered     timestamptz;
    v_lab         uuid;
    v_due         date;
    v_to_kind     text;
    v_sending     boolean;
    v_today       date := (now() AT TIME ZONE 'America/Montevideo')::date;
    v_effective   timestamptz := now();
    v_backdated   boolean := false;
BEGIN
    SELECT o.current_stage_id, o.laboratory_id, o.due_date, o.stage_entered_at
      INTO v_from, v_lab, v_due, v_entered
    FROM public.lab_orders o
    WHERE o.id = p_order_id AND NOT o.is_deleted
    FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'LAB_ORDERS:NOT_FOUND'; END IF;

    IF p_expected_from IS NOT NULL AND p_expected_from <> v_from THEN
        RAISE EXCEPTION 'LAB_ORDERS:STAGE_CONFLICT';
    END IF;

    SELECT s.kind INTO v_to_kind FROM public.lab_stages s WHERE s.id = p_to_stage_id AND s.is_active;
    IF v_to_kind IS NULL THEN
        RAISE EXCEPTION 'LAB_ORDERS:INVALID_STAGE';
    END IF;
    SELECT s.kind INTO v_from_kind FROM public.lab_stages s WHERE s.id = v_from;

    -- Cuándo pasó: solo cuenta si de verdad cambia de etapa.
    IF p_effective_date IS NOT NULL AND v_from <> p_to_stage_id THEN
        IF p_effective_date > v_today THEN
            RAISE EXCEPTION 'LAB_ORDERS:INVALID_EFFECTIVE_DATE';
        END IF;
        IF p_effective_date < (v_entered AT TIME ZONE 'America/Montevideo')::date THEN
            RAISE EXCEPTION 'LAB_ORDERS:EFFECTIVE_DATE_BEFORE_STAGE';
        END IF;
        IF p_effective_date < v_today THEN
            -- Ese día, a la hora de ahora; nunca antes de haber entrado a la etapa.
            v_effective := GREATEST(
                (p_effective_date + (now() AT TIME ZONE 'America/Montevideo')::time) AT TIME ZONE 'America/Montevideo',
                v_entered
            );
            v_backdated := true;
        END IF;
    END IF;

    IF p_laboratory_id IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM public.users u WHERE u.id = p_laboratory_id AND u.is_sales IS FALSE) THEN
            RAISE EXCEPTION 'LAB_ORDERS:INVALID_LABORATORY';
        END IF;
        v_lab := p_laboratory_id;
    END IF;

    IF p_due_date IS NOT NULL THEN
        -- La entrega no puede ser anterior al día en que se envió (hoy, si no es retroactivo).
        IF p_due_date < (v_effective AT TIME ZONE 'America/Montevideo')::date THEN
            RAISE EXCEPTION 'LAB_ORDERS:INVALID_DUE_DATE';
        END IF;
        v_due := p_due_date;
    END IF;

    -- Enviar = salir de la etapa inicial hacia una no final.
    v_sending := v_from <> p_to_stage_id AND v_from_kind = 'initial' AND v_to_kind NOT IN ('initial', 'final');

    IF v_from <> p_to_stage_id THEN
        -- Se envía a algún lado: hay que saber a qué laboratorio. Una etapa
        -- final (completada, cancelada) no lo exige.
        IF v_lab IS NULL AND v_to_kind <> 'final' THEN
            RAISE EXCEPTION 'LAB_ORDERS:LABORATORY_REQUIRED';
        END IF;
        IF v_sending AND v_due IS NULL THEN
            RAISE EXCEPTION 'LAB_ORDERS:DUE_DATE_REQUIRED';
        END IF;

        INSERT INTO public.lab_order_stage_history (lab_order_id, from_stage_id, to_stage_id, changed_by, note, effective_at)
        VALUES (p_order_id, v_from, p_to_stage_id, p_user_id, NULLIF(btrim(p_note), ''),
                CASE WHEN v_backdated THEN v_effective END);

        UPDATE public.lab_orders o
        SET current_stage_id = p_to_stage_id,
            stage_entered_at = v_effective,
            laboratory_id = v_lab,
            due_date = v_due,
            updated_at = now(),
            updated_by = p_user_id
        WHERE o.id = p_order_id;
    ELSIF p_laboratory_id IS NOT NULL OR p_due_date IS NOT NULL THEN
        UPDATE public.lab_orders o
        SET laboratory_id = v_lab,
            due_date = v_due,
            updated_at = now(),
            updated_by = p_user_id
        WHERE o.id = p_order_id;
    END IF;

    RETURN QUERY SELECT * FROM public.v_lab_orders v WHERE v.id = p_order_id;
END;
$$;


--
-- Name: FUNCTION lab_order_change_stage(p_order_id integer, p_to_stage_id integer, p_user_id uuid, p_expected_from integer, p_note text, p_laboratory_id uuid, p_due_date date, p_effective_date date); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.lab_order_change_stage(p_order_id integer, p_to_stage_id integer, p_user_id uuid, p_expected_from integer, p_note text, p_laboratory_id uuid, p_due_date date, p_effective_date date) IS 'Cambia la etapa (con historial). p_laboratory_id / p_due_date se guardan en la misma operación. p_effective_date: día en que pasó (retroactivo; futuro → INVALID_EFFECTIVE_DATE, antes de entrar a la etapa actual → EFFECTIVE_DATE_BEFORE_STAGE). A una etapa no final sin laboratorio → LABORATORY_REQUIRED; al enviar sin fecha → DUE_DATE_REQUIRED; entrega anterior al día efectivo → INVALID_DUE_DATE.';


--
-- Name: lab_order_changes(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_changes(p_order_id integer) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
    WITH a AS (
        -- audit_log.changed_at es CURRENT_TIMESTAMP (inicio de la transacción) guardado
        -- sin zona en la zona de la sesión: se vuelve a timestamptz con esa misma zona.
        SELECT al.id, al.table_name, al.operation, al.changed_by,
               al.changed_at AT TIME ZONE current_setting('TimeZone') AS at,
               al.old_value::jsonb AS old_v,
               al.new_value::jsonb AS new_v
        FROM public.audit_log al
        WHERE al.table_name = 'lab_orders'
          AND al.record_id = jsonb_build_object('id', p_order_id)::text
        UNION ALL
        SELECT al.id, al.table_name, al.operation, al.changed_by,
               al.changed_at AT TIME ZONE current_setting('TimeZone'),
               al.old_value::jsonb,
               al.new_value::jsonb
        FROM public.audit_log al
        WHERE al.table_name = 'lab_order_items'
          AND (COALESCE(al.new_value, al.old_value)::jsonb ->> 'lab_order_id') = p_order_id::text
    ),
    grp AS (
        SELECT a.at,
               min(a.id) AS id,
               bool_or(a.table_name = 'lab_orders' AND a.operation = 'INSERT') AS is_create,
               -- Autor: el de la orden; si la orden no cambió, el de los servicios nuevos.
               -- (Una baja guarda al autor anterior del servicio: no sirve.)
               (array_agg(a.changed_by ORDER BY (a.table_name = 'lab_orders') DESC, a.id)
                    FILTER (WHERE a.changed_by IS NOT NULL
                              AND (a.table_name = 'lab_orders' OR a.operation = 'INSERT')))[1] AS changed_by
        FROM a
        GROUP BY a.at
    ),
    order_fields AS (
        SELECT a.at, kv.key AS field,
               (array_agg(kv.value ORDER BY a.id))[1] AS old_value,
               (array_agg(a.new_v -> kv.key ORDER BY a.id DESC))[1] AS new_value
        FROM a
        CROSS JOIN LATERAL jsonb_each(a.old_v) kv
        WHERE a.table_name = 'lab_orders'
          AND a.operation = 'UPDATE'
          AND kv.key NOT IN ('id', 'current_stage_id', 'stage_entered_at', 'is_deleted',
                             'created_at', 'created_by', 'updated_at', 'updated_by')
        GROUP BY a.at, kv.key
    ),
    item_lists AS (
        SELECT a.at,
               COALESCE(jsonb_agg(jsonb_build_object(
                            'service_name', a.old_v->>'service_name',
                            'quantity', COALESCE((a.old_v->>'quantity')::integer, 1),
                            'teeth', COALESCE(a.old_v->'teeth', '[]'::jsonb),
                            'notes', a.old_v->'notes')
                            ORDER BY (a.old_v->>'sort_order')::integer, a.id)
                        FILTER (WHERE a.operation = 'DELETE'), '[]'::jsonb) AS old_items,
               COALESCE(jsonb_agg(jsonb_build_object(
                            'service_name', a.new_v->>'service_name',
                            'quantity', COALESCE((a.new_v->>'quantity')::integer, 1),
                            'teeth', COALESCE(a.new_v->'teeth', '[]'::jsonb),
                            'notes', a.new_v->'notes')
                            ORDER BY (a.new_v->>'sort_order')::integer, a.id)
                        FILTER (WHERE a.operation = 'INSERT'), '[]'::jsonb) AS new_items
        FROM a
        WHERE a.table_name = 'lab_order_items'
          AND a.operation IN ('INSERT', 'DELETE')
        GROUP BY a.at
    ),
    fields AS (
        SELECT f.at, f.field, f.old_value, f.new_value
        FROM order_fields f
        WHERE NOT (f.field = 'teeth' AND EXISTS (
            SELECT 1 FROM item_lists il WHERE il.at = f.at AND il.old_items IS DISTINCT FROM il.new_items))
        UNION ALL
        SELECT il.at, 'items', il.old_items, il.new_items
        FROM item_lists il
        WHERE il.old_items IS DISTINCT FROM il.new_items
    ),
    named AS (
        -- Personas (doctor, laboratorio, paciente): el nombre en vez del uuid.
        SELECT f.at, f.field,
               CASE WHEN f.field IN ('doctor_id', 'laboratory_id', 'patient_id')
                    THEN (SELECT to_jsonb(u.name) FROM public.users u WHERE u.id::text = f.old_value #>> '{}')
                    ELSE f.old_value END AS old_value,
               CASE WHEN f.field IN ('doctor_id', 'laboratory_id', 'patient_id')
                    THEN (SELECT to_jsonb(u.name) FROM public.users u WHERE u.id::text = f.new_value #>> '{}')
                    ELSE f.new_value END AS new_value
        FROM fields f
    )
    SELECT COALESCE(jsonb_agg(jsonb_build_object(
               'id', g.id,
               'changed_at', g.at,
               'changed_by', g.changed_by,
               'changed_by_name', u.name,
               'fields', x.fields)
               ORDER BY g.at DESC, g.id DESC), '[]'::jsonb)
    FROM grp g
    CROSS JOIN LATERAL (
        SELECT jsonb_agg(jsonb_build_object('field', n.field, 'old', n.old_value, 'new', n.new_value)
                   ORDER BY COALESCE(array_position(ARRAY[
                       'patient_id', 'doctor_id', 'laboratory_id', 'items', 'work_description',
                       'teeth', 'due_date', 'is_urgent', 'notes'], n.field), 100), n.field) AS fields
        FROM named n
        WHERE n.at = g.at
    ) x
    LEFT JOIN public.users u ON u.id = g.changed_by
    WHERE NOT g.is_create
      AND x.fields IS NOT NULL;
$$;


--
-- Name: lab_order_detail(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_detail(p_order_id integer) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
    SELECT to_jsonb(v) || jsonb_build_object(
        'history', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', h.id,
                       'from_stage_id', h.from_stage_id,
                       'from_stage_name', fs.name,
                       'from_stage_color', fs.color,
                       'to_stage_id', h.to_stage_id,
                       'to_stage_name', ts.name,
                       'to_stage_color', ts.color,
                       'changed_by', h.changed_by,
                       'changed_by_name', u.name,
                       'changed_at', h.changed_at,
                       'effective_at', COALESCE(h.effective_at, h.changed_at),
                       'note', h.note
                   ) ORDER BY COALESCE(h.effective_at, h.changed_at) DESC, h.id DESC)
            FROM public.lab_order_stage_history h
            LEFT JOIN public.lab_stages fs ON fs.id = h.from_stage_id
            JOIN public.lab_stages ts ON ts.id = h.to_stage_id
            LEFT JOIN public.users u ON u.id = h.changed_by
            WHERE h.lab_order_id = v.id
        ), '[]'::jsonb),
        'changes', public.lab_order_changes(v.id),
        'attachments', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                       'id', a.id,
                       'file_name', a.file_name,
                       'mime_type', a.mime_type,
                       'web_view_link', a.web_view_link,
                       'thumbnail_link', a.thumbnail_link,
                       'created_at', a.created_at
                   ) ORDER BY a.created_at, a.id)
            FROM public.attachments a
            WHERE a.source_name = 'lab_order' AND a.source_id = v.id::text
        ), '[]'::jsonb),
        'laboratory', (
            SELECT jsonb_build_object(
                       'id', l.id,
                       'name', l.name,
                       'phone_number', NULLIF(btrim(l.phone_number), ''),
                       'alternative_phone', NULLIF(btrim(l.alternative_phone), ''),
                       'email', NULLIF(btrim(l.email), ''),
                       'address', NULLIF(btrim(l.address), ''),
                       'rut', NULLIF(btrim(l.rut), ''),
                       'categories', COALESCE((
                           SELECT jsonb_agg(jsonb_build_object('id', g.id, 'name', g.name) ORDER BY lower(g.name))
                           FROM public.group_provider gp
                           JOIN public.groups_prov g
                             ON g.id = gp.group_id AND g.is_lab_category AND COALESCE(g.is_active, true)
                           WHERE gp.provider_id = l.id
                       ), '[]'::jsonb)
                   )
            FROM public.users l
            WHERE l.id = v.laboratory_id
        ))
    FROM public.v_lab_orders v
    WHERE v.id = p_order_id;
$$;


--
-- Name: FUNCTION lab_order_detail(p_order_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.lab_order_detail(p_order_id integer) IS 'Detalle de una orden de laboratorio: fila de v_lab_orders + history + attachments (adjuntos de la orden) + laboratory (contacto y categorías del laboratorio asignado, o null).';


--
-- Name: lab_order_due_stage(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_due_stage() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_kind     text;
    v_old_kind text;
BEGIN
    SELECT s.kind INTO v_kind FROM public.lab_stages s WHERE s.id = NEW.current_stage_id;

    IF NEW.due_date IS NULL OR v_kind = 'initial' THEN
        -- Sin fecha, o todavía sin enviar: la fecha no es plazo de ninguna etapa.
        NEW.due_stage_id := NULL;
    ELSIF TG_OP = 'INSERT' THEN
        NEW.due_stage_id := NEW.current_stage_id;
    ELSIF NEW.due_date IS DISTINCT FROM OLD.due_date THEN
        -- Fecha nueva (al enviar, al volver al laboratorio o editando): vale en la etapa actual.
        NEW.due_stage_id := NEW.current_stage_id;
    ELSIF NEW.current_stage_id IS DISTINCT FROM OLD.current_stage_id THEN
        SELECT s.kind INTO v_old_kind FROM public.lab_stages s WHERE s.id = OLD.current_stage_id;
        -- Enviar con la fecha que ya tenía: vale en la etapa a la que llega.
        IF v_old_kind = 'initial' THEN
            NEW.due_stage_id := NEW.current_stage_id;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: lab_order_ready_alert(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_ready_alert(p_order_id integer) RETURNS SETOF jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_rule  public.alert_rules%ROWTYPE;
    v_order public.v_alert_lab_orders_ready%ROWTYPE;
    v_id    integer;
BEGIN
    SELECT * INTO v_rule FROM public.alert_rules r WHERE r.code = 'LAB_ORDER_READY' AND r.is_active;
    IF NOT FOUND THEN
        RETURN;
    END IF;

    SELECT * INTO v_order FROM public.v_alert_lab_orders_ready v WHERE v.id = p_order_id;
    IF NOT FOUND OR v_order.patient_id IS NULL THEN
        RETURN;
    END IF;

    -- Mismas columnas y anti-duplicado que el Alert Scheduler (modo "event"
    -- sobre ready_at: occurrence_key = to_jsonb(fila)->>'ready_at').
    INSERT INTO public.alert_instances (
        rule_id, reference_table, reference_id, patient_id, alert_date, event_date,
        title, priority, details_json, status, summary, occurrence_key)
    SELECT
        v_rule.id,
        'lab_orders',
        v_order.id::text,
        v_order.patient_id,
        v_order.ready_date,
        v_order.ready_at,
        v_rule.name,
        v_rule.priority,
        jsonb_build_object(
            'data', to_jsonb(v_order),
            'patient', jsonb_build_object(
                'full_name', u.name,
                'email', u.email,
                'phone', COALESCE(NULLIF(u.phone_number, ''), CASE WHEN u.is_dependant THEN NULLIF(r.phone_number, '') END),
                'phone_from_responsible', (NULLIF(u.phone_number, '') IS NULL AND COALESCE(u.is_dependant, false) AND NULLIF(r.phone_number, '') IS NOT NULL),
                'responsible_name', r.name,
                'document_id', u.identity_document),
            'clinic', (SELECT jsonb_build_object('name', c.name, 'address', c.address, 'phone', c.phone, 'email', c.email)
                       FROM public.clinic c ORDER BY c.id LIMIT 1)),
        'PENDING',
        format('Orden de laboratorio #%s lista: %s', v_order.id, NULLIF(v_order.work, '')),
        to_jsonb(v_order)->>'ready_at'
    FROM public.users u
    LEFT JOIN public.users r ON r.id = u.responsible_contact_id
    WHERE u.id = v_order.patient_id
    ON CONFLICT (rule_id, reference_table, reference_id, occurrence_key) DO NOTHING
    RETURNING id INTO v_id;

    IF v_id IS NULL THEN
        RETURN;
    END IF;

    RETURN NEXT jsonb_build_object(
        'id', v_id,
        'rule_id', v_rule.id,
        'patient_id', v_order.patient_id,
        'reference_table', 'lab_orders',
        'reference_id', v_order.id::text,
        'auto_send_email', COALESCE(v_rule.auto_send_email, false),
        'auto_send_sms', COALESCE(v_rule.auto_send_sms, false),
        'email_template_id', v_rule.email_template_id,
        'whatsapp_template_id', v_rule.whatsapp_template_id,
        -- Interruptor general (script 133), como "Select alert rules" del Scheduler.
        'email_auto_send_globally_enabled',
            COALESCE((SELECT LOWER(sc.value) FROM public.system_configurations sc
                      WHERE sc.key = 'alert_email_auto_send_enabled' LIMIT 1), 'false') = 'true');
END;
$$;


--
-- Name: FUNCTION lab_order_ready_alert(p_order_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.lab_order_ready_alert(p_order_id integer) IS 'Crea la alerta LAB_ORDER_READY de una orden que llegó a una etapa final (flujo Lab Orders, después de cambiar de etapa). Devuelve la alerta nueva y los datos para despachar email/WhatsApp; nada si la regla está inactiva o ya había aviso.';


--
-- Name: lab_order_save(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_save(p jsonb, p_user_id uuid) RETURNS SETOF public.v_lab_orders
    LANGUAGE plpgsql
    AS $$
#variable_conflict use_column
DECLARE
    v_id         integer := NULLIF(p->>'id', '')::integer;
    v_patient    uuid := NULLIF(p->>'patient_id', '')::uuid;
    v_work       text := NULLIF(btrim(p->>'work_description'), '');
    v_has_items  boolean := jsonb_typeof(p->'items') = 'array';
    v_items      jsonb := CASE WHEN jsonb_typeof(p->'items') = 'array' THEN p->'items' ELSE '[]'::jsonb END;
    v_item       jsonb;
    v_item_teeth smallint[];
    v_qty        integer;
    v_teeth      smallint[];
    v_initial    integer;
    v_pos        integer := 0;
    v_item_count integer;
    v_stage_kind text;
    v_due        date;
    v_items_changed boolean := false;
BEGIN
    IF v_patient IS NULL THEN RAISE EXCEPTION 'LAB_ORDERS:MISSING_PATIENT'; END IF;

    -- Servicios que tendrá la orden: los que llegan o, sin la clave, los guardados.
    IF v_has_items THEN
        v_item_count := jsonb_array_length(v_items);
    ELSE
        SELECT count(*) INTO v_item_count FROM public.lab_order_items i WHERE i.lab_order_id = v_id;
    END IF;
    IF v_work IS NULL AND v_item_count = 0 THEN RAISE EXCEPTION 'LAB_ORDERS:MISSING_WORK'; END IF;

    v_teeth := public.lab_order_teeth_from_json(p->'teeth');

    FOR v_item IN SELECT value FROM jsonb_array_elements(v_items) LOOP
        IF NOT EXISTS (SELECT 1 FROM public.service_catalog sc WHERE sc.id = NULLIF(v_item->>'service_id', '')::integer) THEN
            RAISE EXCEPTION 'LAB_ORDERS:INVALID_SERVICE';
        END IF;
        v_qty := COALESCE(NULLIF(v_item->>'quantity', '')::integer, 1);
        IF v_qty NOT BETWEEN 1 AND 99 THEN RAISE EXCEPTION 'LAB_ORDERS:INVALID_QUANTITY'; END IF;
        v_item_teeth := public.lab_order_teeth_from_json(v_item->'teeth');
        IF NOT public.lab_order_valid_teeth(v_item_teeth) THEN RAISE EXCEPTION 'LAB_ORDERS:INVALID_TEETH'; END IF;
    END LOOP;

    -- Con servicios, las piezas de la orden son la unión de las de sus servicios.
    IF v_has_items AND jsonb_array_length(v_items) > 0 THEN
        SELECT COALESCE(array_agg(DISTINCT t ORDER BY t), '{}') INTO v_teeth
        FROM jsonb_array_elements(v_items) e
        CROSS JOIN LATERAL unnest(public.lab_order_teeth_from_json(e.value->'teeth')) AS t;
    END IF;

    IF NOT public.lab_order_valid_teeth(v_teeth) THEN RAISE EXCEPTION 'LAB_ORDERS:INVALID_TEETH'; END IF;

    IF v_id IS NULL THEN
        SELECT s.id INTO v_initial
        FROM public.lab_stages s
        WHERE s.kind = 'initial' AND s.is_active
        LIMIT 1;
        IF v_initial IS NULL THEN RAISE EXCEPTION 'LAB_ORDERS:NO_INITIAL_STAGE'; END IF;

        -- Sin due_date: se fija al enviar la orden (lab_order_change_stage).
        INSERT INTO public.lab_orders (
            patient_id, doctor_id, laboratory_id, work_description, teeth, notes, is_urgent,
            current_stage_id, stage_entered_at, created_by, updated_by)
        VALUES (
            v_patient, NULLIF(p->>'doctor_id', '')::uuid, NULLIF(p->>'laboratory_id', '')::uuid, v_work,
            v_teeth, NULLIF(btrim(p->>'notes'), ''),
            COALESCE(NULLIF(p->>'is_urgent', '')::boolean, false),
            v_initial, now(), p_user_id, p_user_id)
        RETURNING id INTO v_id;

        INSERT INTO public.lab_order_stage_history (lab_order_id, from_stage_id, to_stage_id, changed_by)
        VALUES (v_id, NULL, v_initial, p_user_id);
    ELSE
        SELECT s.kind, o.due_date INTO v_stage_kind, v_due
        FROM public.lab_orders o
        JOIN public.lab_stages s ON s.id = o.current_stage_id
        WHERE o.id = v_id AND NOT o.is_deleted
        FOR UPDATE OF o;
        IF NOT FOUND THEN RAISE EXCEPTION 'LAB_ORDERS:NOT_FOUND'; END IF;

        IF p ? 'due_date' THEN
            v_due := NULLIF(p->>'due_date', '')::date;
        END IF;
        -- Ya enviada y pendiente: la fecha de entrega no se puede quitar.
        IF v_stage_kind = 'intermediate' AND v_due IS NULL THEN
            RAISE EXCEPTION 'LAB_ORDERS:DUE_DATE_REQUIRED';
        END IF;

        UPDATE public.lab_orders o
        SET patient_id = v_patient,
            doctor_id = NULLIF(p->>'doctor_id', '')::uuid,
            laboratory_id = NULLIF(p->>'laboratory_id', '')::uuid,
            work_description = v_work,
            teeth = CASE WHEN v_has_items OR p ? 'teeth' THEN v_teeth ELSE o.teeth END,
            due_date = v_due,
            notes = NULLIF(btrim(p->>'notes'), ''),
            -- Sin la clave queda como estaba (clientes viejos no la mandan).
            is_urgent = CASE WHEN p ? 'is_urgent'
                             THEN COALESCE(NULLIF(p->>'is_urgent', '')::boolean, false)
                             ELSE o.is_urgent END,
            updated_at = now(),
            updated_by = p_user_id
        WHERE o.id = v_id AND NOT o.is_deleted;
    END IF;

    -- Los servicios se reescriben solo si cambiaron (servicio, cantidad, piezas,
    -- nota u orden): si no, cada guardado dejaría en la auditoría bajas y altas iguales.
    IF v_has_items THEN
        SELECT (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                       's', i.service_id, 'q', i.quantity, 't', to_jsonb(i.teeth), 'n', i.notes)
                       ORDER BY i.sort_order, i.id), '[]'::jsonb)
            FROM public.lab_order_items i
            WHERE i.lab_order_id = v_id
        ) IS DISTINCT FROM (
            SELECT COALESCE(jsonb_agg(jsonb_build_object(
                       's', NULLIF(e.value->>'service_id', '')::integer,
                       'q', COALESCE(NULLIF(e.value->>'quantity', '')::integer, 1),
                       't', to_jsonb(public.lab_order_teeth_from_json(e.value->'teeth')),
                       'n', NULLIF(btrim(e.value->>'notes'), ''))
                       ORDER BY e.ord), '[]'::jsonb)
            FROM jsonb_array_elements(v_items) WITH ORDINALITY AS e(value, ord)
        )
        INTO v_items_changed;
    END IF;

    IF v_items_changed THEN
        DELETE FROM public.lab_order_items i WHERE i.lab_order_id = v_id;
        FOR v_item IN SELECT value FROM jsonb_array_elements(v_items) LOOP
            v_pos := v_pos + 1;
            INSERT INTO public.lab_order_items (lab_order_id, service_id, service_name, quantity, teeth, notes, sort_order, created_by)
            SELECT v_id, sc.id, sc.name,
                   COALESCE(NULLIF(v_item->>'quantity', '')::integer, 1),
                   public.lab_order_teeth_from_json(v_item->'teeth'),
                   NULLIF(btrim(v_item->>'notes'), ''),
                   v_pos,
                   p_user_id
            FROM public.service_catalog sc
            WHERE sc.id = (v_item->>'service_id')::integer;
        END LOOP;
    END IF;

    RETURN QUERY SELECT * FROM public.v_lab_orders v WHERE v.id = v_id;
END;
$$;


--
-- Name: lab_order_teeth_from_json(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_teeth_from_json(p jsonb) RETURNS smallint[]
    LANGUAGE sql IMMUTABLE
    AS $$
    SELECT COALESCE(array_agg(DISTINCT e.value::smallint ORDER BY e.value::smallint), '{}')
    FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p) = 'array' THEN p ELSE '[]'::jsonb END) AS e(value);
$$;


--
-- Name: lab_order_valid_teeth(smallint[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_order_valid_teeth(p_teeth smallint[]) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    AS $$
    SELECT NOT EXISTS (
        SELECT 1 FROM unnest(p_teeth) t
        WHERE NOT (t BETWEEN 11 AND 18 OR t BETWEEN 21 AND 28 OR t BETWEEN 31 AND 38 OR t BETWEEN 41 AND 48
                   OR t BETWEEN 51 AND 55 OR t BETWEEN 61 AND 65 OR t BETWEEN 71 AND 75 OR t BETWEEN 81 AND 85));
$$;


--
-- Name: lab_orders_board(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_orders_board(f jsonb) RETURNS TABLE(stage_id integer, total bigint, items jsonb)
    LANGUAGE sql STABLE
    AS $$
    WITH params AS (
        SELECT
            NULLIF(f->>'laboratory_id', '')::uuid AS laboratory_id,
            NULLIF(f->>'doctor_id', '')::uuid     AS doctor_id,
            NULLIF(f->>'service_id', '')::integer AS service_id,
            NULLIF(btrim(f->>'search'), '')       AS search,
            COALESCE((f->>'overdue_only')::boolean, false) AS overdue_only,
            COALESCE((f->>'urgent_only')::boolean, false) AS urgent_only,
            NULLIF(f->>'due_from', '')::date      AS due_from,
            NULLIF(f->>'due_to', '')::date        AS due_to,
            COALESCE((f->>'without_laboratory')::boolean, false) AS without_laboratory,
            LEAST(GREATEST(COALESCE(NULLIF(f->>'per_column', '')::integer, 30), 1), 100) AS per_column,
            GREATEST(COALESCE(NULLIF(f->>'final_days', '')::integer, 30), 1) AS final_days
    ),
    filtered AS (
        SELECT v.*,
               row_number() OVER (
                   PARTITION BY v.current_stage_id
                   ORDER BY
                       -- Urgentes primero dentro de cada columna (no en las finales).
                       (v.is_urgent AND v.stage_kind <> 'final') DESC,
                       CASE WHEN v.stage_kind = 'final' THEN v.stage_entered_at END DESC,
                       CASE WHEN v.stage_kind <> 'final' THEN v.stage_entered_at END ASC,
                       v.id
               ) AS rn
        FROM public.v_lab_orders v, params x
        WHERE (NOT x.overdue_only OR v.is_overdue)
          AND (NOT x.urgent_only OR (v.is_urgent AND v.is_pending))
          -- Vencen en un rango (pendientes con fecha de entrega dentro de él).
          AND ((x.due_from IS NULL AND x.due_to IS NULL)
               OR (v.is_pending AND v.due_date IS NOT NULL
                   AND (x.due_from IS NULL OR v.due_date >= x.due_from)
                   AND (x.due_to IS NULL OR v.due_date <= x.due_to)))
          -- Pendientes todavía sin laboratorio.
          AND (NOT x.without_laboratory OR (v.laboratory_id IS NULL AND v.is_pending))
          AND (x.laboratory_id IS NULL OR v.laboratory_id = x.laboratory_id)
          AND (x.doctor_id IS NULL OR v.doctor_id = x.doctor_id)
          AND (x.service_id IS NULL OR EXISTS (
                   SELECT 1 FROM public.lab_order_items i
                   WHERE i.lab_order_id = v.id AND i.service_id = x.service_id))
          AND (v.stage_kind <> 'final'
               OR v.stage_entered_at >= now() - make_interval(days => x.final_days))
          AND (x.search IS NULL
               OR v.patient_name ILIKE '%' || x.search || '%'
               OR v.work_description ILIKE '%' || x.search || '%'
               OR v.work_summary ILIKE '%' || x.search || '%'
               OR v.laboratory_name ILIKE '%' || x.search || '%'
               OR v.id::text = x.search)
    )
    SELECT s.id,
           COUNT(o.id),
           COALESCE(jsonb_agg(to_jsonb(o) - 'rn' ORDER BY o.rn) FILTER (WHERE o.rn <= (SELECT per_column FROM params)), '[]'::jsonb)
    FROM public.lab_stages s
    LEFT JOIN filtered o ON o.current_stage_id = s.id
    WHERE s.is_active
    GROUP BY s.id, s.sort_order
    ORDER BY s.sort_order, s.id;
$$;


--
-- Name: lab_orders_search(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_orders_search(f jsonb) RETURNS TABLE(row_data jsonb, total_count bigint)
    LANGUAGE sql STABLE
    AS $$
    WITH params AS (
        SELECT
            CASE WHEN jsonb_typeof(f->'stage_ids') = 'array' AND jsonb_array_length(f->'stage_ids') > 0
                 THEN ARRAY(SELECT jsonb_array_elements_text(f->'stage_ids')::integer) END AS stage_ids,
            NULLIF(f->>'laboratory_id', '')::uuid AS laboratory_id,
            NULLIF(f->>'doctor_id', '')::uuid     AS doctor_id,
            NULLIF(f->>'patient_id', '')::uuid    AS patient_id,
            NULLIF(f->>'service_id', '')::integer AS service_id,
            NULLIF(btrim(f->>'search'), '')       AS search,
            NULLIF(f->>'date_from', '')::date     AS date_from,
            NULLIF(f->>'date_to', '')::date       AS date_to,
            NULLIF(f->>'entered_within_days', '')::integer AS entered_within_days,
            NULLIF(f->>'due_from', '')::date      AS due_from,
            NULLIF(f->>'due_to', '')::date        AS due_to,
            COALESCE((f->>'without_laboratory')::boolean, false) AS without_laboratory,
            COALESCE((f->>'pending_only')::boolean, true) AS pending_only,
            COALESCE((f->>'overdue_only')::boolean, false) AS overdue_only,
            COALESCE((f->>'urgent_only')::boolean, false) AS urgent_only,
            COALESCE(NULLIF(f->>'sort', ''), 'created_desc') AS sort,
            LEAST(GREATEST(COALESCE(NULLIF(f->>'limit', '')::integer, 25), 1), 200) AS lim,
            GREATEST(COALESCE(NULLIF(f->>'offset', '')::integer, 0), 0) AS off
    ),
    filtered AS (
        SELECT v.*
        FROM public.v_lab_orders v, params x
        WHERE (x.stage_ids IS NULL OR v.current_stage_id = ANY (x.stage_ids))
          AND (x.stage_ids IS NOT NULL OR NOT x.pending_only OR v.is_pending)
          AND (NOT x.overdue_only OR v.is_overdue)
          -- Urgentes que siguen pendientes (en una etapa final ya no apuran).
          AND (NOT x.urgent_only OR (v.is_urgent AND v.is_pending))
          -- Vencen en un rango (pendientes con fecha de entrega dentro de él).
          AND ((x.due_from IS NULL AND x.due_to IS NULL)
               OR (v.is_pending AND v.due_date IS NOT NULL
                   AND (x.due_from IS NULL OR v.due_date >= x.due_from)
                   AND (x.due_to IS NULL OR v.due_date <= x.due_to)))
          -- Pendientes todavía sin laboratorio.
          AND (NOT x.without_laboratory OR (v.laboratory_id IS NULL AND v.is_pending))
          AND (x.laboratory_id IS NULL OR v.laboratory_id = x.laboratory_id)
          AND (x.doctor_id IS NULL OR v.doctor_id = x.doctor_id)
          AND (x.patient_id IS NULL OR v.patient_id = x.patient_id)
          AND (x.service_id IS NULL OR EXISTS (
                   SELECT 1 FROM public.lab_order_items i
                   WHERE i.lab_order_id = v.id AND i.service_id = x.service_id))
          AND (x.date_from IS NULL OR v.created_at::date >= x.date_from)
          AND (x.date_to IS NULL OR v.created_at::date <= x.date_to)
          AND (x.entered_within_days IS NULL
               OR v.stage_entered_at >= now() - make_interval(days => x.entered_within_days))
          AND (x.search IS NULL
               OR v.patient_name ILIKE '%' || x.search || '%'
               OR v.work_description ILIKE '%' || x.search || '%'
               OR v.work_summary ILIKE '%' || x.search || '%'
               OR v.laboratory_name ILIKE '%' || x.search || '%'
               OR v.id::text = x.search)
    )
    SELECT to_jsonb(r), count(*) OVER ()
    FROM filtered r, params x
    ORDER BY
        -- Las urgentes pendientes primero, sea cual sea el orden elegido.
        (r.is_urgent AND r.is_pending) DESC,
        CASE WHEN x.sort = 'days_desc' THEN r.stage_entered_at END ASC,
        CASE WHEN x.sort = 'days_asc' THEN r.stage_entered_at END DESC,
        CASE WHEN x.sort = 'created_asc' THEN r.created_at END ASC,
        r.created_at DESC,
        r.id DESC
    LIMIT (SELECT lim FROM params) OFFSET (SELECT off FROM params);
$$;


--
-- Name: lab_stage_alerts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_stage_alerts (
    id integer NOT NULL,
    stage_id integer NOT NULL,
    trigger text NOT NULL,
    repeat_every_days integer,
    recipient_role_ids integer[] DEFAULT '{}'::integer[] NOT NULL,
    recipient_user_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    notify_order_doctor boolean DEFAULT false NOT NULL,
    notify_order_creator boolean DEFAULT false NOT NULL,
    channel_in_app boolean DEFAULT true NOT NULL,
    channel_email boolean DEFAULT false NOT NULL,
    channel_whatsapp boolean DEFAULT false NOT NULL,
    email_template_id integer,
    whatsapp_template_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT lab_stage_alerts_repeat_chk CHECK (((repeat_every_days IS NULL) OR ((trigger = 'dwell'::text) AND (repeat_every_days > 0)))),
    CONSTRAINT lab_stage_alerts_trigger_chk CHECK ((trigger = ANY (ARRAY['enter'::text, 'dwell'::text])))
);


--
-- Name: TABLE lab_stage_alerts; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.lab_stage_alerts IS 'Alertas de cada etapa de laboratorio: al entrar (enter) o por atraso (dwell): más de lab_stages.overdue_days en la etapa o, en la etapa donde se fijó la fecha de entrega, pasada esa fecha.';


--
-- Name: lab_stage_alert_content(public.lab_stage_alerts, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_stage_alert_content(p_alert public.lab_stage_alerts, p_order jsonb) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
    WITH o AS (SELECT p_order AS j),
    t AS (
        SELECT
            CASE p_alert.trigger
                WHEN 'enter' THEN format('Orden de laboratorio #%s: %s', j->>'id', j->>'stage_name')
                WHEN 'due' THEN format('Orden de laboratorio #%s: entrega vencida (%s)', j->>'id',
                                       to_char((j->>'due_date')::date, 'DD/MM/YYYY'))
                ELSE format('Orden de laboratorio #%s atrasada en «%s»', j->>'id', j->>'stage_name')
            END AS title,
            COALESCE(NULLIF(j->>'work_summary', ''), NULLIF(j->>'work_description', ''), '') AS work,
            CASE WHEN p_alert.trigger IN ('dwell', 'due') THEN 'HIGH' ELSE 'MEDIUM' END AS priority,
            (SELECT COALESCE(string_agg(e.value, ', ' ORDER BY e.value::integer), '')
             FROM jsonb_array_elements_text(COALESCE(j->'teeth', '[]'::jsonb)) e) AS teeth,
            COALESCE(to_char((j->>'due_date')::date, 'DD/MM/YYYY'), '') AS due_text,
            -- Al generar para una fecha futura (Probar / Scheduler) se usa la
            -- fecha de la vista; mínimo 1 día, que es cuando sale la alerta.
            GREATEST(COALESCE((j->>'days_past_due')::integer, 0), 1) AS days_late,
            j
        FROM o
    )
    SELECT jsonb_build_object(
        'title', left(t.title, 300),
        'priority', t.priority,
        'summary', concat_ws(' · ',
            t.j->>'patient_name',
            NULLIF(t.work, ''),
            NULLIF(t.j->>'laboratory_name', ''),
            CASE p_alert.trigger
                WHEN 'dwell' THEN (t.j->>'days_in_stage') || ' días en la etapa'
                WHEN 'due' THEN format('entrega %s (%s %s de atraso)', t.due_text, t.days_late,
                                       CASE WHEN t.days_late = 1 THEN 'día' ELSE 'días' END)
            END),
        'staff_dispatch', jsonb_build_object(
            'recipient_role_ids', to_jsonb(p_alert.recipient_role_ids),
            'recipient_user_ids', to_jsonb(ARRAY(
                SELECT DISTINCT x FROM unnest(
                    p_alert.recipient_user_ids
                    || CASE WHEN p_alert.notify_order_doctor THEN ARRAY[NULLIF(t.j->>'doctor_id', '')::uuid] ELSE '{}'::uuid[] END
                    || CASE WHEN p_alert.notify_order_creator THEN ARRAY[NULLIF(t.j->>'created_by', '')::uuid] ELSE '{}'::uuid[] END
                ) AS x WHERE x IS NOT NULL)),
            'channels', jsonb_build_object(
                'in_app', p_alert.channel_in_app,
                'email', p_alert.channel_email,
                'whatsapp', p_alert.channel_whatsapp),
            'email_template_id', p_alert.email_template_id,
            'whatsapp_template_id', p_alert.whatsapp_template_id,
            'notification', jsonb_build_object(
                'type', 'lab_order_alert',
                'priority', t.priority,
                'patient_id', t.j->>'patient_id',
                'metadata', jsonb_build_object(
                    'trigger', p_alert.trigger,
                    'lab_order_id', (t.j->>'id')::integer,
                    'patient_name', t.j->>'patient_name',
                    'work_description', t.work,
                    'laboratory_name', t.j->>'laboratory_name',
                    'stage_name', t.j->>'stage_name',
                    'stage_color', t.j->>'stage_color',
                    'days_in_stage', (t.j->>'days_in_stage')::integer,
                    'due_date', t.j->>'due_date',
                    'days_past_due', CASE WHEN p_alert.trigger = 'due' THEN t.days_late END)),
            -- Claves de las plantillas (las mismas que antes, más lab_order.days_past_due).
            'fields', jsonb_build_object(
                'patient.name', COALESCE(t.j->>'patient_name', ''),
                'lab_order.number', COALESCE(t.j->>'id', ''),
                'lab_order.work', t.work,
                'lab_order.laboratory', COALESCE(t.j->>'laboratory_name', ''),
                'lab_order.stage', COALESCE(t.j->>'stage_name', ''),
                'lab_order.days_in_stage', COALESCE(t.j->>'days_in_stage', ''),
                'lab_order.doctor', COALESCE(t.j->>'doctor_name', ''),
                'lab_order.teeth', t.teeth,
                'lab_order.due_date', t.due_text,
                'lab_order.days_past_due', CASE WHEN p_alert.trigger = 'due' THEN t.days_late::text ELSE '' END),
            'lines', jsonb_build_array(
                jsonb_build_object('label', 'Paciente', 'value', COALESCE(t.j->>'patient_name', '')),
                jsonb_build_object('label', 'Trabajo', 'value', t.work),
                jsonb_build_object('label', 'Laboratorio', 'value', COALESCE(t.j->>'laboratory_name', '')),
                jsonb_build_object('label', 'Etapa', 'value',
                    format('%s (%s días)', t.j->>'stage_name', t.j->>'days_in_stage')),
                jsonb_build_object('label', 'Entrega', 'value',
                    CASE WHEN t.due_text = '' THEN '—'
                         WHEN p_alert.trigger = 'due' THEN format('%s (%s %s de atraso)', t.due_text, t.days_late,
                                                                  CASE WHEN t.days_late = 1 THEN 'día' ELSE 'días' END)
                         ELSE t.due_text END))))
    FROM t;
$$;


--
-- Name: lab_stage_alert_on_enter(integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_stage_alert_on_enter(p_order_id integer, p_local_now text DEFAULT NULL::text) RETURNS SETOF jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_alert    public.lab_stage_alerts%ROWTYPE;
    v_order    jsonb;
    v_hist     integer;
    v_rule_id  integer;
    v_content  jsonb;
    v_instance integer;
    v_today    date := (COALESCE(NULLIF(p_local_now, '')::timestamptz, now()) AT TIME ZONE 'America/Montevideo')::date;
BEGIN
    SELECT to_jsonb(v) INTO v_order FROM public.v_lab_orders v WHERE v.id = p_order_id;
    IF v_order IS NULL THEN RETURN; END IF;

    -- "Al entrar"
    SELECT * INTO v_alert
    FROM public.lab_stage_alerts a
    WHERE a.stage_id = (v_order->>'current_stage_id')::integer AND a.trigger = 'enter';
    SELECT id INTO v_rule_id FROM public.alert_rules WHERE code = 'LAB_STAGE_ENTERED';

    IF v_alert.id IS NOT NULL AND v_rule_id IS NOT NULL THEN
        SELECT max(h.id) INTO v_hist
        FROM public.lab_order_stage_history h
        WHERE h.lab_order_id = p_order_id AND h.to_stage_id = (v_order->>'current_stage_id')::integer;

        v_content := public.lab_stage_alert_content(v_alert, v_order);

        INSERT INTO public.alert_instances (
            rule_id, reference_table, reference_id, patient_id, alert_date, event_date,
            title, summary, priority, details_json, status, occurrence_key)
        VALUES (
            v_rule_id, 'lab_orders', v_order->>'id', (v_order->>'patient_id')::uuid,
            v_today,
            (v_order->>'stage_entered_at')::timestamptz AT TIME ZONE 'UTC',
            v_content->>'title', v_content->>'summary', v_content->>'priority',
            jsonb_build_object('data', v_order, 'trigger', 'enter', 'staff_dispatch', v_content->'staff_dispatch'),
            'PENDING', 'enter:' || COALESCE(v_hist, 0))
        ON CONFLICT (rule_id, reference_table, reference_id, occurrence_key) DO NOTHING
        RETURNING id INTO v_instance;

        IF v_instance IS NOT NULL THEN
            RETURN NEXT jsonb_build_object('alert_instance_id', v_instance);
        END IF;
    END IF;

    -- Entrega ya vencida (p. ej. una orden registrada tarde): no espera al
    -- Scheduler. Mismo occurrence_key que el generador, así no se duplica.
    SELECT id INTO v_rule_id FROM public.alert_rules WHERE code = 'LAB_ORDER_PAST_DUE' AND is_active;
    IF v_rule_id IS NOT NULL THEN
        v_instance := NULL;
        INSERT INTO public.alert_instances (
            rule_id, reference_table, reference_id, patient_id, alert_date, event_date,
            title, summary, priority, details_json, status, occurrence_key)
        SELECT g.rule_id, g.reference_table, g.reference_id, g.user_id, g.alert_date, g.event_date,
               g.title, g.description, g.priority, g.details_json, 'PENDING', g.occurrence_key
        FROM public.alert_gen_lab_order_past_due(v_today, v_rule_id, p_order_id) g
        ON CONFLICT (rule_id, reference_table, reference_id, occurrence_key) DO NOTHING
        RETURNING id INTO v_instance;

        IF v_instance IS NOT NULL THEN
            RETURN NEXT jsonb_build_object('alert_instance_id', v_instance);
        END IF;
    END IF;
END;
$$;


--
-- Name: lab_stage_alert_upsert(integer, text, text, jsonb, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_stage_alert_upsert(p_stage_id integer, p_stage_name text, p_trigger text, p jsonb, p_has_threshold boolean) RETURNS void
    LANGUAGE plpgsql
    AS $$
#variable_conflict use_column
DECLARE
    v_roles   integer[];
    v_users   uuid[];
    v_doctor  boolean;
    v_creator boolean;
    v_in_app  boolean;
    v_email   boolean;
    v_wa      boolean;
    v_wa_tpl  integer;
BEGIN
    IF p IS NULL OR jsonb_typeof(p) <> 'object' THEN
        DELETE FROM public.lab_stage_alerts a WHERE a.stage_id = p_stage_id AND a.trigger = p_trigger;
        RETURN;
    END IF;

    IF p_trigger = 'dwell' AND NOT p_has_threshold THEN
        RAISE EXCEPTION 'LAB_STAGES:DWELL_WITHOUT_THRESHOLD|%', p_stage_name;
    END IF;

    v_roles := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p->'recipient_role_ids', '[]'::jsonb))::integer);
    v_users := ARRAY(SELECT jsonb_array_elements_text(COALESCE(p->'recipient_user_ids', '[]'::jsonb))::uuid);
    v_doctor := COALESCE((p->>'notify_order_doctor')::boolean, false);
    v_creator := COALESCE((p->>'notify_order_creator')::boolean, false);
    v_in_app := COALESCE((p->>'channel_in_app')::boolean, false);
    v_email := COALESCE((p->>'channel_email')::boolean, false);
    v_wa := COALESCE((p->>'channel_whatsapp')::boolean, false);
    v_wa_tpl := NULLIF(p->>'whatsapp_template_id', '')::integer;

    IF cardinality(v_roles) = 0 AND cardinality(v_users) = 0 AND NOT v_doctor AND NOT v_creator THEN
        RAISE EXCEPTION 'LAB_STAGES:NO_RECIPIENTS|%', p_stage_name;
    END IF;
    IF NOT (v_in_app OR v_email OR v_wa) THEN
        RAISE EXCEPTION 'LAB_STAGES:NO_CHANNEL|%', p_stage_name;
    END IF;
    -- WhatsApp solo sale con una plantilla aprobada en Meta/YCloud.
    IF v_wa AND v_wa_tpl IS NULL THEN
        RAISE EXCEPTION 'LAB_STAGES:WHATSAPP_TEMPLATE_REQUIRED|%', p_stage_name;
    END IF;

    INSERT INTO public.lab_stage_alerts AS a (
        stage_id, trigger, repeat_every_days, recipient_role_ids, recipient_user_ids,
        notify_order_doctor, notify_order_creator, channel_in_app, channel_email, channel_whatsapp,
        email_template_id, whatsapp_template_id)
    VALUES (
        p_stage_id, p_trigger,
        CASE WHEN p_trigger IN ('dwell', 'due') THEN NULLIF(NULLIF(p->>'repeat_every_days', '')::integer, 0) END,
        v_roles, v_users, v_doctor, v_creator, v_in_app, v_email, v_wa,
        CASE WHEN v_email THEN NULLIF(p->>'email_template_id', '')::integer END,
        CASE WHEN v_wa THEN v_wa_tpl END)
    ON CONFLICT (stage_id, trigger) DO UPDATE SET
        repeat_every_days = EXCLUDED.repeat_every_days,
        recipient_role_ids = EXCLUDED.recipient_role_ids,
        recipient_user_ids = EXCLUDED.recipient_user_ids,
        notify_order_doctor = EXCLUDED.notify_order_doctor,
        notify_order_creator = EXCLUDED.notify_order_creator,
        channel_in_app = EXCLUDED.channel_in_app,
        channel_email = EXCLUDED.channel_email,
        channel_whatsapp = EXCLUDED.channel_whatsapp,
        email_template_id = EXCLUDED.email_template_id,
        whatsapp_template_id = EXCLUDED.whatsapp_template_id,
        updated_at = now();
END;
$$;


--
-- Name: lab_stage_alerts_due(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_stage_alerts_due(p_local_now text DEFAULT NULL::text) RETURNS SETOF jsonb
    LANGUAGE sql
    AS $$
    SELECT NULL::jsonb WHERE false;
$$;


--
-- Name: FUNCTION lab_stage_alerts_due(p_local_now text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.lab_stage_alerts_due(p_local_now text) IS 'Obsoleta (script 168): las alertas por permanencia las genera alert_gen_lab_stage_overdue desde el Alert Scheduler.';


--
-- Name: lab_stage_alerts_json(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_stage_alerts_json(p_stage_id integer) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
    SELECT jsonb_build_object(
        'enter', (SELECT to_jsonb(a) - 'id' - 'stage_id' - 'trigger' - 'created_at' - 'updated_at'
                  FROM public.lab_stage_alerts a WHERE a.stage_id = p_stage_id AND a.trigger = 'enter'),
        'dwell', (SELECT to_jsonb(a) - 'id' - 'stage_id' - 'trigger' - 'created_at' - 'updated_at'
                  FROM public.lab_stage_alerts a WHERE a.stage_id = p_stage_id AND a.trigger = 'dwell')
    );
$$;


--
-- Name: lab_stages_list(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_stages_list() RETURNS TABLE(id integer, name text, color text, sort_order integer, kind text, overdue_days integer, is_active boolean, orders_count integer, in_use boolean, alerts jsonb)
    LANGUAGE sql STABLE
    AS $$
    SELECT s.id, s.name, s.color, s.sort_order, s.kind, s.overdue_days, s.is_active,
           COALESCE(oc.n, 0)::integer AS orders_count,
           (COALESCE(oc.n, 0) > 0
            OR EXISTS (SELECT 1 FROM public.lab_order_stage_history h
                       WHERE h.to_stage_id = s.id OR h.from_stage_id = s.id)) AS in_use,
           public.lab_stage_alerts_json(s.id) AS alerts
    FROM public.lab_stages s
    LEFT JOIN (
        SELECT o.current_stage_id, count(*) AS n
        FROM public.lab_orders o
        WHERE NOT o.is_deleted
        GROUP BY o.current_stage_id
    ) oc ON oc.current_stage_id = s.id
    ORDER BY s.is_active DESC, s.sort_order, s.id;
$$;


--
-- Name: lab_stages_save(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lab_stages_save(p_stages jsonb, p_user_id uuid) RETURNS TABLE(id integer, name text, color text, sort_order integer, kind text, overdue_days integer, is_active boolean, orders_count integer, in_use boolean, alerts jsonb)
    LANGUAGE plpgsql
    AS $$
#variable_conflict use_column
DECLARE
    v_item       jsonb;
    v_pos        integer := 0;
    v_id         integer;
    v_name       text;
    v_kind       text;
    v_overdue    integer;
    v_active     boolean;
    v_move_to    integer;
    v_kept       integer[] := ARRAY[]::integer[];
    v_moves      jsonb := '[]'::jsonb;
    v_move       jsonb;
    v_orders     integer;
    v_count      integer;
BEGIN
    IF p_stages IS NULL OR jsonb_typeof(p_stages) <> 'array' THEN
        RAISE EXCEPTION 'LAB_STAGES:NO_INITIAL';
    END IF;

    FOR v_item IN SELECT value FROM jsonb_array_elements(p_stages) LOOP
        v_name := btrim(COALESCE(v_item->>'name', ''));
        v_kind := COALESCE(v_item->>'kind', '');
        v_overdue := NULLIF(v_item->>'overdue_days', '')::integer;
        IF v_name = '' THEN
            RAISE EXCEPTION 'LAB_STAGES:EMPTY_NAME';
        END IF;
        IF v_kind NOT IN ('initial', 'intermediate', 'final') THEN
            RAISE EXCEPTION 'LAB_STAGES:INVALID_KIND|%', v_name;
        END IF;
        IF v_overdue IS NOT NULL AND (v_overdue <= 0 OR v_kind = 'final') THEN
            RAISE EXCEPTION 'LAB_STAGES:INVALID_OVERDUE|%', v_name;
        END IF;
        IF v_kind = 'initial' AND NOT COALESCE((v_item->>'is_active')::boolean, true) THEN
            RAISE EXCEPTION 'LAB_STAGES:INITIAL_INACTIVE|%', v_name;
        END IF;
        IF NULLIF(v_item->>'id', '') IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM public.lab_stages s WHERE s.id = (v_item->>'id')::integer) THEN
            RAISE EXCEPTION 'LAB_STAGES:UNKNOWN_STAGE|%', v_name;
        END IF;
    END LOOP;

    SELECT count(*) INTO v_count
    FROM jsonb_array_elements(p_stages) e
    WHERE e.value->>'kind' = 'initial' AND COALESCE((e.value->>'is_active')::boolean, true);
    IF v_count = 0 THEN RAISE EXCEPTION 'LAB_STAGES:NO_INITIAL'; END IF;
    IF v_count > 1 THEN RAISE EXCEPTION 'LAB_STAGES:MANY_INITIAL'; END IF;

    SELECT count(*) INTO v_count
    FROM jsonb_array_elements(p_stages) e
    WHERE e.value->>'kind' = 'final' AND COALESCE((e.value->>'is_active')::boolean, true);
    IF v_count = 0 THEN RAISE EXCEPTION 'LAB_STAGES:NO_FINAL'; END IF;

    SELECT min(btrim(e.value->>'name')) INTO v_name
    FROM jsonb_array_elements(p_stages) e
    WHERE COALESCE((e.value->>'is_active')::boolean, true)
    GROUP BY lower(btrim(e.value->>'name'))
    HAVING count(*) > 1
    LIMIT 1;
    IF v_name IS NOT NULL THEN RAISE EXCEPTION 'LAB_STAGES:DUPLICATE_NAME|%', v_name; END IF;

    SELECT s.name INTO v_name
    FROM public.lab_stages s
    WHERE s.id NOT IN (
        SELECT (e.value->>'id')::integer FROM jsonb_array_elements(p_stages) e
        WHERE NULLIF(e.value->>'id', '') IS NOT NULL
    )
      AND (EXISTS (SELECT 1 FROM public.lab_orders o WHERE o.current_stage_id = s.id)
           OR EXISTS (SELECT 1 FROM public.lab_order_stage_history h
                      WHERE h.to_stage_id = s.id OR h.from_stage_id = s.id))
    LIMIT 1;
    IF v_name IS NOT NULL THEN RAISE EXCEPTION 'LAB_STAGES:STAGE_IN_USE|%', v_name; END IF;

    UPDATE public.lab_stages s SET is_active = false
    WHERE s.is_active;

    FOR v_item IN SELECT value FROM jsonb_array_elements(p_stages) LOOP
        v_pos := v_pos + 1;
        v_id := NULLIF(v_item->>'id', '')::integer;
        v_name := btrim(v_item->>'name');
        v_kind := v_item->>'kind';
        v_overdue := NULLIF(v_item->>'overdue_days', '')::integer;
        v_active := COALESCE((v_item->>'is_active')::boolean, true);
        v_move_to := NULLIF(v_item->>'move_orders_to', '')::integer;

        IF v_id IS NULL THEN
            INSERT INTO public.lab_stages (name, color, sort_order, kind, overdue_days, is_active, created_by, updated_by)
            VALUES (v_name, COALESCE(NULLIF(v_item->>'color', ''), '#64748b'), v_pos, v_kind, v_overdue, v_active, p_user_id, p_user_id)
            RETURNING lab_stages.id INTO v_id;
        ELSE
            UPDATE public.lab_stages s
            SET name = v_name,
                color = COALESCE(NULLIF(v_item->>'color', ''), s.color),
                sort_order = v_pos,
                kind = v_kind,
                overdue_days = v_overdue,
                is_active = v_active,
                updated_at = now(),
                updated_by = p_user_id
            WHERE s.id = v_id;
        END IF;
        v_kept := v_kept || v_id;

        IF v_item ? 'alerts' THEN
            PERFORM public.lab_stage_alert_upsert(v_id, v_name, 'enter', v_item->'alerts'->'enter', v_overdue IS NOT NULL);
            -- Una etapa final no tiene atraso: su alerta por permanencia se
            -- descarta. alerts.due (frontend anterior al script 177) se ignora.
            PERFORM public.lab_stage_alert_upsert(
                v_id, v_name, 'dwell',
                CASE WHEN v_kind = 'final' THEN NULL ELSE v_item->'alerts'->'dwell' END,
                v_overdue IS NOT NULL);
        ELSIF v_kind = 'final' OR v_overdue IS NULL THEN
            DELETE FROM public.lab_stage_alerts a
            WHERE a.stage_id = v_id AND a.trigger = 'dwell';
        END IF;

        IF NOT v_active THEN
            SELECT count(*) INTO v_orders
            FROM public.lab_orders o
            WHERE o.current_stage_id = v_id AND NOT o.is_deleted;
            IF v_orders > 0 THEN
                IF v_move_to IS NULL THEN
                    RAISE EXCEPTION 'LAB_STAGES:STAGE_HAS_ORDERS|%', v_name;
                END IF;
                v_moves := v_moves || jsonb_build_object('from', v_id, 'to', v_move_to, 'name', v_name);
            END IF;
        END IF;
    END LOOP;

    DELETE FROM public.lab_stages s WHERE NOT (s.id = ANY (v_kept));

    FOR v_move IN SELECT value FROM jsonb_array_elements(v_moves) LOOP
        IF NOT EXISTS (SELECT 1 FROM public.lab_stages s
                       WHERE s.id = (v_move->>'to')::integer AND s.is_active) THEN
            RAISE EXCEPTION 'LAB_STAGES:INVALID_MOVE_TARGET|%', v_move->>'name';
        END IF;

        INSERT INTO public.lab_order_stage_history (lab_order_id, from_stage_id, to_stage_id, changed_by, note)
        SELECT o.id, o.current_stage_id, (v_move->>'to')::integer, p_user_id, 'stage_deactivated'
        FROM public.lab_orders o
        WHERE o.current_stage_id = (v_move->>'from')::integer AND NOT o.is_deleted;

        UPDATE public.lab_orders o
        SET current_stage_id = (v_move->>'to')::integer,
            stage_entered_at = now(),
            updated_at = now(),
            updated_by = p_user_id
        WHERE o.current_stage_id = (v_move->>'from')::integer AND NOT o.is_deleted;
    END LOOP;

    RETURN QUERY SELECT * FROM public.lab_stages_list();
END;
$$;


--
-- Name: log_changes_function(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.log_changes_function() RETURNS trigger
    LANGUAGE plpgsql
    AS $$DECLARE
    v_changed_by_user_id UUID;
    v_ip_address INET;
    v_session_id UUID;

    v_record_id_jsonb JSONB := '{}'::jsonb;
    v_pk_column_name TEXT;
    v_pk_column_value JSONB;

    v_old_row_json JSON;
    v_new_row_json JSON;
    v_key TEXT;

    v_old_values_jsonb JSONB := '{}'::jsonb;
    v_new_values_jsonb JSONB := '{}'::jsonb;

BEGIN
    -- 1. Actor: primero la propia fila (created_by/updated_by, recien
    --    completados por stamp_actor_columns() si la tabla los tiene);
    --    si no existen esas columnas, cae a la variable de sesion.
    v_changed_by_user_id := COALESCE(
        (to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END) ->> 'updated_by')::UUID,
        (to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END) ->> 'created_by')::UUID,
        current_setting('app.current_user_id', true)::UUID
    );
    v_ip_address := current_setting('app.current_ip_address', true)::INET;
    v_session_id := current_setting('app.current_session_id', true)::UUID;

    -- 2. Construccion dinamica del record_id a partir de los argumentos del TRIGGER.
    FOR i IN 0 .. TG_NARGS - 1 LOOP
        v_pk_column_name := TG_ARGV[i];
        IF (TG_OP = 'INSERT') THEN
            v_pk_column_value := to_jsonb(NEW) -> v_pk_column_name;
        ELSE
            v_pk_column_value := to_jsonb(OLD) -> v_pk_column_name;
        END IF;
        v_record_id_jsonb := v_record_id_jsonb || jsonb_build_object(v_pk_column_name, v_pk_column_value);
    END LOOP;

    -- 3. Logica principal de auditoria (sin cambios respecto a la version anterior)
    IF (TG_OP = 'UPDATE') THEN
        v_old_row_json := to_json(OLD);
        v_new_row_json := to_json(NEW);

        FOR v_key IN SELECT json_object_keys(v_new_row_json)
        LOOP
            IF ((v_new_row_json ->> v_key) IS DISTINCT FROM (v_old_row_json ->> v_key) AND v_key <> 'updated_at') THEN
                v_old_values_jsonb := v_old_values_jsonb || jsonb_build_object(v_key, v_old_row_json -> v_key);
                v_new_values_jsonb := v_new_values_jsonb || jsonb_build_object(v_key, v_new_row_json -> v_key);
            END IF;
        END LOOP;

        IF v_new_values_jsonb <> '{}'::jsonb THEN
             INSERT INTO audit_log (table_name, record_id, operation, old_value, new_value, changed_by, ip_address, session_id)
             VALUES (TG_TABLE_NAME, v_record_id_jsonb::TEXT, 'UPDATE', v_old_values_jsonb::TEXT, v_new_values_jsonb::TEXT, v_changed_by_user_id, v_ip_address, v_session_id);
        END IF;

        RETURN NEW;

    ELSIF (TG_OP = 'DELETE') THEN
        INSERT INTO audit_log (table_name, record_id, operation, old_value, new_value, changed_by, ip_address, session_id)
        VALUES (TG_TABLE_NAME, v_record_id_jsonb::TEXT, 'DELETE', to_jsonb(OLD)::TEXT, NULL, v_changed_by_user_id, v_ip_address, v_session_id);
        RETURN OLD;

    ELSIF (TG_OP = 'INSERT') THEN
        INSERT INTO audit_log (table_name, record_id, operation, old_value, new_value, changed_by, ip_address, session_id)
        VALUES (TG_TABLE_NAME, v_record_id_jsonb::TEXT, 'INSERT', NULL, to_jsonb(NEW)::TEXT, v_changed_by_user_id, v_ip_address, v_session_id);
        RETURN NEW;
    END IF;

    RETURN NULL;
END;$$;


--
-- Name: measurement_unit_delete(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_unit_delete(p_id integer) RETURNS TABLE(id integer, deleted boolean, deactivated boolean)
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.measurement_units u WHERE u.id = p_id) THEN
        RAISE EXCEPTION 'AESTHETIC:UNIT_NOT_FOUND|%', p_id;
    END IF;
    IF EXISTS (SELECT 1 FROM public.service_catalog s WHERE s.unit_id = p_id)
       OR EXISTS (SELECT 1 FROM public.service_aesthetic_config c WHERE c.unit_id = p_id)
       OR EXISTS (SELECT 1 FROM public.aesthetic_layers l WHERE l.unit_id = p_id) THEN
        UPDATE public.measurement_units u SET is_active = false, updated_at = NOW() WHERE u.id = p_id;
        RETURN QUERY SELECT p_id, false, true;
    ELSE
        DELETE FROM public.measurement_units u WHERE u.id = p_id;
        RETURN QUERY SELECT p_id, true, false;
    END IF;
END;
$$;


--
-- Name: measurement_units; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.measurement_units (
    id integer NOT NULL,
    code character varying(20) NOT NULL,
    name character varying(100) NOT NULL,
    symbol character varying(20) NOT NULL,
    step numeric(10,4) DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT measurement_units_step_check CHECK ((step > (0)::numeric))
);


--
-- Name: TABLE measurement_units; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.measurement_units IS 'Unidades de medida de dosis (unidad, ml, mg, cc…). Se asignan a los servicios estéticos.';


--
-- Name: measurement_unit_save(jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_unit_save(p_payload jsonb) RETURNS SETOF public.measurement_units
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id     integer := NULLIF(p_payload->>'id', '')::integer;
    v_code   text := LOWER(TRIM(COALESCE(p_payload->>'code', '')));
    v_name   text := TRIM(COALESCE(p_payload->>'name', ''));
    v_symbol text := TRIM(COALESCE(p_payload->>'symbol', ''));
    v_step   numeric := COALESCE(NULLIF(p_payload->>'step', '')::numeric, 1);
BEGIN
    IF v_code = '' OR v_name = '' OR v_symbol = '' THEN
        RAISE EXCEPTION 'AESTHETIC:UNIT_REQUIRED_FIELDS|code, name, symbol';
    END IF;
    IF v_step <= 0 THEN
        RAISE EXCEPTION 'AESTHETIC:UNIT_INVALID_STEP|%', v_step;
    END IF;
    IF EXISTS (SELECT 1 FROM public.measurement_units u WHERE LOWER(u.code) = v_code AND u.id IS DISTINCT FROM v_id) THEN
        RAISE EXCEPTION 'AESTHETIC:UNIT_DUPLICATE_CODE|%', v_code;
    END IF;

    IF v_id IS NULL THEN
        RETURN QUERY
        INSERT INTO public.measurement_units (code, name, symbol, step, is_active, sort_order)
        VALUES (v_code, v_name, v_symbol, v_step,
                COALESCE((p_payload->>'is_active')::boolean, true),
                COALESCE(NULLIF(p_payload->>'sort_order', '')::integer,
                         (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM public.measurement_units)))
        RETURNING *;
    ELSE
        RETURN QUERY
        UPDATE public.measurement_units u
        SET code = v_code, name = v_name, symbol = v_symbol, step = v_step,
            is_active  = COALESCE((p_payload->>'is_active')::boolean, u.is_active),
            sort_order = COALESCE(NULLIF(p_payload->>'sort_order', '')::integer, u.sort_order),
            updated_at = NOW()
        WHERE u.id = v_id
        RETURNING u.*;
        IF NOT FOUND THEN
            RAISE EXCEPTION 'AESTHETIC:UNIT_NOT_FOUND|%', v_id;
        END IF;
    END IF;
END;
$$;


--
-- Name: measurement_units_list(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.measurement_units_list() RETURNS TABLE(id integer, code character varying, name character varying, symbol character varying, step numeric, is_active boolean, sort_order integer, in_use boolean)
    LANGUAGE sql STABLE
    AS $$
    SELECT u.id, u.code, u.name, u.symbol, u.step, u.is_active, u.sort_order,
           EXISTS (SELECT 1 FROM public.service_catalog s WHERE s.unit_id = u.id)
           OR EXISTS (SELECT 1 FROM public.service_aesthetic_config c WHERE c.unit_id = u.id)
           OR EXISTS (SELECT 1 FROM public.aesthetic_layers l WHERE l.unit_id = u.id) AS in_use
    FROM public.measurement_units u
    ORDER BY u.is_active DESC, u.sort_order, u.name;
$$;


--
-- Name: normalize_phone_uy(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.normalize_phone_uy(p text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    AS $_$
    SELECT CASE WHEN length(n) BETWEEN 10 AND 15 THEN '+' || n END
      FROM (
        SELECT CASE
                 WHEN d ~ '^0[0-9]{8}$'     THEN '598' || substr(d, 2)
                 WHEN d ~ '^[2-9][0-9]{7}$' THEN '598' || d
                 ELSE d
               END AS n
          FROM (SELECT regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') AS d) s
      ) t;
$_$;


--
-- Name: FUNCTION normalize_phone_uy(p text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.normalize_phone_uy(p text) IS 'Teléfono escrito de cualquier forma → ''+<dígitos>'' (sin código de país asume Uruguay) o NULL. Para buscar usuarios por el teléfono de WhatsApp.';


--
-- Name: notify_appointment_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_appointment_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  -- pg_notify recibe el nombre del canal y el mensaje (en este caso enviamos solo el ID)
  PERFORM pg_notify('appointments_sync_channel', NEW.id::text);
  RETURN NEW;
END;
$$;


--
-- Name: patient_file_annotation_delete(bigint, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_annotation_delete(p_id bigint, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: patient_file_annotation_save(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_annotation_save(p_payload jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: patient_file_check_annotation(text, jsonb, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_check_annotation(p_kind text, p_geometry jsonb, p_label text) RETURNS void
    LANGUAGE plpgsql IMMUTABLE
    AS $$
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


--
-- Name: patient_file_check_name(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_check_name(p_name text) RETURNS text
    LANGUAGE plpgsql IMMUTABLE
    AS $$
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


--
-- Name: patient_file_delete(uuid, text, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_delete(p_patient_id uuid, p_source text, p_ref text, p_user uuid) RETURNS TABLE(id bigint, drive_file_id text)
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: patient_file_ensure(uuid, text, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_ensure(p_patient_id uuid, p_source text, p_ref text, p_user uuid) RETURNS bigint
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: patient_file_json(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_json(p_id bigint) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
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


--
-- Name: patient_file_register(uuid, text, text, text, text, bigint, jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_register(p_patient_id uuid, p_ref text, p_display_name text, p_original_name text, p_mime_type text, p_size bigint, p_tags jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: patient_file_replace(bigint, uuid, text, text, bigint, jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_replace(p_id bigint, p_patient_id uuid, p_new_ref text, p_mime_type text, p_size bigint, p_annotations jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: patient_file_set_tags(bigint, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_set_tags(p_file_id bigint, p_tags jsonb) RETURNS void
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: patient_file_tags_catalog(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_tags_catalog() RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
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


--
-- Name: patient_file_update(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_file_update(p_payload jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: patient_files_list(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_files_list(p_patient_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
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


--
-- Name: patient_portal_booking_limit_date(date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.patient_portal_booking_limit_date(p_today date DEFAULT NULL::date) RETURNS date
    LANGUAGE sql STABLE
    AS $$
    SELECT CASE
             WHEN c.patient_portal_booking_window_unit = 'months' THEN
               (date_trunc('month', d.today::timestamp)
                 + make_interval(months => c.patient_portal_booking_window_value)
                 - interval '1 day')::date
             ELSE
               d.today + COALESCE(c.patient_portal_booking_window_value, 30)
           END
    FROM (
        SELECT COALESCE(p_today, (now() AT TIME ZONE 'America/Montevideo')::date) AS today
    ) d
    LEFT JOIN LATERAL (
        SELECT patient_portal_booking_window_unit, patient_portal_booking_window_value
        FROM public.clinic
        WHERE is_active IS NOT FALSE
        ORDER BY id
        LIMIT 1
    ) c ON TRUE;
$$;


--
-- Name: FUNCTION patient_portal_booking_limit_date(p_today date); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.patient_portal_booking_limit_date(p_today date) IS 'Última fecha que un paciente puede reservar según la ventana configurada en clinic. Inclusive.';


--
-- Name: payroll_set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.payroll_set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: perio_exam_amend(bigint, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perio_exam_amend(p_id bigint, p_body text, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status text;
BEGIN
    SELECT e.status INTO v_status FROM public.perio_exams e WHERE e.id = p_id AND e.deleted_at IS NULL;
    IF v_status IS NULL THEN
        RAISE EXCEPTION 'PERIO:EXAM_NOT_FOUND|%', p_id;
    END IF;
    IF v_status <> 'closed' THEN
        RAISE EXCEPTION 'PERIO:NOT_CLOSED|%', v_status;
    END IF;
    IF length(trim(COALESCE(p_body, ''))) = 0 THEN
        RAISE EXCEPTION 'PERIO:AMENDMENT_REQUIRED|';
    END IF;
    INSERT INTO public.perio_exam_amendments (exam_id, body, created_by) VALUES (p_id, trim(p_body), p_user);
    INSERT INTO public.perio_exam_events (exam_id, type, actor) VALUES (p_id, 'amended', p_user);
    RETURN public.perio_exam_json(p_id);
END;
$$;


--
-- Name: perio_exam_close(bigint, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perio_exam_close(p_id bigint, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status  text;
    v_invoice integer;
    v_closing jsonb;
BEGIN
    SELECT e.status INTO v_status FROM public.perio_exams e WHERE e.id = p_id AND e.deleted_at IS NULL;
    IF v_status IS NULL THEN
        RAISE EXCEPTION 'PERIO:EXAM_NOT_FOUND|%', p_id;
    END IF;
    IF v_status IN ('closed', 'void') THEN
        RAISE EXCEPTION 'PERIO:EXAM_CLOSED|%', v_status;
    END IF;
    PERFORM public.perio_exam_recompute(p_id);
    SELECT e.status INTO v_status FROM public.perio_exams e WHERE e.id = p_id;
    IF v_status <> 'diagnosed' THEN
        RAISE EXCEPTION 'PERIO:NOT_READY_TO_CLOSE|%', v_status;
    END IF;
    -- Cobro resuelto (factura vinculada o "sin cobro hoy") y próxima cita (reservada o "agendar después")
    SELECT e.invoice_id, e.closing INTO v_invoice, v_closing FROM public.perio_exams e WHERE e.id = p_id;
    IF v_invoice IS NULL AND COALESCE((v_closing->>'noCharge')::boolean, false) = false THEN
        RAISE EXCEPTION 'PERIO:BILLING_PENDING|';
    END IF;
    IF COALESCE(v_closing->'nextVisit'->>'mode', '') NOT IN ('booked', 'later') THEN
        RAISE EXCEPTION 'PERIO:NEXT_VISIT_PENDING|';
    END IF;
    UPDATE public.perio_exams e
    SET status = 'closed', completeness = 100, closed_at = NOW(), closed_by = p_user, updated_at = NOW(), updated_by = p_user
    WHERE e.id = p_id;
    INSERT INTO public.perio_exam_events (exam_id, type, actor) VALUES (p_id, 'closed', p_user);
    RETURN public.perio_exam_json(p_id);
END;
$$;


--
-- Name: perio_exam_delete(bigint, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perio_exam_delete(p_id bigint, p_user uuid) RETURNS TABLE(id bigint, deleted boolean)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status text;
BEGIN
    SELECT e.status INTO v_status FROM public.perio_exams e WHERE e.id = p_id AND e.deleted_at IS NULL;
    IF v_status IS NULL THEN
        RAISE EXCEPTION 'PERIO:EXAM_NOT_FOUND|%', p_id;
    END IF;
    IF v_status IN ('closed', 'void') THEN
        RAISE EXCEPTION 'PERIO:EXAM_CLOSED|%', v_status;
    END IF;
    UPDATE public.perio_exams e SET deleted_at = NOW(), updated_at = NOW(), updated_by = p_user WHERE e.id = p_id;
    INSERT INTO public.perio_exam_events (exam_id, type, actor) VALUES (p_id, 'deleted', p_user);
    RETURN QUERY SELECT p_id, true;
END;
$$;


--
-- Name: perio_exam_json(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perio_exam_json(p_exam_id bigint) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
    SELECT jsonb_build_object(
        'id', e.id::text,
        'patientId', e.patient_id,
        'doctorId', e.doctor_id,
        'doctorName', d.name,
        'appointmentId', e.appointment_id::text,
        'date', to_char(e.exam_date, 'YYYY-MM-DD'),
        'examType', e.exam_type,
        'guideExamId', e.guide_exam_id::text,
        'title', e.title,
        'notes', e.notes,
        'status', e.status,
        'completeness', e.completeness,
        'stats', e.stats,
        'closedAt', e.closed_at,
        'closedByName', cb.name,
        'createdAt', e.created_at,
        'updatedAt', e.updated_at,
        'diagnosis', e.diagnosis,
        'patientBirthday', to_char(p.birthday, 'YYYY-MM-DD'),
        'patientPhone', NULLIF(TRIM(COALESCE(p.phone_number, '')), ''),
        'patientEmail', NULLIF(TRIM(COALESCE(p.email, '')), ''),
        'closing', e.closing,
        'screening', e.screening,
        'invoice', (
            SELECT jsonb_build_object(
                'id', i.id::text,
                'docNo', COALESCE(NULLIF(i.doc_no, ''), i.invoice_ref),
                'total', i.total,
                'paidAmount', COALESCE(i.paid_amount, 0),
                'currency', i.currency,
                'status', i.status,
                'paymentState', i.payment_state,
                'createdAt', to_char(i.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                'serviceIds', COALESCE((
                    SELECT jsonb_agg(DISTINCT ii.service_id::text)
                    FROM public.invoice_items ii
                    WHERE ii.invoice_id = i.id AND ii.service_id IS NOT NULL
                ), '[]'::jsonb)
            )
            FROM public.invoices i
            WHERE i.id = e.invoice_id
        ),
        'amendments', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'id', a.id::text,
                'body', a.body,
                'createdAt', to_char(a.created_at, 'YYYY-MM-DD"T"HH24:MI:SS'),
                'createdByName', NULLIF(TRIM(COALESCE(au.name, '')), '')
            ) ORDER BY a.created_at)
            FROM public.perio_exam_amendments a
            LEFT JOIN public.users au ON au.id = a.created_by
            WHERE a.exam_id = e.id
        ), '[]'::jsonb),
        'teeth', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
                'tooth', t.tooth,
                'status', t.status,
                'mobility', t.mobility,
                'furcation', t.furcation,
                'note', COALESCE(t.note, ''),
                'sites', jsonb_build_object(
                    'v', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                                'pd', s.pd_mm, 'gm', s.gm_mm, 'bop', s.bop, 'sup', s.suppuration,
                                'plaque', s.plaque, 'source', s.source)
                            ORDER BY array_position(ARRAY['D', 'C', 'M'], s.site::text)), '[]'::jsonb)
                          FROM public.perio_sites s
                          WHERE s.exam_id = t.exam_id AND s.tooth = t.tooth AND s.side = 'v'),
                    'i', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
                                'pd', s.pd_mm, 'gm', s.gm_mm, 'bop', s.bop, 'sup', s.suppuration,
                                'plaque', s.plaque, 'source', s.source)
                            ORDER BY array_position(ARRAY['D', 'C', 'M'], s.site::text)), '[]'::jsonb)
                          FROM public.perio_sites s
                          WHERE s.exam_id = t.exam_id AND s.tooth = t.tooth AND s.side = 'i')
                )
            ) ORDER BY t.tooth)
            FROM public.perio_teeth t
            WHERE t.exam_id = e.id
        ), '[]'::jsonb)
    )
    FROM public.perio_exams e
    LEFT JOIN public.users d ON d.id = e.doctor_id
    LEFT JOIN public.users cb ON cb.id = e.closed_by
    LEFT JOIN public.users p ON p.id = e.patient_id
    WHERE e.id = p_exam_id;
$$;


--
-- Name: perio_exam_link_invoice(bigint, integer, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perio_exam_link_invoice(p_id bigint, p_invoice_id integer, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status  varchar;
    v_patient uuid;
    v_current integer;
    v_doc_no  text;
BEGIN
    -- FOR UPDATE: dos cobros simultáneos no pueden dejar el examen con la factura equivocada
    SELECT e.status, e.patient_id, e.invoice_id INTO v_status, v_patient, v_current
    FROM public.perio_exams e
    WHERE e.id = p_id AND e.deleted_at IS NULL
    FOR UPDATE;
    IF v_status IS NULL THEN
        RAISE EXCEPTION 'PERIO:EXAM_NOT_FOUND|%', p_id;
    END IF;
    IF v_status = 'void' THEN
        RAISE EXCEPTION 'PERIO:EXAM_CLOSED|void';
    END IF;

    SELECT COALESCE(NULLIF(i.doc_no, ''), i.invoice_ref) INTO v_doc_no
    FROM public.invoices i
    WHERE i.id = p_invoice_id AND i.is_sales = true AND i.user_id = v_patient;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'PERIO:INVOICE_NOT_FOUND|%', p_invoice_id;
    END IF;

    IF v_current IS NOT NULL AND v_current <> p_invoice_id THEN
        RAISE EXCEPTION 'PERIO:INVOICE_ALREADY_LINKED|%', v_current;
    END IF;

    IF v_current IS NULL THEN
        UPDATE public.perio_exams SET invoice_id = p_invoice_id WHERE id = p_id;
        INSERT INTO public.perio_exam_events (exam_id, type, payload, actor)
        VALUES (p_id, 'invoice_linked', jsonb_build_object('docNo', v_doc_no), p_user);
    END IF;

    RETURN public.perio_exam_json(p_id);
END;
$$;


--
-- Name: perio_exam_recompute(bigint); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perio_exam_recompute(p_exam_id bigint) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_status   text;
    v_expected integer;
    v_pd       integer;
    v_gm       integer;
    v_stats    jsonb;
    v_dx       boolean;
    v_next     text;
    v_type     text;
    v_coded    integer;
    v_probed   text[];
BEGIN
    SELECT e.status, NULLIF(e.diagnosis->>'confirmedAt', '') IS NOT NULL, e.exam_type,
           (SELECT COUNT(*) FROM jsonb_each_text(COALESCE(e.screening->'codes', '{}'::jsonb)) c
             WHERE c.key IN ('1', '2', '3', '4', '5', '6') AND c.value IN ('0', '1', '2', '3', '4', 'X'))
    INTO v_status, v_dx, v_type, v_coded
    FROM public.perio_exams e WHERE e.id = p_exam_id;
    IF v_status IS NULL OR v_status IN ('closed', 'void') THEN
        RETURN;
    END IF;

    -- Cribado PSR/BPE: seis sextantes con su código, sin sondaje por sitio
    IF v_type = 'screening' THEN
        v_next := CASE WHEN v_coded < 6 THEN 'probing' WHEN v_dx THEN 'diagnosed' ELSE 'probed' END;
        UPDATE public.perio_exams e
        SET status = v_next,
            completeness = ROUND(90.0 * v_coded / 6) + CASE WHEN v_next = 'diagnosed' THEN 10 ELSE 0 END,
            stats = NULL
        WHERE e.id = p_exam_id;
        RETURN;
    END IF;

    -- Solo implantes: se sondean los implantes; en los demás exámenes, piezas presentes e implantes
    v_probed := CASE WHEN v_type = 'implants' THEN ARRAY['implant'] ELSE ARRAY['present', 'implant'] END;

    SELECT 6 * COUNT(*) INTO v_expected
    FROM public.perio_teeth t
    WHERE t.exam_id = p_exam_id AND t.status = ANY (v_probed);

    SELECT COUNT(s.pd_mm), COUNT(s.gm_mm) INTO v_pd, v_gm
    FROM public.perio_sites s
    JOIN public.perio_teeth t ON t.exam_id = s.exam_id AND t.tooth = s.tooth
    WHERE s.exam_id = p_exam_id AND t.status = ANY (v_probed);

    SELECT jsonb_build_object(
        'sites',     COUNT(s.pd_mm),
        'bopPct',    COALESCE(ROUND(100.0 * COUNT(*) FILTER (WHERE s.pd_mm IS NOT NULL AND s.bop) / NULLIF(COUNT(s.pd_mm), 0)), 0),
        'plaquePct', COALESCE(ROUND(100.0 * COUNT(*) FILTER (WHERE s.pd_mm IS NOT NULL AND s.plaque) / NULLIF(COUNT(s.pd_mm), 0)), 0),
        'meanPd',    ROUND(AVG(s.pd_mm)::numeric, 2),
        'meanCal',   ROUND(AVG(s.cal_mm)::numeric, 2),
        'n4',        COUNT(*) FILTER (WHERE s.pd_mm >= 4),
        'n5',        COUNT(*) FILTER (WHERE s.pd_mm >= 5),
        'n6',        COUNT(*) FILTER (WHERE s.pd_mm >= 6),
        'b4',        COUNT(*) FILTER (WHERE s.pd_mm = 4 AND s.bop),
        'b5',        COUNT(*) FILTER (WHERE s.pd_mm >= 5 AND s.bop),
        'teeth5',    COUNT(DISTINCT s.tooth) FILTER (WHERE s.pd_mm >= 5),
        'maxInterproximalCal', MAX(s.cal_mm) FILTER (WHERE s.site IN ('D', 'M'))
    ) INTO v_stats
    FROM public.perio_sites s
    JOIN public.perio_teeth t ON t.exam_id = s.exam_id AND t.tooth = s.tooth
    WHERE s.exam_id = p_exam_id AND t.status = 'present';

    v_next := CASE
        WHEN v_expected = 0 OR v_pd < v_expected OR v_gm < v_expected THEN 'probing'
        WHEN v_dx THEN 'diagnosed'
        ELSE 'probed'
    END;

    -- El sondaje pesa 90 % (profundidad y margen la mitad cada uno); el diagnóstico confirmado, 10 %
    UPDATE public.perio_exams e
    SET status = v_next,
        completeness = CASE WHEN v_expected = 0 THEN 0 ELSE ROUND(90.0 * (v_pd + v_gm) / (2 * v_expected)) END
                       + CASE WHEN v_next = 'diagnosed' THEN 10 ELSE 0 END,
        stats = v_stats
    WHERE e.id = p_exam_id;
END;
$$;


--
-- Name: perio_exam_save(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perio_exam_save(p_payload jsonb, p_user uuid) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id      bigint := NULLIF(p_payload->>'id', '')::bigint;
    v_patient uuid := NULLIF(p_payload->>'patientId', '')::uuid;
    v_date    date := NULLIF(p_payload->>'date', '')::date;
    v_status  text;
    v_tooth   jsonb;
    v_site    jsonb;
    v_number  smallint;
    v_tstatus text;
    v_side    text;
    v_idx     integer;
    v_pd      smallint;
    v_gm      smallint;
    v_keys    text[] := ARRAY['D', 'C', 'M'];
    v_dx      jsonb := CASE WHEN jsonb_typeof(p_payload->'diagnosis') = 'object' THEN p_payload->'diagnosis' END;
    v_closing jsonb := CASE WHEN jsonb_typeof(p_payload->'closing') = 'object' THEN p_payload->'closing' END;
    v_screen  jsonb := CASE WHEN jsonb_typeof(p_payload->'screening') = 'object' THEN p_payload->'screening' END;
BEGIN
    IF v_patient IS NULL THEN
        RAISE EXCEPTION 'PERIO:PATIENT_REQUIRED|';
    END IF;
    IF v_date IS NULL THEN
        RAISE EXCEPTION 'PERIO:DATE_REQUIRED|';
    END IF;
    IF v_dx IS NOT NULL AND (
        COALESCE(v_dx->>'stage', 'I') NOT IN ('I', 'II', 'III', 'IV')
        OR COALESCE(v_dx->>'grade', 'A') NOT IN ('A', 'B', 'C')
        OR COALESCE(v_dx->>'risk', 'low') NOT IN ('low', 'moderate', 'high')
        OR COALESCE(v_dx->>'stability', 'stable') NOT IN ('stable', 'gingivitis', 'unstable')
    ) THEN
        RAISE EXCEPTION 'PERIO:INVALID_DIAGNOSIS|';
    END IF;
    IF v_screen IS NOT NULL AND EXISTS (
        SELECT 1 FROM jsonb_each_text(COALESCE(v_screen->'codes', '{}'::jsonb)) c
        WHERE c.key NOT IN ('1', '2', '3', '4', '5', '6') OR c.value NOT IN ('0', '1', '2', '3', '4', 'X')
    ) THEN
        RAISE EXCEPTION 'PERIO:INVALID_VALUE|screening';
    END IF;
    IF v_closing IS NOT NULL AND COALESCE(v_closing->'nextVisit'->>'mode', 'later') NOT IN ('booked', 'later') THEN
        RAISE EXCEPTION 'PERIO:INVALID_VALUE|nextVisit';
    END IF;

    IF v_id IS NULL THEN
        INSERT INTO public.perio_exams
            (patient_id, doctor_id, appointment_id, exam_date, exam_type, guide_exam_id, title, notes, diagnosis, closing, screening, created_by, updated_by)
        VALUES (v_patient,
                NULLIF(p_payload->>'doctorId', '')::uuid,
                NULLIF(p_payload->>'appointmentId', '')::integer,
                v_date,
                COALESCE(NULLIF(p_payload->>'examType', ''), 'maintenance'),
                NULLIF(p_payload->>'guideExamId', '')::bigint,
                COALESCE(p_payload->>'title', ''),
                COALESCE(p_payload->>'notes', ''),
                v_dx,
                v_closing,
                v_screen,
                p_user, p_user)
        RETURNING id INTO v_id;
        INSERT INTO public.perio_exam_events (exam_id, type, actor) VALUES (v_id, 'created', p_user);
    ELSE
        SELECT e.status INTO v_status
        FROM public.perio_exams e
        WHERE e.id = v_id AND e.patient_id = v_patient AND e.deleted_at IS NULL;
        IF v_status IS NULL THEN
            RAISE EXCEPTION 'PERIO:EXAM_NOT_FOUND|%', v_id;
        END IF;
        IF v_status IN ('closed', 'void') THEN
            RAISE EXCEPTION 'PERIO:EXAM_CLOSED|%', v_status;
        END IF;
        UPDATE public.perio_exams e
        SET doctor_id = NULLIF(p_payload->>'doctorId', '')::uuid,
            appointment_id = NULLIF(p_payload->>'appointmentId', '')::integer,
            exam_date = v_date,
            exam_type = COALESCE(NULLIF(p_payload->>'examType', ''), e.exam_type),
            guide_exam_id = NULLIF(p_payload->>'guideExamId', '')::bigint,
            title = COALESCE(p_payload->>'title', ''),
            notes = COALESCE(p_payload->>'notes', ''),
            diagnosis = v_dx,
            closing = v_closing,
            screening = v_screen,
            updated_at = NOW(),
            updated_by = p_user
        WHERE e.id = v_id;
        DELETE FROM public.perio_teeth t WHERE t.exam_id = v_id;
    END IF;

    FOR v_tooth IN SELECT * FROM jsonb_array_elements(COALESCE(p_payload->'teeth', '[]'::jsonb)) LOOP
        v_number := NULLIF(v_tooth->>'tooth', '')::smallint;
        v_tstatus := COALESCE(NULLIF(v_tooth->>'status', ''), 'present');
        IF v_number IS NULL OR v_number / 10 NOT BETWEEN 1 AND 4 OR v_number % 10 NOT BETWEEN 1 AND 8 THEN
            RAISE EXCEPTION 'PERIO:INVALID_TOOTH|%', v_tooth->>'tooth';
        END IF;
        IF v_tstatus NOT IN ('present', 'missing', 'pontic', 'implant') THEN
            RAISE EXCEPTION 'PERIO:INVALID_TOOTH_STATUS|% %', v_number, v_tstatus;
        END IF;
        IF (v_tooth->>'mobility') IS NOT NULL AND (v_tooth->>'mobility')::integer NOT BETWEEN 0 AND 3 THEN
            RAISE EXCEPTION 'PERIO:INVALID_VALUE|% movilidad', v_number;
        END IF;

        INSERT INTO public.perio_teeth (exam_id, tooth, status, mobility, furcation, note)
        VALUES (v_id, v_number, v_tstatus,
                NULLIF(v_tooth->>'mobility', '')::smallint,
                CASE WHEN jsonb_typeof(v_tooth->'furcation') = 'object' THEN v_tooth->'furcation' ELSE '{}'::jsonb END,
                NULLIF(v_tooth->>'note', ''));

        CONTINUE WHEN v_tstatus NOT IN ('present', 'implant');

        FOREACH v_side IN ARRAY ARRAY['v', 'i'] LOOP
            FOR v_idx IN 0..2 LOOP
                v_site := COALESCE(v_tooth->'sites'->v_side->v_idx, '{}'::jsonb);
                v_pd := NULLIF(v_site->>'pd', '')::smallint;
                v_gm := NULLIF(v_site->>'gm', '')::smallint;
                IF (v_pd IS NOT NULL AND v_pd NOT BETWEEN 0 AND 15) OR (v_gm IS NOT NULL AND v_gm NOT BETWEEN -10 AND 15) THEN
                    RAISE EXCEPTION 'PERIO:INVALID_VALUE|% % %', v_number, v_side, v_keys[v_idx + 1];
                END IF;
                INSERT INTO public.perio_sites (exam_id, tooth, side, site, pd_mm, gm_mm, bop, suppuration, plaque, source)
                VALUES (v_id, v_number, v_side, v_keys[v_idx + 1], v_pd, v_gm,
                        COALESCE((v_site->>'bop')::boolean, false),
                        COALESCE((v_site->>'sup')::boolean, false),
                        COALESCE((v_site->>'plaque')::boolean, false),
                        CASE WHEN v_site->>'source' IN ('manual', 'same', 'dictation') THEN v_site->>'source' ELSE 'manual' END);
            END LOOP;
        END LOOP;
    END LOOP;

    PERFORM public.perio_exam_recompute(v_id);
    RETURN public.perio_exam_json(v_id);
END;
$$;


--
-- Name: perio_exams_list(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.perio_exams_list(p_patient_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE
    AS $$
    SELECT COALESCE(jsonb_agg(public.perio_exam_json(e.id) ORDER BY e.exam_date, e.created_at), '[]'::jsonb)
    FROM public.perio_exams e
    WHERE e.patient_id = p_patient_id AND e.deleted_at IS NULL;
$$;


--
-- Name: phone_match_key(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.phone_match_key(p_phone text, p_calling_code text DEFAULT '598'::text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    AS $$
    SELECT NULLIF(ltrim(
        CASE
            -- Internacional ("+" o "00" delante) del país propio: se quita el código.
            WHEN s.intl AND s.d LIKE p_calling_code || '%'
                THEN substr(s.d, char_length(p_calling_code) + 1)
            -- Internacional de otro país: queda completo, con su código.
            WHEN s.intl
                THEN s.d
            -- Sin "+" pero con el código propio y largo de número completo.
            WHEN s.d LIKE p_calling_code || '%'
                 AND char_length(s.d) >= char_length(p_calling_code) + 8
                THEN substr(s.d, char_length(p_calling_code) + 1)
            ELSE s.d
        END, '0'), '')
    FROM (
        SELECT
            CASE WHEN r.raw LIKE '00%' THEN substr(r.raw, 3) ELSE r.raw END AS d,
            (btrim(COALESCE(p_phone, '')) LIKE '+%' OR r.raw LIKE '00%') AS intl
        FROM (SELECT regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g') AS raw) r
    ) s
$$;


--
-- Name: FUNCTION phone_match_key(p_phone text, p_calling_code text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.phone_match_key(p_phone text, p_calling_code text) IS 'Número nacional sin código de país ni ceros iniciales, para comparar teléfonos guardados con y sin prefijo. Espejo de phoneMatchKey del frontend.';


--
-- Name: prune_hook_execution_log(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prune_hook_execution_log(retention_days integer DEFAULT 30) RETURNS bigint
    LANGUAGE plpgsql
    AS $$
DECLARE
    deleted BIGINT;
BEGIN
    DELETE FROM public.hook_execution_log
     WHERE executed_at < now() - (retention_days || ' days')::interval;
    GET DIAGNOSTICS deleted = ROW_COUNT;
    RETURN deleted;
END;
$$;


--
-- Name: FUNCTION prune_hook_execution_log(retention_days integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.prune_hook_execution_log(retention_days integer) IS 'Borra las filas de hook_execution_log más viejas que retention_days y devuelve cuántas borró. Hay que agendarla: si nadie la llama, la tabla crece sin límite.';


--
-- Name: recalculate_user_balance(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recalculate_user_balance(target_user_id uuid) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    _total_invoiced jsonb;
    _total_paid jsonb;
    _current_debt jsonb;
    _available_balance jsonb;
BEGIN
    -- =================================================================================================
    -- A. Total Facturado (Total Invoiced)
    -- =================================================================================================
    SELECT COALESCE(jsonb_object_agg(currency, total_amount), '{}'::jsonb)
    INTO _total_invoiced
    FROM (
        SELECT currency, SUM(total) as total_amount
        FROM invoices 
        WHERE user_id = target_user_id 
          AND type = 'invoice' 
          AND status = 'booked'
        GROUP BY currency
    ) t;

    -- =================================================================================================
    -- B. Total Pagado Histórico (Total Paid)
    -- =================================================================================================
    SELECT COALESCE(jsonb_object_agg(currency, total_amount), '{}'::jsonb)
    INTO _total_paid
    FROM (
        SELECT currency, SUM(amount) as total_amount
        FROM payments
        WHERE user_id = target_user_id
        GROUP BY currency
    ) t;

    -- =================================================================================================
    -- C. Deuda Actual (Current Debt)
    -- Agregamos el CTE (WITH) especificamente para esta consulta
    -- =================================================================================================
    WITH 
    -- 1. Pagos asignados a facturas
    pay_allocs_by_invoice AS (
        SELECT invoice_id, SUM(target_amount) as allocated_total
        FROM payment_allocations
        WHERE invoice_id IN (SELECT id FROM invoices WHERE user_id = target_user_id)
        GROUP BY invoice_id
    ),
    -- 2. Notas de crédito asignadas a facturas
    cn_allocs_by_invoice AS (
        SELECT target_id, SUM(target_amount) as allocated_total
        FROM invoice_allocations
        WHERE target_id IN (SELECT id FROM invoices WHERE user_id = target_user_id)
        GROUP BY target_id
    )
    SELECT COALESCE(jsonb_object_agg(currency, debt_amount), '{}'::jsonb)
    INTO _current_debt
    FROM (
        SELECT 
            i.currency,
            SUM(
                i.total - (
                    -- A. Allocations de Pagos
                    COALESCE(pa.allocated_total, 0) +
                    
                    -- B. Allocations de Notas de Crédito
                    COALESCE(cna.allocated_total, 0) +

                    -- C. Pagos Legacy Directos (sin allocations)
                    COALESCE((
                        SELECT SUM(COALESCE(p.converted_amount, p.amount))
                        FROM payments p
                        WHERE p.invoice_id = i.id
                        AND NOT EXISTS (SELECT 1 FROM payment_allocations WHERE payment_id = p.id)
                    ), 0)
                )
            ) as debt_amount
        FROM invoices i
        LEFT JOIN pay_allocs_by_invoice pa ON pa.invoice_id = i.id
        LEFT JOIN cn_allocs_by_invoice cna ON cna.target_id = i.id
        WHERE i.user_id = target_user_id 
          AND i.type = 'invoice' 
          AND i.status = 'booked'
          AND i.payment_state != 'paid' 
        GROUP BY i.currency
        HAVING SUM(i.total - (COALESCE(pa.allocated_total, 0) + COALESCE(cna.allocated_total, 0))) > 0.01
    ) t;

    -- =================================================================================================
    -- D. Saldo a Favor / Billetera (Available Balance)
    -- Agregamos el CTE (WITH) especificamente para esta consulta
    -- =================================================================================================
    WITH 
    -- 1. Uso de Pagos
    pay_usage_by_payment AS (
        SELECT payment_id, SUM(amount) as used_total
        FROM payment_allocations
        WHERE payment_id IN (SELECT id FROM payments WHERE user_id = target_user_id)
        GROUP BY payment_id
    ),
    -- 2. Uso de Notas de Crédito
    cn_usage_by_source AS (
        SELECT source_id, SUM(amount) as used_total
        FROM invoice_allocations
        WHERE source_id IN (SELECT id FROM invoices WHERE user_id = target_user_id)
        GROUP BY source_id
    )
    SELECT COALESCE(jsonb_object_agg(currency, wallet_amount), '{}'::jsonb)
    INTO _available_balance
    FROM (
        SELECT currency, SUM(balance) as wallet_amount
        FROM (
            -- D1. Remanente de Pagos
            SELECT 
                p.currency, 
                (p.amount - COALESCE(pu.used_total, 0)) as balance
            FROM payments p
            LEFT JOIN pay_usage_by_payment pu ON pu.payment_id = p.id
            WHERE p.user_id = target_user_id 
              AND p.invoice_id IS NULL -- Si tiene invoice_id directo, es legacy y se asume usado
            
            UNION ALL
            
            -- D2. Remanente de Notas de Crédito
            SELECT 
                nc.currency,
                (nc.total - COALESCE(cnu.used_total, 0)) as balance
            FROM invoices nc
            LEFT JOIN cn_usage_by_source cnu ON cnu.source_id = nc.id
            WHERE nc.user_id = target_user_id 
              AND nc.type = 'credit_note' 
              AND nc.status = 'booked'
        ) combined_wallet
        GROUP BY currency
        HAVING SUM(balance) > 0.01
    ) t;

    -- =================================================================================================
    -- E. ACTUALIZACIÓN FINAL
    -- =================================================================================================
    INSERT INTO public.user_balances (
        user_id, total_invoiced, total_paid, current_debt, available_balance, last_updated_at
    )
    VALUES (
        target_user_id, 
        _total_invoiced, 
        _total_paid, 
        _current_debt, 
        _available_balance, 
        now()
    )
    ON CONFLICT (user_id) 
    DO UPDATE SET 
        total_invoiced = EXCLUDED.total_invoiced,
        total_paid = EXCLUDED.total_paid,
        current_debt = EXCLUDED.current_debt,
        available_balance = EXCLUDED.available_balance,
        last_updated_at = now();

END;
$$;


--
-- Name: reminders_delete_scoped(uuid, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reminders_delete_scoped(p_id uuid, p_scope text, p_actor uuid) RETURNS TABLE(out_found bigint, out_removed bigint, out_id text, out_type text, out_calendar_id text, out_visibility text, out_created_by text, out_series_id text)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_existing public.reminders%ROWTYPE;
    v_removed  bigint := 0;
BEGIN
    SELECT * INTO v_existing FROM public.reminders WHERE id = p_id;
    IF NOT FOUND THEN
        RETURN QUERY SELECT 0::bigint, 0::bigint, p_id::text, NULL::text, NULL::text,
                            NULL::text, NULL::text, NULL::text;
        RETURN;
    END IF;

    -- Las columnas de identidad viajan en todos los casos: el nodo que empuja el evento
    -- `calendar_changed` arma los canales con `visibility` y `calendar_id`, y sin ellas
    -- publicaría en el canal equivocado o en ninguno.
    IF v_existing.visibility = 'personal'
       AND v_existing.created_by IS NOT NULL
       AND v_existing.created_by <> p_actor THEN
        RETURN QUERY SELECT 1::bigint, 0::bigint, v_existing.id::text, v_existing.type::text,
                            v_existing.calendar_id::text, v_existing.visibility::text,
                            v_existing.created_by::text, v_existing.series_id::text;
        RETURN;
    END IF;

    IF p_scope = 'series' AND v_existing.series_id IS NOT NULL THEN
        UPDATE public.reminder_series SET is_active = false, updated_at = now()
         WHERE id = v_existing.series_id;
        -- Nunca destructivo con el historial: solo las futuras pendientes que no son
        -- excepción. Las pasadas conservan su series_id como registro.
        WITH d AS (
            DELETE FROM public.reminders
             WHERE series_id = v_existing.series_id
               AND status = 'pending'
               AND NOT is_series_exception
               AND start_datetime > now()
            RETURNING 1
        ) SELECT count(*) INTO v_removed FROM d;
        RETURN QUERY SELECT 1::bigint, v_removed, v_existing.id::text, v_existing.type::text,
                            v_existing.calendar_id::text, v_existing.visibility::text,
                            v_existing.created_by::text, v_existing.series_id::text;
        RETURN;
    END IF;

    IF v_existing.series_id IS NOT NULL THEN
        -- Una ocurrencia suelta se cancela en blando: un DELETE la haría resucitar en la
        -- próxima generación, porque el índice único ya no la vería.
        UPDATE public.reminders
           SET status = 'cancelled', is_series_exception = true, updated_at = now()
         WHERE id = p_id;
        RETURN QUERY SELECT 1::bigint, 1::bigint, v_existing.id::text, v_existing.type::text,
                            v_existing.calendar_id::text, v_existing.visibility::text,
                            v_existing.created_by::text, v_existing.series_id::text;
        RETURN;
    END IF;

    DELETE FROM public.reminders WHERE id = p_id;
    RETURN QUERY SELECT 1::bigint, 1::bigint, v_existing.id::text, v_existing.type::text,
                        v_existing.calendar_id::text, v_existing.visibility::text,
                        v_existing.created_by::text, v_existing.series_id::text;
END $$;


--
-- Name: FUNCTION reminders_delete_scoped(p_id uuid, p_scope text, p_actor uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.reminders_delete_scoped(p_id uuid, p_scope text, p_actor uuid) IS 'Borra una ocurrencia o una serie. found=0 → 404; found=1 y removed=0 → 403.';


--
-- Name: reminders_generate_series_occurrences(uuid, timestamp without time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reminders_generate_series_occurrences(p_series_id uuid, p_until timestamp without time zone) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    s             public.reminder_series%ROWTYPE;
    v_horizon     timestamp without time zone;
    v_anchor_time time;
    v_inserted    integer := 0;
BEGIN
    -- FOR UPDATE: dos lecturas del calendario en paralelo pueden pedir generación de la
    -- misma serie. El lock más el índice único hacen la operación segura.
    SELECT * INTO s FROM public.reminder_series WHERE id = p_series_id FOR UPDATE;
    IF NOT FOUND OR NOT s.is_active THEN
        RETURN 0;
    END IF;

    -- Tope duro: un `to` hostil no puede hacer que esto genere años de filas.
    v_horizon := LEAST(p_until, (now() + interval '400 days')::timestamp);
    IF s.end_mode = 'until' THEN
        v_horizon := LEAST(v_horizon, (s.until_date + 1)::timestamp - interval '1 second');
    END IF;
    IF v_horizon < s.anchor_start THEN
        RETURN 0;
    END IF;

    v_anchor_time := s.anchor_start::time;

    WITH days AS (
        -- DAILY: cada rec_interval días desde el ancla.
        SELECT gs::date AS day
        FROM generate_series(
                 s.anchor_start::date,
                 v_horizon::date,
                 make_interval(days => s.rec_interval)
             ) AS gs
        WHERE s.freq = 'DAILY'

        UNION ALL

        -- WEEKLY: cada rec_interval semanas desde la del ancla y, dentro de cada una,
        -- los días pedidos. date_trunc('week') da lunes, que es ISODOW 1.
        SELECT (wk::date + (dw - 1)) AS day
        FROM generate_series(
                 date_trunc('week', s.anchor_start),
                 date_trunc('week', v_horizon) + interval '1 week',
                 make_interval(weeks => s.rec_interval)
             ) AS wk,
             unnest(s.byweekday) AS dw
        WHERE s.freq = 'WEEKLY'

        UNION ALL

        -- MONTHLY: cada rec_interval meses. El día se RECORTA al último del mes en vez
        -- de saltearse: un recordatorio de clínica que desaparece en febrero es peor que
        -- uno el 28. by_month_day se guarda explícito para que el ancla sobreviva.
        SELECT (mo::date + (LEAST(
                    s.by_month_day,
                    EXTRACT(DAY FROM (mo + interval '1 month' - interval '1 day'))::smallint
                ) - 1)) AS day
        FROM generate_series(
                 date_trunc('month', s.anchor_start),
                 date_trunc('month', v_horizon) + interval '1 month',
                 make_interval(months => s.rec_interval)
             ) AS mo
        WHERE s.freq = 'MONTHLY'
    ),
    ordered AS (
        SELECT (day + v_anchor_time)::timestamp AS start_dt
        FROM days
        WHERE (day + v_anchor_time)::timestamp >= s.anchor_start
          AND (day + v_anchor_time)::timestamp <= v_horizon
        GROUP BY 1
        ORDER BY 1
    ),
    limited AS (
        -- end_mode 'count' cuenta desde el ancla, no desde la ventana pedida, y por eso
        -- la generación siempre arranca en el ancla.
        SELECT start_dt FROM ordered
        LIMIT CASE WHEN s.end_mode = 'count' THEN s.occurrence_count ELSE NULL END
    ),
    inserted AS (
        INSERT INTO public.reminders (
            type, calendar_id, title, description,
            start_datetime, end_datetime,
            color, priority, status, visibility, is_all_day, raise_alert,
            created_by, series_id, is_series_exception, created_at, updated_at
        )
        SELECT
            s.type, s.calendar_id, s.title, s.description,
            l.start_dt,
            CASE
                WHEN s.is_all_day THEN l.start_dt::date + time '23:59:59'
                ELSE l.start_dt + make_interval(mins => s.duration_minutes)
            END,
            s.color, s.priority, 'pending', s.visibility, s.is_all_day,
            -- Las notas y lo de todo el día son silenciosos, igual que en el upsert.
            (s.raise_alert AND s.type = 'reminder' AND NOT s.is_all_day),
            s.created_by, s.id, false, now(), now()
        FROM limited AS l
        -- La ocurrencia que ya existe no se pisa. Es lo que protege a las canceladas a
        -- mano (status='cancelled' + is_series_exception) de resucitar en la próxima
        -- generación.
        ON CONFLICT (series_id, start_datetime) DO NOTHING
        RETURNING 1
    )
    SELECT count(*) INTO v_inserted FROM inserted;

    UPDATE public.reminder_series
       SET generated_until = GREATEST(COALESCE(generated_until, v_horizon), v_horizon),
           updated_at      = now()
     WHERE id = s.id;

    RETURN v_inserted;
END $$;


--
-- Name: FUNCTION reminders_generate_series_occurrences(p_series_id uuid, p_until timestamp without time zone); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.reminders_generate_series_occurrences(p_series_id uuid, p_until timestamp without time zone) IS 'Materializa las ocurrencias de una serie hasta p_until (tope duro: now + 400 días). Idempotente: se apoya en uq_reminders_series_start.';


--
-- Name: reminders_materialize_all(timestamp without time zone); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reminders_materialize_all(p_until timestamp without time zone DEFAULT ((now() + '90 days'::interval))::timestamp without time zone) RETURNS integer
    LANGUAGE plpgsql
    AS $$
DECLARE
    r          record;
    v_total    integer := 0;
BEGIN
    FOR r IN
        SELECT id FROM public.reminder_series
         WHERE is_active
           AND (generated_until IS NULL OR generated_until < p_until)
         ORDER BY created_at
    LOOP
        v_total := v_total + public.reminders_generate_series_occurrences(r.id, p_until);
    END LOOP;

    RETURN v_total;
END $$;


--
-- Name: FUNCTION reminders_materialize_all(p_until timestamp without time zone); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.reminders_materialize_all(p_until timestamp without time zone) IS 'Recorre las series activas y las materializa hasta p_until. La usa el cron de horizonte.';


--
-- Name: reminders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reminders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    start_datetime timestamp without time zone NOT NULL,
    end_datetime timestamp without time zone,
    color character varying(13),
    priority character varying(10) DEFAULT 'MEDIUM'::character varying NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    visibility character varying(20) DEFAULT 'clinic'::character varying NOT NULL,
    raise_alert boolean DEFAULT false NOT NULL,
    alert_instance_id integer,
    created_by uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    completed_at timestamp without time zone,
    completed_by uuid,
    type character varying(20) DEFAULT 'reminder'::character varying NOT NULL,
    calendar_id bigint,
    is_all_day boolean DEFAULT false NOT NULL,
    series_id uuid,
    is_series_exception boolean DEFAULT false NOT NULL,
    CONSTRAINT reminders_all_day_range_check CHECK (((is_all_day = false) OR (((start_datetime)::time without time zone = '00:00:00'::time without time zone) AND (end_datetime IS NOT NULL) AND ((end_datetime)::time without time zone = '23:59:59'::time without time zone) AND ((start_datetime)::date = (end_datetime)::date)))),
    CONSTRAINT reminders_priority_check CHECK (((priority)::text = ANY ((ARRAY['LOW'::character varying, 'MEDIUM'::character varying, 'HIGH'::character varying])::text[]))),
    CONSTRAINT reminders_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'done'::character varying, 'dismissed'::character varying, 'cancelled'::character varying])::text[]))),
    CONSTRAINT reminders_time_range_check CHECK (((end_datetime IS NULL) OR (end_datetime >= start_datetime))),
    CONSTRAINT reminders_title_not_blank CHECK ((length(TRIM(BOTH FROM title)) > 0)),
    CONSTRAINT reminders_type_check CHECK (((type)::text = ANY ((ARRAY['note'::character varying, 'reminder'::character varying])::text[]))),
    CONSTRAINT reminders_visibility_check CHECK (((visibility)::text = ANY (ARRAY['personal'::text, 'clinic'::text])))
);


--
-- Name: COLUMN reminders.is_all_day; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.reminders.is_all_day IS 'Ítem de todo el día: start_datetime = día 00:00:00 y end_datetime = mismo día 23:59:59. Se muestra en la banda fija del calendario, no dentro de la rejilla de horas.';


--
-- Name: COLUMN reminders.is_series_exception; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.reminders.is_series_exception IS 'La ocurrencia fue editada o cancelada a mano: la regeneración de la serie no la pisa.';


--
-- Name: reminders_save(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reminders_save(p_payload jsonb, p_actor uuid) RETURNS SETOF public.reminders
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_id          uuid := NULLIF(p_payload->>'id', '')::uuid;
    v_scope       text := COALESCE(NULLIF(p_payload->>'scope', ''), 'occurrence');
    v_rec         jsonb := CASE WHEN jsonb_typeof(p_payload->'recurrence') = 'object'
                               THEN p_payload->'recurrence' ELSE NULL END;
    v_existing    public.reminders%ROWTYPE;
    v_series_id   uuid;
    v_start       timestamp := (p_payload->>'start_datetime')::timestamp;
    v_end         timestamp := NULLIF(p_payload->>'end_datetime', '')::timestamp;
    v_all_day     boolean   := COALESCE((p_payload->>'is_all_day')::boolean, false);
    v_type        text      := COALESCE(p_payload->>'type', 'reminder');
    v_raise       boolean   := COALESCE((p_payload->>'raise_alert')::boolean, false)
                               AND v_type = 'reminder' AND NOT v_all_day;
    v_horizon     timestamp := (now() + interval '90 days')::timestamp;
    v_use_series  boolean;
    v_dissolving  boolean;
BEGIN
    IF v_id IS NOT NULL THEN
        SELECT * INTO v_existing FROM public.reminders WHERE id = v_id;
    END IF;

    -- Guard de alcance, idéntico al del upsert directo: lo compartido lo edita
    -- cualquiera, lo personal solo su autor, y lo que no tiene autor es de todos.
    IF v_existing.id IS NOT NULL
       AND v_existing.visibility = 'personal'
       AND v_existing.created_by IS NOT NULL
       AND v_existing.created_by <> p_actor THEN
        RETURN;
    END IF;

    -- ── ¿Esto toca la serie, o una sola fila? ───────────────────────────────────
    --
    -- Lo decide el SCOPE, no que venga `recurrence` en el payload. El formulario hidrata
    -- la regla del ítem que se edita y la devuelve tal cual, así que al editar UNA
    -- ocurrencia el payload trae recurrencia igual; mirar eso creaba una serie nueva y
    -- duplicaba todo.
    --
    -- Se toca la serie solo si hay regla Y (se pidió alcance de serie, o el ítem todavía
    -- no pertenece a ninguna — el caso de agregarle recurrencia a un ítem suelto).
    v_use_series := v_rec IS NOT NULL
                    AND (v_scope = 'series' OR v_existing.series_id IS NULL);

    -- Sacarle la recurrencia a una serie tampoco es "una sola fila": disuelve la serie.
    -- Es la única edición sin regla que baja a la sección de serie.
    v_dissolving := v_rec IS NULL
                    AND v_scope = 'series'
                    AND v_existing.series_id IS NOT NULL;

    IF NOT v_use_series AND NOT v_dissolving THEN
        RETURN QUERY
        WITH saved AS (
        INSERT INTO public.reminders AS existing (
            id, type, calendar_id, title, description, start_datetime, end_datetime,
            color, priority, status, visibility, is_all_day, raise_alert, created_by,
            series_id, is_series_exception, completed_at, completed_by, created_at, updated_at
        ) VALUES (
            COALESCE(v_id, gen_random_uuid()), v_type,
            NULLIF(p_payload->>'calendar_id', '')::bigint,
            p_payload->>'title', NULLIF(p_payload->>'description', ''),
            v_start, v_end, p_payload->>'color',
            COALESCE(p_payload->>'priority', 'MEDIUM'),
            COALESCE(p_payload->>'status', 'pending'),
            COALESCE(p_payload->>'visibility', 'clinic'),
            v_all_day, v_raise, p_actor,
            v_existing.series_id,
            -- Editar una ocurrencia suelta de una serie la vuelve excepción: la
            -- regeneración no la puede pisar.
            (v_existing.series_id IS NOT NULL),
            CASE WHEN p_payload->>'status' = 'done' THEN now() ELSE NULL END,
            CASE WHEN p_payload->>'status' = 'done' THEN p_actor ELSE NULL END,
            now(), now()
        )
        ON CONFLICT (id) DO UPDATE
        SET type = EXCLUDED.type, calendar_id = EXCLUDED.calendar_id, title = EXCLUDED.title,
            description = EXCLUDED.description, start_datetime = EXCLUDED.start_datetime,
            end_datetime = EXCLUDED.end_datetime, color = EXCLUDED.color,
            priority = EXCLUDED.priority, status = EXCLUDED.status,
            visibility = CASE
                           WHEN existing.created_by IS NULL OR existing.created_by = p_actor
                             THEN EXCLUDED.visibility
                           ELSE existing.visibility
                         END,
            is_all_day = EXCLUDED.is_all_day, raise_alert = EXCLUDED.raise_alert,
            is_series_exception = EXCLUDED.is_series_exception,
            completed_at = CASE WHEN EXCLUDED.status = 'done'
                                THEN COALESCE(existing.completed_at, now()) ELSE NULL END,
            completed_by = CASE WHEN EXCLUDED.status = 'done'
                                THEN COALESCE(existing.completed_by, p_actor) ELSE NULL END,
            updated_at = now()
        RETURNING existing.*
        )
        SELECT * FROM saved;
        RETURN;
    END IF;

    -- ── Serie: crear o actualizar la plantilla y la regla ────────────────────────
    v_series_id := CASE WHEN v_scope = 'series' THEN v_existing.series_id ELSE NULL END;

    IF v_rec IS NULL THEN
        -- Se le sacó la recurrencia a una serie: se cierra en blando y la fila queda suelta.
        UPDATE public.reminder_series SET is_active = false, updated_at = now()
         WHERE id = v_existing.series_id;
        DELETE FROM public.reminders
         WHERE series_id = v_existing.series_id
           AND id <> v_existing.id
           AND status = 'pending'
           AND NOT is_series_exception
           AND start_datetime > now();
        UPDATE public.reminders SET series_id = NULL, is_series_exception = false WHERE id = v_existing.id;
        RETURN QUERY SELECT * FROM public.reminders WHERE id = v_existing.id;
        RETURN;
    END IF;

    INSERT INTO public.reminder_series AS s (
        id, type, calendar_id, title, description, color, priority, visibility,
        is_all_day, raise_alert, anchor_start, duration_minutes,
        freq, rec_interval, byweekday, by_month_day,
        end_mode, until_date, occurrence_count, created_by, created_at, updated_at
    ) VALUES (
        COALESCE(v_series_id, gen_random_uuid()), v_type,
        NULLIF(p_payload->>'calendar_id', '')::bigint,
        p_payload->>'title', NULLIF(p_payload->>'description', ''),
        p_payload->>'color', COALESCE(p_payload->>'priority', 'MEDIUM'),
        COALESCE(p_payload->>'visibility', 'clinic'),
        v_all_day, v_raise,
        v_start,
        GREATEST(1, COALESCE(EXTRACT(EPOCH FROM (v_end - v_start))::int / 60, 15)),
        v_rec->>'freq', COALESCE((v_rec->>'interval')::int, 1),
        CASE WHEN jsonb_typeof(v_rec->'byweekday') = 'array'
             THEN ARRAY(SELECT jsonb_array_elements_text(v_rec->'byweekday')::smallint)
             ELSE NULL END,
        NULLIF(v_rec->>'by_month_day', '')::smallint,
        COALESCE(v_rec->>'end_mode', 'never'),
        NULLIF(v_rec->>'until_date', '')::date,
        NULLIF(v_rec->>'occurrence_count', '')::int,
        p_actor, now(), now()
    )
    ON CONFLICT (id) DO UPDATE
    SET type = EXCLUDED.type, calendar_id = EXCLUDED.calendar_id, title = EXCLUDED.title,
        description = EXCLUDED.description, color = EXCLUDED.color, priority = EXCLUDED.priority,
        visibility = EXCLUDED.visibility, is_all_day = EXCLUDED.is_all_day,
        raise_alert = EXCLUDED.raise_alert, anchor_start = EXCLUDED.anchor_start,
        duration_minutes = EXCLUDED.duration_minutes, freq = EXCLUDED.freq,
        rec_interval = EXCLUDED.rec_interval, byweekday = EXCLUDED.byweekday,
        by_month_day = EXCLUDED.by_month_day, end_mode = EXCLUDED.end_mode,
        until_date = EXCLUDED.until_date, occurrence_count = EXCLUDED.occurrence_count,
        is_active = true, generated_until = NULL, updated_at = now()
    RETURNING s.id INTO v_series_id;

    -- Las futuras pendientes que no son excepción se rehacen: la regla cambió. Las
    -- pasadas y las tocadas a mano no se tocan nunca.
    DELETE FROM public.reminders
     WHERE series_id = v_series_id
       AND status = 'pending'
       AND NOT is_series_exception
       AND start_datetime > now();

    -- Un ítem suelto al que se le agrega recurrencia adopta la serie en vez de
    -- duplicarse: conserva su id, su estado y todo lo que ya tenía.
    IF v_existing.id IS NOT NULL AND v_existing.series_id IS NULL THEN
        UPDATE public.reminders
           SET series_id = v_series_id, title = p_payload->>'title',
               description = NULLIF(p_payload->>'description', ''),
               start_datetime = v_start, end_datetime = v_end,
               color = p_payload->>'color', priority = COALESCE(p_payload->>'priority', 'MEDIUM'),
               visibility = COALESCE(p_payload->>'visibility', 'clinic'),
               is_all_day = v_all_day, raise_alert = v_raise, updated_at = now()
         WHERE id = v_existing.id;
    END IF;

    PERFORM public.reminders_generate_series_occurrences(v_series_id, v_horizon);

    -- Se devuelve la ocurrencia del ancla: es la que el calendario acaba de editar.
    RETURN QUERY
    SELECT * FROM public.reminders
     WHERE series_id = v_series_id
     ORDER BY abs(EXTRACT(EPOCH FROM (start_datetime - v_start)))
     LIMIT 1;
END $$;


--
-- Name: FUNCTION reminders_save(p_payload jsonb, p_actor uuid); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.reminders_save(p_payload jsonb, p_actor uuid) IS 'Alta/edición de notas y recordatorios, con o sin serie. Devuelve 0 filas si el actor no tiene permiso sobre el ítem (el flujo lo traduce a 403).';


--
-- Name: service_aesthetic_config_list(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.service_aesthetic_config_list() RETURNS TABLE(service_id integer, service_name text, service_color character varying, is_active boolean, service_price numeric, unit_id integer, unit_code character varying, unit_symbol character varying, unit_step numeric, marking_tool character varying, default_quantity numeric, default_depth character varying, default_technique character varying, max_per_session numeric, min_interval_days integer, follow_up_days integer, follow_up_label character varying, aftercare text)
    LANGUAGE sql STABLE
    AS $$
    SELECT c.service_id, s.name, s.color, s.is_active, s.price::numeric,
           u.id, u.code, u.symbol, u.step,
           c.marking_tool, c.default_quantity, c.default_depth, c.default_technique,
           c.max_per_session, c.min_interval_days, c.follow_up_days, c.follow_up_label, c.aftercare
    FROM public.service_aesthetic_config c
    JOIN public.service_catalog s ON s.id = c.service_id
    JOIN public.measurement_units u ON u.id = COALESCE(s.unit_id, c.unit_id)
    ORDER BY s.name;
$$;


--
-- Name: service_aesthetic_config_save(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.service_aesthetic_config_save(p_payload jsonb, p_user uuid) RETURNS TABLE(service_id integer, enabled boolean)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_service integer := NULLIF(p_payload->>'service_id', '')::integer;
    v_unit    integer := NULLIF(p_payload->>'unit_id', '')::integer;
    v_tool    text := COALESCE(NULLIF(p_payload->>'marking_tool', ''), 'point');
BEGIN
    IF v_service IS NULL OR NOT EXISTS (SELECT 1 FROM public.service_catalog s WHERE s.id = v_service) THEN
        RAISE EXCEPTION 'AESTHETIC:SERVICE_NOT_FOUND|%', p_payload->>'service_id';
    END IF;

    IF COALESCE((p_payload->>'enabled')::boolean, true) = false THEN
        DELETE FROM public.service_aesthetic_config c WHERE c.service_id = v_service;
        RETURN QUERY SELECT v_service, false;
        RETURN;
    END IF;

    IF v_unit IS NOT NULL THEN
        IF NOT EXISTS (SELECT 1 FROM public.measurement_units u WHERE u.id = v_unit) THEN
            RAISE EXCEPTION 'AESTHETIC:UNIT_NOT_FOUND|%', v_unit;
        END IF;
        UPDATE public.service_catalog s SET unit_id = v_unit WHERE s.id = v_service AND s.unit_id IS DISTINCT FROM v_unit;
    ELSE
        SELECT s.unit_id INTO v_unit FROM public.service_catalog s WHERE s.id = v_service;
        IF v_unit IS NULL THEN
            RAISE EXCEPTION 'AESTHETIC:UNIT_REQUIRED|%', v_service;
        END IF;
    END IF;
    IF v_tool NOT IN ('point', 'area', 'line') THEN
        RAISE EXCEPTION 'AESTHETIC:INVALID_TOOL|%', v_tool;
    END IF;

    INSERT INTO public.service_aesthetic_config AS c
        (service_id, unit_id, marking_tool, default_quantity, default_depth, default_technique,
         max_per_session, min_interval_days, follow_up_days, follow_up_label, aftercare, updated_at, updated_by)
    VALUES (v_service, v_unit, v_tool,
            NULLIF(p_payload->>'default_quantity', '')::numeric,
            NULLIF(p_payload->>'default_depth', ''),
            NULLIF(p_payload->>'default_technique', ''),
            NULLIF(p_payload->>'max_per_session', '')::numeric,
            NULLIF(p_payload->>'min_interval_days', '')::integer,
            NULLIF(p_payload->>'follow_up_days', '')::integer,
            NULLIF(TRIM(COALESCE(p_payload->>'follow_up_label', '')), ''),
            NULLIF(TRIM(COALESCE(p_payload->>'aftercare', '')), ''),
            NOW(), p_user)
    ON CONFLICT ON CONSTRAINT service_aesthetic_config_pkey DO UPDATE
        SET unit_id = EXCLUDED.unit_id,
            marking_tool = EXCLUDED.marking_tool,
            default_quantity = EXCLUDED.default_quantity,
            default_depth = EXCLUDED.default_depth,
            default_technique = EXCLUDED.default_technique,
            max_per_session = EXCLUDED.max_per_session,
            min_interval_days = EXCLUDED.min_interval_days,
            follow_up_days = EXCLUDED.follow_up_days,
            follow_up_label = EXCLUDED.follow_up_label,
            aftercare = EXCLUDED.aftercare,
            updated_at = NOW(),
            updated_by = p_user;

    RETURN QUERY SELECT v_service, true;
END;
$$;


--
-- Name: service_consent_template_save(jsonb, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.service_consent_template_save(p_payload jsonb, p_user uuid) RETURNS TABLE(service_id integer, title character varying, body text, updated_at text, deleted boolean)
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_service integer := NULLIF(p_payload->>'service_id', '')::integer;
    v_body    text := TRIM(COALESCE(p_payload->>'body', ''));
BEGIN
    IF v_service IS NULL OR NOT EXISTS (SELECT 1 FROM public.service_catalog sc WHERE sc.id = v_service) THEN
        RAISE EXCEPTION 'AESTHETIC:SERVICE_NOT_FOUND|%', p_payload->>'service_id';
    END IF;

    IF v_body = '' THEN
        DELETE FROM public.service_consent_templates t WHERE t.service_id = v_service;
        RETURN QUERY SELECT v_service, ''::varchar, ''::text, NULL::text, true;
        RETURN;
    END IF;

    INSERT INTO public.service_consent_templates AS t (service_id, title, body, updated_at, updated_by)
    VALUES (v_service, TRIM(COALESCE(p_payload->>'title', '')), v_body, NOW(), p_user)
    ON CONFLICT ON CONSTRAINT service_consent_templates_pkey DO UPDATE
        SET title = EXCLUDED.title, body = EXCLUDED.body, updated_at = EXCLUDED.updated_at, updated_by = EXCLUDED.updated_by;

    RETURN QUERY
        SELECT t.service_id, t.title, t.body, to_char(t.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS'), false
        FROM public.service_consent_templates t WHERE t.service_id = v_service;
END;
$$;


--
-- Name: service_consent_templates_list(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.service_consent_templates_list() RETURNS TABLE(service_id integer, title character varying, body text, updated_at text)
    LANGUAGE sql STABLE
    AS $$
    SELECT t.service_id, t.title, t.body, to_char(t.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS')
    FROM public.service_consent_templates t
    ORDER BY t.service_id;
$$;


--
-- Name: service_unit_save(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.service_unit_save(p_service_id integer, p_unit_id integer) RETURNS TABLE(service_id integer, unit_id integer)
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF p_service_id IS NULL OR NOT EXISTS (SELECT 1 FROM public.service_catalog s WHERE s.id = p_service_id) THEN
        RAISE EXCEPTION 'AESTHETIC:SERVICE_NOT_FOUND|%', p_service_id;
    END IF;
    IF p_unit_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.measurement_units u WHERE u.id = p_unit_id) THEN
        RAISE EXCEPTION 'AESTHETIC:UNIT_NOT_FOUND|%', p_unit_id;
    END IF;
    IF p_unit_id IS NULL AND EXISTS (SELECT 1 FROM public.service_aesthetic_config c WHERE c.service_id = p_service_id) THEN
        RAISE EXCEPTION 'AESTHETIC:UNIT_REQUIRED|%', p_service_id;
    END IF;

    UPDATE public.service_catalog s SET unit_id = p_unit_id WHERE s.id = p_service_id;
    -- La copia de la configuración estética sigue a la del servicio
    UPDATE public.service_aesthetic_config c SET unit_id = p_unit_id WHERE c.service_id = p_service_id AND p_unit_id IS NOT NULL;

    RETURN QUERY SELECT p_service_id, p_unit_id;
END;
$$;


--
-- Name: service_units_list(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.service_units_list() RETURNS TABLE(service_id integer, unit_id integer)
    LANGUAGE sql STABLE
    AS $$
    SELECT s.id, s.unit_id FROM public.service_catalog s WHERE s.unit_id IS NOT NULL;
$$;


--
-- Name: set_misc_transaction_number(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_misc_transaction_number() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.transaction_number IS NULL OR NEW.transaction_number = '' THEN
        NEW.transaction_number := generate_misc_transaction_number();
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: set_study_order_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_study_order_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at := now() AT TIME ZONE 'America/Montevideo';
    RETURN NEW;
END;
$$;


--
-- Name: FUNCTION set_study_order_updated_at(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.set_study_order_updated_at() IS 'updated_at en hora de pared de la clínica. La función genérica update_updated_at_column() usa now() a secas y guardaría UTC.';


--
-- Name: stamp_actor_columns(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.stamp_actor_columns() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.updated_by := COALESCE(NEW.updated_by, NEW.created_by);
    ELSIF TG_OP = 'UPDATE' THEN
        NEW.created_by := OLD.created_by; -- inmutable, pase lo que pase en el payload
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: FUNCTION stamp_actor_columns(); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.stamp_actor_columns() IS 'Guardia de integridad para created_by/updated_by: no lee sesion. En INSERT copia created_by a updated_by si el workflow no lo mando; en UPDATE impide que created_by se pise. El actor real lo mapea cada workflow n8n explicitamente.';


--
-- Name: study_order_set_status(uuid, text, uuid, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.study_order_set_status(p_order_id uuid, p_to text, p_actor_id uuid, p_actor_kind text DEFAULT 'user'::text, p_meta jsonb DEFAULT '{}'::jsonb) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE v_status text;
BEGIN
    PERFORM set_config('app.study_order_actor_kind', p_actor_kind, true);
    PERFORM set_config('app.study_order_meta', coalesce(p_meta, '{}'::jsonb)::text, true);
    UPDATE public.study_orders
       SET status = p_to,
           -- Paciente y sistema no tienen usuario: se deja en NULL para no culpar al anterior.
           updated_by = CASE WHEN p_actor_kind = 'user' THEN p_actor_id END
     WHERE id = p_order_id AND status IS DISTINCT FROM p_to
    RETURNING status INTO v_status;
    PERFORM set_config('app.study_order_actor_kind', '', true);
    PERFORM set_config('app.study_order_meta', '', true);
    RETURN v_status;
END;
$$;


--
-- Name: FUNCTION study_order_set_status(p_order_id uuid, p_to text, p_actor_id uuid, p_actor_kind text, p_meta jsonb); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.study_order_set_status(p_order_id uuid, p_to text, p_actor_id uuid, p_actor_kind text, p_meta jsonb) IS 'Cambia el estado con su autor (user | patient | system). Falla con SO409 si la matriz no lo admite; NULL si ya estaba en ese estado.';


--
-- Name: study_order_status_from_appointments(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.study_order_status_from_appointments(p_order_id uuid, p_current text) RETURNS text
    LANGUAGE sql
    AS $$
    WITH item_state AS (
        SELECT EXISTS (SELECT 1 FROM public.appointments a
                         JOIN public.appointment_service_catalog s ON s.appointment_id = a.id
                        WHERE a.study_order_id = i.study_order_id AND s.service_id = i.service_id
                          AND a.status NOT IN ('cancelled', 'deleted', 'no_show')) AS is_scheduled,
               EXISTS (SELECT 1 FROM public.appointments a
                         JOIN public.appointment_service_catalog s ON s.appointment_id = a.id
                        WHERE a.study_order_id = i.study_order_id AND s.service_id = i.service_id
                          AND a.status = 'completed') AS is_completed
          FROM public.study_order_items i
         WHERE i.study_order_id = p_order_id AND i.is_cancelled = false
    ),
    c AS (
        SELECT count(*) AS total,
               count(*) FILTER (WHERE is_scheduled) AS scheduled,
               count(*) FILTER (WHERE is_completed) AS completed
          FROM item_state
    ),
    ap AS (
        SELECT coalesce(bool_or(status IN ('in_progress', 'attended_late')), false) AS executing,
               coalesce(bool_or(status IN ('arrived', 'arrived_late')), false)      AS present
          FROM public.appointments
         WHERE study_order_id = p_order_id
    )
    SELECT CASE
             WHEN c.total > 0 AND c.completed = c.total THEN 'completed'
             WHEN c.completed > 0 OR ap.executing       THEN 'in_execution'
             WHEN ap.present                            THEN 'patient_present'
             WHEN c.total > 0 AND c.scheduled = c.total THEN 'scheduled'
             -- Agendada a medias, o ya había avanzado y se quedó sin citas.
             WHEN c.scheduled > 0
               OR p_current NOT IN ('submitted', 'confirmed') THEN 'pending_scheduling'
             -- Órdenes viejas con un link vigente en manos del paciente.
             WHEN p_current = 'submitted' AND EXISTS (
                    SELECT 1 FROM public.study_order_booking_tokens bt
                     WHERE bt.study_order_id = p_order_id AND bt.revoked_at IS NULL
                       AND bt.used_count < bt.max_uses
                       AND bt.expires_at > (now() AT TIME ZONE 'America/Montevideo')) THEN 'pending_scheduling'
             ELSE 'confirmed'
           END
      FROM c, ap;
$$;


--
-- Name: study_order_status_guard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.study_order_status_guard() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE v_now timestamp := now() AT TIME ZONE 'America/Montevideo';
BEGIN
    IF NOT public.study_order_transition_allowed(OLD.status, NEW.status) THEN
        RAISE EXCEPTION 'STUDY_ORDER_INVALID_TRANSITION: % -> %', OLD.status, NEW.status
              USING ERRCODE = 'SO409';
    END IF;

    IF NEW.status = 'confirmed' THEN
        NEW.submitted_at := coalesce(NEW.submitted_at, v_now);
    ELSIF NEW.status = 'completed' THEN
        NEW.completed_at := v_now;
    ELSIF NEW.status = 'delivered' THEN
        NEW.delivered_at := v_now;
        NEW.delivered_by := NEW.updated_by;
    ELSIF NEW.status = 'cancelled' THEN
        NEW.cancelled_at := coalesce(NEW.cancelled_at, v_now);
    END IF;
    IF OLD.status = 'completed' AND NEW.status <> 'delivered' THEN
        NEW.completed_at := NULL;
    END IF;
    RETURN NEW;
END;
$$;


--
-- Name: study_order_status_log(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.study_order_status_log() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_kind text := NULLIF(current_setting('app.study_order_actor_kind', true), '');
    v_meta jsonb := coalesce(NULLIF(current_setting('app.study_order_meta', true), ''), '{}')::jsonb;
BEGIN
    v_kind := coalesce(v_kind, CASE WHEN NEW.updated_by IS NULL THEN 'system' ELSE 'user' END);
    INSERT INTO public.study_order_events
           (study_order_id, event_type, actor_id, actor_kind, metadata, created_at)
    VALUES (NEW.id, 'status_changed',
            CASE WHEN v_kind = 'user' THEN NEW.updated_by END,
            v_kind,
            jsonb_build_object('from', OLD.status, 'to', NEW.status)
              || CASE WHEN NEW.status = 'cancelled'
                      THEN jsonb_build_object('reason', NEW.cancellation_reason) ELSE '{}'::jsonb END
              || v_meta,
            -- clock_timestamp y no now(): una orden puede avanzar varios pasos en la misma
            -- transacción y tienen que quedar en orden.
            clock_timestamp() AT TIME ZONE 'America/Montevideo');
    RETURN NULL;
END;
$$;


--
-- Name: study_order_sync(uuid, uuid, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.study_order_sync(p_order_id uuid, p_actor_id uuid, p_actor_kind text DEFAULT 'user'::text, p_appointment_id integer DEFAULT NULL::integer) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE
    v_path  constant text[] := ARRAY['confirmed', 'pending_scheduling', 'scheduled', 'patient_present',
                                     'in_execution', 'completed'];
    v_cur    text;
    v_target text;
    v_next   text;
    i        int;
    j        int;
    v_meta   jsonb;
BEGIN
    SELECT status INTO v_cur FROM public.study_orders WHERE id = p_order_id FOR UPDATE;
    -- Borrador, entregada y cancelada las decide una persona.
    IF v_cur IS NULL OR v_cur IN ('draft', 'delivered', 'cancelled') THEN
        RETURN v_cur;
    END IF;

    -- Sin sede todavía: toma la de la cita (la que se acaba de atar, o la primera viva).
    UPDATE public.study_orders so
       SET preferred_sede_id = s.sede_id
      FROM (SELECT cs.sede_id
              FROM public.appointments a
              JOIN public.calendar_sources cs ON cs.id = a.calendar_source_id
             WHERE a.study_order_id = p_order_id
               AND a.status NOT IN ('cancelled', 'canceled', 'deleted', 'no_show')
               AND cs.sede_id IS NOT NULL
             ORDER BY (a.id = p_appointment_id) DESC NULLS LAST, a.start_datetime, a.id
             LIMIT 1) s
     WHERE so.id = p_order_id
       AND so.preferred_sede_id IS NULL;

    v_target := public.study_order_status_from_appointments(p_order_id, v_cur);

    WHILE v_cur <> v_target LOOP
        i := array_position(v_path, v_cur);
        j := array_position(v_path, v_target);
        IF j > i THEN
            -- De confirmada se agenda directo, sin pasar por agenda pendiente (carga telefónica).
            v_next := CASE WHEN v_cur = 'confirmed' AND j > 2 THEN 'scheduled' ELSE v_path[i + 1] END;
        ELSIF v_target = 'pending_scheduling' THEN
            v_next := v_target;
        ELSE
            v_next := v_path[i - 1];
        END IF;
        v_meta := CASE WHEN v_next = v_target THEN '{}'::jsonb ELSE '{"automatic": true}'::jsonb END
               || CASE WHEN p_appointment_id IS NULL THEN '{}'::jsonb
                       ELSE jsonb_build_object('appointment_id', p_appointment_id) END;
        PERFORM public.study_order_set_status(p_order_id, v_next, p_actor_id, p_actor_kind, v_meta);
        v_cur := v_next;
    END LOOP;
    RETURN v_cur;
END;
$$;


--
-- Name: FUNCTION study_order_sync(p_order_id uuid, p_actor_id uuid, p_actor_kind text, p_appointment_id integer); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.study_order_sync(p_order_id uuid, p_actor_id uuid, p_actor_kind text, p_appointment_id integer) IS 'Recalcula el estado según las citas, en nombre de quien movió la cita. Si la orden no tiene sede, toma la de su cita. Idempotente: sin cambios no escribe nada.';


--
-- Name: study_order_sync_appointment(integer, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.study_order_sync_appointment(p_appointment_id integer, p_actor_id uuid) RETURNS text
    LANGUAGE plpgsql
    AS $$
DECLARE v_order uuid;
BEGIN
    SELECT study_order_id INTO v_order FROM public.appointments WHERE id = p_appointment_id;
    IF v_order IS NULL THEN RETURN NULL; END IF;
    RETURN public.study_order_sync(v_order, p_actor_id,
                                   CASE WHEN p_actor_id IS NULL THEN 'system' ELSE 'user' END,
                                   p_appointment_id);
END;
$$;


--
-- Name: study_order_transition_allowed(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.study_order_transition_allowed(p_from text, p_to text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    AS $$
    SELECT (p_from, p_to) IN (
        ('draft',              'confirmed'),
        ('draft',              'cancelled'),
        ('confirmed',          'pending_scheduling'),
        ('confirmed',          'scheduled'),
        ('confirmed',          'cancelled'),
        ('pending_scheduling', 'scheduled'),
        ('pending_scheduling', 'cancelled'),
        ('scheduled',          'patient_present'),
        ('scheduled',          'pending_scheduling'),
        ('scheduled',          'cancelled'),
        ('patient_present',    'in_execution'),
        ('patient_present',    'scheduled'),
        ('patient_present',    'pending_scheduling'),
        ('patient_present',    'cancelled'),
        ('in_execution',       'completed'),
        ('in_execution',       'patient_present'),
        ('in_execution',       'pending_scheduling'),
        ('completed',          'delivered'),
        ('completed',          'in_execution'),
        ('completed',          'pending_scheduling')
        -- delivered y cancelled son finales: no salen a ningún lado.
    );
$$;


--
-- Name: FUNCTION study_order_transition_allowed(p_from text, p_to text); Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON FUNCTION public.study_order_transition_allowed(p_from text, p_to text) IS 'Única definición de qué cambios de estado admite una orden de estudio.';


--
-- Name: tg_set_invoices_doc_no(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_set_invoices_doc_no() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- Solo generamos el número si el usuario no envió uno manualmente
    IF NEW.doc_no IS NULL THEN
        IF NEW.type = 'credit_note' THEN
            NEW.doc_no := public.generate_sequence_value('credit_note'::document_type_enum);
        ELSE
            -- Por defecto usamos invoice para cualquier otro caso ('invoice')
            NEW.doc_no := public.generate_sequence_value('invoice'::document_type_enum);
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$;


--
-- Name: trigger_update_financials(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trigger_update_financials() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    affected_user_id uuid;
BEGIN
    -- Detectar usuario según la tabla que disparó el evento
    IF (TG_TABLE_NAME = 'invoices') THEN
        affected_user_id := NEW.user_id; -- O OLD.user_id en caso de delete, pero asumimos soft delete o manejo lógico
        IF (TG_OP = 'DELETE') THEN affected_user_id := OLD.user_id; END IF;
    ELSIF (TG_TABLE_NAME = 'payments') THEN
        affected_user_id := NEW.user_id;
        IF (TG_OP = 'DELETE') THEN affected_user_id := OLD.user_id; END IF;
    ELSIF (TG_TABLE_NAME = 'invoice_allocations') THEN
        -- Necesitamos buscar el usuario a través de la factura o NC
        SELECT user_id INTO affected_user_id FROM invoices WHERE id = NEW.source_id;
    ELSIF (TG_TABLE_NAME = 'payment_allocations') THEN
        -- Necesitamos buscar el usuario a través del pago
        SELECT user_id INTO affected_user_id FROM payments WHERE id = NEW.payment_id;
    END IF;

    -- Si encontramos un usuario, recalcular sus saldos
    IF (affected_user_id IS NOT NULL) THEN
        PERFORM public.recalculate_user_balance(affected_user_id);
    END IF;
    
    RETURN NULL; -- Trigger AFTER, no necesitamos retornar nada específico
END;
$$;


--
-- Name: trigger_update_invoice_state(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trigger_update_invoice_state() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    -- 1. CAMBIOS EN PAYMENTS (Pagos Directos)
    IF (TG_TABLE_NAME = 'payments') THEN
        IF (TG_OP = 'DELETE') THEN 
            IF OLD.invoice_id IS NOT NULL THEN PERFORM public.update_invoice_payment_state(OLD.invoice_id); END IF;
        ELSE 
            IF NEW.invoice_id IS NOT NULL THEN PERFORM public.update_invoice_payment_state(NEW.invoice_id); END IF;
            -- Si se actualiza y cambia de factura, recalcular la vieja también
            IF (TG_OP = 'UPDATE' AND OLD.invoice_id IS DISTINCT FROM NEW.invoice_id AND OLD.invoice_id IS NOT NULL) THEN
                PERFORM public.update_invoice_payment_state(OLD.invoice_id);
            END IF;
        END IF;
    
    -- 2. CAMBIOS EN PAYMENT_ALLOCATIONS (Dinero <-> Doc)
    ELSIF (TG_TABLE_NAME = 'payment_allocations') THEN
        -- Aquí invoice_id puede ser una Factura (Pago) o una NC (Reembolso). La función lo maneja.
        IF (TG_OP = 'DELETE') THEN 
            PERFORM public.update_invoice_payment_state(OLD.invoice_id); 
        ELSE 
            PERFORM public.update_invoice_payment_state(NEW.invoice_id);
        END IF;
    
    -- 3. CAMBIOS EN INVOICE_ALLOCATIONS (NC <-> Factura)
    ELSIF (TG_TABLE_NAME = 'invoice_allocations') THEN
        -- CRÍTICO: Debemos actualizar AMBOS lados de la relación
        IF (TG_OP = 'DELETE') THEN 
            PERFORM public.update_invoice_payment_state(OLD.target_id); -- Recalcular Factura
            PERFORM public.update_invoice_payment_state(OLD.source_id); -- Recalcular Nota Crédito
        ELSE 
            PERFORM public.update_invoice_payment_state(NEW.target_id); -- Recalcular Factura
            PERFORM public.update_invoice_payment_state(NEW.source_id); -- Recalcular Nota Crédito
        END IF;
        
    -- 4. CAMBIOS EN LA PROPIA FACTURA
    ELSIF (TG_TABLE_NAME = 'invoices') THEN
        PERFORM public.update_invoice_payment_state(NEW.id);
    END IF;

    RETURN NULL;
END;
$$;


--
-- Name: trigger_update_quote_from_invoice(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.trigger_update_quote_from_invoice() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
    _quote_id integer;
BEGIN
    -- Encontrar el ID del presupuesto (Quote) navegando a través de la Orden (Order)
    IF (TG_OP = 'DELETE') THEN
        IF OLD.order_id IS NOT NULL THEN
            SELECT quote_id INTO _quote_id FROM public.orders WHERE id = OLD.order_id;
        END IF;
    ELSE
        -- Para INSERT o UPDATE
        IF NEW.order_id IS NOT NULL THEN
            SELECT quote_id INTO _quote_id FROM public.orders WHERE id = NEW.order_id;
        END IF;
        
        -- Si la factura cambió de orden (poco probable, pero por seguridad)
        IF (TG_OP = 'UPDATE' AND OLD.order_id IS DISTINCT FROM NEW.order_id AND OLD.order_id IS NOT NULL) THEN
            DECLARE _old_quote_id integer;
            BEGIN
                SELECT quote_id INTO _old_quote_id FROM public.orders WHERE id = OLD.order_id;
                IF _old_quote_id IS NOT NULL THEN
                    PERFORM public.update_quote_payment_status(_old_quote_id);
                END IF;
            END;
        END IF;
    END IF;

    -- Si encontramos un presupuesto afectado, disparamos su recálculo
    IF _quote_id IS NOT NULL THEN
        PERFORM public.update_quote_payment_status(_quote_id);
    END IF;

    RETURN NULL;
END;
$$;


--
-- Name: update_invoice_payment_state(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_invoice_payment_state(target_doc_id integer) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    _total numeric(12,2);
    _status text; 
    _type text; -- Para saber si es Invoice o Credit Note
    _doc_currency text; 
    
    _amount_used numeric(12,2) := 0;
    _residual numeric(12,2);
    _new_state text;
BEGIN
    -- Obtener datos del documento
    SELECT total, status, type, currency INTO _total, _status, _type, _doc_currency 
    FROM invoices WHERE id = target_doc_id;

    -- Lógica de Estados Inválidos
    IF _status = 'cancel' THEN
        _new_state := 'reversed';
        _amount_used := 0;
    ELSIF _status = 'draft' THEN
        _new_state := 'unpaid';
        _amount_used := 0;
    ELSE
        -- LÓGICA SEGÚN EL TIPO DE DOCUMENTO
        
        -- CASO A: ES UNA FACTURA (Invoice)
        IF _type = 'invoice' THEN
            -- 1. Pagos Directos Legacy
            _amount_used := _amount_used + COALESCE((
                SELECT SUM(
                    ABS(
                        CASE 
                            WHEN p.currency = _doc_currency THEN p.amount
                            WHEN p.converted_amount IS NOT NULL THEN p.converted_amount
                            ELSE 0 
                        END
                    )
                ) 
                FROM payments p WHERE p.invoice_id = target_doc_id
            ), 0);

            -- 2. Payment Allocations (Dinero recibido)
            _amount_used := _amount_used + COALESCE((
                SELECT SUM(ABS(target_amount))
                FROM payment_allocations WHERE invoice_id = target_doc_id
            ), 0);

            -- 3. Invoice Allocations (Crédito recibido de una NC)
            _amount_used := _amount_used + COALESCE((
                SELECT SUM(ABS(target_amount))
                FROM invoice_allocations WHERE target_id = target_doc_id
            ), 0);

        -- CASO B: ES UNA NOTA DE CRÉDITO (Credit Note)
        ELSIF _type = 'credit_note' THEN
            -- 1. Invoice Allocations (Usada para pagar facturas)
            _amount_used := _amount_used + COALESCE((
                SELECT SUM(ABS(amount))
                FROM invoice_allocations WHERE source_id = target_doc_id
            ), 0);

            -- 2. Payment Allocations (Reembolsos de dinero)
            _amount_used := _amount_used + COALESCE((
                SELECT SUM(ABS(target_amount))
                FROM payment_allocations WHERE invoice_id = target_doc_id
            ), 0);
        END IF;

        _residual := _total - _amount_used;

        IF _residual < 0.001 THEN
            _new_state := 'paid';
        ELSIF _residual >= _total THEN
            _new_state := 'unpaid';
        ELSE
            _new_state := 'partially_paid';
        END IF;
    END IF;

    UPDATE invoices 
    SET payment_state = _new_state,
        paid_amount = _amount_used
    WHERE id = target_doc_id 
      AND (payment_state IS DISTINCT FROM _new_state OR paid_amount IS DISTINCT FROM _amount_used);

END;
$$;


--
-- Name: update_quote_payment_status(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_quote_payment_status(target_quote_id integer) RETURNS void
    LANGUAGE plpgsql
    AS $$
DECLARE
    _quote_total numeric(12,2);
    _total_paid numeric(12,2) := 0;
    _new_status character varying(20);
BEGIN
    -- 1. Obtener el total del presupuesto
    SELECT total INTO _quote_total 
    FROM public.quotes 
    WHERE id = target_quote_id;

    -- Si no existe el presupuesto, salimos
    IF _quote_total IS NULL THEN
        RETURN;
    END IF;

    -- 2. Sumar el dinero real pagado en las facturas asociadas a este presupuesto
    -- Navegamos: invoices -> orders -> quotes
    -- Solo sumamos documentos tipo 'invoice' que estén confirmados ('booked')
    SELECT COALESCE(SUM(i.paid_amount), 0) INTO _total_paid
    FROM public.invoices i
    JOIN public.orders o ON i.order_id = o.id
    WHERE o.quote_id = target_quote_id
      AND i.status = 'booked'
      AND i.type = 'invoice';

    -- 3. Determinar el nuevo estado de pago
    -- Comparamos lo pagado contra el total del presupuesto
    IF _total_paid <= 0.01 THEN
        _new_status := 'not_paid';
    ELSIF _total_paid >= _quote_total THEN
        _new_status := 'paid';
    ELSE
        _new_status := 'partially_paid';
    END IF;

    -- 4. Actualizar el presupuesto (solo si el estado cambió)
    UPDATE public.quotes
    SET payment_status = _new_status,
        updated_at = now()
    WHERE id = target_quote_id 
      AND payment_status IS DISTINCT FROM _new_status;

END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;


--
-- Name: user_has_role(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.user_has_role(p_user_id uuid, p_role_name text) RETURNS boolean
    LANGUAGE plpgsql STABLE
    AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 
        FROM user_roles ur
        JOIN roles r ON ur.role_id = r.id
        WHERE ur.user_id = p_user_id 
        AND r.name = p_role_name
        AND ur.is_active = true
    );
END;
$$;


--
-- Name: validate_misc_completion(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.validate_misc_completion() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
    IF NEW.status = 'completed' AND NEW.payment_method_id IS NULL THEN
        RAISE EXCEPTION 'No se puede completar una transacción sin método de pago';
    END IF;
    
    IF NEW.status = 'completed' AND NEW.cash_session_id IS NULL THEN
        RAISE EXCEPTION 'No se puede completar una transacción sin sesión de caja';
    END IF;
    
    RETURN NEW;
END;
$$;


--
-- Name: abandonment_alerts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.abandonment_alerts (
    id integer NOT NULL,
    sequence_id integer NOT NULL,
    triggered_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    days_overdue integer NOT NULL,
    resolved_at timestamp without time zone,
    resolved_by uuid,
    action_taken text
);


--
-- Name: abandonment_alerts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.abandonment_alerts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: abandonment_alerts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.abandonment_alerts_id_seq OWNED BY public.abandonment_alerts.id;


--
-- Name: access_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.access_logs (
    id integer NOT NULL,
    user_id uuid,
    "timestamp" timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    action text NOT NULL,
    ip_address inet,
    user_agent text,
    success boolean NOT NULL,
    channel text,
    session_id uuid,
    details text,
    finished timestamp with time zone,
    response text
);


--
-- Name: access_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.access_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: access_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.access_logs_id_seq OWNED BY public.access_logs.id;


--
-- Name: aesthetic_consent_signatures; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_consent_signatures (
    id bigint NOT NULL,
    session_id bigint NOT NULL,
    patient_id uuid NOT NULL,
    signer_name character varying(255) NOT NULL,
    signature_drive_file_id character varying(255) NOT NULL,
    signature_mime_type character varying(100) DEFAULT 'image/png'::character varying NOT NULL,
    source character varying(10) DEFAULT 'drawn'::character varying NOT NULL,
    reused_from_id bigint,
    allows_clinical_photos boolean DEFAULT true NOT NULL,
    allows_marketing_photos boolean DEFAULT false NOT NULL,
    signed_at timestamp without time zone NOT NULL,
    signed_by uuid,
    CONSTRAINT aesthetic_consent_signatures_source_check CHECK (((source)::text = ANY ((ARRAY['drawn'::character varying, 'reused'::character varying])::text[]))),
    CONSTRAINT ck_aesthetic_consent_signatures_reuse CHECK ((((source)::text = 'reused'::text) = (reused_from_id IS NOT NULL)))
);


--
-- Name: TABLE aesthetic_consent_signatures; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.aesthetic_consent_signatures IS 'Cada firma del paciente en la ficha estética. Puede cubrir varios servicios de la sesión. source=reused: misma imagen que reused_from_id (no se dibujó de nuevo).';


--
-- Name: aesthetic_consent_signatures_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.aesthetic_consent_signatures_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: aesthetic_consent_signatures_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.aesthetic_consent_signatures_id_seq OWNED BY public.aesthetic_consent_signatures.id;


--
-- Name: aesthetic_consents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_consents (
    session_id bigint NOT NULL,
    signer_name character varying(255) NOT NULL,
    procedure text DEFAULT ''::text NOT NULL,
    text text DEFAULT ''::text NOT NULL,
    allows_clinical_photos boolean DEFAULT true NOT NULL,
    allows_marketing_photos boolean DEFAULT false NOT NULL,
    signature_drive_file_id character varying(255) NOT NULL,
    signature_mime_type character varying(100) DEFAULT 'image/png'::character varying NOT NULL,
    signed_at timestamp without time zone NOT NULL,
    signed_by uuid
);


--
-- Name: aesthetic_layers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_layers (
    id bigint NOT NULL,
    session_id bigint NOT NULL,
    service_id integer,
    service_name character varying(255) DEFAULT ''::character varying NOT NULL,
    product_name character varying(255) DEFAULT ''::character varying NOT NULL,
    unit_id integer,
    marking_tool character varying(10) DEFAULT 'point'::character varying NOT NULL,
    lot character varying(100),
    lot_expiry date,
    depth character varying(30),
    technique character varying(30),
    notes text,
    sort_order integer DEFAULT 0 NOT NULL,
    CONSTRAINT aesthetic_layers_marking_tool_check CHECK (((marking_tool)::text = ANY ((ARRAY['point'::character varying, 'area'::character varying, 'line'::character varying])::text[])))
);


--
-- Name: aesthetic_layers_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.aesthetic_layers_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: aesthetic_layers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.aesthetic_layers_id_seq OWNED BY public.aesthetic_layers.id;


--
-- Name: aesthetic_marks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_marks (
    id bigint NOT NULL,
    layer_id bigint NOT NULL,
    kind character varying(10) NOT NULL,
    view character varying(20) NOT NULL,
    x numeric(8,6) NOT NULL,
    y numeric(8,6) NOT NULL,
    polygon jsonb,
    zone character varying(60),
    quantity numeric(12,4),
    lot character varying(100),
    lot_expiry date,
    depth character varying(30),
    technique character varying(30),
    notes text,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp without time zone,
    created_by uuid,
    product_name character varying(255),
    CONSTRAINT aesthetic_marks_kind_check CHECK (((kind)::text = ANY ((ARRAY['point'::character varying, 'area'::character varying, 'line'::character varying])::text[]))),
    CONSTRAINT aesthetic_marks_quantity_check CHECK (((quantity IS NULL) OR (quantity >= (0)::numeric))),
    CONSTRAINT ck_aesthetic_marks_polygon CHECK (((((kind)::text = 'point'::text) AND (polygon IS NULL)) OR (((kind)::text = 'area'::text) AND (jsonb_typeof(polygon) = 'array'::text) AND (jsonb_array_length(polygon) >= 3)) OR (((kind)::text = 'line'::text) AND (jsonb_typeof(polygon) = 'array'::text) AND (jsonb_array_length(polygon) = 2))))
);


--
-- Name: COLUMN aesthetic_marks.polygon; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.aesthetic_marks.polygon IS 'area: contorno [[x,y],…] con ≥3 vértices. line: [[x1,y1],[x2,y2]] (inicio y fin). point: NULL. Relativos a la plantilla (0..1).';


--
-- Name: COLUMN aesthetic_marks.product_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.aesthetic_marks.product_name IS 'Producto usado en esta marca. NULL: el de la capa (servicio).';


--
-- Name: aesthetic_marks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.aesthetic_marks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: aesthetic_marks_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.aesthetic_marks_id_seq OWNED BY public.aesthetic_marks.id;


--
-- Name: aesthetic_photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_photos (
    id bigint NOT NULL,
    session_id bigint NOT NULL,
    kind character varying(10) NOT NULL,
    view character varying(20) NOT NULL,
    file_name character varying(255) DEFAULT ''::character varying NOT NULL,
    mime_type character varying(100) DEFAULT ''::character varying NOT NULL,
    drive_file_id character varying(255) NOT NULL,
    web_view_link text,
    alignment jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    created_by uuid,
    source character varying(10),
    taken_at timestamp without time zone,
    CONSTRAINT aesthetic_photos_kind_check CHECK (((kind)::text = ANY ((ARRAY['before'::character varying, 'after'::character varying])::text[]))),
    CONSTRAINT ck_aesthetic_photos_source CHECK (((source IS NULL) OR ((source)::text = ANY ((ARRAY['camera'::character varying, 'upload'::character varying, 'qr'::character varying])::text[]))))
);


--
-- Name: aesthetic_photos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.aesthetic_photos_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: aesthetic_photos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.aesthetic_photos_id_seq OWNED BY public.aesthetic_photos.id;


--
-- Name: aesthetic_service_consents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_service_consents (
    session_id bigint NOT NULL,
    service_id integer NOT NULL,
    signature_id bigint NOT NULL,
    service_name character varying(255) DEFAULT ''::character varying NOT NULL,
    title character varying(255) DEFAULT ''::character varying NOT NULL,
    text text NOT NULL,
    template_updated_at timestamp without time zone,
    content_sha256 character varying(64)
);


--
-- Name: aesthetic_session_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_session_events (
    id bigint NOT NULL,
    session_id bigint NOT NULL,
    type character varying(40) NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    at timestamp without time zone DEFAULT now() NOT NULL,
    actor uuid
);


--
-- Name: aesthetic_session_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.aesthetic_session_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: aesthetic_session_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.aesthetic_session_events_id_seq OWNED BY public.aesthetic_session_events.id;


--
-- Name: aesthetic_session_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_session_notes (
    id bigint NOT NULL,
    session_id bigint NOT NULL,
    body text NOT NULL,
    kind character varying(12) DEFAULT 'note'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    created_by uuid,
    CONSTRAINT aesthetic_session_notes_kind_check CHECK (((kind)::text = ANY ((ARRAY['note'::character varying, 'amendment'::character varying])::text[])))
);


--
-- Name: aesthetic_session_notes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.aesthetic_session_notes_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: aesthetic_session_notes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.aesthetic_session_notes_id_seq OWNED BY public.aesthetic_session_notes.id;


--
-- Name: aesthetic_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.aesthetic_sessions (
    id bigint NOT NULL,
    patient_id uuid NOT NULL,
    doctor_id uuid,
    appointment_id integer,
    session_date date NOT NULL,
    title character varying(200) DEFAULT ''::character varying NOT NULL,
    notes text DEFAULT ''::text NOT NULL,
    body_figure character varying(10),
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    deleted_at timestamp without time zone,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    completeness smallint DEFAULT 0 NOT NULL,
    flow_version smallint DEFAULT 2 NOT NULL,
    closed_at timestamp without time zone,
    closed_by uuid,
    voided_at timestamp without time zone,
    voided_by uuid,
    void_reason text,
    invoice_id integer,
    CONSTRAINT aesthetic_sessions_body_figure_check CHECK (((body_figure IS NULL) OR ((body_figure)::text = ANY ((ARRAY['female'::character varying, 'male'::character varying])::text[])))),
    CONSTRAINT ck_aesthetic_sessions_status CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'consented'::character varying, 'in_treatment'::character varying, 'ready_to_close'::character varying, 'closed'::character varying, 'void'::character varying])::text[])))
);


--
-- Name: COLUMN aesthetic_sessions.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.aesthetic_sessions.status IS 'Calculado por aesthetic_session_recompute(): draft, consented, in_treatment, ready_to_close, closed, void. No se escribe a mano.';


--
-- Name: COLUMN aesthetic_sessions.flow_version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.aesthetic_sessions.flow_version IS '1 = sesión anterior al flujo guiado; 2 = consentimiento primero (el servidor bloquea marcas sin consentimiento).';


--
-- Name: COLUMN aesthetic_sessions.invoice_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.aesthetic_sessions.invoice_id IS 'Factura de venta de esta sesión. NULL: todavía no se facturó.';


--
-- Name: aesthetic_sessions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.aesthetic_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: aesthetic_sessions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.aesthetic_sessions_id_seq OWNED BY public.aesthetic_sessions.id;


--
-- Name: ai_generated_appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_generated_appointments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    intent text NOT NULL,
    calendar_id text,
    event_id text,
    service_id integer,
    service_name text,
    service_duration integer,
    user_id uuid NOT NULL,
    user_name text,
    user_email text,
    medico_id uuid,
    medico_name text,
    medico_email text,
    paciente_id uuid,
    paciente_name text,
    paciente_email text,
    fecha timestamp without time zone,
    fecha_relativa text,
    horario text,
    urgencia text,
    description text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: alergias_paciente; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alergias_paciente (
    id bigint NOT NULL,
    paciente_id uuid NOT NULL,
    alergeno character varying(255) NOT NULL,
    reaccion_descrita text,
    created_by uuid,
    updated_by uuid
);


--
-- Name: TABLE alergias_paciente; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.alergias_paciente IS 'Alergias conocidas del paciente.';


--
-- Name: alergias_paciente_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.alergias_paciente_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: alergias_paciente_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.alergias_paciente_id_seq OWNED BY public.alergias_paciente.id;


--
-- Name: alert_actions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alert_actions (
    id integer NOT NULL,
    alert_instance_id integer NOT NULL,
    action_type character varying(30) NOT NULL,
    action_data jsonb,
    result_status character varying(20) NOT NULL,
    result_message text,
    performed_by uuid,
    performed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT alert_actions_action_type_check CHECK (((action_type)::text = ANY ((ARRAY['SEND_EMAIL'::character varying, 'SEND_SMS'::character varying, 'SEND_WHATSAPP'::character varying, 'PRINT'::character varying, 'CALL'::character varying, 'IGNORE'::character varying, 'SNOOZE'::character varying, 'COMPLETE'::character varying, 'ASSIGN'::character varying, 'NOTE'::character varying, 'REOPEN'::character varying, 'VIEW'::character varying])::text[]))),
    CONSTRAINT alert_actions_result_status_check CHECK (((result_status)::text = ANY ((ARRAY['SUCCESS'::character varying, 'FAILED'::character varying, 'PENDING'::character varying])::text[])))
);


--
-- Name: TABLE alert_actions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.alert_actions IS 'Registro de todas las acciones tomadas sobre las alertas';


--
-- Name: COLUMN alert_actions.action_data; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_actions.action_data IS 'Datos específicos de la acción (ej: email destinatario, días pospuesto)';


--
-- Name: alert_actions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.alert_actions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: alert_actions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.alert_actions_id_seq OWNED BY public.alert_actions.id;


--
-- Name: alert_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alert_categories (
    id integer NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(100) NOT NULL,
    description text,
    icon character varying(50),
    color character varying(7),
    sort_order integer DEFAULT 0,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    notification_category_slug text
);


--
-- Name: TABLE alert_categories; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.alert_categories IS 'Categorías para agrupar tipos de alertas';


--
-- Name: COLUMN alert_categories.code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_categories.code IS 'Código único identificador (ej: APPOINTMENTS, BILLING)';


--
-- Name: COLUMN alert_categories.icon; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_categories.icon IS 'Nombre del icono para UI (lucide-react icons)';


--
-- Name: COLUMN alert_categories.color; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_categories.color IS 'Color hex para UI (ej: #FF5733)';


--
-- Name: alert_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.alert_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: alert_categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.alert_categories_id_seq OWNED BY public.alert_categories.id;


--
-- Name: alert_instances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alert_instances (
    id integer NOT NULL,
    rule_id integer NOT NULL,
    reference_table character varying(100) NOT NULL,
    reference_id character varying(100) NOT NULL,
    patient_id uuid,
    alert_date date NOT NULL,
    event_date timestamp without time zone,
    title character varying(300) NOT NULL,
    summary text,
    details_json jsonb,
    status character varying(20) DEFAULT 'PENDING'::character varying NOT NULL,
    priority character varying(10) NOT NULL,
    assigned_to uuid,
    snoozed_until date,
    completed_at timestamp without time zone,
    completed_by uuid,
    notes text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    occurrence_key text NOT NULL,
    staff_dispatched_at timestamp with time zone,
    CONSTRAINT alert_instances_priority_check CHECK (((priority)::text = ANY ((ARRAY['LOW'::character varying, 'MEDIUM'::character varying, 'HIGH'::character varying, 'CRITICAL'::character varying])::text[]))),
    CONSTRAINT alert_instances_status_check CHECK (((status)::text = ANY (ARRAY['PENDING'::text, 'ACTION_TAKEN'::text, 'COMPLETED'::text, 'IGNORED'::text, 'SNOOZED'::text, 'SUPPRESSED'::text])))
);


--
-- Name: TABLE alert_instances; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.alert_instances IS 'Instancias concretas de alertas generadas por el proceso nocturno';


--
-- Name: COLUMN alert_instances.reference_table; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_instances.reference_table IS 'Nombre de la tabla del registro relacionado';


--
-- Name: COLUMN alert_instances.reference_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_instances.reference_id IS 'ID del registro relacionado';


--
-- Name: COLUMN alert_instances.details_json; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_instances.details_json IS 'Datos adicionales del registro en formato JSON';


--
-- Name: COLUMN alert_instances.occurrence_key; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_instances.occurrence_key IS 'Ocurrencia del evento que originó la alerta (fecha del evento según condition_config.event_field de la regla). Única por regla + registro.';


--
-- Name: COLUMN alert_instances.staff_dispatched_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_instances.staff_dispatched_at IS 'Cuándo "Alert Staff Notify" tomó la alerta para avisar al equipo (details_json.staff_dispatch). NULL = pendiente.';


--
-- Name: alert_instances_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.alert_instances_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: alert_instances_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.alert_instances_id_seq OWNED BY public.alert_instances.id;


--
-- Name: alert_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alert_rules (
    id integer NOT NULL,
    category_id integer NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(200) NOT NULL,
    description text,
    priority character varying(10) NOT NULL,
    source_table character varying(100) NOT NULL,
    condition_config jsonb,
    days_before integer,
    days_after integer,
    recurrence_type character varying(20),
    auto_send_email boolean DEFAULT false,
    auto_send_sms boolean DEFAULT false,
    email_template_id integer,
    sms_template_id integer,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by uuid NOT NULL,
    next_execution_at timestamp without time zone,
    ui_display_config jsonb DEFAULT '{}'::jsonb,
    whatsapp_template_id integer,
    CONSTRAINT alert_rules_priority_check CHECK (((priority)::text = ANY ((ARRAY['LOW'::character varying, 'MEDIUM'::character varying, 'HIGH'::character varying, 'CRITICAL'::character varying])::text[]))),
    CONSTRAINT alert_rules_recurrence_type_check CHECK (((recurrence_type)::text = ANY ((ARRAY['ONCE'::character varying, 'DAILY'::character varying, 'WEEKLY'::character varying, 'MONTHLY'::character varying])::text[])))
);


--
-- Name: TABLE alert_rules; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.alert_rules IS 'Definición de reglas que generan alertas automáticamente';


--
-- Name: COLUMN alert_rules.days_before; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_rules.days_before IS 'Días antes del evento para generar la alerta';


--
-- Name: COLUMN alert_rules.days_after; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_rules.days_after IS 'Días después del evento para generar la alerta';


--
-- Name: alert_rules_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.alert_rules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: alert_rules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.alert_rules_id_seq OWNED BY public.alert_rules.id;


--
-- Name: alert_schedule_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alert_schedule_runs (
    id integer NOT NULL,
    run_date date NOT NULL,
    started_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    completed_at timestamp without time zone,
    status character varying(20) DEFAULT 'RUNNING'::character varying NOT NULL,
    rules_processed integer DEFAULT 0,
    alerts_created integer DEFAULT 0,
    alerts_skipped integer DEFAULT 0,
    emails_queued integer DEFAULT 0,
    emails_sent integer DEFAULT 0,
    sms_sent integer DEFAULT 0,
    errors_count integer DEFAULT 0,
    error_details jsonb,
    execution_log text,
    triggered_by character varying(50) DEFAULT 'SCHEDULER'::character varying,
    CONSTRAINT alert_schedule_runs_status_check CHECK (((status)::text = ANY ((ARRAY['RUNNING'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying, 'CANCELLED'::character varying])::text[])))
);


--
-- Name: TABLE alert_schedule_runs; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.alert_schedule_runs IS 'Registro de ejecuciones del proceso nocturno';


--
-- Name: COLUMN alert_schedule_runs.triggered_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.alert_schedule_runs.triggered_by IS 'SCHEDULER, MANUAL, API';


--
-- Name: alert_schedule_runs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.alert_schedule_runs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: alert_schedule_runs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.alert_schedule_runs_id_seq OWNED BY public.alert_schedule_runs.id;


--
-- Name: alert_system_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.alert_system_config (
    id integer NOT NULL,
    config_key character varying(100) NOT NULL,
    config_value text NOT NULL,
    config_type character varying(20) NOT NULL,
    description text,
    is_editable boolean DEFAULT true,
    updated_by uuid,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT alert_system_config_config_type_check CHECK (((config_type)::text = ANY ((ARRAY['STRING'::character varying, 'NUMBER'::character varying, 'BOOLEAN'::character varying, 'JSON'::character varying])::text[])))
);


--
-- Name: TABLE alert_system_config; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.alert_system_config IS 'Configuración global del sistema de alertas';


--
-- Name: alert_system_config_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.alert_system_config_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: alert_system_config_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.alert_system_config_id_seq OWNED BY public.alert_system_config.id;


--
-- Name: antecedentes_familiares; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.antecedentes_familiares (
    id bigint NOT NULL,
    paciente_id uuid NOT NULL,
    parentesco character varying(50) NOT NULL,
    comentarios text,
    padecimiento_id text,
    created_by uuid,
    updated_by uuid
);


--
-- Name: TABLE antecedentes_familiares; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.antecedentes_familiares IS 'Historial médico de familiares directos del paciente.';


--
-- Name: antecedentes_familiares_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.antecedentes_familiares_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: antecedentes_familiares_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.antecedentes_familiares_id_seq OWNED BY public.antecedentes_familiares.id;


--
-- Name: antecedentes_personales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.antecedentes_personales (
    id bigint NOT NULL,
    paciente_id uuid NOT NULL,
    comentarios text,
    padecimiento_id text,
    created_by uuid,
    updated_by uuid
);


--
-- Name: TABLE antecedentes_personales; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.antecedentes_personales IS 'Padecimientos médicos actuales o pasados del paciente.';


--
-- Name: antecedentes_personales_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.antecedentes_personales_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: antecedentes_personales_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.antecedentes_personales_id_seq OWNED BY public.antecedentes_personales.id;


--
-- Name: appointment_action_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointment_action_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    appointment_id integer NOT NULL,
    alert_instance_id integer,
    token_hash character varying(64) NOT NULL,
    recipient_email text,
    expires_at timestamp without time zone NOT NULL,
    use_count smallint DEFAULT 0 NOT NULL,
    last_action character varying(10),
    last_used_at timestamp without time zone,
    last_ip text,
    last_user_agent text,
    revoked_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT appointment_action_tokens_last_action_check CHECK (((last_action)::text = ANY ((ARRAY['confirm'::character varying, 'cancel'::character varying])::text[])))
);


--
-- Name: TABLE appointment_action_tokens; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.appointment_action_tokens IS 'Tokens de los botones Confirmar/Cancelar del email de recordatorio de cita. Solo se guarda el sha256 del token.';


--
-- Name: appointment_service_catalog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointment_service_catalog (
    appointment_id integer NOT NULL,
    service_id integer NOT NULL
);


--
-- Name: appointment_status_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointment_status_log (
    id bigint NOT NULL,
    appointment_id text NOT NULL,
    from_status character varying(20),
    to_status character varying(20) NOT NULL,
    changed_by text,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    note text,
    cancellation_reason character varying(20),
    cancellation_note text
);


--
-- Name: appointment_status_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.appointment_status_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: appointment_status_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.appointment_status_log_id_seq OWNED BY public.appointment_status_log.id;


--
-- Name: appointments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.appointments (
    id integer NOT NULL,
    patient_id uuid,
    start_datetime timestamp without time zone NOT NULL,
    end_datetime timestamp without time zone NOT NULL,
    status character varying(50) DEFAULT 'scheduled'::character varying,
    description text,
    created_at timestamp without time zone DEFAULT now(),
    assignee_id uuid,
    summary text NOT NULL,
    google_event_id character varying(255),
    updated_at timestamp without time zone DEFAULT now(),
    color character varying(255),
    notes text,
    quote_id integer,
    parent_appointment_id integer,
    calendar_source_id bigint,
    treatment_seq_step_id integer,
    cancellation_reason character varying(20),
    cancellation_note text,
    invoice_id integer,
    external_id text,
    imported_from_google boolean DEFAULT false NOT NULL,
    study_order_id uuid,
    technician_id uuid,
    created_by uuid,
    updated_by uuid,
    is_walk_in boolean DEFAULT false NOT NULL,
    CONSTRAINT appointments_status_check CHECK (((status)::text = ANY (ARRAY['pending'::text, 'scheduled'::text, 'confirmed'::text, 'arrived'::text, 'arrived_late'::text, 'in_progress'::text, 'completed'::text, 'attended_late'::text, 'no_show'::text, 'cancelled'::text, 'deleted'::text])))
);


--
-- Name: COLUMN appointments.invoice_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.appointments.invoice_id IS 'Factura vinculada a esta cita. Si existe, el Cobro Rápido la reutiliza en lugar de crear una nueva.';


--
-- Name: COLUMN appointments.imported_from_google; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.appointments.imported_from_google IS 'true cuando la cita fue importada desde Google Calendar y no creada desde la app. Habilita mostrar el summary del evento en la ventana de edición y el indicador en el calendario. El upsert de citas no debe pisar este valor.';


--
-- Name: COLUMN appointments.study_order_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.appointments.study_order_id IS 'Orden de estudio que originó la cita. Una orden puede tener varias citas. Qué servicios cubre cada cita NO se guarda aparte: se deriva cruzando esta columna con appointment_service_catalog, que /appointments/upsert ya mantiene.';


--
-- Name: COLUMN appointments.technician_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.appointments.technician_id IS 'Técnico u operador que ejecuta la cita. NO confundir con assignee_id, que es el odontólogo derivador: son dos personas y dos agendas distintas. Nulo mientras nadie la haya tomado.';


--
-- Name: COLUMN appointments.is_walk_in; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.appointments.is_walk_in IS 'El paciente llegó sin turno y se lo atendió en el momento (lo marca quien crea la cita).';


--
-- Name: appointments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.appointments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: appointments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.appointments_id_seq OWNED BY public.appointments.id;


--
-- Name: archivos_adjuntos_sesion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.archivos_adjuntos_sesion (
    id bigint NOT NULL,
    sesion_id bigint NOT NULL,
    numero_diente_asociado integer,
    ruta_archivo character varying(512) NOT NULL,
    tipo_archivo character varying(50),
    fecha_subida timestamp with time zone DEFAULT now() NOT NULL,
    google_drive_file_id character varying(255),
    thumbnail_url character varying(512),
    CONSTRAINT archivos_adjuntos_sesion_numero_diente_asociado_check CHECK (((numero_diente_asociado >= 11) AND (numero_diente_asociado <= 85)))
);


--
-- Name: TABLE archivos_adjuntos_sesion; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.archivos_adjuntos_sesion IS 'Almacena referencias a archivos (radiografías, fotos) de una sesión.';


--
-- Name: archivos_adjuntos_sesion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.archivos_adjuntos_sesion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: archivos_adjuntos_sesion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.archivos_adjuntos_sesion_id_seq OWNED BY public.archivos_adjuntos_sesion.id;


--
-- Name: audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_log (
    id integer NOT NULL,
    table_name text NOT NULL,
    record_id text NOT NULL,
    operation text NOT NULL,
    old_value text,
    new_value text,
    changed_by uuid,
    changed_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    ip_address inet,
    session_id uuid,
    CONSTRAINT audit_log_operation_check CHECK ((operation = ANY (ARRAY['INSERT'::text, 'UPDATE'::text, 'DELETE'::text])))
);


--
-- Name: audit_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_log_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_log_id_seq OWNED BY public.audit_log.id;


--
-- Name: availability_exceptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.availability_exceptions (
    id integer NOT NULL,
    user_id uuid NOT NULL,
    exception_date date NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    is_available boolean NOT NULL,
    dates date[],
    CONSTRAINT availability_exceptions_dates_check CHECK ((COALESCE(cardinality(dates), 0) >= 1))
);


--
-- Name: COLUMN availability_exceptions.dates; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.availability_exceptions.dates IS 'Fechas a las que aplica la excepción del doctor. exception_date = la primera.';


--
-- Name: availability_exceptions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.availability_exceptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: availability_exceptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.availability_exceptions_id_seq OWNED BY public.availability_exceptions.id;


--
-- Name: availability_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.availability_rules (
    id integer NOT NULL,
    user_id uuid NOT NULL,
    recurrence public.recurrence_type NOT NULL,
    day_of_week smallint,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    start_date date NOT NULL,
    end_date date,
    biweekly_reference_date date,
    day_of_month smallint,
    days_of_week smallint[],
    days_of_month smallint[],
    CONSTRAINT availability_rules_biweekly_reference_date_check CHECK ((EXTRACT(isodow FROM biweekly_reference_date) = (1)::numeric)),
    CONSTRAINT availability_rules_day_of_month_check CHECK (((day_of_month IS NULL) OR ((day_of_month >= 1) AND (day_of_month <= 31)))),
    CONSTRAINT availability_rules_day_of_week_check CHECK (((day_of_week >= 1) AND (day_of_week <= 7))),
    CONSTRAINT availability_rules_days_of_month_check CHECK (((days_of_month IS NULL) OR (days_of_month <@ '{1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31}'::smallint[]))),
    CONSTRAINT availability_rules_days_of_week_check CHECK (((days_of_week IS NULL) OR (days_of_week <@ '{1,2,3,4,5,6,7}'::smallint[]))),
    CONSTRAINT chk_rule_logic CHECK ((((recurrence = 'daily'::public.recurrence_type) AND (days_of_week IS NULL) AND (days_of_month IS NULL) AND (biweekly_reference_date IS NULL)) OR ((recurrence = 'weekly'::public.recurrence_type) AND (COALESCE(cardinality(days_of_week), 0) >= 1) AND (days_of_month IS NULL) AND (biweekly_reference_date IS NULL)) OR ((recurrence = 'biweekly'::public.recurrence_type) AND (COALESCE(cardinality(days_of_week), 0) >= 1) AND (days_of_month IS NULL) AND (biweekly_reference_date IS NOT NULL)) OR ((recurrence = 'monthly'::public.recurrence_type) AND (COALESCE(cardinality(days_of_month), 0) >= 1) AND (days_of_week IS NULL) AND (biweekly_reference_date IS NULL))))
);


--
-- Name: COLUMN availability_rules.days_of_week; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.availability_rules.days_of_week IS 'Días ISO (1=lunes..7=domingo) para recurrence=''weekly''|''biweekly''.';


--
-- Name: COLUMN availability_rules.days_of_month; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.availability_rules.days_of_month IS 'Días del mes (1-31) para recurrence=''monthly''. Un día que el mes no tiene no aplica.';


--
-- Name: availability_rules_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.availability_rules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: availability_rules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.availability_rules_id_seq OWNED BY public.availability_rules.id;


--
-- Name: calendar_color_source; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.calendar_color_source (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id integer NOT NULL,
    calendar_id bigint,
    use_service boolean DEFAULT true NOT NULL,
    use_doctor boolean DEFAULT true NOT NULL,
    use_calendar boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    view_highlight character varying(10) DEFAULT 'off'::character varying NOT NULL,
    CONSTRAINT check_calendar_color_source_view_highlight CHECK (((view_highlight)::text = ANY ((ARRAY['off'::character varying, 'subtle'::character varying, 'strong'::character varying, 'full'::character varying])::text[])))
);


--
-- Name: TABLE calendar_color_source; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.calendar_color_source IS 'Qué niveles de la cadena de color de una cita (servicio > doctor > calendario) cuentan al pintarla (Configuración → Colores de calendario → Origen del color). Fila por (clinic_id, calendar_id).';


--
-- Name: COLUMN calendar_color_source.calendar_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_color_source.calendar_id IS 'NULL = configuración general de la clínica. No-NULL = override de ese calendario (calendar_sources.id), que reemplaza por completo a la general.';


--
-- Name: COLUMN calendar_color_source.use_service; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_color_source.use_service IS 'TRUE: el color del servicio de la cita cuenta en la cadena.';


--
-- Name: COLUMN calendar_color_source.use_doctor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_color_source.use_doctor IS 'TRUE: el color del doctor asignado cuenta en la cadena.';


--
-- Name: COLUMN calendar_color_source.use_calendar; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_color_source.use_calendar IS 'TRUE: el color del calendario (calendar_sources.color) cuenta en la cadena.';


--
-- Name: COLUMN calendar_color_source.view_highlight; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_color_source.view_highlight IS 'Resaltado de la vista con el color del calendario visible: off (default), subtle (franja superior), strong (marco + etiqueta) o full (toda la vista teñida). Solo aplica con un único calendario visible.';


--
-- Name: calendar_events; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.calendar_events AS
 SELECT ('appointment-'::text || (a.id)::text) AS id,
    'appointment'::text AS kind,
    (a.id)::text AS source_id,
    a.summary AS title,
    a.notes AS description,
    a.start_datetime,
    a.end_datetime,
    a.color,
    a.status,
    NULL::text AS priority,
    a.patient_id,
    a.assignee_id AS doctor_id,
    a.calendar_source_id,
    a.created_at,
    a.updated_at
   FROM public.appointments a
UNION ALL
 SELECT ('reminder-'::text || (r.id)::text) AS id,
    'reminder'::text AS kind,
    (r.id)::text AS source_id,
    r.title,
    r.description,
    r.start_datetime,
    COALESCE(r.end_datetime, r.start_datetime) AS end_datetime,
    r.color,
    r.status,
    r.priority,
    NULL::uuid AS patient_id,
    NULL::uuid AS doctor_id,
    NULL::bigint AS calendar_source_id,
    r.created_at,
    r.updated_at
   FROM public.reminders r
  WHERE ((r.status)::text <> 'cancelled'::text);


--
-- Name: calendar_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.calendar_settings (
    id bigint NOT NULL,
    user_id uuid NOT NULL,
    default_view character varying(20) DEFAULT 'month'::character varying NOT NULL,
    grouped_by character varying(20) DEFAULT 'none'::character varying NOT NULL,
    check_availability boolean DEFAULT false NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    filter_doctors_by_service boolean DEFAULT false NOT NULL,
    hour_height integer DEFAULT 80 NOT NULL,
    event_label_format character varying(255) DEFAULT 'time_patient_notes'::character varying,
    default_sede character varying(255),
    block_unavailable boolean DEFAULT false NOT NULL,
    inline_appointment_creation boolean DEFAULT false NOT NULL,
    slot_duration numeric DEFAULT 15 NOT NULL,
    mode character varying(20) DEFAULT 'invoke'::character varying NOT NULL,
    color_by_status boolean DEFAULT true,
    hidden_weekdays integer[] DEFAULT '{}'::integer[] NOT NULL,
    inline_draft_live_preview boolean DEFAULT false NOT NULL,
    visible_hours_mode character varying(10) DEFAULT 'full'::character varying NOT NULL,
    visible_hours_start time without time zone,
    visible_hours_end time without time zone,
    CONSTRAINT calendar_settings_visible_hours_mode_check CHECK (((visible_hours_mode)::text = ANY ((ARRAY['full'::character varying, 'custom'::character varying, 'clinic'::character varying])::text[]))),
    CONSTRAINT calendar_settings_visible_hours_range_check CHECK (((visible_hours_start IS NULL) OR (visible_hours_end IS NULL) OR (visible_hours_end > visible_hours_start))),
    CONSTRAINT check_default_view_values CHECK (((default_view)::text = ANY ((ARRAY['day'::character varying, '2_days'::character varying, '3_days'::character varying, 'week'::character varying, 'month'::character varying, 'agenda'::character varying])::text[]))),
    CONSTRAINT check_grouped_by_values CHECK (((grouped_by)::text = ANY ((ARRAY['doctor'::character varying, 'calendar'::character varying, 'none'::character varying])::text[]))),
    CONSTRAINT check_mode_values CHECK (((mode)::text = ANY (ARRAY[('invoke'::character varying)::text, ('custom'::character varying)::text])))
);


--
-- Name: COLUMN calendar_settings.block_unavailable; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_settings.block_unavailable IS 'Si es true, bloquea en el calendario los horarios fuera de atención (schedules + excepciones).';


--
-- Name: COLUMN calendar_settings.inline_appointment_creation; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_settings.inline_appointment_creation IS 'Si es true, permite crear citas directamente en el calendario.';


--
-- Name: COLUMN calendar_settings.slot_duration; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_settings.slot_duration IS 'Duración del slot de tiempo en minutos.';


--
-- Name: COLUMN calendar_settings.mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_settings.mode IS 'Modo de visualización del calendario: invoke (multi-columna actual) o custom (una agenda a la vez).';


--
-- Name: COLUMN calendar_settings.inline_draft_live_preview; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_settings.inline_draft_live_preview IS 'Tarjeta inline de cita como panel lateral con previsualización en vivo de la cita en la grilla (y navegación/centrado al cambiar fecha u hora). Preferencia por usuario, puramente visual. Default false.';


--
-- Name: COLUMN calendar_settings.visible_hours_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_settings.visible_hours_mode IS 'Franja horaria visible en la agenda: full (todas las horas), custom (visible_hours_start..end) o clinic (horario laboral de la clínica del día). Preferencia por usuario, puramente visual. Default full.';


--
-- Name: COLUMN calendar_settings.visible_hours_start; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_settings.visible_hours_start IS 'Inicio del último rango personalizado de la franja visible. Se conserva aunque visible_hours_mode no sea custom.';


--
-- Name: COLUMN calendar_settings.visible_hours_end; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_settings.visible_hours_end IS 'Fin del último rango personalizado de la franja visible (24:00 = fin del día). Debe ser posterior a visible_hours_start.';


--
-- Name: calendar_settings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.calendar_settings ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.calendar_settings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: calendar_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.calendar_sources (
    name text NOT NULL,
    google_calendar_id text,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    color public.color_hex,
    id bigint NOT NULL,
    sede_id integer NOT NULL,
    external_id text
);


--
-- Name: calendar_sources_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.calendar_sources ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.calendar_sources_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: calendar_status_display; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.calendar_status_display (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id integer NOT NULL,
    calendar_id bigint,
    status character varying(20) NOT NULL,
    color character varying(7) NOT NULL,
    calendar_mode character varying(12) DEFAULT 'preference'::character varying NOT NULL,
    badge_style character varying(8) DEFAULT 'solid'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT calendar_status_display_badge_style_check CHECK (((badge_style)::text = ANY ((ARRAY['solid'::character varying, 'soft'::character varying, 'outline'::character varying])::text[]))),
    CONSTRAINT calendar_status_display_calendar_mode_check CHECK (((calendar_mode)::text = ANY ((ARRAY['always'::character varying, 'preference'::character varying, 'never'::character varying])::text[]))),
    CONSTRAINT calendar_status_display_color_check CHECK (((color)::text ~ '^#[0-9a-fA-F]{6}$'::text)),
    CONSTRAINT calendar_status_display_status_check CHECK (((status)::text = ANY ((ARRAY['scheduled'::character varying, 'confirmed'::character varying, 'arrived'::character varying, 'arrived_late'::character varying, 'in_progress'::character varying, 'completed'::character varying, 'attended_late'::character varying, 'no_show'::character varying, 'cancelled'::character varying, 'pending'::character varying])::text[])))
);


--
-- Name: TABLE calendar_status_display; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.calendar_status_display IS 'Matriz de color/modo-calendario/estilo-badge por estado de cita (Configuración → Colores de calendario). Fila por (clinic_id, calendar_id, status).';


--
-- Name: COLUMN calendar_status_display.calendar_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_status_display.calendar_id IS 'NULL = matriz general de la clínica. No-NULL = override de ese calendario (calendar_sources.id).';


--
-- Name: COLUMN calendar_status_display.color; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_status_display.color IS 'Hex #rrggbb.';


--
-- Name: COLUMN calendar_status_display.calendar_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_status_display.calendar_mode IS '''always'': pinta la card entera sin importar la preferencia del usuario ni el color de servicio/doctor/consultorio (salvo etiqueta manual). ''preference'': respeta el switch "colorear por estado". ''never'': nunca aporta color al calendario.';


--
-- Name: COLUMN calendar_status_display.badge_style; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.calendar_status_display.badge_style IS 'Cómo se pinta fuera del calendario (badges, chips, notificaciones): ''solid'' fondo+texto legible, ''soft'' fondo 15%+texto del color, ''outline'' borde del color.';


--
-- Name: calendar_users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.calendar_users (
    calendar_source_id bigint NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: cash_movements_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cash_movements_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    MAXVALUE 2147483647
    CACHE 1;


--
-- Name: cash_movements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cash_movements (
    id integer DEFAULT nextval('public.cash_movements_id_seq'::regclass) NOT NULL,
    cash_session_id integer NOT NULL,
    type character varying(20) NOT NULL,
    payment_method_id integer NOT NULL,
    amount numeric(12,2) NOT NULL,
    description character varying(500) NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    user_id uuid NOT NULL,
    payment_id integer,
    currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    is_sales boolean DEFAULT true NOT NULL,
    is_trx boolean DEFAULT true NOT NULL,
    source_type character varying(20) DEFAULT 'payment'::character varying,
    source_id integer,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT cash_movements_source_type_check CHECK (((source_type)::text = ANY ((ARRAY['payment'::character varying, 'miscellaneous'::character varying, 'adjustment'::character varying, 'opening'::character varying, 'closing'::character varying])::text[])))
);


--
-- Name: COLUMN cash_movements.source_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.cash_movements.source_type IS 'Tipo de origen: payment (desde payments), miscellaneous (desde miscellaneous_transactions), adjustment (ajustes manuales), opening/closing (apertura/cierre de caja)';


--
-- Name: COLUMN cash_movements.source_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.cash_movements.source_id IS 'ID del registro origen: payment_id o miscellaneous_transaction_id según source_type';


--
-- Name: cash_points_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cash_points_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    MAXVALUE 2147483647
    CACHE 1;


--
-- Name: cash_points; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cash_points (
    id integer DEFAULT nextval('public.cash_points_id_seq'::regclass) NOT NULL,
    name character varying(150) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    sede_id integer
);


--
-- Name: cash_session_attachments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cash_session_attachments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cash_session_attachments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cash_session_attachments_id_seq OWNED BY public.attachments.id;


--
-- Name: cash_session_currencies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cash_session_currencies (
    cash_session_id integer NOT NULL,
    currency character varying(3) NOT NULL,
    opening_amount numeric(12,2) DEFAULT 0 NOT NULL,
    declared_cash numeric(12,2) DEFAULT 0,
    calculated_cash numeric(12,2) DEFAULT 0,
    calculated_card numeric(12,2) DEFAULT 0,
    calculated_transfer numeric(12,2) DEFAULT 0,
    calculated_other numeric(12,2) DEFAULT 0,
    total_cash_payouts numeric(12,2) DEFAULT 0,
    cash_variance numeric(12,2) DEFAULT 0,
    date_rate numeric(12,5) DEFAULT 1 NOT NULL
);


--
-- Name: cash_sessions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cash_sessions_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    MAXVALUE 2147483647
    CACHE 1;


--
-- Name: cash_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cash_sessions (
    id integer DEFAULT nextval('public.cash_sessions_id_seq'::regclass) NOT NULL,
    user_id uuid NOT NULL,
    status character varying(20) DEFAULT 'OPEN'::character varying NOT NULL,
    opened_at timestamp without time zone DEFAULT now() NOT NULL,
    closed_at timestamp without time zone,
    closing_notes text,
    cash_point_id integer NOT NULL,
    opening_details json,
    closing_details json,
    bank_deposit_details json,
    created_by uuid,
    updated_by uuid
);


--
-- Name: catalogo_condiciones_dentales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_condiciones_dentales (
    id integer NOT NULL,
    nombre character varying(100) NOT NULL,
    codigo_visual character varying(20) NOT NULL,
    color_hex character varying(10)
);


--
-- Name: TABLE catalogo_condiciones_dentales; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.catalogo_condiciones_dentales IS 'Hallazgos posibles en un odontograma.';


--
-- Name: catalogo_condiciones_dentales_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.catalogo_condiciones_dentales_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: catalogo_condiciones_dentales_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.catalogo_condiciones_dentales_id_seq OWNED BY public.catalogo_condiciones_dentales.id;


--
-- Name: catalogo_medicamentos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_medicamentos (
    id integer NOT NULL,
    nombre_generico character varying(255) NOT NULL,
    nombre_comercial character varying(255)
);


--
-- Name: TABLE catalogo_medicamentos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.catalogo_medicamentos IS 'Catálogo de medicamentos para autocompletado.';


--
-- Name: catalogo_medicamentos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.catalogo_medicamentos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: catalogo_medicamentos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.catalogo_medicamentos_id_seq OWNED BY public.catalogo_medicamentos.id;


--
-- Name: catalogo_padecimientos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_padecimientos (
    id integer NOT NULL,
    nombre character varying(255) NOT NULL,
    categoria character varying(100),
    nivel_alerta integer DEFAULT 1 NOT NULL
);


--
-- Name: TABLE catalogo_padecimientos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.catalogo_padecimientos IS 'Lista estandarizada de enfermedades y condiciones médicas.';


--
-- Name: COLUMN catalogo_padecimientos.nivel_alerta; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.catalogo_padecimientos.nivel_alerta IS 'Clasifica la criticidad del padecimiento para las alertas visuales.';


--
-- Name: catalogo_padecimientos_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.catalogo_padecimientos_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: catalogo_padecimientos_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.catalogo_padecimientos_id_seq OWNED BY public.catalogo_padecimientos.id;


--
-- Name: catalogo_superficies_dentales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalogo_superficies_dentales (
    id integer NOT NULL,
    nombre character varying(50) NOT NULL,
    codigo character varying(50) NOT NULL
);


--
-- Name: TABLE catalogo_superficies_dentales; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.catalogo_superficies_dentales IS 'Superficies de un diente.';


--
-- Name: catalogo_superficies_dentales_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.catalogo_superficies_dentales_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: catalogo_superficies_dentales_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.catalogo_superficies_dentales_id_seq OWNED BY public.catalogo_superficies_dentales.id;


--
-- Name: chat_registered; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chat_registered (
    id integer NOT NULL,
    usuario_id text NOT NULL,
    mensaje text NOT NULL,
    "timestamp" timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    procesado boolean DEFAULT false
);


--
-- Name: chat_registered_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.chat_registered_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: chat_registered_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.chat_registered_id_seq OWNED BY public.chat_registered.id;


--
-- Name: clinic; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    address text,
    phone character varying(50),
    email character varying(255),
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    logo_filename character varying(255),
    logo_mimetype character varying(100),
    drive_file_id character varying(255),
    web_view_link text,
    thumbnail_link text,
    rut character varying(20),
    razon_social character varying(200),
    domicilio_fiscal text,
    bps_empresa_nro character varying(20),
    bps_grupo character varying(20),
    bps_subgrupo character varying(20),
    bse_nro character varying(30),
    mtss_planilla_nro character varying(30),
    banco_empresa character varying(80),
    cuenta_empresa character varying(30),
    patient_portal_enabled boolean DEFAULT false NOT NULL,
    welcome_video_url text,
    welcome_message text,
    patient_portal_online_booking boolean DEFAULT true NOT NULL,
    patient_portal_appointments_only boolean DEFAULT false NOT NULL,
    secondary_currency character varying(3),
    patient_portal_service_selection boolean DEFAULT false NOT NULL,
    patient_portal_default_service_id integer,
    patient_portal_show_pricing boolean DEFAULT false NOT NULL,
    patient_portal_booking_window_unit character varying(10) DEFAULT 'days'::character varying NOT NULL,
    patient_portal_booking_window_value integer DEFAULT 30 NOT NULL,
    patient_portal_deposit_notice_enabled boolean DEFAULT false NOT NULL,
    patient_portal_deposit_hours integer DEFAULT 2 NOT NULL,
    CONSTRAINT clinic_patient_portal_booking_window_check CHECK (((((patient_portal_booking_window_unit)::text = 'days'::text) AND ((patient_portal_booking_window_value >= 1) AND (patient_portal_booking_window_value <= 365))) OR (((patient_portal_booking_window_unit)::text = 'months'::text) AND ((patient_portal_booking_window_value >= 1) AND (patient_portal_booking_window_value <= 12))))),
    CONSTRAINT clinic_patient_portal_deposit_hours_check CHECK (((patient_portal_deposit_hours >= 1) AND (patient_portal_deposit_hours <= 72))),
    CONSTRAINT clinic_secondary_currency_check CHECK (((secondary_currency IS NULL) OR ((secondary_currency)::text ~ '^[A-Z]{3}$'::text)))
);


--
-- Name: COLUMN clinic.currency; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.currency IS 'Moneda de trabajo principal (ISO 4217, 3 letras). Es la que usa toda la UI por defecto.';


--
-- Name: COLUMN clinic.razon_social; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.razon_social IS 'Denominación legal de la empresa (reportes nómina)';


--
-- Name: COLUMN clinic.bps_empresa_nro; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.bps_empresa_nro IS 'Nº de empresa/contribuyente BPS';


--
-- Name: COLUMN clinic.bps_grupo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.bps_grupo IS 'Grupo de aportación BPS';


--
-- Name: COLUMN clinic.bps_subgrupo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.bps_subgrupo IS 'Subgrupo de aportación BPS';


--
-- Name: COLUMN clinic.bse_nro; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.bse_nro IS 'Nº de póliza BSE (accidentes de trabajo)';


--
-- Name: COLUMN clinic.mtss_planilla_nro; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.mtss_planilla_nro IS 'Nº de planilla de trabajo MTSS';


--
-- Name: COLUMN clinic.cuenta_empresa; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.cuenta_empresa IS 'Cuenta a debitar para el pago de sueldos';


--
-- Name: COLUMN clinic.patient_portal_enabled; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_enabled IS 'Habilita el portal de auto-servicio de pacientes (/patient-login y /my-profile). Por defecto FALSE: cada clínica lo activa explícitamente.';


--
-- Name: COLUMN clinic.welcome_video_url; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.welcome_video_url IS 'URL del video de bienvenida de la landing pública. NULL ⇒ se usa el video genérico de Invoke IA.';


--
-- Name: COLUMN clinic.welcome_message; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.welcome_message IS 'Texto de bienvenida del hero de la landing. NULL ⇒ copy por defecto del sistema.';


--
-- Name: COLUMN clinic.patient_portal_online_booking; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_online_booking IS 'Permite que los pacientes reserven citas desde el portal. FALSE ⇒ sólo consultan.';


--
-- Name: COLUMN clinic.patient_portal_appointments_only; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_appointments_only IS 'El portal es exclusivamente para reservar: se pide el identificador y se pasa a la agenda, sin OTP ni perfil.';


--
-- Name: COLUMN clinic.secondary_currency; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.secondary_currency IS 'Segunda moneda opcional (ISO 4217, 3 letras) en la que la clínica también opera. NULL ⇒ moneda única: el frontend oculta el selector de moneda, el tipo de cambio y las vistas de doble moneda.';


--
-- Name: COLUMN clinic.patient_portal_service_selection; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_service_selection IS 'TRUE ⇒ el paciente elige servicios en un paso previo a la fecha y hora. FALSE (default) ⇒ toda reserva usa patient_portal_default_service_id.';


--
-- Name: COLUMN clinic.patient_portal_default_service_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_default_service_id IS 'Servicio con el que se crea la reserva cuando el paciente no elige ninguno. Permite que todas las citas del portal entren como, por ejemplo, Consulta general.';


--
-- Name: COLUMN clinic.patient_portal_show_pricing; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_show_pricing IS 'TRUE ⇒ el portal muestra el precio de cada servicio y los totales de tiempo y dinero. Sólo presentación: la duración dimensiona el hueco de la agenda en cualquier caso.';


--
-- Name: COLUMN clinic.patient_portal_booking_window_unit; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_booking_window_unit IS 'Unidad de la ventana de reserva del portal: days (desde hoy) o months (meses calendario, el actual cuenta como 1).';


--
-- Name: COLUMN clinic.patient_portal_booking_window_value; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_booking_window_value IS 'Tamaño de la ventana: 1-365 días o 1-12 meses. months + 1 ⇒ sólo el mes en curso.';


--
-- Name: COLUMN clinic.patient_portal_deposit_notice_enabled; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_deposit_notice_enabled IS 'Muestra el aviso de seña (plantilla PORTAL_DEPOSIT_NOTICE) al reservar desde el portal y lo agrega al email de la reserva.';


--
-- Name: COLUMN clinic.patient_portal_deposit_hours; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic.patient_portal_deposit_hours IS 'Horas para abonar la seña desde la reserva (1-72). Sólo informativo: no cancela citas.';


--
-- Name: clinic_exceptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_exceptions (
    id integer NOT NULL,
    date date NOT NULL,
    is_open boolean DEFAULT false NOT NULL,
    start_time time without time zone,
    end_time time without time zone,
    notes text,
    sede_id integer,
    recurrence text DEFAULT 'once'::text NOT NULL,
    day_of_week smallint,
    day_of_month smallint,
    biweekly_reference_date date,
    end_date date,
    dates date[],
    days_of_week smallint[],
    days_of_month smallint[],
    sede_ids integer[],
    CONSTRAINT chk_exception_recurrence_logic CHECK ((((recurrence = 'once'::text) AND (COALESCE(cardinality(dates), 0) >= 1) AND (days_of_week IS NULL) AND (days_of_month IS NULL) AND (biweekly_reference_date IS NULL) AND (end_date IS NULL)) OR ((recurrence = 'weekly'::text) AND (COALESCE(cardinality(days_of_week), 0) >= 1) AND (dates IS NULL) AND (days_of_month IS NULL) AND (biweekly_reference_date IS NULL)) OR ((recurrence = 'biweekly'::text) AND (COALESCE(cardinality(days_of_week), 0) >= 1) AND (dates IS NULL) AND (days_of_month IS NULL) AND (biweekly_reference_date IS NOT NULL)) OR ((recurrence = 'monthly'::text) AND (COALESCE(cardinality(days_of_month), 0) >= 1) AND (dates IS NULL) AND (days_of_week IS NULL) AND (biweekly_reference_date IS NULL)))),
    CONSTRAINT clinic_exceptions_biweekly_reference_date_check CHECK (((biweekly_reference_date IS NULL) OR (EXTRACT(isodow FROM biweekly_reference_date) = (1)::numeric))),
    CONSTRAINT clinic_exceptions_day_of_month_check CHECK (((day_of_month IS NULL) OR ((day_of_month >= 1) AND (day_of_month <= 31)))),
    CONSTRAINT clinic_exceptions_day_of_week_check CHECK (((day_of_week IS NULL) OR ((day_of_week >= 1) AND (day_of_week <= 7)))),
    CONSTRAINT clinic_exceptions_days_of_month_check CHECK (((days_of_month IS NULL) OR (days_of_month <@ '{1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31}'::smallint[]))),
    CONSTRAINT clinic_exceptions_days_of_week_check CHECK (((days_of_week IS NULL) OR (days_of_week <@ '{1,2,3,4,5,6,7}'::smallint[]))),
    CONSTRAINT clinic_exceptions_recurrence_check CHECK ((recurrence = ANY (ARRAY['once'::text, 'weekly'::text, 'biweekly'::text, 'monthly'::text]))),
    CONSTRAINT clinic_exceptions_sede_ids_check CHECK (((sede_ids IS NULL) OR (cardinality(sede_ids) >= 1)))
);


--
-- Name: COLUMN clinic_exceptions.sede_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_exceptions.sede_id IS 'Sede a la que aplica la excepción. NULL = aplica a todas las sedes (comportamiento histórico).';


--
-- Name: COLUMN clinic_exceptions.dates; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_exceptions.dates IS 'Fechas a las que aplica una excepción recurrence=''once''. `date` = la primera.';


--
-- Name: COLUMN clinic_exceptions.days_of_week; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_exceptions.days_of_week IS 'Días ISO (1=lunes..7=domingo) para recurrence=''weekly''|''biweekly''.';


--
-- Name: COLUMN clinic_exceptions.days_of_month; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_exceptions.days_of_month IS 'Días del mes (1-31) para recurrence=''monthly''. Un día que el mes no tiene no aplica.';


--
-- Name: COLUMN clinic_exceptions.sede_ids; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_exceptions.sede_ids IS 'Sedes a las que aplica la excepción. NULL con sede_id NULL = todas las sedes.';


--
-- Name: clinic_exceptions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.clinic_exceptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: clinic_exceptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.clinic_exceptions_id_seq OWNED BY public.clinic_exceptions.id;


--
-- Name: clinic_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.clinic_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: clinic_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.clinic_id_seq OWNED BY public.clinic.id;


--
-- Name: clinic_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_preferences (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id integer NOT NULL,
    discounts_enabled boolean DEFAULT false NOT NULL,
    discount_scope character varying(10) DEFAULT 'line'::character varying NOT NULL,
    default_discount_pct numeric(5,2) DEFAULT 0 NOT NULL,
    max_discount_pct numeric(5,2) DEFAULT 100 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    identity_document_required boolean DEFAULT false NOT NULL,
    custom_theme jsonb,
    allow_duplicate_phone boolean DEFAULT false NOT NULL,
    identity_document_warn_statuses text[] DEFAULT '{}'::text[] NOT NULL,
    CONSTRAINT clinic_preferences_custom_theme_check CHECK (((custom_theme IS NULL) OR ((jsonb_typeof(custom_theme) = 'object'::text) AND (custom_theme ?& ARRAY['primary'::text, 'secondary'::text, 'background'::text, 'surface'::text, 'text'::text, 'nav'::text])))),
    CONSTRAINT clinic_preferences_default_discount_pct_check CHECK (((default_discount_pct >= (0)::numeric) AND (default_discount_pct <= (100)::numeric))),
    CONSTRAINT clinic_preferences_discount_scope_check CHECK (((discount_scope)::text = ANY ((ARRAY['line'::character varying, 'total'::character varying])::text[]))),
    CONSTRAINT clinic_preferences_identity_document_warn_statuses_check CHECK ((identity_document_warn_statuses <@ ARRAY['pending'::text, 'scheduled'::text, 'confirmed'::text, 'arrived'::text, 'arrived_late'::text, 'in_progress'::text, 'completed'::text, 'attended_late'::text, 'no_show'::text])),
    CONSTRAINT clinic_preferences_max_discount_pct_check CHECK (((max_discount_pct >= (0)::numeric) AND (max_discount_pct <= (100)::numeric)))
);


--
-- Name: TABLE clinic_preferences; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.clinic_preferences IS 'Ajustes de producto por clínica (Configuración → Preferencias de Clínica). Una fila por clínica.';


--
-- Name: COLUMN clinic_preferences.discounts_enabled; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_preferences.discounts_enabled IS 'Habilita los descuentos manuales en presupuestos y facturas. FALSE ⇒ las pantallas de venta no muestran ningún campo de descuento.';


--
-- Name: COLUMN clinic_preferences.discount_scope; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_preferences.discount_scope IS 'Dónde se aplica el descuento: ''line'' por servicio, ''total'' sobre el documento. Excluyente.';


--
-- Name: COLUMN clinic_preferences.default_discount_pct; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_preferences.default_discount_pct IS 'Porcentaje precargado en el campo de descuento. 0 ⇒ el campo arranca vacío.';


--
-- Name: COLUMN clinic_preferences.max_discount_pct; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_preferences.max_discount_pct IS 'Tope de descuento que el formulario deja guardar, en porcentaje sobre la base. 100 ⇒ sin tope.';


--
-- Name: COLUMN clinic_preferences.identity_document_required; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_preferences.identity_document_required IS 'Si TRUE, el formulario de pacientes exige un documento de identidad no vacío. FALSE (default) ⇒ puede quedar vacío, como hoy.';


--
-- Name: COLUMN clinic_preferences.custom_theme; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_preferences.custom_theme IS 'Tema personalizado de la clínica: {primary, secondary, background, surface, text, nav} en hex #rrggbb. NULL ⇒ sin tema propio (el menú de temas no ofrece "Personalizado").';


--
-- Name: COLUMN clinic_preferences.allow_duplicate_phone; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_preferences.allow_duplicate_phone IS 'Si TRUE, un paciente puede compartir teléfono con otro: el alta solo advierte de quién lo tiene y pide confirmación. FALSE (default) ⇒ bloquea el duplicado, como hasta ahora. El correo sigue siendo único. La validación vive en n8n (/users/upsert).';


--
-- Name: COLUMN clinic_preferences.identity_document_warn_statuses; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinic_preferences.identity_document_warn_statuses IS 'Estados de cita que exigen que el paciente tenga documento de identidad: /appointments/update_status rechaza el cambio (409 identity_document_missing) si no lo tiene. Vacío ⇒ sin restricción. No admite cancelled.';


--
-- Name: clinic_schedules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinic_schedules (
    id integer NOT NULL,
    day_of_week integer NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    sede_id integer NOT NULL,
    CONSTRAINT clinic_schedules_day_of_week_check CHECK (((day_of_week >= 0) AND (day_of_week <= 6)))
);


--
-- Name: clinic_schedules_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.clinic_schedules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: clinic_schedules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.clinic_schedules_id_seq OWNED BY public.clinic_schedules.id;


--
-- Name: clinics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.clinics (
    id integer NOT NULL,
    name text NOT NULL,
    location text,
    address text,
    contact_email text,
    phone_number text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_active boolean DEFAULT true,
    patient_portal_enabled boolean DEFAULT false NOT NULL,
    welcome_video_url text,
    welcome_message text
);


--
-- Name: COLUMN clinics.patient_portal_enabled; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinics.patient_portal_enabled IS 'Habilita el portal de auto-servicio de pacientes (/patient-login y /my-profile). Por defecto FALSE: cada clínica lo activa explícitamente.';


--
-- Name: COLUMN clinics.welcome_video_url; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinics.welcome_video_url IS 'URL del video de bienvenida de la landing pública. NULL ⇒ se usa el video genérico de Invoke IA.';


--
-- Name: COLUMN clinics.welcome_message; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.clinics.welcome_message IS 'Texto de bienvenida del hero de la landing. NULL ⇒ copy por defecto del sistema.';


--
-- Name: clinics_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.clinics_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: clinics_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.clinics_id_seq OWNED BY public.clinics.id;


--
-- Name: communication_channels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.communication_channels (
    id integer NOT NULL,
    name text NOT NULL,
    description text,
    channel_type text,
    configuration jsonb,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT communication_channels_channel_type_check CHECK ((channel_type = ANY (ARRAY['messaging'::text, 'voice'::text, 'video'::text, 'email'::text])))
);


--
-- Name: communication_channels_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.communication_channels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: communication_channels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.communication_channels_id_seq OWNED BY public.communication_channels.id;


--
-- Name: communication_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.communication_templates (
    id integer NOT NULL,
    code character varying(50) NOT NULL,
    name character varying(200) NOT NULL,
    type character varying(20) NOT NULL,
    category_id integer,
    subject character varying(500),
    body_html text,
    body_text text,
    variables_schema jsonb,
    default_sender character varying(200),
    attachments_config jsonb,
    is_active boolean DEFAULT true,
    version integer DEFAULT 1,
    created_by uuid NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    meta_template_name character varying,
    meta_language character varying,
    meta_category character varying,
    meta_status character varying DEFAULT 'PENDING'::character varying,
    provider_language character varying(10),
    entity_type character varying(30),
    CONSTRAINT communication_templates_type_check CHECK (((type)::text = ANY ((ARRAY['EMAIL'::character varying, 'SMS'::character varying, 'DOCUMENT'::character varying, 'WHATSAPP'::character varying])::text[])))
);


--
-- Name: TABLE communication_templates; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.communication_templates IS 'Plantillas para emails, SMS y documentos con variables dinámicas';


--
-- Name: COLUMN communication_templates.variables_schema; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.communication_templates.variables_schema IS 'JSON Schema de variables disponibles para la plantilla';


--
-- Name: COLUMN communication_templates.attachments_config; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.communication_templates.attachments_config IS 'Configuración de archivos adjuntos automáticos';


--
-- Name: communication_templates_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.communication_templates_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: communication_templates_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.communication_templates_id_seq OWNED BY public.communication_templates.id;


--
-- Name: conversation_audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversation_audit_logs (
    id integer NOT NULL,
    conversation_id uuid,
    user_id uuid,
    action text NOT NULL,
    "timestamp" timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    ip_address inet,
    details jsonb
);


--
-- Name: conversation_audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.conversation_audit_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: conversation_audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.conversation_audit_logs_id_seq OWNED BY public.conversation_audit_logs.id;


--
-- Name: conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    channel_id integer,
    subject text,
    status text DEFAULT 'active'::text,
    started_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    ended_at timestamp without time zone,
    metadata jsonb,
    CONSTRAINT conversations_status_check CHECK ((status = ANY (ARRAY['active'::text, 'ended'::text, 'archived'::text])))
);


--
-- Name: datos_periodontograma; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.datos_periodontograma (
    id bigint NOT NULL,
    periodontograma_id bigint NOT NULL,
    numero_diente integer NOT NULL,
    profundidad_sondaje_dv integer,
    prof_sondaje_v integer,
    prof_sondaje_mv integer,
    prof_sondaje_dl integer,
    prof_sondaje_l integer,
    prof_sondaje_ml integer,
    nivel_insercion_dv integer,
    nivel_insercion_v integer,
    nivel_insercion_mv integer,
    nivel_insercion_dl integer,
    nivel_insercion_l integer,
    nivel_insercion_ml integer,
    sangrado_sondaje boolean,
    supuracion boolean,
    movilidad integer,
    afectacion_furca integer,
    CONSTRAINT datos_periodontograma_afectacion_furca_check CHECK (((afectacion_furca >= 0) AND (afectacion_furca <= 3))),
    CONSTRAINT datos_periodontograma_movilidad_check CHECK (((movilidad >= 0) AND (movilidad <= 3))),
    CONSTRAINT datos_periodontograma_numero_diente_check CHECK (((numero_diente >= 11) AND (numero_diente <= 85)))
);


--
-- Name: TABLE datos_periodontograma; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.datos_periodontograma IS 'Mediciones periodontales detalladas para cada diente.';


--
-- Name: datos_periodontograma_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.datos_periodontograma_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: datos_periodontograma_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.datos_periodontograma_id_seq OWNED BY public.datos_periodontograma.id;


--
-- Name: db_migrations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.db_migrations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: demo_seed_rows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.demo_seed_rows (
    seed text NOT NULL,
    table_name text NOT NULL,
    row_key text NOT NULL,
    old_value jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE demo_seed_rows; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.demo_seed_rows IS 'Filas creadas o modificadas por scripts de demo (database/demo/). Solo DEV/local; las usan las funciones de limpieza.';


--
-- Name: doc_print_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.doc_print_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    template_type character varying(20) NOT NULL,
    template_html text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT doc_print_templates_template_type_check CHECK (((template_type)::text = ANY ((ARRAY['quote'::character varying, 'invoice'::character varying, 'payment'::character varying, 'credit_note'::character varying, 'prepayment'::character varying, 'financial_summary'::character varying, 'ledger'::character varying, 'caja_apertura'::character varying, 'caja_cierre'::character varying, 'caja_sesion'::character varying])::text[])))
);


--
-- Name: error_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.error_logs (
    id integer NOT NULL,
    error_id uuid DEFAULT gen_random_uuid(),
    severity text DEFAULT 'medium'::text,
    channel text,
    user_id uuid,
    error_message text NOT NULL,
    stack_trace text,
    context jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT error_logs_severity_check CHECK ((severity = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text])))
);


--
-- Name: error_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.error_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: error_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.error_logs_id_seq OWNED BY public.error_logs.id;


--
-- Name: external_api_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.external_api_log (
    id bigint NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    execution_id text,
    endpoint text NOT NULL,
    client text,
    ip text,
    user_agent text,
    request_params jsonb,
    status_code integer NOT NULL,
    is_error boolean DEFAULT false NOT NULL,
    error_code text,
    error_message text,
    response_body text,
    response_chars integer,
    response_truncated boolean DEFAULT false NOT NULL,
    response_items integer,
    duration_ms integer
);


--
-- Name: TABLE external_api_log; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.external_api_log IS 'Una fila por petición a los flujos *_external de n8n. response_body puede tener datos de pacientes.';


--
-- Name: external_api_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.external_api_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: external_api_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.external_api_log_id_seq OWNED BY public.external_api_log.id;


--
-- Name: fotos_odontograma_sesion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fotos_odontograma_sesion (
    id bigint NOT NULL,
    sesion_id bigint NOT NULL,
    numero_diente_asociado integer,
    ruta_archivo character varying(512) NOT NULL,
    tipo_archivo character varying(50),
    fecha_subida timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT fotos_odontograma_sesion_numero_diente_asociado_check CHECK (((numero_diente_asociado >= 11) AND (numero_diente_asociado <= 85)))
);


--
-- Name: TABLE fotos_odontograma_sesion; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.fotos_odontograma_sesion IS 'Almacena referencias a archivos (radiografías, fotos) de una sesión.';


--
-- Name: fotos_odontograma_sesion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.fotos_odontograma_sesion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: fotos_odontograma_sesion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.fotos_odontograma_sesion_id_seq OWNED BY public.fotos_odontograma_sesion.id;


--
-- Name: global_notification_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.global_notification_settings (
    channel_slug character varying(50) NOT NULL,
    category_slug character varying(50) NOT NULL,
    is_enabled boolean DEFAULT true
);


--
-- Name: group_patients; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_patients (
    group_id uuid NOT NULL,
    patient_id uuid NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    external_id text
);


--
-- Name: TABLE group_patients; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.group_patients IS 'Asociación muchos-a-muchos entre grupos (groups) y pacientes (users).';


--
-- Name: COLUMN group_patients.external_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.group_patients.external_id IS 'Identificador externo de la asociación grupo-paciente para integraciones.';


--
-- Name: group_provider; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_provider (
    group_id uuid NOT NULL,
    provider_id uuid NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    external_id text
);


--
-- Name: TABLE group_provider; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.group_provider IS 'Asociación muchos-a-muchos entre grupos de proveedores (groups_prov) y proveedores (users).';


--
-- Name: COLUMN group_provider.external_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.group_provider.external_id IS 'Identificador externo de la asociación grupo-proveedor para integraciones.';


--
-- Name: group_services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_services (
    group_id uuid NOT NULL,
    service_id integer NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    external_id text
);


--
-- Name: groups; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.groups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_active boolean DEFAULT true NOT NULL,
    is_doctor boolean DEFAULT false NOT NULL,
    user_id uuid,
    external_id text
);


--
-- Name: COLUMN groups.is_doctor; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.groups.is_doctor IS 'Indica si el grupo representa a un doctor.';


--
-- Name: COLUMN groups.user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.groups.user_id IS 'user_id del doctor asociado al grupo (cuando is_doctor = true).';


--
-- Name: COLUMN groups.external_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.groups.external_id IS 'Identificador externo del grupo para integraciones.';


--
-- Name: groups_prov; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.groups_prov (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_active boolean DEFAULT true NOT NULL,
    external_id text,
    is_lab_category boolean DEFAULT false NOT NULL
);


--
-- Name: TABLE groups_prov; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.groups_prov IS 'Catálogo de grupos de proveedores.';


--
-- Name: COLUMN groups_prov.external_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.groups_prov.external_id IS 'Identificador externo del grupo para integraciones.';


--
-- Name: COLUMN groups_prov.is_lab_category; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.groups_prov.is_lab_category IS 'El grupo es una categoría de laboratorio: sus proveedores aparecen en el selector de laboratorio de las órdenes de laboratorio.';


--
-- Name: habitos_paciente; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.habitos_paciente (
    id bigint NOT NULL,
    paciente_id uuid NOT NULL,
    tabaquismo character varying(255),
    alcohol character varying(255),
    bruxismo character varying(255),
    fecha_actualizacion timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    created_by uuid,
    updated_by uuid
);


--
-- Name: TABLE habitos_paciente; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.habitos_paciente IS 'Hábitos del paciente relevantes para el tratamiento dental.';


--
-- Name: COLUMN habitos_paciente.tabaquismo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.habitos_paciente.tabaquismo IS 'Información sobre el hábito de fumar del paciente.';


--
-- Name: COLUMN habitos_paciente.alcohol; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.habitos_paciente.alcohol IS 'Información sobre el consumo de alcohol del paciente.';


--
-- Name: COLUMN habitos_paciente.bruxismo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.habitos_paciente.bruxismo IS 'Información sobre el bruxismo (rechinar dientes) del paciente.';


--
-- Name: habitos_paciente_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.habitos_paciente_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: habitos_paciente_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.habitos_paciente_id_seq OWNED BY public.habitos_paciente.id;


--
-- Name: hallazgos_odontograma; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hallazgos_odontograma (
    id bigint NOT NULL,
    odontograma_id bigint NOT NULL,
    numero_diente integer NOT NULL,
    condicion_id integer NOT NULL,
    superficie_id integer,
    comentarios text,
    CONSTRAINT hallazgos_odontograma_numero_diente_check CHECK (((numero_diente >= 11) AND (numero_diente <= 85)))
);


--
-- Name: TABLE hallazgos_odontograma; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.hallazgos_odontograma IS 'Cada condición específica encontrada en un diente para un odontograma.';


--
-- Name: hallazgos_odontograma_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.hallazgos_odontograma_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: hallazgos_odontograma_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.hallazgos_odontograma_id_seq OWNED BY public.hallazgos_odontograma.id;


--
-- Name: help_catalog_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.help_catalog_items (
    id text NOT NULL,
    kind text NOT NULL,
    screen_id text,
    route text,
    title text NOT NULL,
    body text DEFAULT ''::text NOT NULL,
    search_text text DEFAULT ''::text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    permissions text[] DEFAULT '{}'::text[] NOT NULL,
    status text DEFAULT 'auto'::text NOT NULL,
    catalog_version text NOT NULL,
    search tsvector GENERATED ALWAYS AS (to_tsvector('spanish'::regconfig, search_text)) STORED,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT help_catalog_items_kind_check CHECK ((kind = ANY (ARRAY['screen'::text, 'element'::text, 'use_case'::text, 'journey'::text, 'permission'::text, 'table'::text]))),
    CONSTRAINT help_catalog_items_status_check CHECK ((status = ANY (ARRAY['auto'::text, 'draft'::text, 'validated'::text, 'stale'::text])))
);


--
-- Name: TABLE help_catalog_items; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.help_catalog_items IS 'Mapa del producto (pantallas, elementos con help id, guías, pasos de onboarding, permisos). Lo publica POST /help/catalog/sync; no editar a mano: la fuente es knowledge/ en el repo del frontend.';


--
-- Name: COLUMN help_catalog_items.id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.help_catalog_items.id IS '<kind>:<id estable>, p. ej. screen:config.sedes, element:config.sedes.field.name, use_case:onboarding.sede.';


--
-- Name: COLUMN help_catalog_items.search_text; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.help_catalog_items.search_text IS 'title + body en minúsculas y sin tildes (lo arma el workflow de sync). Base del tsvector.';


--
-- Name: COLUMN help_catalog_items.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.help_catalog_items.status IS 'auto = extraído del código; draft = redactado; validated = revisado por soporte/QA; stale = ya no está en el catálogo publicado.';


--
-- Name: help_catalog_syncs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.help_catalog_syncs (
    id bigint NOT NULL,
    catalog_version text NOT NULL,
    items_count integer NOT NULL,
    stale_count integer DEFAULT 0 NOT NULL,
    synced_by uuid,
    synced_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE help_catalog_syncs; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.help_catalog_syncs IS 'Cada publicación del catálogo. La última fila es la versión vigente (GET /help/catalog/version).';


--
-- Name: help_catalog_syncs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.help_catalog_syncs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: help_catalog_syncs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.help_catalog_syncs_id_seq OWNED BY public.help_catalog_syncs.id;


--
-- Name: help_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.help_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    channel text DEFAULT 'app'::text NOT NULL,
    question text NOT NULL,
    answer text,
    route text,
    screen_id text,
    use_case_id text,
    matched_items text[] DEFAULT '{}'::text[] NOT NULL,
    confidence numeric(4,3),
    escalated boolean DEFAULT false NOT NULL,
    rating smallint,
    feedback text,
    resolution_status text DEFAULT 'answered'::text NOT NULL,
    catalog_version text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT help_questions_channel_check CHECK ((channel = ANY (ARRAY['app'::text, 'whatsapp'::text, 'web'::text]))),
    CONSTRAINT help_questions_rating_check CHECK (((rating IS NULL) OR (rating = ANY (ARRAY['-1'::integer, 1])))),
    CONSTRAINT help_questions_resolution_check CHECK ((resolution_status = ANY (ARRAY['answered'::text, 'open'::text, 'resolved'::text, 'ignored'::text])))
);


--
-- Name: TABLE help_questions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.help_questions IS 'Preguntas al asistente (app y, en Fase 4, WhatsApp). resolution_status=open = sin buena respuesta (baja confianza, escalada o 👎): cola para completar el catálogo.';


--
-- Name: help_support_tickets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.help_support_tickets (
    id bigint NOT NULL,
    question_id uuid,
    user_id uuid,
    channel text DEFAULT 'app'::text NOT NULL,
    subject text NOT NULL,
    route text,
    screen_id text,
    context jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    priority text DEFAULT 'normal'::text NOT NULL,
    assigned_to uuid,
    resolution text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT help_support_tickets_channel_check CHECK ((channel = ANY (ARRAY['app'::text, 'whatsapp'::text, 'web'::text]))),
    CONSTRAINT help_support_tickets_priority_check CHECK ((priority = ANY (ARRAY['low'::text, 'normal'::text, 'high'::text, 'critical'::text]))),
    CONSTRAINT help_support_tickets_status_check CHECK ((status = ANY (ARRAY['open'::text, 'in_progress'::text, 'resolved'::text, 'closed'::text])))
);


--
-- Name: TABLE help_support_tickets; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.help_support_tickets IS 'Consultas que el asistente no pudo resolver (baja confianza, error del sistema o pedido de hablar con una persona), con la pantalla y el contexto. Fines de semana sólo se atienden las critical.';


--
-- Name: help_support_tickets_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.help_support_tickets_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: help_support_tickets_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.help_support_tickets_id_seq OWNED BY public.help_support_tickets.id;


--
-- Name: help_video_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.help_video_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    use_case_id text NOT NULL,
    locale text DEFAULT 'es'::text NOT NULL,
    requested_by uuid,
    question_id uuid,
    status text DEFAULT 'pending'::text NOT NULL,
    error text,
    video_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT help_video_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'done'::text, 'failed'::text])))
);


--
-- Name: TABLE help_video_requests; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.help_video_requests IS 'Pedidos de video de un caso de uso. Los toma el worker (pnpm videos:worker): graba el test E2E en el tenant demo, lo narra y lo publica en help_videos.';


--
-- Name: help_videos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.help_videos (
    id text NOT NULL,
    use_case_id text NOT NULL,
    title text NOT NULL,
    url text NOT NULL,
    locale text DEFAULT 'es'::text NOT NULL,
    duration_seconds integer,
    status text DEFAULT 'ready'::text NOT NULL,
    catalog_version text,
    recorded_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT help_videos_status_check CHECK ((status = ANY (ARRAY['ready'::text, 'stale'::text, 'generating'::text])))
);


--
-- Name: TABLE help_videos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.help_videos IS 'Video demo narrado de cada caso de uso, generado desde su test E2E en el tenant demo. stale = el test falló tras un cambio de pantalla y hay que regenerarlo.';


--
-- Name: historial_medicamentos_paciente; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.historial_medicamentos_paciente (
    id bigint NOT NULL,
    paciente_id uuid NOT NULL,
    medicamento_id integer,
    medicamento_texto character varying(255),
    dosis character varying(100),
    frecuencia character varying(100),
    fecha_inicio date NOT NULL,
    fecha_fin date,
    motivo text,
    prescription_item_id bigint,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT chk_medicamento_definido CHECK (((medicamento_id IS NOT NULL) OR (medicamento_texto IS NOT NULL)))
);


--
-- Name: TABLE historial_medicamentos_paciente; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.historial_medicamentos_paciente IS 'Medicamentos que el paciente está tomando o ha tomado.';


--
-- Name: COLUMN historial_medicamentos_paciente.fecha_fin; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.historial_medicamentos_paciente.fecha_fin IS 'Si es NULO, el medicamento se considera activo.';


--
-- Name: COLUMN historial_medicamentos_paciente.prescription_item_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.historial_medicamentos_paciente.prescription_item_id IS 'Línea de receta que generó esta fila. NULL ⇒ cargada manualmente en la anamnesis.';


--
-- Name: historial_medicamentos_paciente_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.historial_medicamentos_paciente_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: historial_medicamentos_paciente_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.historial_medicamentos_paciente_id_seq OWNED BY public.historial_medicamentos_paciente.id;


--
-- Name: hook_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hook_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code character varying(80) NOT NULL,
    name text NOT NULL,
    description text,
    module character varying(40) DEFAULT 'core'::character varying NOT NULL,
    timing character varying(10) NOT NULL,
    payload_schema jsonb DEFAULT '{}'::jsonb NOT NULL,
    payload_version integer DEFAULT 1 NOT NULL,
    is_system boolean DEFAULT true NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT hook_events_code_format_check CHECK (((code)::text ~ '^[a-z][a-z0-9_]*\.(before|after)_[a-z0-9_]+$'::text)),
    CONSTRAINT hook_events_timing_check CHECK (((timing)::text = ANY ((ARRAY['before'::character varying, 'after'::character varying])::text[])))
);


--
-- Name: TABLE hook_events; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.hook_events IS 'Catálogo de puntos de extensión (hooks) que ofrecen los flujos comunes de n8n. Producto, no cliente: las implementaciones viven en hook_registry.';


--
-- Name: COLUMN hook_events.code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_events.code IS 'Identificador estable del evento: <entidad>.<before|after>_<accion>, p.ej. ''invoice.after_upsert''. Es una constante embebida en el JSON del flujo n8n que lo dispara: renombrarlo rompe el flujo. Destino de la FK de hook_registry.';


--
-- Name: COLUMN hook_events.module; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_events.module IS 'Agrupador para la UI: ''billing'', ''appointments'', ''core''… Sólo presentación.';


--
-- Name: COLUMN hook_events.timing; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_events.timing IS '''before'' ⇒ corre antes de escribir y su patch puede modificar el payload o abortar la operación. ''after'' ⇒ corre después de commitear y su retorno se ignora.';


--
-- Name: COLUMN hook_events.payload_schema; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_events.payload_schema IS 'DOCUMENTACIÓN del contrato del payload (JSON-Schema-ish), renderizado por la ventana Customizaciones. El dispatcher NO valida contra él en v1: es un acuerdo entre quien instrumenta el flujo y quien escribe el hook.';


--
-- Name: COLUMN hook_events.payload_version; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_events.payload_version IS 'Se sube cuando el payload cambia de forma incompatible. Los hooks lo reciben en el envelope y pueden ramificar por él.';


--
-- Name: COLUMN hook_events.is_system; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_events.is_system IS 'true ⇒ evento entregado por el producto: la UI no deja borrarlo ni cambiarle el code ni el timing (sí la descripción y el payload_schema). Los eventos que crea el usuario entran con false y son borrables.';


--
-- Name: hook_execution_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hook_execution_log (
    id bigint NOT NULL,
    event_code character varying(80) NOT NULL,
    registry_id uuid,
    handler_ref text,
    status character varying(10) NOT NULL,
    depth integer DEFAULT 0 NOT NULL,
    duration_ms integer,
    input jsonb,
    output jsonb,
    error_message text,
    correlation_id text,
    n8n_execution_id text,
    executed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT hook_execution_log_status_check CHECK (((status)::text = ANY ((ARRAY['success'::character varying, 'error'::character varying, 'skipped'::character varying])::text[])))
);


--
-- Name: TABLE hook_execution_log; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.hook_execution_log IS 'Traza de cada ejecución de hook. Append-only. Es lo que permite responder "por qué este cliente hizo algo distinto" sin abrir n8n.';


--
-- Name: COLUMN hook_execution_log.handler_ref; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_execution_log.handler_ref IS 'Desnormalizado a propósito: cuando se borra la registración, la fila del log sigue diciendo QUÉ workflow corrió.';


--
-- Name: COLUMN hook_execution_log.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_execution_log.status IS '''success'' | ''error'' | ''skipped''. ''skipped'' se usa cuando el dispatcher no llegó a ejecutar por el guard de profundidad o de ciclo.';


--
-- Name: COLUMN hook_execution_log.depth; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_execution_log.depth IS 'Profundidad de anidamiento de hooks. El dispatcher corta en 5.';


--
-- Name: COLUMN hook_execution_log.input; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_execution_log.input IS 'Envelope enviado al hook, truncado por el dispatcher a ~8 KB de JSON.';


--
-- Name: COLUMN hook_execution_log.output; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_execution_log.output IS 'Lo que devolvió el hook, truncado igual que input.';


--
-- Name: COLUMN hook_execution_log.correlation_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_execution_log.correlation_id IS 'Hilo común entre todos los hooks disparados por una misma operación de negocio.';


--
-- Name: hook_execution_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.hook_execution_log ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.hook_execution_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: hook_registry; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.hook_registry (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_code character varying(80) NOT NULL,
    clinic_id integer,
    name text NOT NULL,
    description text,
    handler_type character varying(20) DEFAULT 'n8n_workflow'::character varying NOT NULL,
    handler_ref text NOT NULL,
    seq integer DEFAULT 100 NOT NULL,
    mode character varying(10) DEFAULT 'sync'::character varying NOT NULL,
    on_error character varying(10) DEFAULT 'ignore'::character varying NOT NULL,
    timeout_ms integer DEFAULT 30000 NOT NULL,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    log_enabled boolean DEFAULT true NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT hook_registry_handler_type_check CHECK (((handler_type)::text = ANY ((ARRAY['n8n_workflow'::character varying, 'http'::character varying, 'js'::character varying])::text[]))),
    CONSTRAINT hook_registry_mode_check CHECK (((mode)::text = ANY ((ARRAY['sync'::character varying, 'async'::character varying])::text[]))),
    CONSTRAINT hook_registry_on_error_check CHECK (((on_error)::text = ANY ((ARRAY['ignore'::character varying, 'fail'::character varying])::text[]))),
    CONSTRAINT hook_registry_seq_check CHECK (((seq >= 0) AND (seq <= 9999))),
    CONSTRAINT hook_registry_timeout_ms_check CHECK (((timeout_ms >= 1000) AND (timeout_ms <= 300000)))
);


--
-- Name: TABLE hook_registry; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.hook_registry IS 'Implementaciones de hooks: qué sub-workflow n8n se engancha a qué evento del catálogo. ESTO es lo que varía entre clientes. Sin filas aquí, los flujos comunes se comportan exactamente como antes de instrumentarlos.';


--
-- Name: COLUMN hook_registry.event_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.event_code IS 'Evento del catálogo al que se engancha. ON DELETE RESTRICT: no se puede borrar un evento que todavía tiene implementaciones.';


--
-- Name: COLUMN hook_registry.clinic_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.clinic_id IS 'NULL ⇒ aplica a toda la instalación (el caso normal hoy, porque la multi-tenencia es por deployment). Existe para no tener que migrar con datos en producción el día que una instalación sirva a varias clínicas. La UI no lo expone en v1.';


--
-- Name: COLUMN hook_registry.handler_type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.handler_type IS 'El CHECK ya admite ''http'' y ''js'' para poder crecer sin DDL, pero v1 SÓLO acepta ''n8n_workflow'': lo rechazan el schema Zod de la página y el nodo Validar del webhook, y el dispatcher filtra por él en su SELECT.';


--
-- Name: COLUMN hook_registry.handler_ref; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.handler_ref IS 'ID del sub-workflow n8n a ejecutar (el que aparece en la URL /workflow/<id>). Es propio de cada instalación: una registración exportada de un cliente no sirve en otro. Por eso esta tabla no lleva datos semilla.';


--
-- Name: COLUMN hook_registry.seq; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.seq IS 'Orden de ejecución dentro del mismo evento, ascendente. Cada hook ve el payload ya parcheado por los de seq menor.';


--
-- Name: COLUMN hook_registry.mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.mode IS '''sync'' ⇒ el flujo llamante espera a que el hook termine (obligatorio en eventos ''before'': un hook asíncrono no puede devolver un patch). ''async'' ⇒ se dispara y se sigue; su retorno se descarta.';


--
-- Name: COLUMN hook_registry.on_error; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.on_error IS '''ignore'' ⇒ el fallo del hook se registra y el flujo continúa (lo correcto para casi todo hook ''after''). ''fail'' ⇒ el dispatcher aborta y propaga el error al flujo llamante.';


--
-- Name: COLUMN hook_registry.timeout_ms; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.timeout_ms IS 'ORIENTATIVO: n8n no permite acotar por tiempo una llamada a sub-workflow desde el nodo que la hace. Es una pista contractual que se espera que el hook respete; si hace falta cortar de verdad, se configura settings.executionTimeout en el workflow del hook.';


--
-- Name: COLUMN hook_registry.config; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.config IS 'Parámetros de esta registración concreta (destinatarios, umbrales, flags). Llega al hook en el campo `config` del envelope, sin interpretar.';


--
-- Name: COLUMN hook_registry.log_enabled; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.hook_registry.log_enabled IS 'false ⇒ no se escribe en hook_execution_log. Válvula de escape para hooks colgados de eventos de alta frecuencia, que si no inundan la traza.';


--
-- Name: invoice_allocations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_allocations (
    id integer NOT NULL,
    source_id integer NOT NULL,
    target_id integer NOT NULL,
    amount numeric(12,2) NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    created_by uuid,
    allocated_currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    target_amount numeric(12,2) DEFAULT 0 NOT NULL,
    exchange_rate numeric(12,6) DEFAULT 1 NOT NULL,
    updated_by uuid
);


--
-- Name: COLUMN invoice_allocations.amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoice_allocations.amount IS 'Monto restado de la Nota de Crédito (Moneda Origen)';


--
-- Name: COLUMN invoice_allocations.target_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoice_allocations.target_amount IS 'Monto restado de la Factura (Moneda Destino)';


--
-- Name: invoice_allocations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.invoice_allocations ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.invoice_allocations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: invoice_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoice_items (
    id integer NOT NULL,
    invoice_id integer,
    order_item_id integer,
    quantity integer NOT NULL,
    unit_price numeric(12,2) NOT NULL,
    total numeric(12,2) NOT NULL,
    service_id integer,
    steps text,
    gross_total numeric(12,2),
    discount_mode character varying(10),
    discount_value numeric(12,2),
    discount_amount numeric(12,2),
    tooth_number integer,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT invoice_items_discount_mode_check CHECK (((discount_mode IS NULL) OR ((discount_mode)::text = ANY ((ARRAY['percent'::character varying, 'amount'::character varying])::text[]))))
);


--
-- Name: COLUMN invoice_items.gross_total; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoice_items.gross_total IS 'unit_price × quantity, SIN descuento. NULL ⇒ leer como = total.';


--
-- Name: COLUMN invoice_items.discount_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoice_items.discount_mode IS '''percent'' o ''amount''. NULL ⇒ sin descuento.';


--
-- Name: COLUMN invoice_items.discount_value; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoice_items.discount_value IS 'Valor tecleado por el usuario (% o importe según discount_mode).';


--
-- Name: COLUMN invoice_items.discount_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoice_items.discount_amount IS 'Dinero descontado en esta línea. total = gross_total - discount_amount.';


--
-- Name: COLUMN invoice_items.tooth_number; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoice_items.tooth_number IS 'Pieza dental asociada al ítem de factura. Copiada de quote_items.tooth_number al facturar, o editable directamente en ítems de factura ad-hoc.';


--
-- Name: invoice_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.invoice_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: invoice_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.invoice_items_id_seq OWNED BY public.invoice_items.id;


--
-- Name: invoices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.invoices (
    id integer NOT NULL,
    order_id integer,
    total numeric(12,2) NOT NULL,
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    paid_amount numeric(12,2) DEFAULT 0 NOT NULL,
    currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    is_sales boolean DEFAULT true NOT NULL,
    invoice_ref character varying(25),
    user_id uuid NOT NULL,
    type character varying(20) DEFAULT 'invoice'::character varying NOT NULL,
    parent_id integer,
    reason text,
    payment_state character varying(20) DEFAULT 'unpaid'::character varying NOT NULL,
    due_date date,
    doc_no text NOT NULL,
    notes text,
    is_historical boolean DEFAULT false NOT NULL,
    external_id text,
    doctor_id uuid,
    gross_total numeric(12,2),
    discount_scope character varying(10),
    discount_mode character varying(10),
    discount_value numeric(12,2),
    discount_amount numeric(12,2),
    sede_id integer,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT invoices_discount_mode_check CHECK (((discount_mode IS NULL) OR ((discount_mode)::text = ANY ((ARRAY['percent'::character varying, 'amount'::character varying])::text[])))),
    CONSTRAINT invoices_discount_scope_check CHECK (((discount_scope IS NULL) OR ((discount_scope)::text = ANY ((ARRAY['line'::character varying, 'total'::character varying])::text[])))),
    CONSTRAINT invoices_payment_state_check CHECK (((payment_state)::text = ANY ((ARRAY['unpaid'::character varying, 'partially_paid'::character varying, 'paid'::character varying, 'reversed'::character varying])::text[]))),
    CONSTRAINT invoices_status_check CHECK (((status)::text = ANY (ARRAY[('draft'::character varying)::text, ('booked'::character varying)::text, ('cancel'::character varying)::text]))),
    CONSTRAINT invoices_type_check CHECK (((type)::text = ANY ((ARRAY['invoice'::character varying, 'credit_note'::character varying])::text[])))
);


--
-- Name: COLUMN invoices.doctor_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoices.doctor_id IS 'Médico (users.id con rol médico id=2) al que se atribuye la producción de la factura. Opcional.';


--
-- Name: COLUMN invoices.gross_total; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoices.gross_total IS 'Suma de gross_total de las líneas. NULL ⇒ leer como = total.';


--
-- Name: COLUMN invoices.discount_scope; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoices.discount_scope IS '''line'' o ''total'' — cómo se aplicó el descuento en esta factura.';


--
-- Name: COLUMN invoices.discount_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoices.discount_mode IS 'Sólo con scope ''total''.';


--
-- Name: COLUMN invoices.discount_value; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoices.discount_value IS 'Sólo con scope ''total'': valor tecleado.';


--
-- Name: COLUMN invoices.discount_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.invoices.discount_amount IS 'Descuento total de la factura, ya repartido en invoice_items.total.';


--
-- Name: invoices_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.invoices_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: invoices_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.invoices_id_seq OWNED BY public.invoices.id;


--
-- Name: lab_order_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_order_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_order_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_order_items_id_seq OWNED BY public.lab_order_items.id;


--
-- Name: lab_order_stage_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.lab_order_stage_history (
    id integer NOT NULL,
    lab_order_id integer NOT NULL,
    from_stage_id integer,
    to_stage_id integer NOT NULL,
    changed_by uuid,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    note text,
    effective_at timestamp with time zone
);


--
-- Name: COLUMN lab_order_stage_history.effective_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.lab_order_stage_history.effective_at IS 'Cuándo pasó el cambio, si se registró después (NULL = changed_at). changed_at es cuándo se registró.';


--
-- Name: lab_order_stage_history_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_order_stage_history_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_order_stage_history_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_order_stage_history_id_seq OWNED BY public.lab_order_stage_history.id;


--
-- Name: lab_orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_orders_id_seq OWNED BY public.lab_orders.id;


--
-- Name: lab_stage_alerts_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_stage_alerts_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_stage_alerts_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_stage_alerts_id_seq OWNED BY public.lab_stage_alerts.id;


--
-- Name: lab_stages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.lab_stages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: lab_stages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.lab_stages_id_seq OWNED BY public.lab_stages.id;


--
-- Name: licenses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.licenses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    license_key text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: log_cotizaciones_json; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.log_cotizaciones_json (
    id integer NOT NULL,
    fecha timestamp without time zone NOT NULL,
    datos_completos jsonb NOT NULL
);


--
-- Name: log_cotizaciones_json_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.log_cotizaciones_json_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: log_cotizaciones_json_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.log_cotizaciones_json_id_seq OWNED BY public.log_cotizaciones_json.id;


--
-- Name: logout_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.logout_log (
    id integer NOT NULL,
    user_id uuid,
    email character varying(255),
    logout_time timestamp without time zone NOT NULL,
    token_hash text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: logout_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.logout_log_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: logout_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.logout_log_id_seq OWNED BY public.logout_log.id;


--
-- Name: measurement_units_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.measurement_units_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: measurement_units_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.measurement_units_id_seq OWNED BY public.measurement_units.id;


--
-- Name: medical_instruction_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.medical_instruction_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    content_html text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: mensajes_entrada; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mensajes_entrada (
    id integer NOT NULL,
    usuario_id text NOT NULL,
    mensaje text NOT NULL,
    "timestamp" timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    procesado boolean DEFAULT false
);


--
-- Name: mensajes_entrada_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mensajes_entrada_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mensajes_entrada_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mensajes_entrada_id_seq OWNED BY public.mensajes_entrada.id;


--
-- Name: mensajes_prueba; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mensajes_prueba (
    id integer NOT NULL,
    usuario_id text NOT NULL,
    mensaje text NOT NULL,
    "timestamp" timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    procesado boolean DEFAULT false
);


--
-- Name: mensajes_prueba_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mensajes_prueba_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mensajes_prueba_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mensajes_prueba_id_seq OWNED BY public.mensajes_prueba.id;


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id integer NOT NULL,
    conversation_id uuid,
    sender_type text NOT NULL,
    sender_id uuid,
    content text,
    media_url text,
    media_type text,
    message_type text DEFAULT 'text'::text,
    "timestamp" timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_read boolean DEFAULT false,
    metadata jsonb,
    CONSTRAINT messages_message_type_check CHECK ((message_type = ANY (ARRAY['text'::text, 'media'::text, 'system_notification'::text]))),
    CONSTRAINT messages_sender_type_check CHECK ((sender_type = ANY (ARRAY['user'::text, 'system'::text, 'bot'::text, 'staff'::text])))
);


--
-- Name: messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.messages_id_seq OWNED BY public.messages.id;


--
-- Name: miscellaneous_attachments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.miscellaneous_attachments (
    id integer NOT NULL,
    miscellaneous_transaction_id integer NOT NULL,
    file_name character varying(255) NOT NULL,
    file_path character varying(500) NOT NULL,
    file_type character varying(50),
    file_size integer,
    uploaded_by uuid NOT NULL,
    uploaded_at timestamp without time zone DEFAULT now() NOT NULL,
    description text
);


--
-- Name: miscellaneous_attachments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.miscellaneous_attachments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: miscellaneous_attachments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.miscellaneous_attachments_id_seq OWNED BY public.miscellaneous_attachments.id;


--
-- Name: miscellaneous_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.miscellaneous_categories (
    id integer NOT NULL,
    code character varying(20),
    name character varying(100) NOT NULL,
    description text,
    category_type character varying(10) NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    account_code character varying(20),
    parent_id integer,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    external_id character varying(50),
    CONSTRAINT miscellaneous_categories_category_type_check CHECK (((category_type)::text = ANY ((ARRAY['income'::character varying, 'expense'::character varying])::text[])))
);


--
-- Name: COLUMN miscellaneous_categories.external_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.miscellaneous_categories.external_id IS 'Identificador externo de la categoría para integraciones/importaciones.';


--
-- Name: miscellaneous_categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.miscellaneous_categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: miscellaneous_categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.miscellaneous_categories_id_seq OWNED BY public.miscellaneous_categories.id;


--
-- Name: miscellaneous_transactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.miscellaneous_transactions (
    id integer NOT NULL,
    doc_no character varying(50) DEFAULT public.generate_sequence_value('miscellaneous'::public.document_type_enum) NOT NULL,
    category_id integer NOT NULL,
    beneficiary character varying(255),
    amount numeric(12,2) NOT NULL,
    currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    transaction_currency character varying(3),
    exchange_rate numeric(12,4) DEFAULT 1 NOT NULL,
    converted_amount numeric(12,2),
    payment_method_id integer,
    cash_session_id integer,
    transaction_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    completed_at timestamp without time zone,
    description text NOT NULL,
    reference_number character varying(100),
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    created_by uuid NOT NULL,
    is_recurring boolean DEFAULT false NOT NULL,
    recurrence_pattern character varying(50),
    tags character varying(100)[],
    updated_by uuid,
    CONSTRAINT miscellaneous_transactions_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'completed'::character varying, 'cancelled'::character varying])::text[])))
);


--
-- Name: TABLE miscellaneous_transactions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.miscellaneous_transactions IS 'Transacciones de caja que no son ventas ni compras (salarios, servicios, etc.)';


--
-- Name: COLUMN miscellaneous_transactions.beneficiary; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.miscellaneous_transactions.beneficiary IS 'Usuario que recibe el dinero (egresos) o que entrega el dinero (ingresos). El tipo de usuario se determina por sus roles.';


--
-- Name: COLUMN miscellaneous_transactions.converted_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.miscellaneous_transactions.converted_amount IS 'Monto convertido a moneda base usando exchange_rate';


--
-- Name: miscellaneous_transactions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.miscellaneous_transactions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: miscellaneous_transactions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.miscellaneous_transactions_id_seq OWNED BY public.miscellaneous_transactions.id;


--
-- Name: mutual_societies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mutual_societies (
    name text NOT NULL,
    description text,
    code text,
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    id integer NOT NULL
);


--
-- Name: mutual_societies_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.mutual_societies_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: mutual_societies_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.mutual_societies_id_seq OWNED BY public.mutual_societies.id;


--
-- Name: n8n_chat_histories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.n8n_chat_histories (
    id integer NOT NULL,
    session_id character varying(255) NOT NULL,
    message jsonb NOT NULL
);


--
-- Name: n8n_chat_histories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.n8n_chat_histories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: n8n_chat_histories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.n8n_chat_histories_id_seq OWNED BY public.n8n_chat_histories.id;


--
-- Name: notification_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_categories (
    slug text NOT NULL,
    name text NOT NULL,
    is_critical boolean DEFAULT false
);


--
-- Name: notification_platforms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_platforms (
    platform_id integer NOT NULL,
    platform_name character varying(50) NOT NULL,
    is_active boolean DEFAULT true
);


--
-- Name: notification_platforms_platform_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notification_platforms_platform_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notification_platforms_platform_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notification_platforms_platform_id_seq OWNED BY public.notification_platforms.platform_id;


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id integer NOT NULL,
    user_id uuid NOT NULL,
    type character varying(50) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    priority character varying(20) DEFAULT 'MEDIUM'::character varying NOT NULL,
    appointment_id character varying(50),
    session_id integer,
    patient_id uuid,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    read_at timestamp without time zone,
    reminder_id uuid,
    CONSTRAINT notifications_priority_check CHECK (((priority)::text = ANY ((ARRAY['LOW'::character varying, 'MEDIUM'::character varying, 'HIGH'::character varying, 'CRITICAL'::character varying])::text[]))),
    CONSTRAINT notifications_status_check CHECK (((status)::text = ANY (ARRAY['pending'::text, 'read'::text, 'dismissed'::text, 'done'::text]))),
    CONSTRAINT notifications_type_check CHECK (((type)::text = ANY (ARRAY['appointment_reassigned'::text, 'appointment_rescheduled'::text, 'appointment_status_change'::text, 'appointment_updated'::text, 'lab_order_alert'::text, 'new_appointment'::text, 'reminder'::text, 'session_completed'::text, 'study_order_assigned'::text, 'study_order_status_changed'::text, 'study_order_submitted'::text, 'whatsapp_handoff_requested'::text, 'whatsapp_followup_failed'::text])))
);


--
-- Name: COLUMN notifications.type; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.notifications.type IS 'Tipo de notificación. La lista del CHECK tiene que seguir a la unión UnifiedNotification de src/lib/types.ts: si el front sabe renderizar un tipo y el CHECK no lo admite, el backend no puede insertarlo.';


--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;


--
-- Name: odontogramas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.odontogramas (
    id bigint NOT NULL,
    paciente_id uuid NOT NULL,
    doctor_id uuid NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    notas_generales text
);


--
-- Name: TABLE odontogramas; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.odontogramas IS 'Representa una "foto" del estado dental en un momento dado.';


--
-- Name: odontogramas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.odontogramas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: odontogramas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.odontogramas_id_seq OWNED BY public.odontogramas.id;


--
-- Name: onboarding_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.onboarding_progress (
    step_id text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    completed_at timestamp with time zone,
    notes text,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT onboarding_progress_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'skipped'::text, 'done'::text])))
);


--
-- Name: TABLE onboarding_progress; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.onboarding_progress IS 'Hitos del recorrido de onboarding (knowledge/onboarding/journey.json). status=done lo registra GET /help/onboarding/status la primera vez que help_onboarding_compute() lo da por cumplido; skipped lo pone un implementador.';


--
-- Name: COLUMN onboarding_progress.completed_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.onboarding_progress.completed_at IS 'Primera vez que el paso se cumplió. Base de la métrica "tiempo hasta el mínimo operativo".';


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id integer NOT NULL,
    order_id integer,
    quote_item_id integer,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    scheduled_date timestamp without time zone,
    completed_date timestamp without time zone,
    invoiced_date timestamp without time zone,
    tooth_number integer,
    gross_total numeric(12,2),
    discount_mode character varying(10),
    discount_value numeric(12,2),
    discount_amount numeric(12,2),
    CONSTRAINT order_items_discount_mode_check CHECK (((discount_mode IS NULL) OR ((discount_mode)::text = ANY ((ARRAY['percent'::character varying, 'amount'::character varying])::text[]))))
);


--
-- Name: COLUMN order_items.tooth_number; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.order_items.tooth_number IS 'Número del diente asociado a la orden de servicio (opcional)';


--
-- Name: COLUMN order_items.gross_total; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.order_items.gross_total IS 'Copia del gross_total de la quote_item de origen. Sólo trazabilidad: la orden no tiene precios propios.';


--
-- Name: COLUMN order_items.discount_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.order_items.discount_mode IS 'Copia del discount_mode de la quote_item de origen.';


--
-- Name: COLUMN order_items.discount_value; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.order_items.discount_value IS 'Copia del discount_value de la quote_item de origen.';


--
-- Name: COLUMN order_items.discount_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.order_items.discount_amount IS 'Copia del discount_amount de la quote_item de origen.';


--
-- Name: order_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.order_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: order_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.order_items_id_seq OWNED BY public.order_items.id;


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id integer NOT NULL,
    quote_id integer,
    user_id uuid,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    is_sales boolean DEFAULT true NOT NULL,
    doc_no text DEFAULT public.generate_sequence_value('order'::public.document_type_enum) NOT NULL,
    notes text,
    gross_total numeric(12,2),
    discount_scope character varying(10),
    discount_mode character varying(10),
    discount_value numeric(12,2),
    discount_amount numeric(12,2),
    CONSTRAINT orders_discount_mode_check CHECK (((discount_mode IS NULL) OR ((discount_mode)::text = ANY ((ARRAY['percent'::character varying, 'amount'::character varying])::text[])))),
    CONSTRAINT orders_discount_scope_check CHECK (((discount_scope IS NULL) OR ((discount_scope)::text = ANY ((ARRAY['line'::character varying, 'total'::character varying])::text[]))))
);


--
-- Name: COLUMN orders.gross_total; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.orders.gross_total IS 'Copia del bruto del presupuesto de origen. Trazabilidad.';


--
-- Name: COLUMN orders.discount_scope; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.orders.discount_scope IS 'Copia del discount_scope del presupuesto de origen.';


--
-- Name: COLUMN orders.discount_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.orders.discount_mode IS 'Copia del discount_mode del presupuesto de origen.';


--
-- Name: COLUMN orders.discount_value; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.orders.discount_value IS 'Copia del discount_value del presupuesto de origen.';


--
-- Name: COLUMN orders.discount_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.orders.discount_amount IS 'Copia del discount_amount del presupuesto de origen.';


--
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;


--
-- Name: patient_file_annotations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_file_annotations (
    id bigint NOT NULL,
    file_id bigint NOT NULL,
    kind character varying(10) NOT NULL,
    geometry jsonb NOT NULL,
    label character varying(500) NOT NULL,
    color character varying(20) DEFAULT '#ef4444'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    deleted_at timestamp with time zone,
    CONSTRAINT patient_file_annotations_kind_check CHECK (((kind)::text = ANY ((ARRAY['point'::character varying, 'line'::character varying, 'circle'::character varying, 'area'::character varying])::text[]))),
    CONSTRAINT patient_file_annotations_label_check CHECK ((length(btrim((label)::text)) > 0))
);


--
-- Name: patient_file_annotations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.patient_file_annotations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: patient_file_annotations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.patient_file_annotations_id_seq OWNED BY public.patient_file_annotations.id;


--
-- Name: patient_file_tags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_file_tags (
    file_id bigint NOT NULL,
    tag character varying(60) NOT NULL,
    CONSTRAINT patient_file_tags_tag_check CHECK ((length(btrim((tag)::text)) > 0))
);


--
-- Name: patient_files; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_files (
    id bigint NOT NULL,
    patient_id uuid NOT NULL,
    source character varying(10) NOT NULL,
    file_ref text NOT NULL,
    display_name character varying(120),
    original_name text,
    mime_type text,
    size_bytes bigint,
    uploaded_at timestamp with time zone,
    uploaded_by uuid,
    previous_refs text[] DEFAULT '{}'::text[] NOT NULL,
    edited_at timestamp with time zone,
    edited_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    deleted_at timestamp with time zone,
    deleted_by uuid,
    CONSTRAINT patient_files_display_name_not_blank CHECK (((display_name IS NULL) OR (length(btrim((display_name)::text)) > 0))),
    CONSTRAINT patient_files_source_check CHECK (((source)::text = ANY ((ARRAY['profile'::character varying, 'session'::character varying])::text[])))
);


--
-- Name: TABLE patient_files; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.patient_files IS 'Datos de las fotos y archivos del paciente (el binario está en Google Drive): nombre dado, subida, edición y versiones anteriores.';


--
-- Name: COLUMN patient_files.previous_refs; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.patient_files.previous_refs IS 'Ids de Drive de las versiones reemplazadas por una edición. Se conservan ocultas por trazabilidad clínica.';


--
-- Name: patient_files_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.patient_files_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: patient_files_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.patient_files_id_seq OWNED BY public.patient_files.id;


--
-- Name: patient_medical_instructions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_medical_instructions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    fecha date NOT NULL,
    numero_diente integer,
    doctor_id uuid,
    doctor_name text,
    template_id uuid,
    template_name text,
    content_html text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid
);


--
-- Name: patient_prescription_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_prescription_items (
    id bigint NOT NULL,
    prescription_id uuid NOT NULL,
    orden smallint DEFAULT 0 NOT NULL,
    medicamento_id integer,
    medicamento_texto character varying(255) NOT NULL,
    presentacion character varying(120),
    dosis character varying(100),
    via_administracion character varying(60),
    frecuencia character varying(100),
    duracion_dias integer,
    cantidad character varying(60),
    fecha_inicio date,
    fecha_fin date,
    indicaciones text,
    registrar_en_anamnesis boolean DEFAULT true NOT NULL,
    created_by uuid,
    updated_by uuid
);


--
-- Name: TABLE patient_prescription_items; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.patient_prescription_items IS 'Medicamentos de una receta, con su posología y período.';


--
-- Name: COLUMN patient_prescription_items.medicamento_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.patient_prescription_items.medicamento_id IS 'Referencia a catalogo_medicamentos. NULL si el fármaco se escribió libre.';


--
-- Name: COLUMN patient_prescription_items.medicamento_texto; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.patient_prescription_items.medicamento_texto IS 'Nombre denormalizado: la receta impresa sobrevive al borrado del catálogo.';


--
-- Name: COLUMN patient_prescription_items.duracion_dias; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.patient_prescription_items.duracion_dias IS 'Duración del tratamiento en días. Se usa para calcular fecha_fin desde fecha_inicio.';


--
-- Name: COLUMN patient_prescription_items.registrar_en_anamnesis; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.patient_prescription_items.registrar_en_anamnesis IS 'TRUE ⇒ la línea se refleja en historial_medicamentos_paciente con su período.';


--
-- Name: patient_prescription_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.patient_prescription_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: patient_prescription_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.patient_prescription_items_id_seq OWNED BY public.patient_prescription_items.id;


--
-- Name: patient_prescriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.patient_prescriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    patient_id uuid NOT NULL,
    doctor_id uuid,
    doctor_name character varying(255),
    fecha date NOT NULL,
    template_id uuid,
    template_name character varying(255),
    diagnostico text,
    notas text,
    content_html text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_by uuid
);


--
-- Name: TABLE patient_prescriptions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.patient_prescriptions IS 'Receta médica emitida: quién la mandó, a quién y con qué contenido.';


--
-- Name: COLUMN patient_prescriptions.doctor_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.patient_prescriptions.doctor_name IS 'Nombre del doctor denormalizado: la receta impresa no debe cambiar si el usuario se renombra.';


--
-- Name: COLUMN patient_prescriptions.template_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.patient_prescriptions.template_id IS 'Plantilla de origen, sólo como referencia. Si se borra la plantilla la receta sobrevive.';


--
-- Name: COLUMN patient_prescriptions.content_html; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.patient_prescriptions.content_html IS 'HTML final YA interpolado. Fuente de verdad al reimprimir — no se recalculan variables.';


--
-- Name: payment_allocations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_allocations (
    id integer NOT NULL,
    payment_id integer NOT NULL,
    invoice_id integer NOT NULL,
    amount numeric(12,2) NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    allocated_currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    target_amount numeric(12,2) DEFAULT 0 NOT NULL,
    exchange_rate numeric(12,6) DEFAULT 1 NOT NULL,
    created_by uuid,
    updated_by uuid
);


--
-- Name: COLUMN payment_allocations.amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.payment_allocations.amount IS 'Monto tomado del Pago (Moneda Origen)';


--
-- Name: COLUMN payment_allocations.target_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.payment_allocations.target_amount IS 'Monto restado de la Factura (Moneda Destino)';


--
-- Name: payment_allocations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.payment_allocations ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.payment_allocations_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: payment_methods_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payment_methods_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    MAXVALUE 2147483647
    CACHE 1;


--
-- Name: payment_methods; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payment_methods (
    id integer DEFAULT nextval('public.payment_methods_id_seq'::regclass) NOT NULL,
    name character varying(100) NOT NULL,
    code character varying(20) NOT NULL,
    is_cash_equivalent boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT true NOT NULL
);


--
-- Name: payments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payments (
    id integer NOT NULL,
    invoice_id integer,
    amount numeric(12,2) NOT NULL,
    method character varying(50),
    created_at timestamp without time zone DEFAULT now(),
    payment_method_id integer,
    cash_session_id integer,
    currency character varying(3) DEFAULT 'UYU'::character varying,
    is_sales boolean DEFAULT true NOT NULL,
    invoice_currency character varying(3),
    exchange_rate numeric(12,4) DEFAULT 1 NOT NULL,
    converted_amount numeric(12,2),
    user_id uuid,
    doc_no text DEFAULT public.generate_sequence_value('payment'::public.document_type_enum) NOT NULL,
    notes text,
    is_historical boolean DEFAULT false NOT NULL,
    external_id text,
    doctor_id uuid,
    created_by uuid,
    updated_by uuid
);


--
-- Name: COLUMN payments.doctor_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.payments.doctor_id IS 'Médico (users.id con rol médico id=2) al que se atribuye la cobranza del pago. Opcional.';


--
-- Name: payments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.payments_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: payments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.payments_id_seq OWNED BY public.payments.id;


--
-- Name: payroll_ausencias; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_ausencias (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    clinic_id integer,
    tipo public.ausencia_tipo_enum NOT NULL,
    fecha_desde date NOT NULL,
    fecha_hasta date NOT NULL,
    dias numeric(6,2) DEFAULT 0 NOT NULL,
    justificada boolean DEFAULT false NOT NULL,
    pagada boolean DEFAULT false NOT NULL,
    estado public.ausencia_estado_enum DEFAULT 'aprobada'::public.ausencia_estado_enum NOT NULL,
    descripcion text,
    documento_url text,
    aprobado_por character varying(100),
    created_by uuid,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: TABLE payroll_ausencias; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_ausencias IS 'Licencias y ausencias por rango de fechas. Fuente de verdad para saldos de vacaciones y descuentos por ausentismo en nómina/egreso.';


--
-- Name: payroll_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    codigo character varying(20) NOT NULL,
    nombre character varying(120) NOT NULL,
    subgrupo character varying(20),
    descripcion text,
    salario_minimo_uyu numeric(12,2) DEFAULT 0 NOT NULL,
    vigente_desde date NOT NULL,
    vigente_hasta date,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_categories; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_categories IS 'Categorías del Grupo 15 MTSS con salarios mínimos';


--
-- Name: payroll_concepts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_concepts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    codigo character varying(10) NOT NULL,
    nombre character varying(120) NOT NULL,
    tipo public.payroll_concept_tipo_enum DEFAULT 'haber'::public.payroll_concept_tipo_enum NOT NULL,
    grava_bps boolean DEFAULT false NOT NULL,
    grava_irpf boolean DEFAULT false NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_concepts; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_concepts IS 'Catálogo de conceptos/rubros de la liquidación de nómina';


--
-- Name: payroll_contracts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_contracts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    clinic_id integer,
    contract_type public.contract_type_enum NOT NULL,
    calculation_type public.calculation_type_enum DEFAULT 'porcentaje'::public.calculation_type_enum NOT NULL,
    base_salary numeric(12,2),
    hourly_rate numeric(10,2),
    percentage_rate numeric(5,2),
    percentage_threshold numeric(12,2),
    percentage_basis public.percentage_basis_enum DEFAULT 'sobre_cobrado'::public.percentage_basis_enum NOT NULL,
    per_session_rate numeric(10,2),
    currency character(3) DEFAULT 'UYU'::bpchar NOT NULL,
    has_children boolean DEFAULT false NOT NULL,
    valid_from date NOT NULL,
    valid_until date,
    is_active boolean DEFAULT true NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    contract_document_id text,
    contract_document_name text
);


--
-- Name: TABLE payroll_contracts; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_contracts IS 'Contratos de compensación para empleados (honorarios, arrendamiento, empresa unipersonal, dependencia)';


--
-- Name: payroll_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payroll_period_id uuid NOT NULL,
    clinic_id integer,
    tipo public.payroll_document_tipo_enum NOT NULL,
    estado public.payroll_document_estado_enum DEFAULT 'pendiente'::public.payroll_document_estado_enum NOT NULL,
    formato character varying(20),
    generated_at timestamp with time zone,
    generated_by uuid,
    error_message text,
    meta jsonb,
    created_at timestamp with time zone DEFAULT now()
);


--
-- Name: TABLE payroll_documents; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_documents IS 'Seguimiento de documentos/reportes generados por período de nómina (estado, fecha, errores).';


--
-- Name: payroll_egresos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_egresos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    employment_id uuid NOT NULL,
    fecha_egreso date NOT NULL,
    motivo character varying(100) NOT NULL,
    salario_pendiente numeric(12,2) DEFAULT 0 NOT NULL,
    aguinaldo_proporcional numeric(12,2) DEFAULT 0 NOT NULL,
    licencia_no_gozada numeric(12,2) DEFAULT 0 NOT NULL,
    salario_vacacional numeric(12,2) DEFAULT 0 NOT NULL,
    indemnizacion numeric(12,2) DEFAULT 0 NOT NULL,
    total numeric(12,2) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_egresos; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_egresos IS 'Liquidaciones de desvinculación: salario pendiente, aguinaldo, licencia, salario vacacional e indemnización';


--
-- Name: payroll_employees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_employees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    clinic_id integer NOT NULL,
    cedula character varying(20) NOT NULL,
    nombres character varying(100) NOT NULL,
    apellidos character varying(100) NOT NULL,
    fecha_nacimiento date,
    sexo character(1),
    estado_civil character varying(20),
    domicilio text,
    telefono character varying(30),
    email character varying(150),
    banco character varying(80),
    cuenta_banco character varying(30),
    numero_bps character varying(20),
    fecha_ingreso date NOT NULL,
    foto_url text,
    activo boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    CONSTRAINT payroll_employees_estado_civil_check CHECK (((estado_civil)::text = ANY ((ARRAY['soltero'::character varying, 'casado'::character varying, 'divorciado'::character varying, 'viudo'::character varying, 'union_libre'::character varying])::text[]))),
    CONSTRAINT payroll_employees_sexo_check CHECK ((sexo = ANY (ARRAY['M'::bpchar, 'F'::bpchar, 'O'::bpchar])))
);


--
-- Name: TABLE payroll_employees; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_employees IS 'Legajo del personal bajo relación de dependencia laboral (BPS)';


--
-- Name: payroll_employments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_employments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    clinic_id integer NOT NULL,
    tipo_contrato public.contract_type_enum DEFAULT 'dependencia'::public.contract_type_enum NOT NULL,
    category_id uuid,
    fecha_inicio date NOT NULL,
    fecha_fin date,
    jornada_horas_semanales numeric(5,2) DEFAULT 44 NOT NULL,
    modalidad_jornada public.modalidad_jornada_enum DEFAULT 'mensual'::public.modalidad_jornada_enum NOT NULL,
    sueldo_base numeric(12,2) DEFAULT 0 NOT NULL,
    productividad_porcentaje numeric(5,2) DEFAULT 0 NOT NULL,
    productividad_base public.percentage_basis_enum DEFAULT 'sobre_cobrado'::public.percentage_basis_enum NOT NULL,
    tipo_aporte_bps public.tipo_aporte_bps_enum DEFAULT 'industria_comercio'::public.tipo_aporte_bps_enum NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    motivo_baja character varying(200),
    fecha_baja date,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_employments; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_employments IS 'Vinculaciones laborales de cada empleado (puede haber múltiples si cambia categoría/sueldo)';


--
-- Name: payroll_entries; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_entries (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payroll_period_id uuid NOT NULL,
    user_id uuid NOT NULL,
    doctor_contract_id uuid,
    payroll_employment_id uuid,
    contract_type public.contract_type_enum,
    calculation_type public.calculation_type_enum,
    clinic_id integer,
    sessions_count integer DEFAULT 0 NOT NULL,
    hours_worked numeric(6,2) DEFAULT 0 NOT NULL,
    hours_extra_habiles numeric(5,2),
    hours_extra_feriados numeric(5,2),
    absence_days numeric(5,2),
    services_revenue_billed numeric(12,2) DEFAULT 0 NOT NULL,
    services_revenue_listed numeric(12,2) DEFAULT 0 NOT NULL,
    base_amount numeric(12,2) DEFAULT 0 NOT NULL,
    variable_amount numeric(12,2) DEFAULT 0 NOT NULL,
    extra_hours_amount numeric(10,2),
    gross_salary numeric(12,2) DEFAULT 0 NOT NULL,
    bps_employee numeric(10,2) DEFAULT 0 NOT NULL,
    fonasa_employee numeric(10,2) DEFAULT 0 NOT NULL,
    fonasa_family_situation public.fonasa_family_situation_enum,
    fonasa_rate numeric(5,4),
    frl_employee numeric(10,2),
    irpf_withholding numeric(10,2) DEFAULT 0 NOT NULL,
    other_deductions numeric(10,2) DEFAULT 0 NOT NULL,
    total_deductions numeric(10,2) DEFAULT 0 NOT NULL,
    net_salary numeric(12,2) DEFAULT 0 NOT NULL,
    bps_employer numeric(10,2) DEFAULT 0 NOT NULL,
    fonasa_employer numeric(10,2) DEFAULT 0 NOT NULL,
    frl_employer numeric(10,2),
    fgcl_employer numeric(10,2),
    bse_employer numeric(10,2),
    ccm_employer numeric(10,2),
    aguinaldo_provision numeric(10,2) DEFAULT 0 NOT NULL,
    vacation_provision numeric(10,2) DEFAULT 0 NOT NULL,
    total_employer_cost numeric(12,2) DEFAULT 0 NOT NULL,
    currency character(3) DEFAULT 'UYU'::bpchar NOT NULL,
    exchange_rate numeric(8,4) DEFAULT 1 NOT NULL,
    status public.payroll_entry_status_enum DEFAULT 'draft'::public.payroll_entry_status_enum NOT NULL,
    notes text,
    calculated_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    calculation_params jsonb,
    created_by uuid
);


--
-- Name: TABLE payroll_entries; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_entries IS 'Liquidación individual de cada doctor/empleado por período mensual';


--
-- Name: payroll_family_charges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_family_charges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    tipo public.family_charge_tipo_enum NOT NULL,
    nombres character varying(100) NOT NULL,
    apellidos character varying(100) NOT NULL,
    fecha_nacimiento date,
    cedula character varying(20),
    vigente_desde date NOT NULL,
    vigente_hasta date,
    documento_url text,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_family_charges; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_family_charges IS 'Cargas de familia de empleados (afecta tasa FONASA)';


--
-- Name: payroll_honorarios; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_honorarios (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payroll_period_id uuid NOT NULL,
    user_id uuid NOT NULL,
    doctor_rut character varying(20),
    modalidad public.honorarios_modalidad_enum DEFAULT 'honorarios'::public.honorarios_modalidad_enum NOT NULL,
    clinic_id integer,
    produccion_base numeric(12,2) DEFAULT 0 NOT NULL,
    porcentaje numeric(5,2) DEFAULT 0 NOT NULL,
    descuentos numeric(10,2) DEFAULT 0 NOT NULL,
    bruto numeric(12,2) DEFAULT 0 NOT NULL,
    iva numeric(10,2) DEFAULT 0 NOT NULL,
    retenciones numeric(10,2) DEFAULT 0 NOT NULL,
    liquido numeric(12,2) DEFAULT 0 NOT NULL,
    factura_numero character varying(50),
    factura_fecha date,
    factura_url text,
    estado public.honorarios_estado_enum DEFAULT 'pendiente'::public.honorarios_estado_enum NOT NULL,
    fecha_pago date,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_honorarios; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_honorarios IS 'Liquidación de honorarios para profesionales no dependientes';


--
-- Name: payroll_manual_adjustments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_manual_adjustments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payroll_entry_id uuid NOT NULL,
    description character varying(255) NOT NULL,
    amount numeric(10,2) NOT NULL,
    adjustment_type public.adjustment_type_enum NOT NULL,
    category public.adjustment_category_enum DEFAULT 'otro'::public.adjustment_category_enum NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    created_by_name character varying(100)
);


--
-- Name: TABLE payroll_manual_adjustments; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_manual_adjustments IS 'Ajustes manuales sobre una liquidación (bonos, adelantos, correcciones)';


--
-- Name: payroll_periods; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_periods (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id integer,
    period_year integer NOT NULL,
    period_month integer NOT NULL,
    status public.payroll_period_status_enum DEFAULT 'draft'::public.payroll_period_status_enum NOT NULL,
    total_gross numeric(14,2),
    total_net numeric(14,2),
    total_employer_cost numeric(14,2),
    entries_count integer DEFAULT 0,
    honorarios_count integer DEFAULT 0,
    total_honorarios numeric(14,2),
    generated_at timestamp with time zone,
    approved_at timestamp with time zone,
    paid_at timestamp with time zone,
    closed_at timestamp with time zone,
    generated_by uuid,
    approved_by uuid,
    closed_by uuid,
    notes text,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    CONSTRAINT payroll_periods_period_month_check CHECK (((period_month >= 1) AND (period_month <= 12)))
);


--
-- Name: TABLE payroll_periods; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_periods IS 'Períodos mensuales de liquidación de nómina';


--
-- Name: payroll_portal_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_portal_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid,
    user_id uuid NOT NULL,
    tipo character varying(20) NOT NULL,
    motivo character varying(50) NOT NULL,
    descripcion text NOT NULL,
    estado character varying(20) DEFAULT 'pendiente'::character varying NOT NULL,
    respuesta text,
    respondido_por uuid,
    respondido_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    CONSTRAINT payroll_portal_requests_estado_check CHECK (((estado)::text = ANY ((ARRAY['pendiente'::character varying, 'respondida'::character varying, 'cerrada'::character varying])::text[]))),
    CONSTRAINT payroll_portal_requests_motivo_check CHECK (((motivo)::text = ANY ((ARRAY['recibos_sueldo'::character varying, 'historial'::character varying, 'novedades'::character varying, 'certificados'::character varying, 'datos'::character varying, 'otro'::character varying])::text[]))),
    CONSTRAINT payroll_portal_requests_tipo_check CHECK (((tipo)::text = ANY ((ARRAY['solicitud'::character varying, 'reclamo'::character varying])::text[])))
);


--
-- Name: TABLE payroll_portal_requests; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_portal_requests IS 'Solicitudes y reclamos enviados por empleados desde el Portal del Empleado';


--
-- Name: payroll_retentions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_retentions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    tipo public.irpf_deduction_tipo_enum DEFAULT 'otro'::public.irpf_deduction_tipo_enum NOT NULL,
    descripcion character varying(200) NOT NULL,
    monto_mensual numeric(10,2) DEFAULT 0 NOT NULL,
    vigente_desde date NOT NULL,
    vigente_hasta date,
    documento_url text,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_retentions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_retentions IS 'Retenciones del empleado (BHU/ANV, caja profesional, alimentos, alquiler, etc.). Alimentan el crédito de IRPF.';


--
-- Name: payroll_session_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_session_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    payroll_entry_id uuid NOT NULL,
    session_id integer,
    appointment_id uuid,
    session_date date NOT NULL,
    user_id uuid NOT NULL,
    clinic_id integer,
    service_names text,
    revenue_billed numeric(10,2) DEFAULT 0 NOT NULL,
    revenue_listed numeric(10,2) DEFAULT 0 NOT NULL,
    hours_billed numeric(4,2) DEFAULT 0 NOT NULL,
    is_included boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_session_assignments; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_session_assignments IS 'Sesiones asignadas a una liquidación (puede excluirse manualmente)';


--
-- Name: payroll_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_settings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    setting_key character varying(100) NOT NULL,
    setting_value jsonb NOT NULL,
    description text,
    updated_at timestamp with time zone DEFAULT now(),
    updated_by uuid,
    created_by uuid
);


--
-- Name: TABLE payroll_settings; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_settings IS 'Parámetros configurables del módulo de nóminas (BPS, FONASA, IRPF, BPC, etc.)';


--
-- Name: payroll_work_calendar; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_work_calendar (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id integer,
    fecha date NOT NULL,
    tipo public.work_calendar_tipo_enum NOT NULL,
    descripcion character varying(200) NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid
);


--
-- Name: TABLE payroll_work_calendar; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_work_calendar IS 'Días feriados y cierres de clínica. clinic_id NULL = aplica a todas.';


--
-- Name: payroll_work_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.payroll_work_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    employee_id uuid NOT NULL,
    employment_id uuid,
    clinic_id integer,
    fecha date NOT NULL,
    horas_normales numeric(5,2) DEFAULT 0 NOT NULL,
    horas_extra_habiles numeric(5,2) DEFAULT 0 NOT NULL,
    horas_extra_feriados numeric(5,2) DEFAULT 0 NOT NULL,
    sesiones integer DEFAULT 0 NOT NULL,
    produccion_facturada numeric(12,2) DEFAULT 0 NOT NULL,
    produccion_listada numeric(12,2) DEFAULT 0 NOT NULL,
    origen character varying(10) DEFAULT 'manual'::character varying NOT NULL,
    notas text,
    created_at timestamp with time zone DEFAULT now(),
    created_by uuid,
    CONSTRAINT payroll_work_log_origen_check CHECK (((origen)::text = ANY ((ARRAY['manual'::character varying, 'auto'::character varying])::text[])))
);


--
-- Name: TABLE payroll_work_log; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.payroll_work_log IS 'Parte de trabajo diario por empleado (horas, extras, producción). Fuente única del cálculo de nómina.';


--
-- Name: perio_exam_amendments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.perio_exam_amendments (
    id bigint NOT NULL,
    exam_id bigint NOT NULL,
    body text NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    created_by uuid,
    CONSTRAINT perio_exam_amendments_body_check CHECK ((length(TRIM(BOTH FROM body)) > 0))
);


--
-- Name: perio_exam_amendments_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.perio_exam_amendments_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: perio_exam_amendments_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.perio_exam_amendments_id_seq OWNED BY public.perio_exam_amendments.id;


--
-- Name: perio_exam_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.perio_exam_events (
    id bigint NOT NULL,
    exam_id bigint NOT NULL,
    type character varying(40) NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    at timestamp without time zone DEFAULT now() NOT NULL,
    actor uuid
);


--
-- Name: perio_exam_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.perio_exam_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: perio_exam_events_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.perio_exam_events_id_seq OWNED BY public.perio_exam_events.id;


--
-- Name: perio_exams; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.perio_exams (
    id bigint NOT NULL,
    patient_id uuid NOT NULL,
    doctor_id uuid,
    appointment_id integer,
    exam_date date NOT NULL,
    exam_type character varying(20) DEFAULT 'maintenance'::character varying NOT NULL,
    guide_exam_id bigint,
    title character varying(200) DEFAULT ''::character varying NOT NULL,
    notes text DEFAULT ''::text NOT NULL,
    status character varying(20) DEFAULT 'probing'::character varying NOT NULL,
    completeness smallint DEFAULT 0 NOT NULL,
    stats jsonb,
    closed_at timestamp without time zone,
    closed_by uuid,
    voided_at timestamp without time zone,
    voided_by uuid,
    void_reason text,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    created_by uuid,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    deleted_at timestamp without time zone,
    diagnosis jsonb,
    invoice_id integer,
    closing jsonb,
    screening jsonb,
    CONSTRAINT perio_exams_exam_type_check CHECK (((exam_type)::text = ANY ((ARRAY['initial'::character varying, 'reevaluation'::character varying, 'maintenance'::character varying, 'screening'::character varying, 'implants'::character varying])::text[]))),
    CONSTRAINT perio_exams_status_check CHECK (((status)::text = ANY ((ARRAY['probing'::character varying, 'probed'::character varying, 'diagnosed'::character varying, 'closed'::character varying, 'void'::character varying])::text[])))
);


--
-- Name: TABLE perio_exams; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.perio_exams IS 'Periodontograma: una sesión de sondaje del paciente. status y completeness los calcula perio_exam_recompute().';


--
-- Name: COLUMN perio_exams.stats; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.perio_exams.stats IS 'Índices calculados de las piezas naturales: sitios, % sangrado, % placa, PS y NIC medios, conteos ≥4/≥5/≥6, etc.';


--
-- Name: COLUMN perio_exams.diagnosis; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.perio_exams.diagnosis IS 'Diagnóstico y plan confirmados por el profesional (clasificación 2017, riesgo, plan EFP). confirmedAt nulo = sin confirmar.';


--
-- Name: COLUMN perio_exams.invoice_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.perio_exams.invoice_id IS 'Factura de venta del periodontograma. NULL: todavía no se facturó.';


--
-- Name: COLUMN perio_exams.closing; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.perio_exams.closing IS 'Cierre: noCharge (sin cobro hoy), nextVisit (booked|later, fecha, motivo) y reportSentAt.';


--
-- Name: COLUMN perio_exams.screening; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.perio_exams.screening IS 'Cribado PSR/BPE: codes por sextante (1–6: 0–4 o X) y star (sextantes con *).';


--
-- Name: perio_exams_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.perio_exams_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: perio_exams_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.perio_exams_id_seq OWNED BY public.perio_exams.id;


--
-- Name: perio_sites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.perio_sites (
    exam_id bigint NOT NULL,
    tooth smallint NOT NULL,
    side character(1) NOT NULL,
    site character(1) NOT NULL,
    pd_mm smallint,
    gm_mm smallint,
    cal_mm smallint GENERATED ALWAYS AS ((pd_mm + gm_mm)) STORED,
    bop boolean DEFAULT false NOT NULL,
    suppuration boolean DEFAULT false NOT NULL,
    plaque boolean DEFAULT false NOT NULL,
    source character varying(10) DEFAULT 'manual'::character varying NOT NULL,
    CONSTRAINT perio_sites_gm_mm_check CHECK (((gm_mm >= '-10'::integer) AND (gm_mm <= 15))),
    CONSTRAINT perio_sites_pd_mm_check CHECK (((pd_mm >= 0) AND (pd_mm <= 15))),
    CONSTRAINT perio_sites_side_check CHECK ((side = ANY (ARRAY['v'::bpchar, 'i'::bpchar]))),
    CONSTRAINT perio_sites_site_check CHECK ((site = ANY (ARRAY['D'::bpchar, 'C'::bpchar, 'M'::bpchar]))),
    CONSTRAINT perio_sites_source_check CHECK (((source)::text = ANY ((ARRAY['manual'::character varying, 'same'::character varying, 'dictation'::character varying])::text[])))
);


--
-- Name: COLUMN perio_sites.cal_mm; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.perio_sites.cal_mm IS 'Nivel de inserción clínica = PS + MG. Nulo mientras falte el margen.';


--
-- Name: perio_teeth; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.perio_teeth (
    exam_id bigint NOT NULL,
    tooth smallint NOT NULL,
    status character varying(10) NOT NULL,
    mobility smallint,
    furcation jsonb DEFAULT '{}'::jsonb NOT NULL,
    note text,
    CONSTRAINT perio_teeth_mobility_check CHECK (((mobility >= 0) AND (mobility <= 3))),
    CONSTRAINT perio_teeth_status_check CHECK (((status)::text = ANY ((ARRAY['present'::character varying, 'missing'::character varying, 'pontic'::character varying, 'implant'::character varying])::text[]))),
    CONSTRAINT perio_teeth_tooth_check CHECK (((((tooth / 10) >= 1) AND ((tooth / 10) <= 4)) AND ((((tooth)::integer % 10) >= 1) AND (((tooth)::integer % 10) <= 8))))
);


--
-- Name: periodontogramas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.periodontogramas (
    id bigint NOT NULL,
    paciente_id uuid NOT NULL,
    doctor_id uuid NOT NULL,
    fecha_creacion timestamp with time zone DEFAULT now() NOT NULL,
    notas_generales text
);


--
-- Name: TABLE periodontogramas; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.periodontogramas IS 'Representa una "foto" del estado periodontal en un momento dado.';


--
-- Name: periodontogramas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.periodontogramas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: periodontogramas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.periodontogramas_id_seq OWNED BY public.periodontogramas.id;


--
-- Name: permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.permissions (
    id integer NOT NULL,
    name text NOT NULL,
    description text,
    resource text,
    casl_action text,
    code text,
    module text,
    submenu text,
    permission_type text
);


--
-- Name: permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.permissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: permissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.permissions_id_seq OWNED BY public.permissions.id;


--
-- Name: prescription_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.prescription_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    content_html text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE prescription_templates; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.prescription_templates IS 'Plantillas reutilizables de receta médica. content_html lleva variables {{token}} sin resolver.';


--
-- Name: COLUMN prescription_templates.content_html; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.prescription_templates.content_html IS 'HTML con tokens: {{patient_name}}, {{medications_table}}, {{doctor_signature}}, etc.';


--
-- Name: quote_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quote_items (
    id integer NOT NULL,
    quote_id integer,
    service_id integer,
    quantity integer DEFAULT 1 NOT NULL,
    unit_price numeric(12,2) NOT NULL,
    total numeric(12,2) NOT NULL,
    tooth_number integer,
    gross_total numeric(12,2),
    discount_mode character varying(10),
    discount_value numeric(12,2),
    discount_amount numeric(12,2),
    created_by uuid,
    updated_by uuid,
    CONSTRAINT quote_items_discount_mode_check CHECK (((discount_mode IS NULL) OR ((discount_mode)::text = ANY ((ARRAY['percent'::character varying, 'amount'::character varying])::text[]))))
);


--
-- Name: COLUMN quote_items.tooth_number; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quote_items.tooth_number IS 'Número del diente tratado (opcional)';


--
-- Name: COLUMN quote_items.gross_total; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quote_items.gross_total IS 'unit_price × quantity, SIN descuento. NULL en filas anteriores a los descuentos ⇒ leer como = total.';


--
-- Name: COLUMN quote_items.discount_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quote_items.discount_mode IS '''percent'' o ''amount''. NULL ⇒ la línea no lleva descuento.';


--
-- Name: COLUMN quote_items.discount_value; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quote_items.discount_value IS 'El valor tal cual lo tecleó el usuario: 10 significa 10 % o 10 unidades de moneda según discount_mode.';


--
-- Name: COLUMN quote_items.discount_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quote_items.discount_amount IS 'Dinero efectivamente descontado en esta línea. Siempre total = gross_total - discount_amount.';


--
-- Name: quote_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.quote_items_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: quote_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.quote_items_id_seq OWNED BY public.quote_items.id;


--
-- Name: quotes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quotes (
    id integer NOT NULL,
    user_id uuid,
    total numeric(12,2) NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    billing_status character varying(20) DEFAULT 'not_invoiced'::character varying NOT NULL,
    payment_status character varying(20) DEFAULT 'not_paid'::character varying NOT NULL,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now(),
    currency character varying(3) DEFAULT 'UYU'::character varying NOT NULL,
    is_sales boolean DEFAULT true NOT NULL,
    doc_no character varying(50) DEFAULT public.generate_sequence_value('quote'::public.document_type_enum) NOT NULL,
    exchange_rate numeric(15,6) DEFAULT 1.000000 NOT NULL,
    notes text,
    external_id text,
    doctor_id uuid,
    gross_total numeric(12,2),
    discount_scope character varying(10),
    discount_mode character varying(10),
    discount_value numeric(12,2),
    discount_amount numeric(12,2),
    sede_id integer,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT quotes_discount_mode_check CHECK (((discount_mode IS NULL) OR ((discount_mode)::text = ANY ((ARRAY['percent'::character varying, 'amount'::character varying])::text[])))),
    CONSTRAINT quotes_discount_scope_check CHECK (((discount_scope IS NULL) OR ((discount_scope)::text = ANY ((ARRAY['line'::character varying, 'total'::character varying])::text[]))))
);


--
-- Name: COLUMN quotes.doctor_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quotes.doctor_id IS 'Médico (users.id con rol médico id=2) al que se atribuye el presupuesto. Opcional.';


--
-- Name: COLUMN quotes.gross_total; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quotes.gross_total IS 'Suma de gross_total de las líneas (bruto del documento). NULL ⇒ leer como = total.';


--
-- Name: COLUMN quotes.discount_scope; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quotes.discount_scope IS 'Cómo se aplicó el descuento en ESTE documento: ''line'' o ''total''. Foto del ajuste vigente al crearlo.';


--
-- Name: COLUMN quotes.discount_mode; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quotes.discount_mode IS 'Sólo con discount_scope = ''total'': ''percent'' o ''amount''.';


--
-- Name: COLUMN quotes.discount_value; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quotes.discount_value IS 'Sólo con discount_scope = ''total'': el valor tecleado por el usuario.';


--
-- Name: COLUMN quotes.discount_amount; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.quotes.discount_amount IS 'Descuento total del documento. Con scope ''line'' es la suma de las líneas. El importe ya está repartido en items.total.';


--
-- Name: quotes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.quotes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: quotes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.quotes_id_seq OWNED BY public.quotes.id;


--
-- Name: reminder_series; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reminder_series (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    type character varying DEFAULT 'reminder'::character varying NOT NULL,
    calendar_id bigint,
    title text NOT NULL,
    description text,
    color character varying,
    priority character varying DEFAULT 'MEDIUM'::character varying NOT NULL,
    visibility character varying DEFAULT 'clinic'::character varying NOT NULL,
    is_all_day boolean DEFAULT false NOT NULL,
    raise_alert boolean DEFAULT false NOT NULL,
    anchor_start timestamp without time zone NOT NULL,
    duration_minutes integer NOT NULL,
    freq character varying NOT NULL,
    rec_interval integer DEFAULT 1 NOT NULL,
    byweekday smallint[],
    by_month_day smallint,
    end_mode character varying DEFAULT 'never'::character varying NOT NULL,
    until_date date,
    occurrence_count integer,
    is_active boolean DEFAULT true NOT NULL,
    generated_until timestamp without time zone,
    created_by uuid,
    created_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    CONSTRAINT reminder_series_all_day_check CHECK (((is_all_day = false) OR ((anchor_start)::time without time zone = '00:00:00'::time without time zone))),
    CONSTRAINT reminder_series_duration_check CHECK ((duration_minutes > 0)),
    CONSTRAINT reminder_series_end_logic CHECK (((((end_mode)::text = 'never'::text) AND (until_date IS NULL) AND (occurrence_count IS NULL)) OR (((end_mode)::text = 'until'::text) AND (until_date IS NOT NULL) AND (occurrence_count IS NULL)) OR (((end_mode)::text = 'count'::text) AND (occurrence_count >= 1) AND (until_date IS NULL)))),
    CONSTRAINT reminder_series_freq_logic CHECK ((((rec_interval >= 1) AND (rec_interval <= 52)) AND ((((freq)::text = 'DAILY'::text) AND (byweekday IS NULL) AND (by_month_day IS NULL)) OR (((freq)::text = 'WEEKLY'::text) AND (byweekday IS NOT NULL) AND ((array_length(byweekday, 1) >= 1) AND (array_length(byweekday, 1) <= 7)) AND (byweekday <@ ARRAY[(1)::smallint, (2)::smallint, (3)::smallint, (4)::smallint, (5)::smallint, (6)::smallint, (7)::smallint]) AND (by_month_day IS NULL)) OR (((freq)::text = 'MONTHLY'::text) AND ((by_month_day >= 1) AND (by_month_day <= 31)) AND (byweekday IS NULL))))),
    CONSTRAINT reminder_series_priority_check CHECK (((priority)::text = ANY (ARRAY['LOW'::text, 'MEDIUM'::text, 'HIGH'::text]))),
    CONSTRAINT reminder_series_type_check CHECK (((type)::text = ANY (ARRAY['note'::text, 'reminder'::text]))),
    CONSTRAINT reminder_series_visibility_check CHECK (((visibility)::text = ANY (ARRAY['personal'::text, 'clinic'::text])))
);


--
-- Name: TABLE reminder_series; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.reminder_series IS 'Plantilla + regla de repetición de una serie de notas/recordatorios. Las ocurrencias son filas reales de `reminders` con series_id apuntando acá.';


--
-- Name: role_channel_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_channel_permissions (
    role_id integer NOT NULL,
    channel_id integer NOT NULL,
    allowed boolean DEFAULT true,
    restrictions jsonb
);


--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_permissions (
    role_id integer NOT NULL,
    permission_id integer NOT NULL,
    create_uid uuid,
    write_uid uuid
);


--
-- Name: roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.roles (
    id integer NOT NULL,
    name text NOT NULL,
    description text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    is_default boolean DEFAULT false NOT NULL
);


--
-- Name: roles_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.roles_id_seq OWNED BY public.roles.id;


--
-- Name: sedes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sedes (
    id integer NOT NULL,
    clinic_id integer NOT NULL,
    name character varying(255) NOT NULL,
    address text,
    phone character varying(50),
    email character varying(255),
    is_active boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now(),
    updated_at timestamp without time zone DEFAULT now()
);


--
-- Name: sedes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sedes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sedes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sedes_id_seq OWNED BY public.sedes.id;


--
-- Name: sequence_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sequence_notes (
    id integer NOT NULL,
    sequence_id integer NOT NULL,
    appointment_id integer,
    author_id uuid NOT NULL,
    content text NOT NULL,
    attachments jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


--
-- Name: sequence_notes_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sequence_notes_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sequence_notes_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sequence_notes_id_seq OWNED BY public.sequence_notes.id;


--
-- Name: sequences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sequences (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    current_counter bigint DEFAULT 1 NOT NULL,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    document_type public.document_type_enum NOT NULL,
    pattern character varying(255) NOT NULL,
    reset_period public.reset_period_enum DEFAULT 'never'::public.reset_period_enum NOT NULL
);


--
-- Name: sequences_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sequences_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sequences_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sequences_id_seq OWNED BY public.sequences.id;


--
-- Name: service_aesthetic_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_aesthetic_config (
    service_id integer NOT NULL,
    unit_id integer,
    marking_tool character varying(10) DEFAULT 'point'::character varying NOT NULL,
    default_quantity numeric(12,4),
    default_depth character varying(30),
    default_technique character varying(30),
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_by uuid,
    max_per_session numeric(12,4),
    min_interval_days integer,
    follow_up_days integer,
    follow_up_label character varying(120),
    aftercare text,
    CONSTRAINT service_aesthetic_config_default_quantity_check CHECK (((default_quantity IS NULL) OR (default_quantity > (0)::numeric))),
    CONSTRAINT service_aesthetic_config_follow_up_days_check CHECK (((follow_up_days IS NULL) OR (follow_up_days > 0))),
    CONSTRAINT service_aesthetic_config_marking_tool_check CHECK (((marking_tool)::text = ANY ((ARRAY['point'::character varying, 'area'::character varying, 'line'::character varying])::text[]))),
    CONSTRAINT service_aesthetic_config_max_per_session_check CHECK (((max_per_session IS NULL) OR (max_per_session > (0)::numeric))),
    CONSTRAINT service_aesthetic_config_min_interval_days_check CHECK (((min_interval_days IS NULL) OR (min_interval_days > 0)))
);


--
-- Name: TABLE service_aesthetic_config; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.service_aesthetic_config IS 'Servicios que se marcan en la ficha estética: unidad de la dosis y herramienta de marcado (point = un clic, area = polígono).';


--
-- Name: COLUMN service_aesthetic_config.unit_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.service_aesthetic_config.unit_id IS 'Copia de service_catalog.unit_id al guardar la configuración (la vigente es la del servicio).';


--
-- Name: service_catalog_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.service_catalog_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: service_catalog_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.service_catalog_id_seq OWNED BY public.service_catalog.id;


--
-- Name: service_consent_templates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.service_consent_templates (
    service_id integer NOT NULL,
    title character varying(255) DEFAULT ''::character varying NOT NULL,
    body text NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    updated_by uuid
);


--
-- Name: TABLE service_consent_templates; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.service_consent_templates IS 'Texto del consentimiento informado de cada servicio. Variables {{patient_name}}, {{doctor_name}}, {{service_name}}, {{product_name}}, {{session_date}}: las reemplaza el frontend al firmar.';


--
-- Name: sesiones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sesiones (
    id integer NOT NULL,
    paciente_id uuid NOT NULL,
    fecha_sesion timestamp with time zone NOT NULL,
    descripcion character varying(255),
    notas text,
    estado_odontograma jsonb NOT NULL,
    doctor_id uuid DEFAULT '00000000-0000-0000-0000-000000000000'::uuid NOT NULL,
    tratamientos jsonb,
    proximo_control_desc text,
    fecha_proximo_control timestamp with time zone,
    appointment_id integer,
    invoice_id integer,
    external_id text,
    created_by uuid,
    updated_by uuid
);


--
-- Name: COLUMN sesiones.invoice_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.sesiones.invoice_id IS 'Factura vinculada a esta sesión de odontograma. Si existe, el Cobro Rápido la reutiliza en lugar de crear una nueva.';


--
-- Name: sesiones_clinicas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sesiones_clinicas (
    id bigint NOT NULL,
    paciente_id uuid NOT NULL,
    doctor_id uuid NOT NULL,
    fecha_sesion timestamp with time zone DEFAULT now() NOT NULL,
    procedimiento_realizado text,
    plan_proxima_cita text,
    diagnostico text,
    notas_clinicas text,
    fecha_proxima_cita timestamp with time zone,
    quote_id integer,
    appointment_id integer,
    invoice_id integer,
    external_id text,
    color character varying(255),
    pieza character varying(255),
    created_by uuid,
    updated_by uuid
);


--
-- Name: TABLE sesiones_clinicas; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.sesiones_clinicas IS 'El corazón del historial, cada registro es una visita o sesión.';


--
-- Name: COLUMN sesiones_clinicas.invoice_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.sesiones_clinicas.invoice_id IS 'Factura vinculada a esta sesión clínica. Si existe, el Cobro Rápido la reutiliza en lugar de crear una nueva.';


--
-- Name: sesiones_clinicas_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sesiones_clinicas_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sesiones_clinicas_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sesiones_clinicas_id_seq OWNED BY public.sesiones_clinicas.id;


--
-- Name: sesiones_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.sesiones_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: sesiones_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.sesiones_id_seq OWNED BY public.sesiones.id;


--
-- Name: sticky_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.sticky_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    text text NOT NULL,
    color character varying(20) DEFAULT 'yellow'::character varying NOT NULL,
    created_by uuid NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    actions jsonb DEFAULT '[]'::jsonb NOT NULL,
    redirects jsonb DEFAULT '[]'::jsonb NOT NULL
);


--
-- Name: study_order_booking_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_order_booking_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    study_order_id uuid NOT NULL,
    token_hash character varying(64) NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    max_uses smallint DEFAULT 1 NOT NULL,
    used_count smallint DEFAULT 0 NOT NULL,
    last_used_at timestamp without time zone,
    revoked_at timestamp without time zone,
    created_by uuid,
    created_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    CONSTRAINT study_order_booking_tokens_uses_check CHECK ((max_uses > 0))
);


--
-- Name: TABLE study_order_booking_tokens; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.study_order_booking_tokens IS 'Link por el que el paciente elige horario para una orden concreta, sin cuenta.';


--
-- Name: COLUMN study_order_booking_tokens.token_hash; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_booking_tokens.token_hash IS 'sha256 del token en hexadecimal. El token en claro se devuelve UNA sola vez al generarlo y nunca se guarda, igual que users.login_code del portal de pacientes.';


--
-- Name: COLUMN study_order_booking_tokens.max_uses; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_booking_tokens.max_uses IS 'Una orden puede necesitar varias citas: con max_uses > 1 el paciente vuelve a entrar con el mismo link para agendar lo que le quedó pendiente.';


--
-- Name: study_order_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_order_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    study_order_id uuid NOT NULL,
    event_type character varying(40) NOT NULL,
    actor_id uuid,
    actor_kind character varying(20) DEFAULT 'user'::character varying NOT NULL,
    appointment_id integer,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    CONSTRAINT study_order_events_actor_kind_check CHECK (((actor_kind)::text = ANY ((ARRAY['user'::character varying, 'patient'::character varying, 'system'::character varying])::text[]))),
    CONSTRAINT study_order_events_type_check CHECK (((event_type)::text = ANY ((ARRAY['assigned'::character varying, 'rescheduled'::character varying, 'session_saved'::character varying, 'updated'::character varying, 'submitted'::character varying, 'appointment_cancelled'::character varying, 'status_changed'::character varying, 'patient_booked'::character varying, 'review_updated'::character varying, 'cancelled'::character varying, 'unassigned'::character varying, 'acknowledged'::character varying, 'created'::character varying, 'appointment_updated'::character varying, 'completed'::character varying, 'link_created'::character varying, 'reopened'::character varying, 'scheduled'::character varying])::text[])))
);


--
-- Name: TABLE study_order_events; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.study_order_events IS 'Historial de la orden: una fila por hecho, con quién y cuándo. No reemplaza a las columnas de estado de study_orders — esas siguen siendo la verdad del estado actual; esto es cómo se llegó hasta acá.';


--
-- Name: COLUMN study_order_events.actor_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_events.actor_id IS 'Usuario que provocó el evento. NULL con actor_kind patient (el link público no tiene cuenta) o system (el cron de reconciliación).';


--
-- Name: COLUMN study_order_events.metadata; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_events.metadata IS 'Detalle para pintar la tarjeta sin volver a consultar: from/to de un reagendado, reason de una anulación, service_names, etc.';


--
-- Name: study_order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_order_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    study_order_id uuid NOT NULL,
    service_id integer NOT NULL,
    service_name character varying(255) NOT NULL,
    section_code character varying(30) NOT NULL,
    sort_order smallint DEFAULT 0 NOT NULL,
    quantity smallint DEFAULT 1 NOT NULL,
    modifiers jsonb DEFAULT '{}'::jsonb NOT NULL,
    notes text,
    is_cancelled boolean DEFAULT false NOT NULL,
    cancellation_reason text,
    created_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    updated_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT study_order_items_quantity_check CHECK ((quantity > 0))
);


--
-- Name: TABLE study_order_items; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.study_order_items IS 'Un servicio pedido dentro de una orden. Apunta a service_catalog, que es el mismo catálogo que usan la agenda y la facturación.';


--
-- Name: COLUMN study_order_items.service_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_items.service_name IS 'Nombre del servicio al momento del pedido. Denormalizado a propósito: si mañana se renombra el servicio, la orden impresa sigue diciendo lo que el doctor pidió.';


--
-- Name: COLUMN study_order_items.section_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_items.section_code IS 'miscellaneous_categories.code de la sección del formulario (RX-INTRA, CONEBEAM, ...). Evita rearmar el agrupado con un join en cada lectura.';


--
-- Name: COLUMN study_order_items.modifiers; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_items.modifiers IS 'Modificadores de la línea: {"tecnica":["frankfort"],"arcada":["escaneo-superior"]}. Códigos validados contra study_order_options.';


--
-- Name: study_order_options; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_order_options (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    option_kind character varying(20) NOT NULL,
    code character varying(60) NOT NULL,
    label character varying(160) NOT NULL,
    section_code character varying(30),
    service_id integer,
    group_code character varying(40),
    input_type character varying(20) DEFAULT 'checkbox'::character varying NOT NULL,
    sort_order smallint DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    external_id character varying(120),
    created_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    updated_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT study_order_options_input_check CHECK (((input_type)::text = ANY ((ARRAY['checkbox'::character varying, 'radio'::character varying, 'text'::character varying, 'textarea'::character varying, 'date'::character varying])::text[]))),
    CONSTRAINT study_order_options_kind_check CHECK (((option_kind)::text = ANY ((ARRAY['modifier'::character varying, 'text'::character varying, 'region_group'::character varying, 'delivery'::character varying])::text[])))
);


--
-- Name: TABLE study_order_options; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.study_order_options IS 'Vocabulario del formulario de orden: modificadores, campos de texto, odontogramas y medios de entrega. Se siembra desde scripts/sql/orden-mapping.json con scripts/generate-study-order-options.mjs. Estar en BD permite agregar una opción sin un deploy del front.';


--
-- Name: COLUMN study_order_options.section_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_options.section_code IS 'Ámbito sección (miscellaneous_categories.code). NULL con service_id NULL = ámbito orden.';


--
-- Name: COLUMN study_order_options.service_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_options.service_id IS 'Ámbito línea: el modificador sólo aplica a este servicio.';


--
-- Name: COLUMN study_order_options.group_code; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_options.group_code IS 'Agrupa opciones excluyentes o afines: tecnica, arcada, espesor, borde, indicacion_clinica.';


--
-- Name: COLUMN study_order_options.external_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_order_options.external_id IS 'Clave de idempotencia del seed: ci-orden:opt:<code>.';


--
-- Name: study_order_review_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_order_review_items (
    id bigint NOT NULL,
    study_order_id uuid NOT NULL,
    source character varying(30) DEFAULT 'whatsapp'::character varying NOT NULL,
    code character varying(40) NOT NULL,
    field character varying(160) DEFAULT ''::character varying NOT NULL,
    label text NOT NULL,
    value_read text,
    confidence numeric(4,3),
    detail text,
    blocking boolean DEFAULT true NOT NULL,
    status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    resolution_note text,
    reviewed_by uuid,
    reviewed_at timestamp without time zone,
    created_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    CONSTRAINT study_order_review_items_status_check CHECK (((status)::text = ANY ((ARRAY['pending'::character varying, 'confirmed'::character varying, 'corrected'::character varying, 'dismissed'::character varying])::text[])))
);


--
-- Name: TABLE study_order_review_items; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.study_order_review_items IS 'Datos que el agente de WhatsApp no tuvo claros al leer una orden de estudio; recepción los revisa contra el original.';


--
-- Name: study_order_review_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.study_order_review_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: study_order_review_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.study_order_review_items_id_seq OWNED BY public.study_order_review_items.id;


--
-- Name: study_orders_number_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.study_orders_number_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: study_orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_number character varying(20) DEFAULT ((('OE-'::text || to_char(now(), 'YYYY'::text)) || '-'::text) || lpad((nextval('public.study_orders_number_seq'::regclass))::text, 6, '0'::text)) NOT NULL,
    doctor_id uuid,
    patient_id uuid,
    patient_name character varying(255) NOT NULL,
    patient_document character varying(50),
    patient_email character varying(255),
    patient_phone character varying(50),
    status character varying(20) DEFAULT 'draft'::character varying NOT NULL,
    regions jsonb DEFAULT '{}'::jsonb NOT NULL,
    section_modifiers jsonb DEFAULT '{}'::jsonb NOT NULL,
    texts jsonb DEFAULT '{}'::jsonb NOT NULL,
    delivery_methods jsonb DEFAULT '[]'::jsonb NOT NULL,
    clinical_notes text,
    preferred_sede_id integer,
    submitted_at timestamp without time zone,
    acknowledged_at timestamp without time zone,
    acknowledged_by uuid,
    completed_at timestamp without time zone,
    cancelled_at timestamp without time zone,
    cancellation_reason text,
    created_by uuid,
    created_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    updated_at timestamp without time zone DEFAULT (now() AT TIME ZONE 'America/Montevideo'::text) NOT NULL,
    updated_by uuid,
    source character varying(20) DEFAULT 'portal'::character varying NOT NULL,
    referring_doctor_name character varying(255),
    source_intake_id uuid,
    review_items jsonb DEFAULT '[]'::jsonb NOT NULL,
    assigned_to uuid,
    assigned_at timestamp without time zone,
    assigned_by uuid,
    delivered_at timestamp without time zone,
    delivered_by uuid,
    CONSTRAINT study_orders_review_items_array_check CHECK ((jsonb_typeof(review_items) = 'array'::text)),
    CONSTRAINT study_orders_source_check CHECK (((source)::text = ANY ((ARRAY['portal'::character varying, 'whatsapp'::character varying])::text[]))),
    CONSTRAINT study_orders_status_check CHECK (((status)::text = ANY ((ARRAY['draft'::character varying, 'confirmed'::character varying, 'pending_scheduling'::character varying, 'scheduled'::character varying, 'patient_present'::character varying, 'in_execution'::character varying, 'completed'::character varying, 'delivered'::character varying, 'cancelled'::character varying])::text[])))
);


--
-- Name: TABLE study_orders; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.study_orders IS 'Orden de estudio que un odontólogo derivador envía a la clínica. Reemplaza el formulario web suelto de clinicaimagen.uy/ordenes.';


--
-- Name: COLUMN study_orders.doctor_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.doctor_id IS 'Odontólogo derivador (users.id), OPCIONAL. Cuando existe es el mismo valor que va a appointments.assignee_id de las citas que genere: en Clínica Imagen el doctor de la cita es quien derivó, no el técnico que ejecuta. Nulo en las órdenes creadas por el agente de WhatsApp: no se vincula a ningún doctor; el nombre del papel queda en referring_doctor_name.';


--
-- Name: COLUMN study_orders.patient_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.patient_id IS 'users.id del paciente. Se resuelve al crear la orden buscando por documento; si no existe se crea inline con los datos mínimos.';


--
-- Name: COLUMN study_orders.patient_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.patient_name IS 'Nombre tal como lo escribió el derivador. Se conserva denormalizado para que la orden impresa sobreviva a cambios en la ficha del paciente.';


--
-- Name: COLUMN study_orders.status; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.status IS 'Estado de la orden (9 valores, ver study_order_transition_allowed). Desde "scheduled" hasta "completed" lo mueven las citas vía study_order_sync(); el resto, una persona.';


--
-- Name: COLUMN study_orders.regions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.regions IS 'Piezas dentarias por sección: {"RX-INTRA":["16","17"],"CONEBEAM":["36"]}. El formulario tiene un odontograma por sección, no por línea.';


--
-- Name: COLUMN study_orders.section_modifiers; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.section_modifiers IS 'Modificadores de alcance sección: {"CONEBEAM":{"indicacion_clinica":["est-tipo-implante"]}}. Los códigos se validan contra study_order_options.';


--
-- Name: COLUMN study_orders.texts; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.texts IS 'Los 14 campos de texto libre del formulario, indexados por code de study_order_options.';


--
-- Name: COLUMN study_orders.preferred_sede_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.preferred_sede_id IS 'Sede sugerida por el derivador. No obliga: la sede real sale del calendario de la cita.';


--
-- Name: COLUMN study_orders.submitted_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.submitted_at IS 'Cuándo se confirmó la orden (salió de borrador).';


--
-- Name: COLUMN study_orders.acknowledged_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.acknowledged_at IS 'Cuándo la recepción tomó la orden. Es lo que la saca del bucket "nueva" en la bandeja: hace de paso de revisión previa sin necesidad de un estado persistido.';


--
-- Name: COLUMN study_orders.source; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.source IS 'Canal por el que entró la orden: portal (la crea un usuario en Invoke) o whatsapp (la crea el agente a partir de una foto o PDF).';


--
-- Name: COLUMN study_orders.referring_doctor_name; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.referring_doctor_name IS 'Nombre del doctor tal como figura en la orden en papel. Sólo referencia: NO está vinculado a ningún usuario. Lo completa el agente de WhatsApp.';


--
-- Name: COLUMN study_orders.source_intake_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.source_intake_id IS 'whatsapp_order_intakes de donde salió la orden (fotos originales, extracción y validación). Nulo para las órdenes del portal.';


--
-- Name: COLUMN study_orders.review_items; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.review_items IS 'Datos que el agente de WhatsApp no tuvo claros al leer la orden; recepción los revisa contra el original.';


--
-- Name: COLUMN study_orders.assigned_to; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.assigned_to IS 'Responsable de la orden en la clínica (users.id), para revisarla y llevarla adelante. NULL = sin asignar. Solo usuarios con STUDY_ORDERS_VIEW_ALL (lo valida /study-orders/assign).';


--
-- Name: COLUMN study_orders.assigned_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.assigned_at IS 'Cuándo se asignó al responsable actual (hora de Montevideo, como el resto de la tabla).';


--
-- Name: COLUMN study_orders.assigned_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.assigned_by IS 'Quién asignó al responsable actual (users.id).';


--
-- Name: COLUMN study_orders.delivered_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.delivered_at IS 'Cuándo se marcó como entregada (hora de Montevideo).';


--
-- Name: COLUMN study_orders.delivered_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.study_orders.delivered_by IS 'Quién la marcó como entregada (users.id).';


--
-- Name: subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    clinic_id uuid NOT NULL,
    license_id uuid NOT NULL,
    subscription_type text NOT NULL,
    start_date date NOT NULL,
    end_date date NOT NULL,
    max_doctors integer DEFAULT 0 NOT NULL,
    max_receptionists integer DEFAULT 0 NOT NULL,
    max_admins integer DEFAULT 0 NOT NULL,
    max_super_admins integer DEFAULT 0 NOT NULL,
    max_monthly_new_patients integer DEFAULT 0 NOT NULL,
    ai_access text DEFAULT 'none'::text NOT NULL,
    notes text,
    issued_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT subscriptions_ai_access_check CHECK ((ai_access = ANY (ARRAY['full'::text, 'doctors_only'::text, 'none'::text]))),
    CONSTRAINT subscriptions_subscription_type_check CHECK ((subscription_type = ANY (ARRAY['monthly'::text, 'annual'::text, 'custom'::text])))
);


--
-- Name: system_configurations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.system_configurations (
    id integer NOT NULL,
    key text NOT NULL,
    value text NOT NULL,
    data_type text DEFAULT 'string'::text,
    description text,
    is_public boolean DEFAULT false,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by uuid,
    CONSTRAINT system_configurations_data_type_check CHECK ((data_type = ANY (ARRAY['string'::text, 'number'::text, 'boolean'::text, 'json'::text, 'array'::text])))
);


--
-- Name: system_configurations_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.system_configurations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: system_configurations_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.system_configurations_id_seq OWNED BY public.system_configurations.id;


--
-- Name: token_blacklist; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.token_blacklist (
    id integer NOT NULL,
    token text NOT NULL,
    user_id uuid,
    blacklisted_at timestamp without time zone NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);


--
-- Name: token_blacklist_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.token_blacklist_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: token_blacklist_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.token_blacklist_id_seq OWNED BY public.token_blacklist.id;


--
-- Name: tratamientos_sesion; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tratamientos_sesion (
    id bigint NOT NULL,
    sesion_id bigint NOT NULL,
    numero_diente integer,
    descripcion_tratamiento character varying(255) NOT NULL,
    is_for_next_session boolean DEFAULT false NOT NULL,
    service_catalog_id integer,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT tratamientos_sesion_numero_diente_check CHECK (((numero_diente >= 11) AND (numero_diente <= 85)))
);


--
-- Name: TABLE tratamientos_sesion; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.tratamientos_sesion IS 'Detalla los tratamientos específicos realizados en una sesión y a qué dientes afectaron.';


--
-- Name: tratamientos_sesion_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tratamientos_sesion_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tratamientos_sesion_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tratamientos_sesion_id_seq OWNED BY public.tratamientos_sesion.id;


--
-- Name: treatment_seq_steps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_seq_steps (
    id integer NOT NULL,
    sequence_id integer NOT NULL,
    step_position smallint NOT NULL,
    step_name character varying(255) NOT NULL,
    milestone_status character varying(20) DEFAULT 'pending'::character varying NOT NULL,
    is_lab_pending boolean DEFAULT false NOT NULL,
    scheduled_date date,
    duration_minutes integer,
    notes text,
    appointment_id integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    sesion_id integer,
    created_by uuid,
    updated_by uuid
);


--
-- Name: treatment_seq_steps_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.treatment_seq_steps_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: treatment_seq_steps_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.treatment_seq_steps_id_seq OWNED BY public.treatment_seq_steps.id;


--
-- Name: treatment_sequences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_sequences (
    id integer NOT NULL,
    patient_id uuid NOT NULL,
    service_id integer NOT NULL,
    started_by uuid NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    started_at date DEFAULT CURRENT_DATE NOT NULL,
    expected_end_at date,
    notes text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    created_by uuid,
    updated_by uuid,
    CONSTRAINT chk_seq_status CHECK (((status)::text = ANY ((ARRAY['active'::character varying, 'completed'::character varying, 'abandoned'::character varying, 'paused'::character varying])::text[])))
);


--
-- Name: treatment_sequences_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.treatment_sequences_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: treatment_sequences_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.treatment_sequences_id_seq OWNED BY public.treatment_sequences.id;


--
-- Name: treatment_steps; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.treatment_steps (
    id integer NOT NULL,
    service_id integer NOT NULL,
    "position" smallint NOT NULL,
    step_name character varying(150) NOT NULL,
    offset_min_days integer DEFAULT 0 NOT NULL,
    offset_max_days integer DEFAULT 0 NOT NULL,
    required_role character varying(80),
    is_lab_dependent boolean DEFAULT false NOT NULL,
    notes text,
    created_by uuid,
    updated_by uuid
);


--
-- Name: treatment_steps_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.treatment_steps_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: treatment_steps_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.treatment_steps_id_seq OWNED BY public.treatment_steps.id;


--
-- Name: user_app_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_app_preferences (
    user_id uuid NOT NULL,
    preferences jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: user_balances; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_balances (
    user_id uuid NOT NULL,
    total_invoiced jsonb DEFAULT '{}'::jsonb,
    total_paid jsonb DEFAULT '{}'::jsonb,
    current_debt jsonb DEFAULT '{}'::jsonb,
    available_balance jsonb DEFAULT '{}'::jsonb,
    last_updated_at timestamp without time zone DEFAULT now()
);


--
-- Name: user_clinics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_clinics (
    user_id uuid NOT NULL,
    clinic_id integer NOT NULL,
    "position" text,
    is_primary boolean DEFAULT false,
    start_date date DEFAULT CURRENT_DATE,
    end_date date
);


--
-- Name: user_communication_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_communication_preferences (
    id integer NOT NULL,
    user_id uuid NOT NULL,
    category_slug text NOT NULL,
    is_enabled boolean DEFAULT true,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    channel_slug text NOT NULL
);


--
-- Name: user_communication_preferences_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_communication_preferences_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: user_communication_preferences_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_communication_preferences_id_seq OWNED BY public.user_communication_preferences.id;


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    user_id uuid NOT NULL,
    role_id integer NOT NULL,
    create_uid uuid,
    write_uid uuid,
    is_active boolean DEFAULT true
);


--
-- Name: user_services; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_services (
    user_id uuid NOT NULL,
    service_id integer NOT NULL,
    enabled boolean DEFAULT true,
    custom_price numeric(10,2),
    duration_minutes integer
);


--
-- Name: v_alert_invoices; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_alert_invoices AS
 WITH applied AS (
         SELECT x.invoice_id,
            sum(x.amount) AS amount
           FROM ( SELECT p.invoice_id,
                    abs(COALESCE(p.converted_amount, p.amount)) AS amount
                   FROM public.payments p
                  WHERE (p.invoice_id IS NOT NULL)
                UNION ALL
                 SELECT pa.invoice_id,
                    abs(COALESCE(pa.target_amount, pa.amount)) AS abs
                   FROM public.payment_allocations pa
                UNION ALL
                 SELECT ia.target_id,
                    abs(COALESCE(ia.target_amount, ia.amount)) AS abs
                   FROM public.invoice_allocations ia) x
          GROUP BY x.invoice_id
        ), payment_alloc AS (
         SELECT pa.payment_id,
            sum(abs(pa.amount)) AS amount
           FROM public.payment_allocations pa
          GROUP BY pa.payment_id
        ), credit_note_alloc AS (
         SELECT ia.source_id,
            sum(abs(ia.amount)) AS amount
           FROM public.invoice_allocations ia
          GROUP BY ia.source_id
        ), credit_note_refund AS (
         SELECT p.invoice_id,
            sum(abs(COALESCE(p.converted_amount, p.amount))) AS amount
           FROM (public.payments p
             JOIN public.invoices nc ON (((nc.id = p.invoice_id) AND ((nc.type)::text = 'credit_note'::text))))
          GROUP BY p.invoice_id
        ), available_credit AS (
         SELECT s.user_id,
            s.currency,
            s.is_sales,
            sum(s.remaining) AS amount
           FROM ( SELECT p.user_id,
                    p.currency,
                    p.is_sales,
                    (abs(p.amount) - COALESCE(pa.amount, (0)::numeric)) AS remaining
                   FROM (public.payments p
                     LEFT JOIN payment_alloc pa ON ((pa.payment_id = p.id)))
                  WHERE (p.invoice_id IS NULL)
                UNION ALL
                 SELECT nc.user_id,
                    nc.currency,
                    nc.is_sales,
                    ((abs(nc.total) - COALESCE(ca.amount, (0)::numeric)) - COALESCE(cr.amount, (0)::numeric))
                   FROM ((public.invoices nc
                     LEFT JOIN credit_note_alloc ca ON ((ca.source_id = nc.id)))
                     LEFT JOIN credit_note_refund cr ON ((cr.invoice_id = nc.id)))
                  WHERE (((nc.type)::text = 'credit_note'::text) AND ((nc.status)::text = 'booked'::text))) s
          WHERE (s.remaining > (0)::numeric)
          GROUP BY s.user_id, s.currency, s.is_sales
        ), base AS (
         SELECT i.id,
            i.order_id,
            i.total,
            i.status,
            i.created_at,
            i.paid_amount,
            i.currency,
            i.is_sales,
            i.invoice_ref,
            i.user_id,
            i.type,
            i.parent_id,
            i.reason,
            i.payment_state,
            i.due_date,
            i.doc_no,
            i.notes,
            i.is_historical,
            i.external_id,
            i.doctor_id,
            i.gross_total,
            i.discount_scope,
            i.discount_mode,
            i.discount_value,
            i.discount_amount,
            i.sede_id,
            i.created_by,
            i.updated_by,
            COALESCE(a.amount, (0)::numeric) AS applied_amount,
            GREATEST((abs(i.total) - COALESCE(a.amount, (0)::numeric)), (0)::numeric) AS residual_amount
           FROM (public.invoices i
             LEFT JOIN applied a ON ((a.invoice_id = i.id)))
          WHERE ((i.type)::text = 'invoice'::text)
        ), fifo AS (
         SELECT b.id,
            COALESCE(c_1.amount, (0)::numeric) AS available_credit,
            sum(b.residual_amount) OVER (PARTITION BY b.user_id, b.currency, b.is_sales) AS open_balance,
            (sum(b.residual_amount) OVER (PARTITION BY b.user_id, b.currency, b.is_sales ORDER BY b.due_date, b.created_at, b.id) - b.residual_amount) AS prior_open
           FROM (base b
             LEFT JOIN available_credit c_1 ON (((c_1.user_id = b.user_id) AND ((c_1.currency)::text = (b.currency)::text) AND (c_1.is_sales = b.is_sales))))
          WHERE (((b.status)::text = 'booked'::text) AND (b.residual_amount > (0)::numeric))
        ), calc AS (
         SELECT b.id,
            b.order_id,
            b.total,
            b.status,
            b.created_at,
            b.paid_amount,
            b.currency,
            b.is_sales,
            b.invoice_ref,
            b.user_id,
            b.type,
            b.parent_id,
            b.reason,
            b.payment_state,
            b.due_date,
            b.doc_no,
            b.notes,
            b.is_historical,
            b.external_id,
            b.doctor_id,
            b.gross_total,
            b.discount_scope,
            b.discount_mode,
            b.discount_value,
            b.discount_amount,
            b.sede_id,
            b.created_by,
            b.updated_by,
            b.applied_amount,
            b.residual_amount,
            COALESCE(f.available_credit, ac.amount, (0)::numeric) AS patient_available_credit,
            COALESCE(f.open_balance, (0)::numeric) AS patient_open_balance,
            LEAST(b.residual_amount, GREATEST((COALESCE(f.available_credit, (0)::numeric) - COALESCE(f.prior_open, (0)::numeric)), (0)::numeric)) AS credit_covered_amount
           FROM ((base b
             LEFT JOIN fifo f ON ((f.id = b.id)))
             LEFT JOIN available_credit ac ON (((f.id IS NULL) AND (ac.user_id = b.user_id) AND ((ac.currency)::text = (b.currency)::text) AND (ac.is_sales = b.is_sales))))
        ), clinic_fx AS (
         SELECT cl.currency AS primary_currency,
            cl.secondary_currency,
            ( SELECT r.rate
                   FROM ( SELECT s.status,
                            s.opened_at,
                                CASE
                                    WHEN ((s.opening_details ->> 'date_rate'::text) ~ '^[0-9]+(\.[0-9]+)?$'::text) THEN ((s.opening_details ->> 'date_rate'::text))::numeric
                                    ELSE NULL::numeric
                                END AS rate
                           FROM public.cash_sessions s) r
                  WHERE (r.rate > (0)::numeric)
                  ORDER BY ((r.status)::text = 'OPEN'::text) DESC, r.opened_at DESC
                 LIMIT 1) AS rate
           FROM (( SELECT 1 AS "?column?") one
             LEFT JOIN LATERAL ( SELECT c_1.currency,
                    c_1.secondary_currency
                   FROM public.clinic c_1
                 LIMIT 1) cl ON (true))
        ), credit_left AS (
         SELECT ac.user_id,
            ac.currency,
            ac.is_sales,
            (ac.amount - COALESCE(used.amount, (0)::numeric)) AS amount
           FROM (available_credit ac
             LEFT JOIN ( SELECT c_1.user_id,
                    c_1.currency,
                    c_1.is_sales,
                    sum(c_1.credit_covered_amount) AS amount
                   FROM calc c_1
                  GROUP BY c_1.user_id, c_1.currency, c_1.is_sales) used ON (((used.user_id = ac.user_id) AND ((used.currency)::text = (ac.currency)::text) AND (used.is_sales = ac.is_sales))))
        ), open_invoices AS (
         SELECT c_1.id,
            c_1.user_id,
            c_1.is_sales,
            c_1.currency,
            c_1.due_date,
            c_1.created_at,
            (c_1.residual_amount - c_1.credit_covered_amount) AS residual
           FROM calc c_1
          WHERE ((c_1.residual_amount - c_1.credit_covered_amount) > 0.01)
        ), foreign_credit_groups AS (
         SELECT g.user_id,
            g.is_sales,
            g.currency,
            string_agg((((cl.currency)::text || ' '::text) || to_char(cl.amount, 'FM999999999990.00'::text)), ', '::text ORDER BY cl.currency) AS detail,
            sum(cv.converted) AS converted_amount,
            bool_or((cv.converted IS NULL)) AS has_unconvertible,
            max(fx.rate) AS rate
           FROM (((( SELECT DISTINCT o.user_id,
                    o.is_sales,
                    o.currency
                   FROM open_invoices o) g
             JOIN credit_left cl ON (((cl.user_id = g.user_id) AND (cl.is_sales = g.is_sales) AND ((cl.currency)::text IS DISTINCT FROM (g.currency)::text) AND (cl.amount > 0.01))))
             CROSS JOIN clinic_fx fx)
             CROSS JOIN LATERAL ( SELECT
                        CASE
                            WHEN (NOT (fx.rate > (0)::numeric)) THEN NULL::numeric
                            WHEN (((cl.currency)::text = (fx.secondary_currency)::text) AND ((g.currency)::text = (fx.primary_currency)::text)) THEN round((cl.amount * fx.rate), 2)
                            WHEN (((cl.currency)::text = (fx.primary_currency)::text) AND ((g.currency)::text = (fx.secondary_currency)::text)) THEN round((cl.amount / fx.rate), 2)
                            ELSE NULL::numeric
                        END AS converted) cv)
          GROUP BY g.user_id, g.is_sales, g.currency
        ), foreign_fifo AS (
         SELECT o.id,
            fg.detail,
            fg.has_unconvertible,
            fg.rate,
            LEAST(o.residual, GREATEST((COALESCE(fg.converted_amount, (0)::numeric) - (sum(o.residual) OVER (PARTITION BY o.user_id, o.is_sales, o.currency ORDER BY o.due_date, o.created_at, o.id) - o.residual)), (0)::numeric)) AS covered
           FROM (open_invoices o
             JOIN foreign_credit_groups fg ON (((fg.user_id = o.user_id) AND (fg.is_sales = o.is_sales) AND ((fg.currency)::text = (o.currency)::text))))
        )
 SELECT c.id,
    c.order_id,
    c.total,
    c.status,
    c.created_at,
    c.paid_amount,
    c.currency,
    c.is_sales,
    c.invoice_ref,
    c.user_id,
    c.type,
    c.parent_id,
    c.reason,
    c.payment_state,
    c.due_date,
    c.doc_no,
    c.notes,
    c.is_historical,
    c.external_id,
    c.doctor_id,
    c.gross_total,
    c.discount_scope,
    c.discount_mode,
    c.discount_value,
    c.discount_amount,
    c.sede_id,
    c.created_by,
    c.updated_by,
    c.applied_amount,
    c.residual_amount,
    c.patient_available_credit,
    c.patient_open_balance,
    c.credit_covered_amount,
    (c.patient_open_balance - c.patient_available_credit) AS patient_net_balance,
    (c.residual_amount - c.credit_covered_amount) AS effective_residual,
    (
        CASE
            WHEN (c.residual_amount <= 0.01) THEN 'paid'::text
            WHEN ((c.residual_amount - c.credit_covered_amount) <= 0.01) THEN 'covered_by_credit'::text
            WHEN ((c.residual_amount - c.credit_covered_amount) < abs(c.total)) THEN 'partially_paid'::text
            ELSE 'unpaid'::text
        END)::character varying AS effective_payment_state,
    ((((c.residual_amount - c.credit_covered_amount) - COALESCE(ff.covered, (0)::numeric)) > 0.01) AND (NOT COALESCE(ff.has_unconvertible, false))) AS is_collectible,
    (ff.id IS NOT NULL) AS has_foreign_credit,
    ff.detail AS foreign_credit_detail,
    ff.rate AS foreign_credit_rate,
    COALESCE(ff.covered, (0)::numeric) AS foreign_credit_covered,
    GREATEST(((c.residual_amount - c.credit_covered_amount) - COALESCE(ff.covered, (0)::numeric)), (0)::numeric) AS collectible_residual
   FROM (calc c
     LEFT JOIN foreign_fifo ff ON ((ff.id = c.id)));


--
-- Name: VIEW v_alert_invoices; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.v_alert_invoices IS '{"reference_table":"invoices","label":"Facturas con saldo real (incluye prepagos y notas de crédito sin asignar)"}';


--
-- Name: v_alert_lab_orders_ready; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_alert_lab_orders_ready AS
 SELECT id,
    patient_id,
    patient_name,
    doctor_id,
    doctor_name,
    laboratory_name,
    COALESCE(NULLIF(work_summary, ''::text), NULLIF(work_description, ''::text), ''::text) AS work,
    teeth,
    stage_name,
    is_urgent,
    (stage_entered_at AT TIME ZONE 'America/Montevideo'::text) AS ready_at,
    ((stage_entered_at AT TIME ZONE 'America/Montevideo'::text))::date AS ready_date
   FROM public.v_lab_orders o
  WHERE (stage_kind = 'final'::text);


--
-- Name: VIEW v_alert_lab_orders_ready; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.v_alert_lab_orders_ready IS '{"reference_table":"lab_orders","label":"Órdenes de laboratorio listas (en etapa final)"}';


--
-- Name: v_alert_perio_maintenance; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_alert_perio_maintenance AS
 SELECT DISTINCT ON (patient_id) patient_id AS id,
    patient_id,
    id AS exam_id,
    exam_date,
    exam_type,
    COALESCE(((diagnosis ->> 'maintenanceMonths'::text))::integer, 6) AS maintenance_months,
    COALESCE(
        CASE
            WHEN (((closing -> 'nextVisit'::text) ->> 'mode'::text) = 'later'::text) THEN (NULLIF(((closing -> 'nextVisit'::text) ->> 'date'::text), ''::text))::date
            ELSE NULL::date
        END, ((exam_date + make_interval(months => COALESCE(((diagnosis ->> 'maintenanceMonths'::text))::integer, 6))))::date) AS due_date,
    (diagnosis ->> 'risk'::text) AS risk,
    ((closing -> 'nextVisit'::text) ->> 'mode'::text) AS next_visit_mode
   FROM public.perio_exams e
  WHERE (((status)::text = 'closed'::text) AND (deleted_at IS NULL))
  ORDER BY patient_id, exam_date DESC, created_at DESC;


--
-- Name: VIEW v_alert_perio_maintenance; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.v_alert_perio_maintenance IS '{"reference_table":"users","label":"Mantenimiento periodontal (último periodontograma cerrado de cada paciente)"}';


--
-- Name: v_all_transactions_unified; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_all_transactions_unified AS
 SELECT 'payment'::text AS transaction_type,
    p.id,
    (p.id)::text AS transaction_number,
    COALESCE(i.invoice_ref, ''::character varying) AS reference_number,
    (p.created_at)::date AS transaction_date,
    p.amount,
    p.currency,
    p.invoice_currency AS source_currency,
    p.exchange_rate,
    p.converted_amount,
    p.payment_method_id,
    p.cash_session_id,
    p.is_sales,
        CASE
            WHEN p.is_sales THEN 'Venta'::text
            ELSE 'Compra'::text
        END AS category_name,
    q.user_id AS related_user_id,
    u.name AS related_user_name,
    public.get_user_primary_type(q.user_id) AS user_type,
    'completed'::character varying AS status
   FROM ((((public.payments p
     LEFT JOIN public.invoices i ON ((p.invoice_id = i.id)))
     LEFT JOIN public.orders o ON ((i.order_id = o.id)))
     LEFT JOIN public.quotes q ON ((o.quote_id = q.id)))
     LEFT JOIN public.users u ON ((q.user_id = u.id)))
UNION ALL
 SELECT 'miscellaneous'::text AS transaction_type,
    mt.id,
    mt.doc_no AS transaction_number,
    COALESCE(mt.reference_number, ''::character varying) AS reference_number,
    mt.transaction_date,
    mt.amount,
    mt.currency,
    mt.transaction_currency AS source_currency,
    mt.exchange_rate,
    mt.converted_amount,
    mt.payment_method_id,
    mt.cash_session_id,
        CASE
            WHEN ((mc.category_type)::text = 'income'::text) THEN true
            ELSE false
        END AS is_sales,
    mc.name AS category_name,
    NULL::uuid AS related_user_id,
    mt.beneficiary AS related_user_name,
    NULL::text AS user_type,
    mt.status
   FROM (public.miscellaneous_transactions mt
     JOIN public.miscellaneous_categories mc ON ((mt.category_id = mc.id)));


--
-- Name: v_cash_movements_detailed; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_cash_movements_detailed AS
 SELECT cm.id AS movement_id,
    cm.cash_session_id,
    cm.type AS movement_type,
    cm.amount,
    cm.currency,
    cm.description,
    cm.created_at,
    cm.source_type,
    cm.source_id,
    pm.name AS payment_method_name,
    pm.id AS payment_method_id_ref,
        CASE
            WHEN ((cm.source_type)::text = 'payment'::text) THEN p.id
            ELSE NULL::integer
        END AS payment_id,
        CASE
            WHEN ((cm.source_type)::text = 'payment'::text) THEN cm.is_sales
            ELSE NULL::boolean
        END AS is_sales,
        CASE
            WHEN ((cm.source_type)::text = 'payment'::text) THEN i.id
            ELSE NULL::integer
        END AS invoice_id,
        CASE
            WHEN ((cm.source_type)::text = 'payment'::text) THEN i.invoice_ref
            ELSE NULL::character varying
        END AS invoice_ref,
        CASE
            WHEN ((cm.source_type)::text = 'miscellaneous'::text) THEN mt.id
            ELSE NULL::integer
        END AS misc_transaction_id,
        CASE
            WHEN ((cm.source_type)::text = 'miscellaneous'::text) THEN mt.doc_no
            ELSE NULL::character varying
        END AS misc_number,
        CASE
            WHEN ((cm.source_type)::text = 'miscellaneous'::text) THEN mc.name
            ELSE NULL::character varying
        END AS misc_category_name,
        CASE
            WHEN ((cm.source_type)::text = 'miscellaneous'::text) THEN mc.code
            ELSE NULL::character varying
        END AS misc_category_code,
        CASE
            WHEN ((cm.source_type)::text = 'miscellaneous'::text) THEN mc.category_type
            ELSE NULL::character varying
        END AS misc_type,
        CASE
            WHEN ((cm.source_type)::text = 'miscellaneous'::text) THEN (mt.beneficiary)::text
            WHEN ((cm.source_type)::text = 'payment'::text) THEN customer.name
            ELSE NULL::text
        END AS related_user_name,
        CASE
            WHEN ((cm.source_type)::text = 'miscellaneous'::text) THEN NULL::text
            WHEN ((cm.source_type)::text = 'payment'::text) THEN public.get_user_primary_type(customer.id)
            ELSE NULL::text
        END AS related_user_type,
    creator.name AS created_by_name,
    creator.email AS created_by_email
   FROM (((((((((public.cash_movements cm
     LEFT JOIN public.payment_methods pm ON ((cm.payment_method_id = pm.id)))
     LEFT JOIN public.payments p ON ((((cm.source_type)::text = 'payment'::text) AND (cm.source_id = p.id))))
     LEFT JOIN public.invoices i ON ((p.invoice_id = i.id)))
     LEFT JOIN public.orders o ON ((i.order_id = o.id)))
     LEFT JOIN public.quotes q ON ((o.quote_id = q.id)))
     LEFT JOIN public.users customer ON ((q.user_id = customer.id)))
     LEFT JOIN public.miscellaneous_transactions mt ON ((((cm.source_type)::text = 'miscellaneous'::text) AND (cm.source_id = mt.id))))
     LEFT JOIN public.miscellaneous_categories mc ON ((mt.category_id = mc.id)))
     LEFT JOIN public.users creator ON ((cm.user_id = creator.id)));


--
-- Name: v_cash_session_balance; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_cash_session_balance AS
 SELECT s.id AS session_id,
    s.user_id,
    s.status,
    s.opened_at,
    s.closed_at,
    c.currency,
    c.opening_amount,
    c.declared_cash,
    c.calculated_cash,
    c.total_cash_payouts,
    c.cash_variance
   FROM (public.cash_sessions s
     JOIN public.cash_session_currencies c ON ((s.id = c.cash_session_id)));


--
-- Name: v_miscellaneous_summary; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_miscellaneous_summary AS
 SELECT mc.code AS category_code,
    mc.name AS category_name,
    mc.category_type,
    count(mt.id) AS transaction_count,
    sum(mt.amount) AS total_amount,
    sum(COALESCE(mt.converted_amount, mt.amount)) AS total_converted_amount,
    mt.currency,
    (date_trunc('month'::text, (mt.transaction_date)::timestamp with time zone))::date AS month,
    (date_trunc('year'::text, (mt.transaction_date)::timestamp with time zone))::date AS year
   FROM (public.miscellaneous_transactions mt
     JOIN public.miscellaneous_categories mc ON ((mt.category_id = mc.id)))
  WHERE ((mt.status)::text = 'completed'::text)
  GROUP BY mc.code, mc.name, mc.category_type, mt.currency, (date_trunc('month'::text, (mt.transaction_date)::timestamp with time zone)), (date_trunc('year'::text, (mt.transaction_date)::timestamp with time zone));


--
-- Name: v_miscellaneous_transactions_detailed; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_miscellaneous_transactions_detailed AS
 SELECT mt.id,
    mt.doc_no,
    mt.transaction_date,
    mt.amount,
    mt.currency,
    mt.transaction_currency,
    mt.exchange_rate,
    mt.converted_amount,
    mt.description,
    mt.reference_number,
    mt.status,
    mt.category_id,
    mc.code AS category_code,
    mc.name AS category_name,
    mc.category_type,
    mt.beneficiary AS beneficiary_name,
    creator.name AS created_by_name,
    creator.email AS created_by_email,
    mt.created_at,
    mt.payment_method_id,
    pm.name AS payment_method_name,
    mt.cash_session_id,
    cm.id AS cash_movement_id,
    mt.tags,
    mt.is_recurring,
    mt.recurrence_pattern,
    mt.completed_at,
    count(*) OVER () AS total_records
   FROM ((((public.miscellaneous_transactions mt
     JOIN public.miscellaneous_categories mc ON ((mt.category_id = mc.id)))
     LEFT JOIN public.users creator ON ((mt.created_by = creator.id)))
     LEFT JOIN public.payment_methods pm ON ((mt.payment_method_id = pm.id)))
     LEFT JOIN public.cash_movements cm ON ((((cm.source_type)::text = 'miscellaneous'::text) AND (cm.source_id = mt.id))));


--
-- Name: v_miscellaneous_transactions_detailed_paginable; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_miscellaneous_transactions_detailed_paginable AS
 SELECT mt.id,
    mt.doc_no,
    mt.transaction_date,
    mt.amount,
    mt.currency,
    mt.transaction_currency,
    mt.exchange_rate,
    mt.converted_amount,
    mt.description,
    mt.reference_number,
    mt.status,
    mt.category_id,
    mc.code AS category_code,
    mc.name AS category_name,
    mc.category_type,
    mt.beneficiary AS beneficiary_name,
    creator.name AS created_by_name,
    creator.email AS created_by_email,
    mt.created_at,
    mt.payment_method_id,
    pm.name AS payment_method_name,
    mt.cash_session_id,
    cm.id AS cash_movement_id,
    mt.tags,
    mt.is_recurring,
    mt.recurrence_pattern,
    mt.completed_at,
    count(*) OVER () AS total_records
   FROM ((((public.miscellaneous_transactions mt
     JOIN public.miscellaneous_categories mc ON ((mt.category_id = mc.id)))
     LEFT JOIN public.users creator ON ((mt.created_by = creator.id)))
     LEFT JOIN public.payment_methods pm ON ((mt.payment_method_id = pm.id)))
     LEFT JOIN public.cash_movements cm ON ((((cm.source_type)::text = 'miscellaneous'::text) AND (cm.source_id = mt.id))));


--
-- Name: v_pacientes_deudores; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_pacientes_deudores AS
 SELECT u.id,
    u.name,
    u.email,
    u.phone_number,
    i.currency,
    sum((i.total - i.paid_amount)) AS debt
   FROM (public.users u
     JOIN public.invoices i ON ((u.id = i.user_id)))
  WHERE (((i.status)::text = 'booked'::text) AND ((i.payment_state)::text = ANY ((ARRAY['unpaid'::character varying, 'partially_paid'::character varying])::text[])) AND ((i.type)::text = 'invoice'::text) AND (EXISTS ( SELECT 1
           FROM (public.user_roles ur
             JOIN public.roles r ON ((ur.role_id = r.id)))
          WHERE ((ur.user_id = u.id) AND (r.name = 'paciente'::text)))))
  GROUP BY u.id, u.name, u.email, u.phone_number, i.currency;


--
-- Name: v_study_orders_board; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_study_orders_board AS
SELECT
    NULL::uuid AS id,
    NULL::character varying(20) AS order_number,
    NULL::uuid AS doctor_id,
    NULL::uuid AS patient_id,
    NULL::character varying(255) AS patient_name,
    NULL::character varying(50) AS patient_document,
    NULL::character varying(50) AS patient_phone,
    NULL::character varying(20) AS status,
    NULL::integer AS preferred_sede_id,
    NULL::timestamp without time zone AS submitted_at,
    NULL::timestamp without time zone AS acknowledged_at,
    NULL::timestamp without time zone AS completed_at,
    NULL::timestamp without time zone AS created_at,
    NULL::bigint AS items_total,
    NULL::bigint AS items_scheduled,
    NULL::bigint AS items_completed,
    NULL::numeric AS hours_since_submitted,
    NULL::boolean AS has_past_due_appointment,
    NULL::text AS board_status;


--
-- Name: VIEW v_study_orders_board; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.v_study_orders_board IS 'Bandeja operativa. board_status resuelve los buckets que pide recepción (nueva, sin agendar, parcial, agendada, en curso, completada) a partir del estado real de las citas. El umbral de "atrasada" NO está acá: la vista expone hours_since_submitted y el endpoint aplica el SLA, para no tener que tocar la DDL si el umbral cambia.';


--
-- Name: v_user_permissions; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.v_user_permissions AS
 SELECT DISTINCT u.id AS user_id,
    u.email,
    r.name AS role_name,
    p.resource,
    p.casl_action AS action,
    p.name AS permission_name
   FROM ((((public.users u
     JOIN public.user_roles ur ON ((u.id = ur.user_id)))
     JOIN public.roles r ON ((ur.role_id = r.id)))
     JOIN public.role_permissions rp ON ((r.id = rp.role_id)))
     JOIN public.permissions p ON ((rp.permission_id = p.id)))
  WHERE ((u.is_active = true) AND (ur.is_active = true));


--
-- Name: view_invoice_status; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.view_invoice_status AS
 SELECT id,
    type,
    is_sales,
    total,
    status AS doc_status,
    (COALESCE(( SELECT sum(payment_allocations.amount) AS sum
           FROM public.payment_allocations
          WHERE (payment_allocations.invoice_id = i.id)), (0)::numeric) + COALESCE(( SELECT sum(payments.amount) AS sum
           FROM public.payments
          WHERE (payments.invoice_id = i.id)), (0)::numeric)) AS paid_amount,
    COALESCE(( SELECT sum(invoice_allocations.amount) AS sum
           FROM public.invoice_allocations
          WHERE (invoice_allocations.target_id = i.id)), (0)::numeric) AS credited_amount,
    ((total - (COALESCE(( SELECT sum(payment_allocations.amount) AS sum
           FROM public.payment_allocations
          WHERE (payment_allocations.invoice_id = i.id)), (0)::numeric) + COALESCE(( SELECT sum(payments.amount) AS sum
           FROM public.payments
          WHERE (payments.invoice_id = i.id)), (0)::numeric))) - COALESCE(( SELECT sum(invoice_allocations.amount) AS sum
           FROM public.invoice_allocations
          WHERE (invoice_allocations.target_id = i.id)), (0)::numeric)) AS residual_amount
   FROM public.invoices i
  WHERE ((type)::text = 'invoice'::text);


--
-- Name: whatsapp_agent_chat_memory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_agent_chat_memory (
    id integer NOT NULL,
    session_id character varying(255) NOT NULL,
    message jsonb NOT NULL
);


--
-- Name: whatsapp_agent_chat_memory_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.whatsapp_agent_chat_memory_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: whatsapp_agent_chat_memory_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.whatsapp_agent_chat_memory_id_seq OWNED BY public.whatsapp_agent_chat_memory.id;


--
-- Name: whatsapp_agent_sandbox_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_agent_sandbox_messages (
    id bigint NOT NULL,
    session_id uuid NOT NULL,
    sender text NOT NULL,
    message_text text DEFAULT ''::text NOT NULL,
    steps jsonb,
    error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_agent_sandbox_messages_sender_check CHECK ((sender = ANY (ARRAY['patient'::text, 'bot'::text, 'system'::text])))
);


--
-- Name: TABLE whatsapp_agent_sandbox_messages; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.whatsapp_agent_sandbox_messages IS 'Historial de las conversaciones del ambiente de prueba del agente de WhatsApp, con las herramientas usadas en cada respuesta.';


--
-- Name: whatsapp_agent_sandbox_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.whatsapp_agent_sandbox_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: whatsapp_agent_sandbox_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.whatsapp_agent_sandbox_messages_id_seq OWNED BY public.whatsapp_agent_sandbox_messages.id;


--
-- Name: whatsapp_agent_sandbox_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_agent_sandbox_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_by uuid NOT NULL,
    patient_id uuid,
    phone text,
    identity_mode text NOT NULL,
    config_override jsonb,
    warnings jsonb DEFAULT '[]'::jsonb NOT NULL,
    agent_paused boolean DEFAULT false NOT NULL,
    paused_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT whatsapp_agent_sandbox_sessions_identity_mode_check CHECK ((identity_mode = ANY (ARRAY['phone'::text, 'patient'::text]))),
    CONSTRAINT whatsapp_agent_sandbox_sessions_target_check CHECK (((patient_id IS NOT NULL) OR (phone IS NOT NULL)))
);


--
-- Name: TABLE whatsapp_agent_sandbox_sessions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.whatsapp_agent_sandbox_sessions IS 'Conversaciones del ambiente de prueba del agente de WhatsApp (/system/whatsapp-agent → Probar agente). Las herramientas del agente escriben de verdad; el handoff pausa la sesión, no la conversación real.';


--
-- Name: whatsapp_conversation_activity; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_conversation_activity (
    phone character varying(32) NOT NULL,
    last_message_at timestamp without time zone DEFAULT now() NOT NULL,
    last_sender character varying(10) NOT NULL,
    updated_at timestamp without time zone DEFAULT now() NOT NULL,
    pending boolean DEFAULT false NOT NULL,
    transcript text DEFAULT ''::text NOT NULL,
    agent_paused boolean DEFAULT false NOT NULL,
    paused_reason text,
    paused_by uuid,
    paused_at timestamp without time zone,
    processing_started_at timestamp without time zone,
    CONSTRAINT whatsapp_conversation_activity_last_sender_check CHECK (((last_sender)::text = ANY (ARRAY[('patient'::character varying)::text, ('bot'::character varying)::text, ('human'::character varying)::text])))
);


--
-- Name: COLUMN whatsapp_conversation_activity.transcript; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_conversation_activity.transcript IS 'DEPRECADA: el workflow "Whats App" ya no la lee ni la escribe (ver whatsapp_conversation_messages). Se mantiene por ahora para no perder lo ya registrado; candidata a DROP en una migración aparte.';


--
-- Name: COLUMN whatsapp_conversation_activity.agent_paused; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_conversation_activity.agent_paused IS 'Si es true, el agente de WhatsApp no responde los mensajes entrantes de este teléfono (un humano tomó la conversación o el paciente pidió una persona).';


--
-- Name: COLUMN whatsapp_conversation_activity.paused_reason; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_conversation_activity.paused_reason IS 'Motivo de la pausa: patient_request (el paciente pidió un humano) | staff_takeover (un usuario intervino desde el panel).';


--
-- Name: COLUMN whatsapp_conversation_activity.paused_by; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_conversation_activity.paused_by IS 'Usuario del staff que tomó la conversación (solo para staff_takeover).';


--
-- Name: COLUMN whatsapp_conversation_activity.paused_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_conversation_activity.paused_at IS 'Momento en que se pausó. La pausa se levanta automáticamente tras whatsapp_handoff_timeout_minutes.';


--
-- Name: COLUMN whatsapp_conversation_activity.processing_started_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_conversation_activity.processing_started_at IS 'Lock de procesamiento: se setea a NOW() cuando una ejecución del workflow "Whats App" (nodo "Claim Batch If Latest") reclama el lote de mensajes pendientes de este teléfono y arranca el turno del agente; se limpia a NULL al terminar (o se considera vencido tras whatsapp_agent_lock_timeout_seconds si la ejecución se colgó). Mientras esté activo, otra ejecución para el mismo teléfono espera en vez de correr el agente en paralelo.';


--
-- Name: whatsapp_conversation_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_conversation_messages (
    id bigint NOT NULL,
    phone character varying NOT NULL,
    sender character varying NOT NULL,
    message_text text NOT NULL,
    wamid text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    media_kind text,
    media_attachment_id integer,
    CONSTRAINT whatsapp_conversation_messages_sender_check CHECK (((sender)::text = ANY ((ARRAY['patient'::character varying, 'bot'::character varying, 'human'::character varying])::text[])))
);


--
-- Name: TABLE whatsapp_conversation_messages; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.whatsapp_conversation_messages IS 'Log append-only de cada mensaje de una conversación de WhatsApp (paciente/bot/humano), con hora real. Fuente de verdad para reconstruir el historial; reemplaza al transcript de texto concatenado a mano en whatsapp_conversation_activity, que solo guardaba las últimas 20 líneas sin timestamp por línea.';


--
-- Name: COLUMN whatsapp_conversation_messages.wamid; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_conversation_messages.wamid IS 'ID del mensaje de WhatsApp (YCloud) para mensajes entrantes del paciente. NULL en mensajes salientes del bot o de un humano del staff.';


--
-- Name: COLUMN whatsapp_conversation_messages.media_attachment_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_conversation_messages.media_attachment_id IS 'attachments.id del archivo guardado, si el mensaje traía uno.';


--
-- Name: whatsapp_conversation_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.whatsapp_conversation_messages_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: whatsapp_conversation_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.whatsapp_conversation_messages_id_seq OWNED BY public.whatsapp_conversation_messages.id;


--
-- Name: whatsapp_inbound_buffer; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_inbound_buffer (
    id bigint NOT NULL,
    phone text NOT NULL,
    wamid text NOT NULL,
    message_text text NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL,
    processed_at timestamp with time zone,
    media_kind text,
    media_id text,
    media_url text,
    media_mime text,
    media_sha256 text,
    media_filename text,
    media_caption text,
    CONSTRAINT whatsapp_inbound_buffer_media_kind_check CHECK (((media_kind IS NULL) OR (media_kind = ANY (ARRAY['image'::text, 'document'::text, 'audio'::text, 'video'::text, 'other'::text]))))
);


--
-- Name: COLUMN whatsapp_inbound_buffer.media_url; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_inbound_buffer.media_url IS 'Link de descarga que entrega YCloud. Se puede abrir unos minutos sin credenciales y hasta 30 dias con el header X-API-Key; igual se baja al procesar el lote y se guarda el original.';


--
-- Name: COLUMN whatsapp_inbound_buffer.media_sha256; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_inbound_buffer.media_sha256 IS 'sha256 (base64) del archivo segun YCloud. Se compara con el de la descarga para detectar archivos corruptos.';


--
-- Name: whatsapp_inbound_buffer_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.whatsapp_inbound_buffer_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: whatsapp_inbound_buffer_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.whatsapp_inbound_buffer_id_seq OWNED BY public.whatsapp_inbound_buffer.id;


--
-- Name: whatsapp_inbound_dedupe; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_inbound_dedupe (
    wamid text NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: TABLE whatsapp_inbound_dedupe; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.whatsapp_inbound_dedupe IS 'DEPRECADA: el workflow "Whats App" ya no escribe acá — la deduplicación por wamid se hace ahora en whatsapp_conversation_messages (ver uq_wa_conv_messages_wamid). Se deja la tabla para no perder el historial previo; candidata a DROP en una migración aparte una vez confirmado en producción.';


--
-- Name: whatsapp_order_intakes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.whatsapp_order_intakes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    phone text,
    sender_user_id uuid,
    patient_id uuid,
    status character varying(30) DEFAULT 'extracting'::character varying NOT NULL,
    handoff_reason character varying(30),
    handoff_detail text,
    media jsonb DEFAULT '[]'::jsonb NOT NULL,
    extraction jsonb,
    validation jsonb,
    extraction_meta jsonb DEFAULT '{}'::jsonb NOT NULL,
    study_order_id uuid,
    chosen_sede_id integer,
    slots_offered jsonb,
    appointment_id integer,
    booking_attempts smallint DEFAULT 0 NOT NULL,
    resolved_at timestamp with time zone,
    resolved_by uuid,
    resolution_note text,
    expires_at timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    channel character varying(20) DEFAULT 'whatsapp'::character varying NOT NULL,
    created_by uuid,
    sender_kind character varying(20) DEFAULT 'patient'::character varying NOT NULL,
    CONSTRAINT whatsapp_order_intakes_channel_check CHECK (((channel)::text = ANY ((ARRAY['whatsapp'::character varying, 'import'::character varying])::text[]))),
    CONSTRAINT whatsapp_order_intakes_doctor_sender_check CHECK ((((sender_kind)::text <> 'doctor'::text) OR (sender_user_id IS NOT NULL))),
    CONSTRAINT whatsapp_order_intakes_handoff_check CHECK ((((status)::text = 'handed_off'::text) = (handoff_reason IS NOT NULL))),
    CONSTRAINT whatsapp_order_intakes_handoff_reason_check CHECK (((handoff_reason IS NULL) OR ((handoff_reason)::text = ANY ((ARRAY['service_not_found'::character varying, 'unreadable'::character varying, 'low_confidence'::character varying, 'patient_mismatch'::character varying, 'booking_failed'::character varying, 'user_request'::character varying, 'system_error'::character varying, 'order_changed'::character varying, 'missing_patient_data'::character varying])::text[])))),
    CONSTRAINT whatsapp_order_intakes_phone_check CHECK ((((channel)::text <> 'whatsapp'::text) OR (phone IS NOT NULL))),
    CONSTRAINT whatsapp_order_intakes_sender_kind_check CHECK (((sender_kind)::text = ANY ((ARRAY['patient'::character varying, 'doctor'::character varying])::text[]))),
    CONSTRAINT whatsapp_order_intakes_status_check CHECK (((status)::text = ANY ((ARRAY['extracting'::character varying, 'needs_input'::character varying, 'awaiting_confirmation'::character varying, 'order_created'::character varying, 'booked'::character varying, 'handed_off'::character varying, 'abandoned'::character varying, 'failed'::character varying])::text[])))
);


--
-- Name: TABLE whatsapp_order_intakes; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.whatsapp_order_intakes IS 'Una orden de estudio que entra por WhatsApp, de la foto a la cita. Conserva todo lo necesario para auditarla: referencias a los originales, la extracción cruda, la validación y el resultado. Las filas no se borran.';


--
-- Name: COLUMN whatsapp_order_intakes.sender_user_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.sender_user_id IS 'users.id resuelto por el teléfono del remitente; nulo si no está registrado o el número coincide con más de un usuario.';


--
-- Name: COLUMN whatsapp_order_intakes.patient_id; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.patient_id IS 'Paciente de la orden (resuelto por CI, o dado de alta por el agente). En el primer corte coincide siempre con el remitente; si no, se deriva (patient_mismatch).';


--
-- Name: COLUMN whatsapp_order_intakes.media; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.media IS 'Archivos recibidos: [{wamid, kind, mime, size, sha256, file_name, caption, received_at, attachment_id, status, reject_reason?}]. status: stored, upload_failed o rejected (download_failed, empty_file, too_large, unexpected_mime, hash_mismatch). Los originales están en attachments (source_name = whatsapp_order_intake, source_id = id de este registro).';


--
-- Name: COLUMN whatsapp_order_intakes.extraction; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.extraction IS 'Salida cruda del modelo de visión, sin modificar. Es lo que permite reconstruir por qué se leyó lo que se leyó.';


--
-- Name: COLUMN whatsapp_order_intakes.validation; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.validation IS 'Resultado del validador determinista: líneas resueltas contra service_catalog, faltantes, dudas y motivo de derivación si lo hubo.';


--
-- Name: COLUMN whatsapp_order_intakes.extraction_meta; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.extraction_meta IS 'Modelo, versión del prompt y del esquema usados en la extracción.';


--
-- Name: COLUMN whatsapp_order_intakes.slots_offered; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.slots_offered IS 'Última lista de horarios ofrecida al usuario. Los números que el usuario elige ("el 2") se resuelven contra esta lista, así el LLM nunca maneja ids internos.';


--
-- Name: COLUMN whatsapp_order_intakes.booking_attempts; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.booking_attempts IS 'Reservas fallidas seguidas. Con dos se deriva a un humano (booking_failed).';


--
-- Name: COLUMN whatsapp_order_intakes.resolved_at; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.resolved_at IS 'Cuándo recepción marcó como resuelta una derivación (status = handed_off). Nulo = pendiente. No modifica los originales ni la extracción.';


--
-- Name: COLUMN whatsapp_order_intakes.channel; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.channel IS 'Origen de los originales: whatsapp (agente) o import (subidos desde Invoke por recepción).';


--
-- Name: COLUMN whatsapp_order_intakes.sender_kind; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.whatsapp_order_intakes.sender_kind IS 'Quién escribe: patient (el paciente o alguien a confirmar) o doctor (manda la orden de un paciente; queda como derivador). Se fija al abrir el intake.';


--
-- Name: abandonment_alerts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abandonment_alerts ALTER COLUMN id SET DEFAULT nextval('public.abandonment_alerts_id_seq'::regclass);


--
-- Name: access_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_logs ALTER COLUMN id SET DEFAULT nextval('public.access_logs_id_seq'::regclass);


--
-- Name: aesthetic_consent_signatures id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_consent_signatures ALTER COLUMN id SET DEFAULT nextval('public.aesthetic_consent_signatures_id_seq'::regclass);


--
-- Name: aesthetic_layers id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_layers ALTER COLUMN id SET DEFAULT nextval('public.aesthetic_layers_id_seq'::regclass);


--
-- Name: aesthetic_marks id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_marks ALTER COLUMN id SET DEFAULT nextval('public.aesthetic_marks_id_seq'::regclass);


--
-- Name: aesthetic_photos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_photos ALTER COLUMN id SET DEFAULT nextval('public.aesthetic_photos_id_seq'::regclass);


--
-- Name: aesthetic_session_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_session_events ALTER COLUMN id SET DEFAULT nextval('public.aesthetic_session_events_id_seq'::regclass);


--
-- Name: aesthetic_session_notes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_session_notes ALTER COLUMN id SET DEFAULT nextval('public.aesthetic_session_notes_id_seq'::regclass);


--
-- Name: aesthetic_sessions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_sessions ALTER COLUMN id SET DEFAULT nextval('public.aesthetic_sessions_id_seq'::regclass);


--
-- Name: alergias_paciente id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alergias_paciente ALTER COLUMN id SET DEFAULT nextval('public.alergias_paciente_id_seq'::regclass);


--
-- Name: alert_actions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_actions ALTER COLUMN id SET DEFAULT nextval('public.alert_actions_id_seq'::regclass);


--
-- Name: alert_categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_categories ALTER COLUMN id SET DEFAULT nextval('public.alert_categories_id_seq'::regclass);


--
-- Name: alert_instances id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_instances ALTER COLUMN id SET DEFAULT nextval('public.alert_instances_id_seq'::regclass);


--
-- Name: alert_rules id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules ALTER COLUMN id SET DEFAULT nextval('public.alert_rules_id_seq'::regclass);


--
-- Name: alert_schedule_runs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_schedule_runs ALTER COLUMN id SET DEFAULT nextval('public.alert_schedule_runs_id_seq'::regclass);


--
-- Name: alert_system_config id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_system_config ALTER COLUMN id SET DEFAULT nextval('public.alert_system_config_id_seq'::regclass);


--
-- Name: antecedentes_familiares id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_familiares ALTER COLUMN id SET DEFAULT nextval('public.antecedentes_familiares_id_seq'::regclass);


--
-- Name: antecedentes_personales id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_personales ALTER COLUMN id SET DEFAULT nextval('public.antecedentes_personales_id_seq'::regclass);


--
-- Name: appointment_status_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_status_log ALTER COLUMN id SET DEFAULT nextval('public.appointment_status_log_id_seq'::regclass);


--
-- Name: appointments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments ALTER COLUMN id SET DEFAULT nextval('public.appointments_id_seq'::regclass);


--
-- Name: archivos_adjuntos_sesion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.archivos_adjuntos_sesion ALTER COLUMN id SET DEFAULT nextval('public.archivos_adjuntos_sesion_id_seq'::regclass);


--
-- Name: attachments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attachments ALTER COLUMN id SET DEFAULT nextval('public.cash_session_attachments_id_seq'::regclass);


--
-- Name: audit_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log ALTER COLUMN id SET DEFAULT nextval('public.audit_log_id_seq'::regclass);


--
-- Name: availability_exceptions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_exceptions ALTER COLUMN id SET DEFAULT nextval('public.availability_exceptions_id_seq'::regclass);


--
-- Name: availability_rules id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_rules ALTER COLUMN id SET DEFAULT nextval('public.availability_rules_id_seq'::regclass);


--
-- Name: catalogo_condiciones_dentales id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_condiciones_dentales ALTER COLUMN id SET DEFAULT nextval('public.catalogo_condiciones_dentales_id_seq'::regclass);


--
-- Name: catalogo_medicamentos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_medicamentos ALTER COLUMN id SET DEFAULT nextval('public.catalogo_medicamentos_id_seq'::regclass);


--
-- Name: catalogo_padecimientos id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_padecimientos ALTER COLUMN id SET DEFAULT nextval('public.catalogo_padecimientos_id_seq'::regclass);


--
-- Name: catalogo_superficies_dentales id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_superficies_dentales ALTER COLUMN id SET DEFAULT nextval('public.catalogo_superficies_dentales_id_seq'::regclass);


--
-- Name: chat_registered id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_registered ALTER COLUMN id SET DEFAULT nextval('public.chat_registered_id_seq'::regclass);


--
-- Name: clinic id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic ALTER COLUMN id SET DEFAULT nextval('public.clinic_id_seq'::regclass);


--
-- Name: clinic_exceptions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_exceptions ALTER COLUMN id SET DEFAULT nextval('public.clinic_exceptions_id_seq'::regclass);


--
-- Name: clinic_schedules id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_schedules ALTER COLUMN id SET DEFAULT nextval('public.clinic_schedules_id_seq'::regclass);


--
-- Name: clinics id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinics ALTER COLUMN id SET DEFAULT nextval('public.clinics_id_seq'::regclass);


--
-- Name: communication_channels id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_channels ALTER COLUMN id SET DEFAULT nextval('public.communication_channels_id_seq'::regclass);


--
-- Name: communication_templates id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_templates ALTER COLUMN id SET DEFAULT nextval('public.communication_templates_id_seq'::regclass);


--
-- Name: conversation_audit_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_audit_logs ALTER COLUMN id SET DEFAULT nextval('public.conversation_audit_logs_id_seq'::regclass);


--
-- Name: datos_periodontograma id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datos_periodontograma ALTER COLUMN id SET DEFAULT nextval('public.datos_periodontograma_id_seq'::regclass);


--
-- Name: error_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.error_logs ALTER COLUMN id SET DEFAULT nextval('public.error_logs_id_seq'::regclass);


--
-- Name: external_api_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.external_api_log ALTER COLUMN id SET DEFAULT nextval('public.external_api_log_id_seq'::regclass);


--
-- Name: fotos_odontograma_sesion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fotos_odontograma_sesion ALTER COLUMN id SET DEFAULT nextval('public.fotos_odontograma_sesion_id_seq'::regclass);


--
-- Name: habitos_paciente id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.habitos_paciente ALTER COLUMN id SET DEFAULT nextval('public.habitos_paciente_id_seq'::regclass);


--
-- Name: hallazgos_odontograma id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hallazgos_odontograma ALTER COLUMN id SET DEFAULT nextval('public.hallazgos_odontograma_id_seq'::regclass);


--
-- Name: help_catalog_syncs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.help_catalog_syncs ALTER COLUMN id SET DEFAULT nextval('public.help_catalog_syncs_id_seq'::regclass);


--
-- Name: help_support_tickets id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.help_support_tickets ALTER COLUMN id SET DEFAULT nextval('public.help_support_tickets_id_seq'::regclass);


--
-- Name: historial_medicamentos_paciente id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_medicamentos_paciente ALTER COLUMN id SET DEFAULT nextval('public.historial_medicamentos_paciente_id_seq'::regclass);


--
-- Name: invoice_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items ALTER COLUMN id SET DEFAULT nextval('public.invoice_items_id_seq'::regclass);


--
-- Name: invoices id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices ALTER COLUMN id SET DEFAULT nextval('public.invoices_id_seq'::regclass);


--
-- Name: lab_order_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_items ALTER COLUMN id SET DEFAULT nextval('public.lab_order_items_id_seq'::regclass);


--
-- Name: lab_order_stage_history id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_stage_history ALTER COLUMN id SET DEFAULT nextval('public.lab_order_stage_history_id_seq'::regclass);


--
-- Name: lab_orders id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders ALTER COLUMN id SET DEFAULT nextval('public.lab_orders_id_seq'::regclass);


--
-- Name: lab_stage_alerts id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_stage_alerts ALTER COLUMN id SET DEFAULT nextval('public.lab_stage_alerts_id_seq'::regclass);


--
-- Name: lab_stages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_stages ALTER COLUMN id SET DEFAULT nextval('public.lab_stages_id_seq'::regclass);


--
-- Name: log_cotizaciones_json id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.log_cotizaciones_json ALTER COLUMN id SET DEFAULT nextval('public.log_cotizaciones_json_id_seq'::regclass);


--
-- Name: logout_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.logout_log ALTER COLUMN id SET DEFAULT nextval('public.logout_log_id_seq'::regclass);


--
-- Name: measurement_units id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_units ALTER COLUMN id SET DEFAULT nextval('public.measurement_units_id_seq'::regclass);


--
-- Name: mensajes_entrada id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_entrada ALTER COLUMN id SET DEFAULT nextval('public.mensajes_entrada_id_seq'::regclass);


--
-- Name: mensajes_prueba id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_prueba ALTER COLUMN id SET DEFAULT nextval('public.mensajes_prueba_id_seq'::regclass);


--
-- Name: messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages ALTER COLUMN id SET DEFAULT nextval('public.messages_id_seq'::regclass);


--
-- Name: miscellaneous_attachments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_attachments ALTER COLUMN id SET DEFAULT nextval('public.miscellaneous_attachments_id_seq'::regclass);


--
-- Name: miscellaneous_categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_categories ALTER COLUMN id SET DEFAULT nextval('public.miscellaneous_categories_id_seq'::regclass);


--
-- Name: miscellaneous_transactions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_transactions ALTER COLUMN id SET DEFAULT nextval('public.miscellaneous_transactions_id_seq'::regclass);


--
-- Name: mutual_societies id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mutual_societies ALTER COLUMN id SET DEFAULT nextval('public.mutual_societies_id_seq'::regclass);


--
-- Name: n8n_chat_histories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.n8n_chat_histories ALTER COLUMN id SET DEFAULT nextval('public.n8n_chat_histories_id_seq'::regclass);


--
-- Name: notification_platforms platform_id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_platforms ALTER COLUMN platform_id SET DEFAULT nextval('public.notification_platforms_platform_id_seq'::regclass);


--
-- Name: notifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);


--
-- Name: odontogramas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.odontogramas ALTER COLUMN id SET DEFAULT nextval('public.odontogramas_id_seq'::regclass);


--
-- Name: order_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items ALTER COLUMN id SET DEFAULT nextval('public.order_items_id_seq'::regclass);


--
-- Name: orders id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);


--
-- Name: patient_file_annotations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_file_annotations ALTER COLUMN id SET DEFAULT nextval('public.patient_file_annotations_id_seq'::regclass);


--
-- Name: patient_files id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_files ALTER COLUMN id SET DEFAULT nextval('public.patient_files_id_seq'::regclass);


--
-- Name: patient_prescription_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescription_items ALTER COLUMN id SET DEFAULT nextval('public.patient_prescription_items_id_seq'::regclass);


--
-- Name: payments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments ALTER COLUMN id SET DEFAULT nextval('public.payments_id_seq'::regclass);


--
-- Name: perio_exam_amendments id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exam_amendments ALTER COLUMN id SET DEFAULT nextval('public.perio_exam_amendments_id_seq'::regclass);


--
-- Name: perio_exam_events id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exam_events ALTER COLUMN id SET DEFAULT nextval('public.perio_exam_events_id_seq'::regclass);


--
-- Name: perio_exams id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exams ALTER COLUMN id SET DEFAULT nextval('public.perio_exams_id_seq'::regclass);


--
-- Name: periodontogramas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.periodontogramas ALTER COLUMN id SET DEFAULT nextval('public.periodontogramas_id_seq'::regclass);


--
-- Name: permissions id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions ALTER COLUMN id SET DEFAULT nextval('public.permissions_id_seq'::regclass);


--
-- Name: quote_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quote_items ALTER COLUMN id SET DEFAULT nextval('public.quote_items_id_seq'::regclass);


--
-- Name: quotes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes ALTER COLUMN id SET DEFAULT nextval('public.quotes_id_seq'::regclass);


--
-- Name: roles id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles ALTER COLUMN id SET DEFAULT nextval('public.roles_id_seq'::regclass);


--
-- Name: sedes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sedes ALTER COLUMN id SET DEFAULT nextval('public.sedes_id_seq'::regclass);


--
-- Name: sequence_notes id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequence_notes ALTER COLUMN id SET DEFAULT nextval('public.sequence_notes_id_seq'::regclass);


--
-- Name: sequences id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequences ALTER COLUMN id SET DEFAULT nextval('public.sequences_id_seq'::regclass);


--
-- Name: service_catalog id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_catalog ALTER COLUMN id SET DEFAULT nextval('public.service_catalog_id_seq'::regclass);


--
-- Name: sesiones id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones ALTER COLUMN id SET DEFAULT nextval('public.sesiones_id_seq'::regclass);


--
-- Name: sesiones_clinicas id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_clinicas ALTER COLUMN id SET DEFAULT nextval('public.sesiones_clinicas_id_seq'::regclass);


--
-- Name: study_order_review_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_review_items ALTER COLUMN id SET DEFAULT nextval('public.study_order_review_items_id_seq'::regclass);


--
-- Name: system_configurations id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_configurations ALTER COLUMN id SET DEFAULT nextval('public.system_configurations_id_seq'::regclass);


--
-- Name: token_blacklist id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.token_blacklist ALTER COLUMN id SET DEFAULT nextval('public.token_blacklist_id_seq'::regclass);


--
-- Name: tratamientos_sesion id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tratamientos_sesion ALTER COLUMN id SET DEFAULT nextval('public.tratamientos_sesion_id_seq'::regclass);


--
-- Name: treatment_seq_steps id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_seq_steps ALTER COLUMN id SET DEFAULT nextval('public.treatment_seq_steps_id_seq'::regclass);


--
-- Name: treatment_sequences id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sequences ALTER COLUMN id SET DEFAULT nextval('public.treatment_sequences_id_seq'::regclass);


--
-- Name: treatment_steps id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps ALTER COLUMN id SET DEFAULT nextval('public.treatment_steps_id_seq'::regclass);


--
-- Name: user_communication_preferences id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_communication_preferences ALTER COLUMN id SET DEFAULT nextval('public.user_communication_preferences_id_seq'::regclass);


--
-- Name: whatsapp_agent_chat_memory id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_agent_chat_memory ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_agent_chat_memory_id_seq'::regclass);


--
-- Name: whatsapp_agent_sandbox_messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_agent_sandbox_messages ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_agent_sandbox_messages_id_seq'::regclass);


--
-- Name: whatsapp_conversation_messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_conversation_messages ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_conversation_messages_id_seq'::regclass);


--
-- Name: whatsapp_inbound_buffer id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_inbound_buffer ALTER COLUMN id SET DEFAULT nextval('public.whatsapp_inbound_buffer_id_seq'::regclass);


--
-- Name: abandonment_alerts abandonment_alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abandonment_alerts
    ADD CONSTRAINT abandonment_alerts_pkey PRIMARY KEY (id);


--
-- Name: access_logs access_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_logs
    ADD CONSTRAINT access_logs_pkey PRIMARY KEY (id);


--
-- Name: aesthetic_consent_signatures aesthetic_consent_signatures_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_consent_signatures
    ADD CONSTRAINT aesthetic_consent_signatures_pkey PRIMARY KEY (id);


--
-- Name: aesthetic_consents aesthetic_consents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_consents
    ADD CONSTRAINT aesthetic_consents_pkey PRIMARY KEY (session_id);


--
-- Name: aesthetic_layers aesthetic_layers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_layers
    ADD CONSTRAINT aesthetic_layers_pkey PRIMARY KEY (id);


--
-- Name: aesthetic_marks aesthetic_marks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_marks
    ADD CONSTRAINT aesthetic_marks_pkey PRIMARY KEY (id);


--
-- Name: aesthetic_photos aesthetic_photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_photos
    ADD CONSTRAINT aesthetic_photos_pkey PRIMARY KEY (id);


--
-- Name: aesthetic_service_consents aesthetic_service_consents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_service_consents
    ADD CONSTRAINT aesthetic_service_consents_pkey PRIMARY KEY (session_id, service_id);


--
-- Name: aesthetic_session_events aesthetic_session_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_session_events
    ADD CONSTRAINT aesthetic_session_events_pkey PRIMARY KEY (id);


--
-- Name: aesthetic_session_notes aesthetic_session_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_session_notes
    ADD CONSTRAINT aesthetic_session_notes_pkey PRIMARY KEY (id);


--
-- Name: aesthetic_sessions aesthetic_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_sessions
    ADD CONSTRAINT aesthetic_sessions_pkey PRIMARY KEY (id);


--
-- Name: ai_generated_appointments ai_generated_appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generated_appointments
    ADD CONSTRAINT ai_generated_appointments_pkey PRIMARY KEY (id);


--
-- Name: alergias_paciente alergias_paciente_paciente_id_alergeno_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alergias_paciente
    ADD CONSTRAINT alergias_paciente_paciente_id_alergeno_key UNIQUE (paciente_id, alergeno);


--
-- Name: alergias_paciente alergias_paciente_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alergias_paciente
    ADD CONSTRAINT alergias_paciente_pkey PRIMARY KEY (id);


--
-- Name: alert_actions alert_actions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_actions
    ADD CONSTRAINT alert_actions_pkey PRIMARY KEY (id);


--
-- Name: alert_categories alert_categories_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_categories
    ADD CONSTRAINT alert_categories_code_key UNIQUE (code);


--
-- Name: alert_categories alert_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_categories
    ADD CONSTRAINT alert_categories_pkey PRIMARY KEY (id);


--
-- Name: alert_instances alert_instances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_instances
    ADD CONSTRAINT alert_instances_pkey PRIMARY KEY (id);


--
-- Name: alert_rules alert_rules_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules
    ADD CONSTRAINT alert_rules_code_key UNIQUE (code);


--
-- Name: alert_rules alert_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules
    ADD CONSTRAINT alert_rules_pkey PRIMARY KEY (id);


--
-- Name: alert_schedule_runs alert_schedule_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_schedule_runs
    ADD CONSTRAINT alert_schedule_runs_pkey PRIMARY KEY (id);


--
-- Name: alert_system_config alert_system_config_config_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_system_config
    ADD CONSTRAINT alert_system_config_config_key_key UNIQUE (config_key);


--
-- Name: alert_system_config alert_system_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_system_config
    ADD CONSTRAINT alert_system_config_pkey PRIMARY KEY (id);


--
-- Name: antecedentes_familiares antecedentes_familiares_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_familiares
    ADD CONSTRAINT antecedentes_familiares_pkey PRIMARY KEY (id);


--
-- Name: antecedentes_personales antecedentes_personales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_personales
    ADD CONSTRAINT antecedentes_personales_pkey PRIMARY KEY (id);


--
-- Name: appointment_action_tokens appointment_action_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_action_tokens
    ADD CONSTRAINT appointment_action_tokens_pkey PRIMARY KEY (id);


--
-- Name: appointment_action_tokens appointment_action_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_action_tokens
    ADD CONSTRAINT appointment_action_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: appointment_status_log appointment_status_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_status_log
    ADD CONSTRAINT appointment_status_log_pkey PRIMARY KEY (id);


--
-- Name: appointments appointments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_pkey PRIMARY KEY (id);


--
-- Name: archivos_adjuntos_sesion archivos_adjuntos_sesion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.archivos_adjuntos_sesion
    ADD CONSTRAINT archivos_adjuntos_sesion_pkey PRIMARY KEY (id);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (id);


--
-- Name: availability_exceptions availability_exceptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_exceptions
    ADD CONSTRAINT availability_exceptions_pkey PRIMARY KEY (id);


--
-- Name: availability_rules availability_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_rules
    ADD CONSTRAINT availability_rules_pkey PRIMARY KEY (id);


--
-- Name: calendar_color_source calendar_color_source_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_color_source
    ADD CONSTRAINT calendar_color_source_pkey PRIMARY KEY (id);


--
-- Name: calendar_settings calendar_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_settings
    ADD CONSTRAINT calendar_settings_pkey PRIMARY KEY (id);


--
-- Name: calendar_settings calendar_settings_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_settings
    ADD CONSTRAINT calendar_settings_user_id_key UNIQUE (user_id);


--
-- Name: calendar_sources calendar_sources_google_calendar_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_sources
    ADD CONSTRAINT calendar_sources_google_calendar_id_key UNIQUE (google_calendar_id);


--
-- Name: calendar_sources calendar_sources_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_sources
    ADD CONSTRAINT calendar_sources_name_key UNIQUE (name);


--
-- Name: calendar_sources calendar_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_sources
    ADD CONSTRAINT calendar_sources_pkey PRIMARY KEY (id);


--
-- Name: calendar_status_display calendar_status_display_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_status_display
    ADD CONSTRAINT calendar_status_display_pkey PRIMARY KEY (id);


--
-- Name: calendar_users calendar_users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_users
    ADD CONSTRAINT calendar_users_pkey PRIMARY KEY (calendar_source_id, user_id);


--
-- Name: cash_movements cash_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_movements
    ADD CONSTRAINT cash_movements_pkey PRIMARY KEY (id);


--
-- Name: cash_points cash_points_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_points
    ADD CONSTRAINT cash_points_name_key UNIQUE (name);


--
-- Name: cash_points cash_points_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_points
    ADD CONSTRAINT cash_points_pkey PRIMARY KEY (id);


--
-- Name: attachments cash_session_attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.attachments
    ADD CONSTRAINT cash_session_attachments_pkey PRIMARY KEY (id);


--
-- Name: cash_session_currencies cash_session_currencies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_session_currencies
    ADD CONSTRAINT cash_session_currencies_pkey PRIMARY KEY (cash_session_id, currency);


--
-- Name: cash_sessions cash_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_sessions
    ADD CONSTRAINT cash_sessions_pkey PRIMARY KEY (id);


--
-- Name: catalogo_condiciones_dentales catalogo_condiciones_dentales_codigo_visual_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_condiciones_dentales
    ADD CONSTRAINT catalogo_condiciones_dentales_codigo_visual_key UNIQUE (codigo_visual);


--
-- Name: catalogo_condiciones_dentales catalogo_condiciones_dentales_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_condiciones_dentales
    ADD CONSTRAINT catalogo_condiciones_dentales_nombre_key UNIQUE (nombre);


--
-- Name: catalogo_condiciones_dentales catalogo_condiciones_dentales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_condiciones_dentales
    ADD CONSTRAINT catalogo_condiciones_dentales_pkey PRIMARY KEY (id);


--
-- Name: catalogo_medicamentos catalogo_medicamentos_nombre_generico_nombre_comercial_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_medicamentos
    ADD CONSTRAINT catalogo_medicamentos_nombre_generico_nombre_comercial_key UNIQUE (nombre_generico, nombre_comercial);


--
-- Name: catalogo_medicamentos catalogo_medicamentos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_medicamentos
    ADD CONSTRAINT catalogo_medicamentos_pkey PRIMARY KEY (id);


--
-- Name: catalogo_padecimientos catalogo_padecimientos_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_padecimientos
    ADD CONSTRAINT catalogo_padecimientos_nombre_key UNIQUE (nombre);


--
-- Name: catalogo_padecimientos catalogo_padecimientos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_padecimientos
    ADD CONSTRAINT catalogo_padecimientos_pkey PRIMARY KEY (id);


--
-- Name: catalogo_superficies_dentales catalogo_superficies_dentales_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_superficies_dentales
    ADD CONSTRAINT catalogo_superficies_dentales_codigo_key UNIQUE (codigo);


--
-- Name: catalogo_superficies_dentales catalogo_superficies_dentales_nombre_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_superficies_dentales
    ADD CONSTRAINT catalogo_superficies_dentales_nombre_key UNIQUE (nombre);


--
-- Name: catalogo_superficies_dentales catalogo_superficies_dentales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalogo_superficies_dentales
    ADD CONSTRAINT catalogo_superficies_dentales_pkey PRIMARY KEY (id);


--
-- Name: chat_registered chat_registered_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chat_registered
    ADD CONSTRAINT chat_registered_pkey PRIMARY KEY (id);


--
-- Name: clinic clinic_currency_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.clinic
    ADD CONSTRAINT clinic_currency_check CHECK (((currency IS NULL) OR ((currency)::text ~ '^[A-Z]{3}$'::text))) NOT VALID;


--
-- Name: clinic_exceptions clinic_exceptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_exceptions
    ADD CONSTRAINT clinic_exceptions_pkey PRIMARY KEY (id);


--
-- Name: clinic clinic_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic
    ADD CONSTRAINT clinic_pkey PRIMARY KEY (id);


--
-- Name: clinic_preferences clinic_preferences_clinic_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_preferences
    ADD CONSTRAINT clinic_preferences_clinic_id_key UNIQUE (clinic_id);


--
-- Name: clinic_preferences clinic_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_preferences
    ADD CONSTRAINT clinic_preferences_pkey PRIMARY KEY (id);


--
-- Name: clinic_schedules clinic_schedules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_schedules
    ADD CONSTRAINT clinic_schedules_pkey PRIMARY KEY (id);


--
-- Name: clinics clinics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinics
    ADD CONSTRAINT clinics_pkey PRIMARY KEY (id);


--
-- Name: communication_channels communication_channels_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_channels
    ADD CONSTRAINT communication_channels_name_key UNIQUE (name);


--
-- Name: communication_channels communication_channels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_channels
    ADD CONSTRAINT communication_channels_pkey PRIMARY KEY (id);


--
-- Name: communication_templates communication_templates_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_templates
    ADD CONSTRAINT communication_templates_code_key UNIQUE (code);


--
-- Name: communication_templates communication_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_templates
    ADD CONSTRAINT communication_templates_pkey PRIMARY KEY (id);


--
-- Name: conversation_audit_logs conversation_audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_audit_logs
    ADD CONSTRAINT conversation_audit_logs_pkey PRIMARY KEY (id);


--
-- Name: conversations conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_pkey PRIMARY KEY (id);


--
-- Name: datos_periodontograma datos_periodontograma_periodontograma_id_numero_diente_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datos_periodontograma
    ADD CONSTRAINT datos_periodontograma_periodontograma_id_numero_diente_key UNIQUE (periodontograma_id, numero_diente);


--
-- Name: datos_periodontograma datos_periodontograma_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datos_periodontograma
    ADD CONSTRAINT datos_periodontograma_pkey PRIMARY KEY (id);


--
-- Name: demo_seed_rows demo_seed_rows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.demo_seed_rows
    ADD CONSTRAINT demo_seed_rows_pkey PRIMARY KEY (seed, table_name, row_key);


--
-- Name: doc_print_templates doc_print_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doc_print_templates
    ADD CONSTRAINT doc_print_templates_pkey PRIMARY KEY (id);


--
-- Name: doc_print_templates doc_print_templates_template_type_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.doc_print_templates
    ADD CONSTRAINT doc_print_templates_template_type_key UNIQUE (template_type);


--
-- Name: error_logs error_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.error_logs
    ADD CONSTRAINT error_logs_pkey PRIMARY KEY (id);


--
-- Name: external_api_log external_api_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.external_api_log
    ADD CONSTRAINT external_api_log_pkey PRIMARY KEY (id);


--
-- Name: fotos_odontograma_sesion fotos_odontograma_sesion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fotos_odontograma_sesion
    ADD CONSTRAINT fotos_odontograma_sesion_pkey PRIMARY KEY (id);


--
-- Name: global_notification_settings global_notification_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.global_notification_settings
    ADD CONSTRAINT global_notification_settings_pkey PRIMARY KEY (channel_slug, category_slug);


--
-- Name: group_patients group_patients_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_patients
    ADD CONSTRAINT group_patients_pkey PRIMARY KEY (group_id, patient_id);


--
-- Name: group_provider group_provider_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_provider
    ADD CONSTRAINT group_provider_pkey PRIMARY KEY (group_id, provider_id);


--
-- Name: group_services group_services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_services
    ADD CONSTRAINT group_services_pkey PRIMARY KEY (group_id, service_id);


--
-- Name: groups_prov groups_prov_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.groups_prov
    ADD CONSTRAINT groups_prov_name_key UNIQUE (name);


--
-- Name: groups_prov groups_prov_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.groups_prov
    ADD CONSTRAINT groups_prov_pkey PRIMARY KEY (id);


--
-- Name: habitos_paciente habitos_paciente_paciente_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.habitos_paciente
    ADD CONSTRAINT habitos_paciente_paciente_id_key UNIQUE (paciente_id);


--
-- Name: habitos_paciente habitos_paciente_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.habitos_paciente
    ADD CONSTRAINT habitos_paciente_pkey PRIMARY KEY (id);


--
-- Name: hallazgos_odontograma hallazgos_odontograma_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hallazgos_odontograma
    ADD CONSTRAINT hallazgos_odontograma_pkey PRIMARY KEY (id);


--
-- Name: help_catalog_items help_catalog_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.help_catalog_items
    ADD CONSTRAINT help_catalog_items_pkey PRIMARY KEY (id);


--
-- Name: help_catalog_syncs help_catalog_syncs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.help_catalog_syncs
    ADD CONSTRAINT help_catalog_syncs_pkey PRIMARY KEY (id);


--
-- Name: help_questions help_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.help_questions
    ADD CONSTRAINT help_questions_pkey PRIMARY KEY (id);


--
-- Name: help_support_tickets help_support_tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.help_support_tickets
    ADD CONSTRAINT help_support_tickets_pkey PRIMARY KEY (id);


--
-- Name: help_video_requests help_video_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.help_video_requests
    ADD CONSTRAINT help_video_requests_pkey PRIMARY KEY (id);


--
-- Name: help_videos help_videos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.help_videos
    ADD CONSTRAINT help_videos_pkey PRIMARY KEY (id);


--
-- Name: historial_medicamentos_paciente historial_medicamentos_paciente_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_medicamentos_paciente
    ADD CONSTRAINT historial_medicamentos_paciente_pkey PRIMARY KEY (id);


--
-- Name: hook_events hook_events_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_events
    ADD CONSTRAINT hook_events_code_key UNIQUE (code);


--
-- Name: hook_events hook_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_events
    ADD CONSTRAINT hook_events_pkey PRIMARY KEY (id);


--
-- Name: hook_execution_log hook_execution_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_execution_log
    ADD CONSTRAINT hook_execution_log_pkey PRIMARY KEY (id);


--
-- Name: hook_registry hook_registry_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_registry
    ADD CONSTRAINT hook_registry_pkey PRIMARY KEY (id);


--
-- Name: invoice_allocations invoice_allocations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_allocations
    ADD CONSTRAINT invoice_allocations_pkey PRIMARY KEY (id);


--
-- Name: invoice_items invoice_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_doc_no_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_doc_no_key UNIQUE (doc_no);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: lab_order_items lab_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_items
    ADD CONSTRAINT lab_order_items_pkey PRIMARY KEY (id);


--
-- Name: lab_order_stage_history lab_order_stage_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_stage_history
    ADD CONSTRAINT lab_order_stage_history_pkey PRIMARY KEY (id);


--
-- Name: lab_orders lab_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_pkey PRIMARY KEY (id);


--
-- Name: lab_stage_alerts lab_stage_alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_stage_alerts
    ADD CONSTRAINT lab_stage_alerts_pkey PRIMARY KEY (id);


--
-- Name: lab_stage_alerts lab_stage_alerts_stage_trigger_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_stage_alerts
    ADD CONSTRAINT lab_stage_alerts_stage_trigger_uq UNIQUE (stage_id, trigger);


--
-- Name: lab_stages lab_stages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_stages
    ADD CONSTRAINT lab_stages_pkey PRIMARY KEY (id);


--
-- Name: licenses licenses_clinic_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licenses
    ADD CONSTRAINT licenses_clinic_id_key UNIQUE (clinic_id);


--
-- Name: licenses licenses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.licenses
    ADD CONSTRAINT licenses_pkey PRIMARY KEY (id);


--
-- Name: log_cotizaciones_json log_cotizaciones_json_fecha_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.log_cotizaciones_json
    ADD CONSTRAINT log_cotizaciones_json_fecha_key UNIQUE (fecha);


--
-- Name: log_cotizaciones_json log_cotizaciones_json_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.log_cotizaciones_json
    ADD CONSTRAINT log_cotizaciones_json_pkey PRIMARY KEY (id);


--
-- Name: logout_log logout_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.logout_log
    ADD CONSTRAINT logout_log_pkey PRIMARY KEY (id);


--
-- Name: measurement_units measurement_units_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.measurement_units
    ADD CONSTRAINT measurement_units_pkey PRIMARY KEY (id);


--
-- Name: medical_instruction_templates medical_instruction_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.medical_instruction_templates
    ADD CONSTRAINT medical_instruction_templates_pkey PRIMARY KEY (id);


--
-- Name: mensajes_entrada mensajes_entrada_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_entrada
    ADD CONSTRAINT mensajes_entrada_pkey PRIMARY KEY (id);


--
-- Name: mensajes_prueba mensajes_prueba_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mensajes_prueba
    ADD CONSTRAINT mensajes_prueba_pkey PRIMARY KEY (id);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: miscellaneous_attachments miscellaneous_attachments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_attachments
    ADD CONSTRAINT miscellaneous_attachments_pkey PRIMARY KEY (id);


--
-- Name: miscellaneous_categories miscellaneous_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_categories
    ADD CONSTRAINT miscellaneous_categories_pkey PRIMARY KEY (id);


--
-- Name: miscellaneous_transactions miscellaneous_transactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_transactions
    ADD CONSTRAINT miscellaneous_transactions_pkey PRIMARY KEY (id);


--
-- Name: miscellaneous_transactions miscellaneous_transactions_transaction_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_transactions
    ADD CONSTRAINT miscellaneous_transactions_transaction_number_key UNIQUE (doc_no);


--
-- Name: mutual_societies mutual_societies_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mutual_societies
    ADD CONSTRAINT mutual_societies_name_key UNIQUE (name);


--
-- Name: mutual_societies mutual_societies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mutual_societies
    ADD CONSTRAINT mutual_societies_pkey PRIMARY KEY (id);


--
-- Name: n8n_chat_histories n8n_chat_histories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.n8n_chat_histories
    ADD CONSTRAINT n8n_chat_histories_pkey PRIMARY KEY (id);


--
-- Name: notification_categories notification_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_categories
    ADD CONSTRAINT notification_categories_pkey PRIMARY KEY (slug);


--
-- Name: notification_platforms notification_platforms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_platforms
    ADD CONSTRAINT notification_platforms_pkey PRIMARY KEY (platform_id);


--
-- Name: notification_platforms notification_platforms_platform_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_platforms
    ADD CONSTRAINT notification_platforms_platform_name_key UNIQUE (platform_name);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: odontogramas odontogramas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.odontogramas
    ADD CONSTRAINT odontogramas_pkey PRIMARY KEY (id);


--
-- Name: onboarding_progress onboarding_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.onboarding_progress
    ADD CONSTRAINT onboarding_progress_pkey PRIMARY KEY (step_id);


--
-- Name: orders order_doc_no_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT order_doc_no_key UNIQUE (doc_no);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: patient_file_annotations patient_file_annotations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_file_annotations
    ADD CONSTRAINT patient_file_annotations_pkey PRIMARY KEY (id);


--
-- Name: patient_files patient_files_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_files
    ADD CONSTRAINT patient_files_pkey PRIMARY KEY (id);


--
-- Name: groups patient_groups_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT patient_groups_name_key UNIQUE (name);


--
-- Name: groups patient_groups_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT patient_groups_pkey PRIMARY KEY (id);


--
-- Name: patient_medical_instructions patient_medical_instructions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_instructions
    ADD CONSTRAINT patient_medical_instructions_pkey PRIMARY KEY (id);


--
-- Name: patient_prescription_items patient_prescription_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescription_items
    ADD CONSTRAINT patient_prescription_items_pkey PRIMARY KEY (id);


--
-- Name: patient_prescriptions patient_prescriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescriptions
    ADD CONSTRAINT patient_prescriptions_pkey PRIMARY KEY (id);


--
-- Name: payment_allocations payment_allocations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_pkey PRIMARY KEY (id);


--
-- Name: payments payment_doc_no_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payment_doc_no_key UNIQUE (doc_no);


--
-- Name: payment_methods payment_methods_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_methods
    ADD CONSTRAINT payment_methods_code_key UNIQUE (code);


--
-- Name: payment_methods payment_methods_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_methods
    ADD CONSTRAINT payment_methods_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: payroll_ausencias payroll_ausencias_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_ausencias
    ADD CONSTRAINT payroll_ausencias_pkey PRIMARY KEY (id);


--
-- Name: payroll_categories payroll_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_categories
    ADD CONSTRAINT payroll_categories_pkey PRIMARY KEY (id);


--
-- Name: payroll_concepts payroll_concepts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_concepts
    ADD CONSTRAINT payroll_concepts_pkey PRIMARY KEY (id);


--
-- Name: payroll_contracts payroll_contracts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_contracts
    ADD CONSTRAINT payroll_contracts_pkey PRIMARY KEY (id);


--
-- Name: payroll_documents payroll_documents_period_tipo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_documents
    ADD CONSTRAINT payroll_documents_period_tipo_key UNIQUE (payroll_period_id, tipo);


--
-- Name: payroll_documents payroll_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_documents
    ADD CONSTRAINT payroll_documents_pkey PRIMARY KEY (id);


--
-- Name: payroll_egresos payroll_egresos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_egresos
    ADD CONSTRAINT payroll_egresos_pkey PRIMARY KEY (id);


--
-- Name: payroll_employees payroll_employees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employees
    ADD CONSTRAINT payroll_employees_pkey PRIMARY KEY (id);


--
-- Name: payroll_employments payroll_employments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employments
    ADD CONSTRAINT payroll_employments_pkey PRIMARY KEY (id);


--
-- Name: payroll_entries payroll_entries_payroll_period_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_payroll_period_id_user_id_key UNIQUE (payroll_period_id, user_id);


--
-- Name: payroll_entries payroll_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_pkey PRIMARY KEY (id);


--
-- Name: payroll_family_charges payroll_family_charges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_family_charges
    ADD CONSTRAINT payroll_family_charges_pkey PRIMARY KEY (id);


--
-- Name: payroll_honorarios payroll_honorarios_payroll_period_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_honorarios
    ADD CONSTRAINT payroll_honorarios_payroll_period_id_user_id_key UNIQUE (payroll_period_id, user_id);


--
-- Name: payroll_honorarios payroll_honorarios_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_honorarios
    ADD CONSTRAINT payroll_honorarios_pkey PRIMARY KEY (id);


--
-- Name: payroll_manual_adjustments payroll_manual_adjustments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_manual_adjustments
    ADD CONSTRAINT payroll_manual_adjustments_pkey PRIMARY KEY (id);


--
-- Name: payroll_periods payroll_periods_clinic_id_period_year_period_month_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_periods
    ADD CONSTRAINT payroll_periods_clinic_id_period_year_period_month_key UNIQUE (clinic_id, period_year, period_month);


--
-- Name: payroll_periods payroll_periods_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_periods
    ADD CONSTRAINT payroll_periods_pkey PRIMARY KEY (id);


--
-- Name: payroll_portal_requests payroll_portal_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_portal_requests
    ADD CONSTRAINT payroll_portal_requests_pkey PRIMARY KEY (id);


--
-- Name: payroll_retentions payroll_retentions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_retentions
    ADD CONSTRAINT payroll_retentions_pkey PRIMARY KEY (id);


--
-- Name: payroll_session_assignments payroll_session_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_session_assignments
    ADD CONSTRAINT payroll_session_assignments_pkey PRIMARY KEY (id);


--
-- Name: payroll_settings payroll_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_settings
    ADD CONSTRAINT payroll_settings_pkey PRIMARY KEY (id);


--
-- Name: payroll_settings payroll_settings_setting_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_settings
    ADD CONSTRAINT payroll_settings_setting_key_key UNIQUE (setting_key);


--
-- Name: payroll_work_calendar payroll_work_calendar_clinic_id_fecha_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_calendar
    ADD CONSTRAINT payroll_work_calendar_clinic_id_fecha_key UNIQUE (clinic_id, fecha);


--
-- Name: payroll_work_calendar payroll_work_calendar_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_calendar
    ADD CONSTRAINT payroll_work_calendar_pkey PRIMARY KEY (id);


--
-- Name: payroll_work_log payroll_work_log_employee_fecha_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_log
    ADD CONSTRAINT payroll_work_log_employee_fecha_key UNIQUE (employee_id, fecha);


--
-- Name: payroll_work_log payroll_work_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_log
    ADD CONSTRAINT payroll_work_log_pkey PRIMARY KEY (id);


--
-- Name: perio_exam_amendments perio_exam_amendments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exam_amendments
    ADD CONSTRAINT perio_exam_amendments_pkey PRIMARY KEY (id);


--
-- Name: perio_exam_events perio_exam_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exam_events
    ADD CONSTRAINT perio_exam_events_pkey PRIMARY KEY (id);


--
-- Name: perio_exams perio_exams_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exams
    ADD CONSTRAINT perio_exams_pkey PRIMARY KEY (id);


--
-- Name: perio_sites perio_sites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_sites
    ADD CONSTRAINT perio_sites_pkey PRIMARY KEY (exam_id, tooth, side, site);


--
-- Name: perio_teeth perio_teeth_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_teeth
    ADD CONSTRAINT perio_teeth_pkey PRIMARY KEY (exam_id, tooth);


--
-- Name: periodontogramas periodontogramas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.periodontogramas
    ADD CONSTRAINT periodontogramas_pkey PRIMARY KEY (id);


--
-- Name: permissions permissions_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_code_key UNIQUE (code);


--
-- Name: permissions permissions_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_name_key UNIQUE (name);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: appointment_service_catalog pk_appointment_service_catalog; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_service_catalog
    ADD CONSTRAINT pk_appointment_service_catalog PRIMARY KEY (appointment_id, service_id);


--
-- Name: prescription_templates prescription_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.prescription_templates
    ADD CONSTRAINT prescription_templates_pkey PRIMARY KEY (id);


--
-- Name: quote_items quote_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quote_items
    ADD CONSTRAINT quote_items_pkey PRIMARY KEY (id);


--
-- Name: quotes quotes_doc_no_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes
    ADD CONSTRAINT quotes_doc_no_key UNIQUE (doc_no);


--
-- Name: quotes quotes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes
    ADD CONSTRAINT quotes_pkey PRIMARY KEY (id);


--
-- Name: reminder_series reminder_series_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminder_series
    ADD CONSTRAINT reminder_series_pkey PRIMARY KEY (id);


--
-- Name: reminders reminders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_pkey PRIMARY KEY (id);


--
-- Name: role_channel_permissions role_channel_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_channel_permissions
    ADD CONSTRAINT role_channel_permissions_pkey PRIMARY KEY (role_id, channel_id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (role_id, permission_id);


--
-- Name: roles roles_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_name_key UNIQUE (name);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: sedes sede_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sedes
    ADD CONSTRAINT sede_pkey PRIMARY KEY (id);


--
-- Name: sequence_notes sequence_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequence_notes
    ADD CONSTRAINT sequence_notes_pkey PRIMARY KEY (id);


--
-- Name: sequences sequences_document_type_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequences
    ADD CONSTRAINT sequences_document_type_key UNIQUE (document_type);


--
-- Name: sequences sequences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequences
    ADD CONSTRAINT sequences_pkey PRIMARY KEY (id);


--
-- Name: sequences sequences_sequence_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequences
    ADD CONSTRAINT sequences_sequence_name_key UNIQUE (name);


--
-- Name: service_aesthetic_config service_aesthetic_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_aesthetic_config
    ADD CONSTRAINT service_aesthetic_config_pkey PRIMARY KEY (service_id);


--
-- Name: service_catalog service_catalog_name_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_catalog
    ADD CONSTRAINT service_catalog_name_key UNIQUE (name);


--
-- Name: service_catalog service_catalog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_catalog
    ADD CONSTRAINT service_catalog_pkey PRIMARY KEY (id);


--
-- Name: service_consent_templates service_consent_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_consent_templates
    ADD CONSTRAINT service_consent_templates_pkey PRIMARY KEY (service_id);


--
-- Name: sesiones_clinicas sesiones_clinicas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_clinicas
    ADD CONSTRAINT sesiones_clinicas_pkey PRIMARY KEY (id);


--
-- Name: sesiones sesiones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones
    ADD CONSTRAINT sesiones_pkey PRIMARY KEY (id);


--
-- Name: sticky_notes sticky_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sticky_notes
    ADD CONSTRAINT sticky_notes_pkey PRIMARY KEY (id);


--
-- Name: study_order_booking_tokens study_order_booking_tokens_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_booking_tokens
    ADD CONSTRAINT study_order_booking_tokens_hash_key UNIQUE (token_hash);


--
-- Name: study_order_booking_tokens study_order_booking_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_booking_tokens
    ADD CONSTRAINT study_order_booking_tokens_pkey PRIMARY KEY (id);


--
-- Name: study_order_events study_order_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_events
    ADD CONSTRAINT study_order_events_pkey PRIMARY KEY (id);


--
-- Name: study_order_items study_order_items_order_service_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_items
    ADD CONSTRAINT study_order_items_order_service_key UNIQUE (study_order_id, service_id);


--
-- Name: CONSTRAINT study_order_items_order_service_key ON study_order_items; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON CONSTRAINT study_order_items_order_service_key ON public.study_order_items IS 'Un servicio aparece una sola vez por orden. Es lo que hace unívoco el cruce línea<->cita vía appointment_service_catalog, y evita tener una tabla puente que se desincronice.';


--
-- Name: study_order_items study_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_items
    ADD CONSTRAINT study_order_items_pkey PRIMARY KEY (id);


--
-- Name: study_order_options study_order_options_external_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_options
    ADD CONSTRAINT study_order_options_external_id_key UNIQUE (external_id);


--
-- Name: study_order_options study_order_options_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_options
    ADD CONSTRAINT study_order_options_pkey PRIMARY KEY (id);


--
-- Name: study_order_review_items study_order_review_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_review_items
    ADD CONSTRAINT study_order_review_items_pkey PRIMARY KEY (id);


--
-- Name: study_order_review_items study_order_review_items_uq; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_review_items
    ADD CONSTRAINT study_order_review_items_uq UNIQUE (study_order_id, code, field);


--
-- Name: study_orders study_orders_order_number_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT study_orders_order_number_key UNIQUE (order_number);


--
-- Name: study_orders study_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT study_orders_pkey PRIMARY KEY (id);


--
-- Name: subscriptions subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subscriptions
    ADD CONSTRAINT subscriptions_pkey PRIMARY KEY (id);


--
-- Name: system_configurations system_configurations_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_configurations
    ADD CONSTRAINT system_configurations_key_key UNIQUE (key);


--
-- Name: system_configurations system_configurations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_configurations
    ADD CONSTRAINT system_configurations_pkey PRIMARY KEY (id);


--
-- Name: token_blacklist token_blacklist_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.token_blacklist
    ADD CONSTRAINT token_blacklist_pkey PRIMARY KEY (id);


--
-- Name: token_blacklist token_blacklist_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.token_blacklist
    ADD CONSTRAINT token_blacklist_token_key UNIQUE (token);


--
-- Name: tratamientos_sesion tratamientos_sesion_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tratamientos_sesion
    ADD CONSTRAINT tratamientos_sesion_pkey PRIMARY KEY (id);


--
-- Name: treatment_seq_steps treatment_seq_steps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_seq_steps
    ADD CONSTRAINT treatment_seq_steps_pkey PRIMARY KEY (id);


--
-- Name: treatment_seq_steps treatment_seq_steps_seq_pos_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_seq_steps
    ADD CONSTRAINT treatment_seq_steps_seq_pos_key UNIQUE (sequence_id, step_position);


--
-- Name: treatment_sequences treatment_sequences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sequences
    ADD CONSTRAINT treatment_sequences_pkey PRIMARY KEY (id);


--
-- Name: treatment_steps treatment_steps_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT treatment_steps_pkey PRIMARY KEY (id);


--
-- Name: invoice_allocations unique_invoice_allocation; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_allocations
    ADD CONSTRAINT unique_invoice_allocation UNIQUE (source_id, target_id);


--
-- Name: alert_schedule_runs unique_run_per_date; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_schedule_runs
    ADD CONSTRAINT unique_run_per_date UNIQUE (run_date, started_at);


--
-- Name: appointments uq_appointments_external_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT uq_appointments_external_id UNIQUE (external_id);


--
-- Name: invoices uq_invoices_external_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT uq_invoices_external_id UNIQUE (external_id);


--
-- Name: notifications uq_notifications_reminder_id_user_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT uq_notifications_reminder_id_user_id UNIQUE (reminder_id, user_id);


--
-- Name: quotes uq_quotes_external_id; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes
    ADD CONSTRAINT uq_quotes_external_id UNIQUE (external_id);


--
-- Name: reminders uq_reminders_series_start; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT uq_reminders_series_start UNIQUE (series_id, start_datetime);


--
-- Name: treatment_steps uq_step_position; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT uq_step_position UNIQUE (service_id, "position");


--
-- Name: user_app_preferences user_app_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_app_preferences
    ADD CONSTRAINT user_app_preferences_pkey PRIMARY KEY (user_id);


--
-- Name: user_balances user_balances_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_balances
    ADD CONSTRAINT user_balances_pkey PRIMARY KEY (user_id);


--
-- Name: user_clinics user_clinics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_clinics
    ADD CONSTRAINT user_clinics_pkey PRIMARY KEY (user_id, clinic_id);


--
-- Name: user_communication_preferences user_communication_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_communication_preferences
    ADD CONSTRAINT user_communication_preferences_pkey PRIMARY KEY (id);


--
-- Name: user_communication_preferences user_pref_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_communication_preferences
    ADD CONSTRAINT user_pref_unique UNIQUE (user_id, channel_slug, category_slug);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (user_id, role_id);


--
-- Name: user_services user_services_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_services
    ADD CONSTRAINT user_services_pkey PRIMARY KEY (user_id, service_id);


--
-- Name: users users_document_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_document_key UNIQUE (identity_document);


--
-- Name: users users_facebook_psid_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_facebook_psid_key UNIQUE (facebook_psid);


--
-- Name: users users_instagram_sender_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_instagram_sender_id_key UNIQUE (instagram_sender_id);


--
-- Name: users users_internal_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_internal_id_key UNIQUE (internal_id);


--
-- Name: users users_linkedin_member_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_linkedin_member_id_key UNIQUE (linkedin_member_id);


--
-- Name: users users_password_setup_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_password_setup_token_key UNIQUE (password_setup_token);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_rut_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_rut_key UNIQUE (rut);


--
-- Name: whatsapp_agent_chat_memory whatsapp_agent_chat_memory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_agent_chat_memory
    ADD CONSTRAINT whatsapp_agent_chat_memory_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_agent_sandbox_messages whatsapp_agent_sandbox_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_agent_sandbox_messages
    ADD CONSTRAINT whatsapp_agent_sandbox_messages_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_agent_sandbox_sessions whatsapp_agent_sandbox_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_agent_sandbox_sessions
    ADD CONSTRAINT whatsapp_agent_sandbox_sessions_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_conversation_activity whatsapp_conversation_activity_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_conversation_activity
    ADD CONSTRAINT whatsapp_conversation_activity_pkey PRIMARY KEY (phone);


--
-- Name: whatsapp_conversation_messages whatsapp_conversation_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_conversation_messages
    ADD CONSTRAINT whatsapp_conversation_messages_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_inbound_buffer whatsapp_inbound_buffer_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_inbound_buffer
    ADD CONSTRAINT whatsapp_inbound_buffer_pkey PRIMARY KEY (id);


--
-- Name: whatsapp_inbound_dedupe whatsapp_inbound_dedupe_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_inbound_dedupe
    ADD CONSTRAINT whatsapp_inbound_dedupe_pkey PRIMARY KEY (wamid);


--
-- Name: whatsapp_order_intakes whatsapp_order_intakes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_order_intakes
    ADD CONSTRAINT whatsapp_order_intakes_pkey PRIMARY KEY (id);


--
-- Name: alert_instances_occurrence_uk; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX alert_instances_occurrence_uk ON public.alert_instances USING btree (rule_id, reference_table, reference_id, occurrence_key);


--
-- Name: alert_instances_staff_pending_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX alert_instances_staff_pending_idx ON public.alert_instances USING btree (created_at) WHERE ((staff_dispatched_at IS NULL) AND (details_json ? 'staff_dispatch'::text));


--
-- Name: calendar_color_source_general_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX calendar_color_source_general_uq ON public.calendar_color_source USING btree (clinic_id) WHERE (calendar_id IS NULL);


--
-- Name: calendar_color_source_per_calendar_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX calendar_color_source_per_calendar_uq ON public.calendar_color_source USING btree (clinic_id, calendar_id) WHERE (calendar_id IS NOT NULL);


--
-- Name: calendar_status_display_clinic_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX calendar_status_display_clinic_idx ON public.calendar_status_display USING btree (clinic_id);


--
-- Name: calendar_status_display_general_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX calendar_status_display_general_uq ON public.calendar_status_display USING btree (clinic_id, status) WHERE (calendar_id IS NULL);


--
-- Name: calendar_status_display_per_calendar_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX calendar_status_display_per_calendar_uq ON public.calendar_status_display USING btree (clinic_id, calendar_id, status) WHERE (calendar_id IS NOT NULL);


--
-- Name: external_api_log_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX external_api_log_created_at_idx ON public.external_api_log USING btree (created_at DESC);


--
-- Name: external_api_log_endpoint_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX external_api_log_endpoint_created_idx ON public.external_api_log USING btree (endpoint, created_at DESC);


--
-- Name: group_patients_external_id_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX group_patients_external_id_unique_idx ON public.group_patients USING btree (external_id) WHERE (external_id IS NOT NULL);


--
-- Name: group_provider_external_id_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX group_provider_external_id_unique_idx ON public.group_provider USING btree (external_id) WHERE (external_id IS NOT NULL);


--
-- Name: group_provider_provider_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX group_provider_provider_idx ON public.group_provider USING btree (provider_id);


--
-- Name: groups_external_id_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX groups_external_id_unique_idx ON public.groups USING btree (external_id) WHERE (external_id IS NOT NULL);


--
-- Name: groups_prov_external_id_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX groups_prov_external_id_unique_idx ON public.groups_prov USING btree (external_id) WHERE (external_id IS NOT NULL);


--
-- Name: idx_abandonment_unresolved; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_abandonment_unresolved ON public.abandonment_alerts USING btree (sequence_id) WHERE (resolved_at IS NULL);


--
-- Name: idx_access_logs_action; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_access_logs_action ON public.access_logs USING btree (action);


--
-- Name: idx_access_logs_success; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_access_logs_success ON public.access_logs USING btree (success);


--
-- Name: idx_access_logs_timestamp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_access_logs_timestamp ON public.access_logs USING btree ("timestamp");


--
-- Name: idx_access_logs_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_access_logs_user ON public.access_logs USING btree (user_id);


--
-- Name: idx_aesthetic_consent_signatures_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_consent_signatures_patient ON public.aesthetic_consent_signatures USING btree (patient_id, signed_at);


--
-- Name: idx_aesthetic_consent_signatures_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_consent_signatures_session ON public.aesthetic_consent_signatures USING btree (session_id, signed_at);


--
-- Name: idx_aesthetic_layers_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_layers_session ON public.aesthetic_layers USING btree (session_id);


--
-- Name: idx_aesthetic_marks_layer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_marks_layer ON public.aesthetic_marks USING btree (layer_id);


--
-- Name: idx_aesthetic_photos_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_photos_session ON public.aesthetic_photos USING btree (session_id);


--
-- Name: idx_aesthetic_service_consents_signature; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_service_consents_signature ON public.aesthetic_service_consents USING btree (signature_id);


--
-- Name: idx_aesthetic_session_events_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_session_events_session ON public.aesthetic_session_events USING btree (session_id, at);


--
-- Name: idx_aesthetic_session_notes_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_session_notes_session ON public.aesthetic_session_notes USING btree (session_id, created_at);


--
-- Name: idx_aesthetic_sessions_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_sessions_invoice_id ON public.aesthetic_sessions USING btree (invoice_id) WHERE (invoice_id IS NOT NULL);


--
-- Name: idx_aesthetic_sessions_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aesthetic_sessions_patient ON public.aesthetic_sessions USING btree (patient_id, session_date) WHERE (deleted_at IS NULL);


--
-- Name: idx_alergias_paciente_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_alergias_paciente_created_by ON public.alergias_paciente USING btree (created_by);


--
-- Name: idx_alergias_paciente_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_alergias_paciente_paciente ON public.alergias_paciente USING btree (paciente_id);


--
-- Name: idx_alergias_paciente_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_alergias_paciente_updated_by ON public.alergias_paciente USING btree (updated_by);


--
-- Name: idx_antecedentes_familiares_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_antecedentes_familiares_created_by ON public.antecedentes_familiares USING btree (created_by);


--
-- Name: idx_antecedentes_familiares_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_antecedentes_familiares_paciente ON public.antecedentes_familiares USING btree (paciente_id);


--
-- Name: idx_antecedentes_familiares_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_antecedentes_familiares_updated_by ON public.antecedentes_familiares USING btree (updated_by);


--
-- Name: idx_antecedentes_personales_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_antecedentes_personales_created_by ON public.antecedentes_personales USING btree (created_by);


--
-- Name: idx_antecedentes_personales_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_antecedentes_personales_paciente ON public.antecedentes_personales USING btree (paciente_id);


--
-- Name: idx_antecedentes_personales_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_antecedentes_personales_updated_by ON public.antecedentes_personales USING btree (updated_by);


--
-- Name: idx_appointment_action_tokens_appointment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointment_action_tokens_appointment ON public.appointment_action_tokens USING btree (appointment_id);


--
-- Name: idx_appointments_assignee_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_assignee_id ON public.appointments USING btree (assignee_id);


--
-- Name: idx_appointments_attended_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_attended_patient ON public.appointments USING btree (patient_id, start_datetime) WHERE ((status)::text = ANY ((ARRAY['completed'::character varying, 'attended_late'::character varying, 'arrived_late'::character varying])::text[]));


--
-- Name: idx_appointments_calendar_source_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_calendar_source_id ON public.appointments USING btree (calendar_source_id);


--
-- Name: idx_appointments_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_created_by ON public.appointments USING btree (created_by);


--
-- Name: idx_appointments_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_invoice_id ON public.appointments USING btree (invoice_id) WHERE (invoice_id IS NOT NULL);


--
-- Name: idx_appointments_patient_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_patient_id ON public.appointments USING btree (patient_id);


--
-- Name: idx_appointments_start_datetime; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_start_datetime ON public.appointments USING btree (start_datetime);


--
-- Name: idx_appointments_study_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_study_order ON public.appointments USING btree (study_order_id) WHERE (study_order_id IS NOT NULL);


--
-- Name: idx_appointments_technician; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_technician ON public.appointments USING btree (technician_id, start_datetime) WHERE (technician_id IS NOT NULL);


--
-- Name: idx_appointments_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appointments_updated_by ON public.appointments USING btree (updated_by);


--
-- Name: idx_appt_status_log_appt_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_appt_status_log_appt_id ON public.appointment_status_log USING btree (appointment_id, changed_at DESC);


--
-- Name: idx_archivos_adjuntos_sesion_sesion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_archivos_adjuntos_sesion_sesion ON public.archivos_adjuntos_sesion USING btree (sesion_id);


--
-- Name: idx_asc_service_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asc_service_id ON public.appointment_service_catalog USING btree (service_id);


--
-- Name: idx_attachments_source; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_attachments_source ON public.attachments USING btree (source_name, source_id);


--
-- Name: idx_audit_log_changed_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_log_changed_by ON public.audit_log USING btree (changed_by);


--
-- Name: idx_audit_log_lab_order_items; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_log_lab_order_items ON public.audit_log USING btree ((((COALESCE(new_value, old_value))::jsonb ->> 'lab_order_id'::text))) WHERE (table_name = 'lab_order_items'::text);


--
-- Name: idx_audit_log_operation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_log_operation ON public.audit_log USING btree (operation);


--
-- Name: idx_audit_log_record; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_log_record ON public.audit_log USING btree (record_id);


--
-- Name: idx_audit_log_table; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_log_table ON public.audit_log USING btree (table_name);


--
-- Name: idx_audit_log_timestamp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_log_timestamp ON public.audit_log USING btree (changed_at);


--
-- Name: idx_availability_exceptions_user_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_availability_exceptions_user_date ON public.availability_exceptions USING btree (user_id, exception_date);


--
-- Name: idx_availability_rules_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_availability_rules_user_id ON public.availability_rules USING btree (user_id);


--
-- Name: idx_calendar_settings_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_calendar_settings_user_id ON public.calendar_settings USING btree (user_id);


--
-- Name: idx_calendar_users_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_calendar_users_user ON public.calendar_users USING btree (user_id);


--
-- Name: idx_cash_mov_source_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cash_mov_source_id ON public.cash_movements USING btree (source_id);


--
-- Name: idx_cash_mov_source_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cash_mov_source_type ON public.cash_movements USING btree (source_type);


--
-- Name: idx_cash_movements_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cash_movements_created_by ON public.cash_movements USING btree (created_by);


--
-- Name: idx_cash_movements_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cash_movements_updated_by ON public.cash_movements USING btree (updated_by);


--
-- Name: idx_cash_sessions_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cash_sessions_created_by ON public.cash_sessions USING btree (created_by);


--
-- Name: idx_cash_sessions_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cash_sessions_updated_by ON public.cash_sessions USING btree (updated_by);


--
-- Name: idx_clinic_exceptions_date_sede; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_clinic_exceptions_date_sede ON public.clinic_exceptions USING btree (date, sede_id);


--
-- Name: idx_conversations_channel; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_channel ON public.conversations USING btree (channel_id);


--
-- Name: idx_conversations_started; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_started ON public.conversations USING btree (started_at);


--
-- Name: idx_conversations_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_status ON public.conversations USING btree (status);


--
-- Name: idx_conversations_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_conversations_user ON public.conversations USING btree (user_id);


--
-- Name: idx_datos_periodontograma_periodontograma; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_datos_periodontograma_periodontograma ON public.datos_periodontograma USING btree (periodontograma_id);


--
-- Name: idx_error_logs_severity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_error_logs_severity ON public.error_logs USING btree (severity);


--
-- Name: idx_error_logs_timestamp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_error_logs_timestamp ON public.error_logs USING btree (created_at);


--
-- Name: idx_error_logs_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_error_logs_user ON public.error_logs USING btree (user_id);


--
-- Name: idx_fotos_odontograma_sesion_sesion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fotos_odontograma_sesion_sesion ON public.fotos_odontograma_sesion USING btree (sesion_id);


--
-- Name: idx_group_patients_group; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_patients_group ON public.group_patients USING btree (group_id);


--
-- Name: idx_group_patients_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_patients_patient ON public.group_patients USING btree (patient_id);


--
-- Name: idx_group_provider_group; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_provider_group ON public.group_provider USING btree (group_id);


--
-- Name: idx_group_provider_provider; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_group_provider_provider ON public.group_provider USING btree (provider_id);


--
-- Name: idx_groups_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_groups_user_id ON public.groups USING btree (user_id);


--
-- Name: idx_habitos_paciente_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_habitos_paciente_created_by ON public.habitos_paciente USING btree (created_by);


--
-- Name: idx_habitos_paciente_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_habitos_paciente_paciente ON public.habitos_paciente USING btree (paciente_id);


--
-- Name: idx_habitos_paciente_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_habitos_paciente_updated_by ON public.habitos_paciente USING btree (updated_by);


--
-- Name: idx_hallazgos_odontograma_odontograma; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hallazgos_odontograma_odontograma ON public.hallazgos_odontograma USING btree (odontograma_id);


--
-- Name: idx_help_catalog_items_kind; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_help_catalog_items_kind ON public.help_catalog_items USING btree (kind);


--
-- Name: idx_help_catalog_items_screen; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_help_catalog_items_screen ON public.help_catalog_items USING btree (screen_id);


--
-- Name: idx_help_catalog_items_search; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_help_catalog_items_search ON public.help_catalog_items USING gin (search);


--
-- Name: idx_help_catalog_syncs_synced_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_help_catalog_syncs_synced_at ON public.help_catalog_syncs USING btree (synced_at DESC);


--
-- Name: idx_help_questions_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_help_questions_created_at ON public.help_questions USING btree (created_at DESC);


--
-- Name: idx_help_questions_open; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_help_questions_open ON public.help_questions USING btree (created_at DESC) WHERE (resolution_status = 'open'::text);


--
-- Name: idx_help_support_tickets_open; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_help_support_tickets_open ON public.help_support_tickets USING btree (created_at DESC) WHERE (status = ANY (ARRAY['open'::text, 'in_progress'::text]));


--
-- Name: idx_help_videos_use_case; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_help_videos_use_case ON public.help_videos USING btree (use_case_id, locale) WHERE (status = 'ready'::text);


--
-- Name: idx_historial_medicamentos_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_historial_medicamentos_paciente ON public.historial_medicamentos_paciente USING btree (paciente_id);


--
-- Name: idx_historial_medicamentos_paciente_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_historial_medicamentos_paciente_created_by ON public.historial_medicamentos_paciente USING btree (created_by);


--
-- Name: idx_historial_medicamentos_paciente_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_historial_medicamentos_paciente_updated_by ON public.historial_medicamentos_paciente USING btree (updated_by);


--
-- Name: idx_historial_medicamentos_prescription_item; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_historial_medicamentos_prescription_item ON public.historial_medicamentos_paciente USING btree (prescription_item_id) WHERE (prescription_item_id IS NOT NULL);


--
-- Name: idx_hook_events_module; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hook_events_module ON public.hook_events USING btree (module, code);


--
-- Name: idx_hook_execution_log_errors; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hook_execution_log_errors ON public.hook_execution_log USING btree (executed_at DESC) WHERE ((status)::text = 'error'::text);


--
-- Name: idx_hook_execution_log_event; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hook_execution_log_event ON public.hook_execution_log USING btree (event_code, executed_at DESC);


--
-- Name: idx_hook_execution_log_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hook_execution_log_time ON public.hook_execution_log USING btree (executed_at DESC);


--
-- Name: idx_hook_registry_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_hook_registry_lookup ON public.hook_registry USING btree (event_code, is_active, seq);


--
-- Name: idx_invoice_allocations_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_allocations_created_by ON public.invoice_allocations USING btree (created_by);


--
-- Name: idx_invoice_allocations_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_allocations_updated_by ON public.invoice_allocations USING btree (updated_by);


--
-- Name: idx_invoice_items_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_items_created_by ON public.invoice_items USING btree (created_by);


--
-- Name: idx_invoice_items_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_items_invoice_id ON public.invoice_items USING btree (invoice_id);


--
-- Name: idx_invoice_items_service_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_items_service_id ON public.invoice_items USING btree (service_id);


--
-- Name: idx_invoice_items_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoice_items_updated_by ON public.invoice_items USING btree (updated_by);


--
-- Name: idx_invoices_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_created_by ON public.invoices USING btree (created_by);


--
-- Name: idx_invoices_doctor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_doctor_id ON public.invoices USING btree (doctor_id);


--
-- Name: idx_invoices_lifecycle_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_lifecycle_status ON public.invoices USING btree (status);


--
-- Name: idx_invoices_parent; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_parent ON public.invoices USING btree (parent_id);


--
-- Name: idx_invoices_payment_state; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_payment_state ON public.invoices USING btree (payment_state);


--
-- Name: idx_invoices_sales_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_sales_created_at ON public.invoices USING btree (created_at) WHERE is_sales;


--
-- Name: idx_invoices_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_type ON public.invoices USING btree (type);


--
-- Name: idx_invoices_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_updated_by ON public.invoices USING btree (updated_by);


--
-- Name: idx_invoices_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_invoices_user_id ON public.invoices USING btree (user_id);


--
-- Name: idx_logout_log_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_logout_log_time ON public.logout_log USING btree (logout_time);


--
-- Name: idx_logout_log_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_logout_log_user ON public.logout_log USING btree (user_id);


--
-- Name: idx_manual_adjustments_entry; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_manual_adjustments_entry ON public.payroll_manual_adjustments USING btree (payroll_entry_id);


--
-- Name: idx_messages_conversation; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_conversation ON public.messages USING btree (conversation_id);


--
-- Name: idx_messages_sender; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_sender ON public.messages USING btree (sender_id);


--
-- Name: idx_messages_timestamp; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_timestamp ON public.messages USING btree ("timestamp");


--
-- Name: idx_messages_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_messages_unread ON public.messages USING btree (is_read) WHERE (is_read = false);


--
-- Name: idx_misc_attach_transaction; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_attach_transaction ON public.miscellaneous_attachments USING btree (miscellaneous_transaction_id);


--
-- Name: idx_misc_categories_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_categories_active ON public.miscellaneous_categories USING btree (is_active);


--
-- Name: idx_misc_categories_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_categories_code ON public.miscellaneous_categories USING btree (code);


--
-- Name: idx_misc_categories_type; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_categories_type ON public.miscellaneous_categories USING btree (category_type);


--
-- Name: idx_misc_trx_beneficiary; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_beneficiary ON public.miscellaneous_transactions USING btree (beneficiary);


--
-- Name: idx_misc_trx_cash_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_cash_session ON public.miscellaneous_transactions USING btree (cash_session_id);


--
-- Name: idx_misc_trx_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_category ON public.miscellaneous_transactions USING btree (category_id);


--
-- Name: idx_misc_trx_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_created_at ON public.miscellaneous_transactions USING btree (created_at);


--
-- Name: idx_misc_trx_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_created_by ON public.miscellaneous_transactions USING btree (created_by);


--
-- Name: idx_misc_trx_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_date ON public.miscellaneous_transactions USING btree (transaction_date);


--
-- Name: idx_misc_trx_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_number ON public.miscellaneous_transactions USING btree (doc_no);


--
-- Name: idx_misc_trx_payment_method; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_payment_method ON public.miscellaneous_transactions USING btree (payment_method_id);


--
-- Name: idx_misc_trx_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_status ON public.miscellaneous_transactions USING btree (status);


--
-- Name: idx_misc_trx_tags; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_misc_trx_tags ON public.miscellaneous_transactions USING gin (tags);


--
-- Name: idx_miscellaneous_transactions_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_miscellaneous_transactions_created_by ON public.miscellaneous_transactions USING btree (created_by);


--
-- Name: idx_miscellaneous_transactions_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_miscellaneous_transactions_updated_by ON public.miscellaneous_transactions USING btree (updated_by);


--
-- Name: idx_notifications_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_created_at ON public.notifications USING btree (created_at DESC);


--
-- Name: idx_notifications_metadata; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_metadata ON public.notifications USING gin (metadata);


--
-- Name: idx_notifications_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_status ON public.notifications USING btree (status);


--
-- Name: idx_notifications_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_id ON public.notifications USING btree (user_id);


--
-- Name: idx_notifications_user_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_pending ON public.notifications USING btree (user_id, created_at DESC) WHERE ((status)::text = 'pending'::text);


--
-- Name: idx_notifications_user_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_notifications_user_status ON public.notifications USING btree (user_id, status);


--
-- Name: idx_odontogramas_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_odontogramas_paciente ON public.odontogramas USING btree (paciente_id);


--
-- Name: idx_patient_file_annotations_file; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_file_annotations_file ON public.patient_file_annotations USING btree (file_id) WHERE (deleted_at IS NULL);


--
-- Name: idx_patient_file_tags_tag; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_file_tags_tag ON public.patient_file_tags USING btree (lower((tag)::text));


--
-- Name: idx_patient_files_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_files_patient ON public.patient_files USING btree (patient_id);


--
-- Name: idx_patient_medical_instructions_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_medical_instructions_created_by ON public.patient_medical_instructions USING btree (created_by);


--
-- Name: idx_patient_medical_instructions_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_medical_instructions_patient ON public.patient_medical_instructions USING btree (patient_id);


--
-- Name: idx_patient_medical_instructions_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_medical_instructions_updated_by ON public.patient_medical_instructions USING btree (updated_by);


--
-- Name: idx_patient_prescription_items_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_prescription_items_created_by ON public.patient_prescription_items USING btree (created_by);


--
-- Name: idx_patient_prescription_items_prescription; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_prescription_items_prescription ON public.patient_prescription_items USING btree (prescription_id, orden);


--
-- Name: idx_patient_prescription_items_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_prescription_items_updated_by ON public.patient_prescription_items USING btree (updated_by);


--
-- Name: idx_patient_prescriptions_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_prescriptions_created_by ON public.patient_prescriptions USING btree (created_by);


--
-- Name: idx_patient_prescriptions_doctor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_prescriptions_doctor ON public.patient_prescriptions USING btree (doctor_id);


--
-- Name: idx_patient_prescriptions_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_prescriptions_patient ON public.patient_prescriptions USING btree (patient_id, fecha DESC);


--
-- Name: idx_patient_prescriptions_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_patient_prescriptions_updated_by ON public.patient_prescriptions USING btree (updated_by);


--
-- Name: idx_pay_alloc_invoice; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pay_alloc_invoice ON public.payment_allocations USING btree (invoice_id);


--
-- Name: idx_pay_alloc_payment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pay_alloc_payment ON public.payment_allocations USING btree (payment_id);


--
-- Name: idx_payment_allocations_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_allocations_created_by ON public.payment_allocations USING btree (created_by);


--
-- Name: idx_payment_allocations_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payment_allocations_updated_by ON public.payment_allocations USING btree (updated_by);


--
-- Name: idx_payments_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_created_by ON public.payments USING btree (created_by);


--
-- Name: idx_payments_doctor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_doctor_id ON public.payments USING btree (doctor_id);


--
-- Name: idx_payments_external_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_external_id ON public.payments USING btree (external_id) WHERE (external_id IS NOT NULL);


--
-- Name: idx_payments_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_invoice_id ON public.payments USING btree (invoice_id) WHERE (invoice_id IS NOT NULL);


--
-- Name: idx_payments_sales_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_sales_created_at ON public.payments USING btree (created_at) WHERE is_sales;


--
-- Name: idx_payments_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_updated_by ON public.payments USING btree (updated_by);


--
-- Name: idx_payments_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payments_user_id ON public.payments USING btree (user_id);


--
-- Name: idx_payroll_ausencias_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_ausencias_employee ON public.payroll_ausencias USING btree (employee_id);


--
-- Name: idx_payroll_ausencias_rango; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_ausencias_rango ON public.payroll_ausencias USING btree (fecha_desde, fecha_hasta);


--
-- Name: idx_payroll_ausencias_tipo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_ausencias_tipo ON public.payroll_ausencias USING btree (tipo);


--
-- Name: idx_payroll_categories_vigente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_categories_vigente ON public.payroll_categories USING btree (vigente_desde);


--
-- Name: idx_payroll_contracts_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_contracts_active ON public.payroll_contracts USING btree (is_active);


--
-- Name: idx_payroll_contracts_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_contracts_employee ON public.payroll_contracts USING btree (user_id);


--
-- Name: idx_payroll_documents_period; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_documents_period ON public.payroll_documents USING btree (payroll_period_id);


--
-- Name: idx_payroll_egresos_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_egresos_employee ON public.payroll_egresos USING btree (employee_id);


--
-- Name: idx_payroll_egresos_employment; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_egresos_employment ON public.payroll_egresos USING btree (employment_id);


--
-- Name: idx_payroll_employees_clinic_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_employees_clinic_id ON public.payroll_employees USING btree (clinic_id);


--
-- Name: idx_payroll_employees_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_employees_user_id ON public.payroll_employees USING btree (user_id);


--
-- Name: idx_payroll_employments_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_employments_employee ON public.payroll_employments USING btree (employee_id);


--
-- Name: idx_payroll_entries_period; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_entries_period ON public.payroll_entries USING btree (payroll_period_id);


--
-- Name: idx_payroll_entries_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_entries_user ON public.payroll_entries USING btree (user_id);


--
-- Name: idx_payroll_family_charges_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_family_charges_employee ON public.payroll_family_charges USING btree (employee_id);


--
-- Name: idx_payroll_honorarios_period; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_honorarios_period ON public.payroll_honorarios USING btree (payroll_period_id);


--
-- Name: idx_payroll_honorarios_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_honorarios_user ON public.payroll_honorarios USING btree (user_id);


--
-- Name: idx_payroll_periods_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_periods_status ON public.payroll_periods USING btree (status);


--
-- Name: idx_payroll_periods_year_month; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_periods_year_month ON public.payroll_periods USING btree (period_year, period_month);


--
-- Name: idx_payroll_retentions_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_retentions_employee ON public.payroll_retentions USING btree (employee_id);


--
-- Name: idx_payroll_work_calendar_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_work_calendar_fecha ON public.payroll_work_calendar USING btree (fecha);


--
-- Name: idx_payroll_work_log_clinic; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_work_log_clinic ON public.payroll_work_log USING btree (clinic_id);


--
-- Name: idx_payroll_work_log_employee_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_payroll_work_log_employee_fecha ON public.payroll_work_log USING btree (employee_id, fecha);


--
-- Name: idx_pe_period_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pe_period_id ON public.payroll_entries USING btree (payroll_period_id);


--
-- Name: idx_pe_user_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pe_user_id ON public.payroll_entries USING btree (user_id);


--
-- Name: idx_perio_exam_amendments_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_perio_exam_amendments_exam ON public.perio_exam_amendments USING btree (exam_id, created_at);


--
-- Name: idx_perio_exam_events_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_perio_exam_events_exam ON public.perio_exam_events USING btree (exam_id, at);


--
-- Name: idx_perio_exams_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_perio_exams_invoice_id ON public.perio_exams USING btree (invoice_id) WHERE (invoice_id IS NOT NULL);


--
-- Name: idx_perio_exams_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_perio_exams_patient ON public.perio_exams USING btree (patient_id, exam_date) WHERE (deleted_at IS NULL);


--
-- Name: idx_periodontogramas_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_periodontogramas_paciente ON public.periodontogramas USING btree (paciente_id);


--
-- Name: idx_portal_requests_employee; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_portal_requests_employee ON public.payroll_portal_requests USING btree (employee_id);


--
-- Name: idx_portal_requests_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_portal_requests_estado ON public.payroll_portal_requests USING btree (estado);


--
-- Name: idx_portal_requests_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_portal_requests_user ON public.payroll_portal_requests USING btree (user_id);


--
-- Name: idx_pp_clinic_period; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pp_clinic_period ON public.payroll_periods USING btree (clinic_id, period_year, period_month);


--
-- Name: idx_prescription_templates_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_prescription_templates_active ON public.prescription_templates USING btree (is_active, name);


--
-- Name: idx_psa_entry_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_psa_entry_id ON public.payroll_session_assignments USING btree (payroll_entry_id);


--
-- Name: idx_psa_user_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_psa_user_date ON public.payroll_session_assignments USING btree (user_id, session_date);


--
-- Name: idx_quote_items_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quote_items_created_by ON public.quote_items USING btree (created_by);


--
-- Name: idx_quote_items_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quote_items_updated_by ON public.quote_items USING btree (updated_by);


--
-- Name: idx_quotes_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotes_created_by ON public.quotes USING btree (created_by);


--
-- Name: idx_quotes_doctor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotes_doctor_id ON public.quotes USING btree (doctor_id);


--
-- Name: idx_quotes_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quotes_updated_by ON public.quotes USING btree (updated_by);


--
-- Name: idx_reminder_series_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reminder_series_active ON public.reminder_series USING btree (is_active, generated_until);


--
-- Name: idx_reminders_alert_instance_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reminders_alert_instance_id ON public.reminders USING btree (alert_instance_id);


--
-- Name: idx_reminders_calendar_id_start_datetime; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reminders_calendar_id_start_datetime ON public.reminders USING btree (calendar_id, start_datetime) WHERE (calendar_id IS NOT NULL);


--
-- Name: idx_reminders_series_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reminders_series_id ON public.reminders USING btree (series_id) WHERE (series_id IS NOT NULL);


--
-- Name: idx_reminders_start_datetime; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reminders_start_datetime ON public.reminders USING btree (start_datetime);


--
-- Name: idx_reminders_status_start_datetime; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_reminders_status_start_datetime ON public.reminders USING btree (status, start_datetime);


--
-- Name: idx_sequences_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sequences_active ON public.sequences USING btree (is_active);


--
-- Name: idx_sequences_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sequences_name ON public.sequences USING btree (name);


--
-- Name: idx_sequences_patient_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sequences_patient_status ON public.treatment_sequences USING btree (patient_id, status);


--
-- Name: idx_service_catalog_bookable_online; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_service_catalog_bookable_online ON public.service_catalog USING btree (id) WHERE bookable_online;


--
-- Name: idx_service_catalog_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_service_catalog_category ON public.service_catalog USING btree (category_id);


--
-- Name: idx_sesiones_clinicas_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_clinicas_created_by ON public.sesiones_clinicas USING btree (created_by);


--
-- Name: idx_sesiones_clinicas_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_clinicas_invoice_id ON public.sesiones_clinicas USING btree (invoice_id) WHERE (invoice_id IS NOT NULL);


--
-- Name: idx_sesiones_clinicas_paciente; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_clinicas_paciente ON public.sesiones_clinicas USING btree (paciente_id);


--
-- Name: idx_sesiones_clinicas_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_clinicas_updated_by ON public.sesiones_clinicas USING btree (updated_by);


--
-- Name: idx_sesiones_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_created_by ON public.sesiones USING btree (created_by);


--
-- Name: idx_sesiones_invoice_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_invoice_id ON public.sesiones USING btree (invoice_id) WHERE (invoice_id IS NOT NULL);


--
-- Name: idx_sesiones_paciente_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_paciente_id ON public.sesiones USING btree (paciente_id);


--
-- Name: idx_sesiones_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sesiones_updated_by ON public.sesiones USING btree (updated_by);


--
-- Name: idx_session_assignments_entry; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_assignments_entry ON public.payroll_session_assignments USING btree (payroll_entry_id);


--
-- Name: idx_session_assignments_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_session_assignments_user ON public.payroll_session_assignments USING btree (user_id);


--
-- Name: idx_sticky_notes_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sticky_notes_created_by ON public.sticky_notes USING btree (created_by);


--
-- Name: idx_sticky_notes_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_sticky_notes_status ON public.sticky_notes USING btree (status);


--
-- Name: idx_study_order_events_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_events_order ON public.study_order_events USING btree (study_order_id, created_at);


--
-- Name: idx_study_order_items_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_items_created_by ON public.study_order_items USING btree (created_by);


--
-- Name: idx_study_order_items_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_items_order ON public.study_order_items USING btree (study_order_id, sort_order);


--
-- Name: idx_study_order_items_service; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_items_service ON public.study_order_items USING btree (service_id);


--
-- Name: idx_study_order_items_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_items_updated_by ON public.study_order_items USING btree (updated_by);


--
-- Name: idx_study_order_options_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_options_created_by ON public.study_order_options USING btree (created_by);


--
-- Name: idx_study_order_options_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_options_lookup ON public.study_order_options USING btree (option_kind, section_code, service_id) WHERE is_active;


--
-- Name: idx_study_order_options_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_options_updated_by ON public.study_order_options USING btree (updated_by);


--
-- Name: idx_study_order_tokens_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_order_tokens_order ON public.study_order_booking_tokens USING btree (study_order_id) WHERE (revoked_at IS NULL);


--
-- Name: idx_study_orders_assigned_to; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_orders_assigned_to ON public.study_orders USING btree (assigned_to) WHERE (assigned_to IS NOT NULL);


--
-- Name: idx_study_orders_board; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_orders_board ON public.study_orders USING btree (status, submitted_at DESC) WHERE ((status)::text <> 'draft'::text);


--
-- Name: idx_study_orders_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_orders_created_by ON public.study_orders USING btree (created_by);


--
-- Name: idx_study_orders_doctor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_orders_doctor ON public.study_orders USING btree (doctor_id, status, created_at DESC);


--
-- Name: idx_study_orders_patient; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_orders_patient ON public.study_orders USING btree (patient_id) WHERE (patient_id IS NOT NULL);


--
-- Name: idx_study_orders_patient_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_orders_patient_name ON public.study_orders USING btree (lower((patient_name)::text) varchar_pattern_ops);


--
-- Name: idx_study_orders_pending_ack; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_orders_pending_ack ON public.study_orders USING btree (submitted_at DESC) WHERE (((status)::text = 'confirmed'::text) AND (acknowledged_at IS NULL));


--
-- Name: idx_study_orders_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_orders_updated_by ON public.study_orders USING btree (updated_by);


--
-- Name: idx_token_blacklist_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_token_blacklist_expires ON public.token_blacklist USING btree (expires_at);


--
-- Name: idx_token_blacklist_token; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_token_blacklist_token ON public.token_blacklist USING btree (token);


--
-- Name: idx_tratamientos_sesion_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tratamientos_sesion_created_by ON public.tratamientos_sesion USING btree (created_by);


--
-- Name: idx_tratamientos_sesion_sesion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tratamientos_sesion_sesion ON public.tratamientos_sesion USING btree (sesion_id);


--
-- Name: idx_tratamientos_sesion_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tratamientos_sesion_updated_by ON public.tratamientos_sesion USING btree (updated_by);


--
-- Name: idx_treatment_seq_steps_appointment_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_seq_steps_appointment_id ON public.treatment_seq_steps USING btree (appointment_id);


--
-- Name: idx_treatment_seq_steps_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_seq_steps_created_by ON public.treatment_seq_steps USING btree (created_by);


--
-- Name: idx_treatment_seq_steps_sequence_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_seq_steps_sequence_id ON public.treatment_seq_steps USING btree (sequence_id);


--
-- Name: idx_treatment_seq_steps_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_seq_steps_updated_by ON public.treatment_seq_steps USING btree (updated_by);


--
-- Name: idx_treatment_sequences_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_sequences_created_by ON public.treatment_sequences USING btree (created_by);


--
-- Name: idx_treatment_sequences_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_sequences_updated_by ON public.treatment_sequences USING btree (updated_by);


--
-- Name: idx_treatment_steps_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_steps_created_by ON public.treatment_steps USING btree (created_by);


--
-- Name: idx_treatment_steps_service; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_steps_service ON public.treatment_steps USING btree (service_id, "position");


--
-- Name: idx_treatment_steps_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_treatment_steps_updated_by ON public.treatment_steps USING btree (updated_by);


--
-- Name: idx_user_balances_lookup; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_user_balances_lookup ON public.user_balances USING btree (user_id);


--
-- Name: idx_users_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_active ON public.users USING btree (is_active);


--
-- Name: idx_users_created_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_created_by ON public.users USING btree (created_by);


--
-- Name: idx_users_doctor_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_doctor_id ON public.users USING btree (doctor_id);


--
-- Name: idx_users_email; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_email ON public.users USING btree (email);


--
-- Name: idx_users_email_bounced; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_email_bounced ON public.users USING btree (email_bounced) WHERE email_bounced;


--
-- Name: idx_users_has_signature; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_has_signature ON public.users USING btree (id) WHERE (signature_drive_file_id IS NOT NULL);


--
-- Name: idx_users_login_code_expires; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_login_code_expires ON public.users USING btree (login_code_expires_at) WHERE (login_code IS NOT NULL);


--
-- Name: idx_users_phone; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_phone ON public.users USING btree (phone_number);


--
-- Name: idx_users_phone_digits; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_phone_digits ON public.users USING btree (regexp_replace(COALESCE(phone_number, ''::text), '\D'::text, ''::text, 'g'::text)) WHERE (phone_number IS NOT NULL);


--
-- Name: idx_users_phone_normalized; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_phone_normalized ON public.users USING btree (public.normalize_phone_uy(phone_number));


--
-- Name: idx_users_phone_number; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_phone_number ON public.users USING btree (phone_number) WHERE (phone_number IS NOT NULL);


--
-- Name: idx_users_updated_by; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_users_updated_by ON public.users USING btree (updated_by);


--
-- Name: idx_wa_agent_sandbox_messages_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_agent_sandbox_messages_session ON public.whatsapp_agent_sandbox_messages USING btree (session_id, id);


--
-- Name: idx_wa_agent_sandbox_sessions_creator; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_agent_sandbox_sessions_creator ON public.whatsapp_agent_sandbox_sessions USING btree (created_by, created_at DESC);


--
-- Name: idx_wa_conv_messages_phone_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_conv_messages_phone_created ON public.whatsapp_conversation_messages USING btree (phone, created_at);


--
-- Name: idx_wa_inbound_buffer_phone_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wa_inbound_buffer_phone_pending ON public.whatsapp_inbound_buffer USING btree (phone, id) WHERE (processed_at IS NULL);


--
-- Name: idx_wca_agent_paused; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_wca_agent_paused ON public.whatsapp_conversation_activity USING btree (paused_at) WHERE (agent_paused = true);


--
-- Name: idx_whatsapp_conversation_activity_followup_candidates; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_whatsapp_conversation_activity_followup_candidates ON public.whatsapp_conversation_activity USING btree (last_message_at) WHERE ((last_sender)::text = 'bot'::text);


--
-- Name: idx_whatsapp_order_intakes_handed_off; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_whatsapp_order_intakes_handed_off ON public.whatsapp_order_intakes USING btree (created_at DESC) WHERE ((status)::text = 'handed_off'::text);


--
-- Name: idx_whatsapp_order_intakes_pending_handoff; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_whatsapp_order_intakes_pending_handoff ON public.whatsapp_order_intakes USING btree (created_at DESC) WHERE (((status)::text = 'handed_off'::text) AND (resolved_at IS NULL));


--
-- Name: idx_whatsapp_order_intakes_study_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_whatsapp_order_intakes_study_order ON public.whatsapp_order_intakes USING btree (study_order_id) WHERE (study_order_id IS NOT NULL);


--
-- Name: ix_study_order_review_items_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ix_study_order_review_items_pending ON public.study_order_review_items USING btree (study_order_id) WHERE ((status)::text = 'pending'::text);


--
-- Name: lab_order_items_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_order_items_order_idx ON public.lab_order_items USING btree (lab_order_id, sort_order);


--
-- Name: lab_order_items_service_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_order_items_service_idx ON public.lab_order_items USING btree (service_id);


--
-- Name: lab_order_stage_history_from_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_order_stage_history_from_idx ON public.lab_order_stage_history USING btree (from_stage_id);


--
-- Name: lab_order_stage_history_order_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_order_stage_history_order_idx ON public.lab_order_stage_history USING btree (lab_order_id, changed_at);


--
-- Name: lab_order_stage_history_to_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_order_stage_history_to_idx ON public.lab_order_stage_history USING btree (to_stage_id);


--
-- Name: lab_orders_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_orders_created_idx ON public.lab_orders USING btree (created_at DESC) WHERE (NOT is_deleted);


--
-- Name: lab_orders_patient_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_orders_patient_idx ON public.lab_orders USING btree (patient_id) WHERE (NOT is_deleted);


--
-- Name: lab_orders_stage_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lab_orders_stage_idx ON public.lab_orders USING btree (current_stage_id, stage_entered_at) WHERE (NOT is_deleted);


--
-- Name: lab_stages_active_name_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX lab_stages_active_name_uidx ON public.lab_stages USING btree (lower(btrim(name))) WHERE is_active;


--
-- Name: lab_stages_one_initial_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX lab_stages_one_initial_uidx ON public.lab_stages USING btree ((true)) WHERE ((kind = 'initial'::text) AND is_active);


--
-- Name: misc_categories_external_id_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX misc_categories_external_id_unique_idx ON public.miscellaneous_categories USING btree (external_id) WHERE (external_id IS NOT NULL);


--
-- Name: roles_one_default_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX roles_one_default_idx ON public.roles USING btree (is_default) WHERE (is_default = true);


--
-- Name: service_catalog_is_lab_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX service_catalog_is_lab_idx ON public.service_catalog USING btree (name) WHERE is_lab;


--
-- Name: uq_aesthetic_layers_session_service; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_aesthetic_layers_session_service ON public.aesthetic_layers USING btree (session_id, service_id) WHERE (service_id IS NOT NULL);


--
-- Name: uq_calendar_sources_external_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_calendar_sources_external_id ON public.calendar_sources USING btree (external_id);


--
-- Name: uq_help_video_requests_open; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_help_video_requests_open ON public.help_video_requests USING btree (use_case_id, locale) WHERE (status = ANY (ARRAY['pending'::text, 'processing'::text]));


--
-- Name: uq_hook_registry_event_handler; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_hook_registry_event_handler ON public.hook_registry USING btree (event_code, handler_ref, COALESCE(clinic_id, '-1'::integer));


--
-- Name: uq_measurement_units_code; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_measurement_units_code ON public.measurement_units USING btree (lower((code)::text));


--
-- Name: uq_patient_file_tags; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_patient_file_tags ON public.patient_file_tags USING btree (file_id, lower((tag)::text));


--
-- Name: uq_patient_files_ref; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_patient_files_ref ON public.patient_files USING btree (source, file_ref);


--
-- Name: uq_service_catalog_external_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_service_catalog_external_id ON public.service_catalog USING btree (external_id);


--
-- Name: uq_sesiones_clinicas_external_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_sesiones_clinicas_external_id ON public.sesiones_clinicas USING btree (external_id);


--
-- Name: uq_sesiones_external_id; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_sesiones_external_id ON public.sesiones USING btree (external_id);


--
-- Name: uq_wa_conv_messages_wamid; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_wa_conv_messages_wamid ON public.whatsapp_conversation_messages USING btree (wamid) WHERE (wamid IS NOT NULL);


--
-- Name: INDEX uq_wa_conv_messages_wamid; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON INDEX public.uq_wa_conv_messages_wamid IS 'Garantiza no procesar dos veces el mismo mensaje de WhatsApp (reintentos de entrega del webhook). El nodo "Dedupe Check" del workflow "Whats App" ahora inserta acá (ON CONFLICT (wamid) DO NOTHING) en vez de en whatsapp_inbound_dedupe.';


--
-- Name: uq_whatsapp_order_intakes_active_phone; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_whatsapp_order_intakes_active_phone ON public.whatsapp_order_intakes USING btree (phone) WHERE ((status)::text = ANY ((ARRAY['extracting'::character varying, 'needs_input'::character varying, 'awaiting_confirmation'::character varying, 'order_created'::character varying])::text[]));


--
-- Name: users_email_unique_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_unique_idx ON public.users USING btree (email) WHERE (email IS NOT NULL);


--
-- Name: users_responsible_contact_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_responsible_contact_id_idx ON public.users USING btree (responsible_contact_id) WHERE (responsible_contact_id IS NOT NULL);


--
-- Name: v_study_orders_board _RETURN; Type: RULE; Schema: public; Owner: -
--

CREATE OR REPLACE VIEW public.v_study_orders_board AS
 WITH item_state AS (
         SELECT i.study_order_id,
            i.id AS item_id,
            (EXISTS ( SELECT 1
                   FROM (public.appointments a
                     JOIN public.appointment_service_catalog asc2 ON ((asc2.appointment_id = a.id)))
                  WHERE ((a.study_order_id = i.study_order_id) AND (asc2.service_id = i.service_id) AND ((a.status)::text <> ALL ((ARRAY['cancelled'::character varying, 'deleted'::character varying, 'no_show'::character varying])::text[]))))) AS is_scheduled,
            (EXISTS ( SELECT 1
                   FROM (public.appointments a
                     JOIN public.appointment_service_catalog asc2 ON ((asc2.appointment_id = a.id)))
                  WHERE ((a.study_order_id = i.study_order_id) AND (asc2.service_id = i.service_id) AND ((a.status)::text = 'completed'::text)))) AS is_completed
           FROM public.study_order_items i
          WHERE (i.is_cancelled = false)
        )
 SELECT o.id,
    o.order_number,
    o.doctor_id,
    o.patient_id,
    o.patient_name,
    o.patient_document,
    o.patient_phone,
    o.status,
    o.preferred_sede_id,
    o.submitted_at,
    o.acknowledged_at,
    o.completed_at,
    o.created_at,
    count(s.item_id) AS items_total,
    count(*) FILTER (WHERE s.is_scheduled) AS items_scheduled,
    count(*) FILTER (WHERE s.is_completed) AS items_completed,
    (EXTRACT(epoch FROM ((now() AT TIME ZONE 'America/Montevideo'::text) - o.submitted_at)) / 3600.0) AS hours_since_submitted,
    (((o.status)::text <> ALL ((ARRAY['delivered'::character varying, 'cancelled'::character varying])::text[])) AND (EXISTS ( SELECT 1
           FROM public.appointments a
          WHERE ((a.study_order_id = o.id) AND (a.end_datetime < (now() AT TIME ZONE 'America/Montevideo'::text)) AND ((a.status)::text <> ALL ((ARRAY['completed'::character varying, 'cancelled'::character varying, 'deleted'::character varying])::text[])))))) AS has_past_due_appointment,
    (o.status)::text AS board_status
   FROM (public.study_orders o
     LEFT JOIN item_state s ON ((s.study_order_id = o.id)))
  GROUP BY o.id;


--
-- Name: access_logs access_logs_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER access_logs_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.access_logs FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: alert_rules alert_rules_managed_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER alert_rules_managed_guard BEFORE DELETE OR UPDATE ON public.alert_rules FOR EACH ROW EXECUTE FUNCTION public.alert_rules_managed_guard();


--
-- Name: clinics clinics_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER clinics_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.clinics FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: lab_orders lab_order_alerts_resolve; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER lab_order_alerts_resolve AFTER UPDATE OF current_stage_id, due_date, is_deleted ON public.lab_orders FOR EACH ROW EXECUTE FUNCTION public.lab_order_alerts_resolve();


--
-- Name: lab_orders lab_order_due_stage; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER lab_order_due_stage BEFORE INSERT OR UPDATE OF due_date, current_stage_id ON public.lab_orders FOR EACH ROW EXECUTE FUNCTION public.lab_order_due_stage();


--
-- Name: permissions permissions_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER permissions_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.permissions FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: role_permissions role_permissions_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER role_permissions_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.role_permissions FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('role_id', 'permission_id');


--
-- Name: roles roles_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER roles_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.roles FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: service_catalog service_catalog_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER service_catalog_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.service_catalog FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: calendar_color_source set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.calendar_color_source FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: calendar_status_display set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.calendar_status_display FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: clinic_preferences set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.clinic_preferences FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: doc_print_templates set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.doc_print_templates FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: hook_events set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.hook_events FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: hook_registry set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.hook_registry FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: licenses set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.licenses FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: whatsapp_order_intakes set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.whatsapp_order_intakes FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: system_configurations system_configurations_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER system_configurations_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.system_configurations FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: aesthetic_photos trg_aesthetic_photos_after_change; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_aesthetic_photos_after_change AFTER INSERT OR DELETE ON public.aesthetic_photos FOR EACH ROW EXECUTE FUNCTION public.aesthetic_photos_after_change();


--
-- Name: aesthetic_service_consents trg_aesthetic_service_consent_hash; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_aesthetic_service_consent_hash BEFORE INSERT OR UPDATE OF title, text ON public.aesthetic_service_consents FOR EACH ROW EXECUTE FUNCTION public.aesthetic_service_consent_hash();


--
-- Name: aesthetic_service_consents trg_aesthetic_service_consents_after_change; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_aesthetic_service_consents_after_change AFTER INSERT OR UPDATE ON public.aesthetic_service_consents FOR EACH ROW EXECUTE FUNCTION public.aesthetic_service_consents_after_change();


--
-- Name: alergias_paciente trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.alergias_paciente FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: antecedentes_familiares trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.antecedentes_familiares FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: antecedentes_personales trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.antecedentes_personales FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: appointments trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: cash_movements trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.cash_movements FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: cash_sessions trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.cash_sessions FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: habitos_paciente trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.habitos_paciente FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: historial_medicamentos_paciente trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.historial_medicamentos_paciente FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: invoice_allocations trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.invoice_allocations FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: invoice_items trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.invoice_items FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: invoices trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: lab_order_items trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.lab_order_items FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: lab_orders trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.lab_orders FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: miscellaneous_transactions trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.miscellaneous_transactions FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: patient_medical_instructions trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.patient_medical_instructions FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: patient_prescription_items trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.patient_prescription_items FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: patient_prescriptions trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.patient_prescriptions FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: payment_allocations trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.payment_allocations FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: payments trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: quote_items trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.quote_items FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: quotes trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: sesiones trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.sesiones FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: sesiones_clinicas trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.sesiones_clinicas FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: study_order_items trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.study_order_items FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: study_order_options trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.study_order_options FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: study_orders trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.study_orders FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: tratamientos_sesion trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.tratamientos_sesion FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: treatment_seq_steps trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.treatment_seq_steps FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: treatment_sequences trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.treatment_sequences FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: treatment_steps trg_audit_generic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_audit_generic AFTER INSERT OR DELETE OR UPDATE ON public.treatment_steps FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: availability_rules trg_availability_biweekly_calc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_availability_biweekly_calc BEFORE INSERT OR UPDATE OF recurrence, start_date ON public.availability_rules FOR EACH ROW EXECUTE FUNCTION public.fn_manage_biweekly_logic();


--
-- Name: miscellaneous_transactions trg_calculate_converted_amount_misc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_calculate_converted_amount_misc BEFORE INSERT OR UPDATE ON public.miscellaneous_transactions FOR EACH ROW WHEN ((new.amount IS NOT NULL)) EXECUTE FUNCTION public.calculate_converted_amount_misc();


--
-- Name: sedes trg_clinic_exceptions_sede_deleted; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_clinic_exceptions_sede_deleted BEFORE DELETE ON public.sedes FOR EACH ROW EXECUTE FUNCTION public.fn_clinic_exceptions_sede_deleted();


--
-- Name: invoice_allocations trg_invoice_state_inv_alloc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_invoice_state_inv_alloc AFTER INSERT OR DELETE OR UPDATE ON public.invoice_allocations FOR EACH ROW EXECUTE FUNCTION public.trigger_update_invoice_state();


--
-- Name: payment_allocations trg_invoice_state_pay_alloc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_invoice_state_pay_alloc AFTER INSERT OR DELETE OR UPDATE ON public.payment_allocations FOR EACH ROW EXECUTE FUNCTION public.trigger_update_invoice_state();


--
-- Name: payments trg_invoice_state_payments; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_invoice_state_payments AFTER INSERT OR DELETE OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.trigger_update_invoice_state();


--
-- Name: invoices trg_invoice_state_self; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_invoice_state_self AFTER UPDATE OF total, status ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.trigger_update_invoice_state();


--
-- Name: invoices trg_invoices_doc_no_logic; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_invoices_doc_no_logic BEFORE INSERT ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.tg_set_invoices_doc_no();


--
-- Name: payroll_employees trg_payroll_employees_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_payroll_employees_updated_at BEFORE UPDATE ON public.payroll_employees FOR EACH ROW EXECUTE FUNCTION public.payroll_set_updated_at();


--
-- Name: payroll_portal_requests trg_portal_requests_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_portal_requests_updated_at BEFORE UPDATE ON public.payroll_portal_requests FOR EACH ROW EXECUTE FUNCTION public.payroll_set_updated_at();


--
-- Name: alergias_paciente trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.alergias_paciente FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: antecedentes_familiares trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.antecedentes_familiares FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: antecedentes_personales trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.antecedentes_personales FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: appointments trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: cash_movements trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.cash_movements FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: cash_sessions trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.cash_sessions FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: habitos_paciente trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.habitos_paciente FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: historial_medicamentos_paciente trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.historial_medicamentos_paciente FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: invoice_allocations trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.invoice_allocations FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: invoice_items trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.invoice_items FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: invoices trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: miscellaneous_transactions trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.miscellaneous_transactions FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: patient_medical_instructions trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.patient_medical_instructions FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: patient_prescription_items trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.patient_prescription_items FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: patient_prescriptions trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.patient_prescriptions FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: payment_allocations trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.payment_allocations FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: payments trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: quote_items trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.quote_items FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: quotes trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.quotes FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: sesiones trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.sesiones FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: sesiones_clinicas trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.sesiones_clinicas FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: study_order_items trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.study_order_items FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: study_order_options trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.study_order_options FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: study_orders trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.study_orders FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: tratamientos_sesion trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.tratamientos_sesion FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: treatment_seq_steps trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.treatment_seq_steps FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: treatment_sequences trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.treatment_sequences FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: treatment_steps trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.treatment_steps FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: users trg_stamp_actor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_stamp_actor BEFORE INSERT OR UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.stamp_actor_columns();


--
-- Name: study_order_items trg_study_order_items_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_study_order_items_updated_at BEFORE UPDATE ON public.study_order_items FOR EACH ROW EXECUTE FUNCTION public.set_study_order_updated_at();


--
-- Name: study_order_options trg_study_order_options_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_study_order_options_updated_at BEFORE UPDATE ON public.study_order_options FOR EACH ROW EXECUTE FUNCTION public.set_study_order_updated_at();


--
-- Name: study_orders trg_study_order_status_guard; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_study_order_status_guard BEFORE UPDATE OF status ON public.study_orders FOR EACH ROW WHEN (((old.status)::text IS DISTINCT FROM (new.status)::text)) EXECUTE FUNCTION public.study_order_status_guard();


--
-- Name: study_orders trg_study_order_status_log; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_study_order_status_log AFTER UPDATE OF status ON public.study_orders FOR EACH ROW WHEN (((old.status)::text IS DISTINCT FROM (new.status)::text)) EXECUTE FUNCTION public.study_order_status_log();


--
-- Name: study_orders trg_study_orders_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_study_orders_updated_at BEFORE UPDATE ON public.study_orders FOR EACH ROW EXECUTE FUNCTION public.set_study_order_updated_at();


--
-- Name: invoices trg_sync_quote_payment_status; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_sync_quote_payment_status AFTER INSERT OR DELETE OR UPDATE OF paid_amount, status, payment_state ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.trigger_update_quote_from_invoice();


--
-- Name: invoice_allocations trg_update_financials_inv_alloc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_update_financials_inv_alloc AFTER INSERT OR DELETE OR UPDATE ON public.invoice_allocations FOR EACH ROW EXECUTE FUNCTION public.trigger_update_financials();


--
-- Name: invoices trg_update_financials_invoices; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_update_financials_invoices AFTER INSERT OR DELETE OR UPDATE ON public.invoices FOR EACH ROW EXECUTE FUNCTION public.trigger_update_financials();


--
-- Name: payment_allocations trg_update_financials_pay_alloc; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_update_financials_pay_alloc AFTER INSERT OR DELETE OR UPDATE ON public.payment_allocations FOR EACH ROW EXECUTE FUNCTION public.trigger_update_financials();


--
-- Name: payments trg_update_financials_payments; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_update_financials_payments AFTER INSERT OR DELETE OR UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.trigger_update_financials();


--
-- Name: miscellaneous_transactions trg_validate_misc_completion; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_validate_misc_completion BEFORE UPDATE ON public.miscellaneous_transactions FOR EACH ROW WHEN (((new.status)::text = 'completed'::text)) EXECUTE FUNCTION public.validate_misc_completion();


--
-- Name: treatment_steps trg_validate_workflow_steps; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_validate_workflow_steps BEFORE INSERT OR UPDATE ON public.treatment_steps FOR EACH ROW EXECUTE FUNCTION public.check_service_is_workflow();


--
-- Name: appointments trigger_appointment_change; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trigger_appointment_change AFTER INSERT OR UPDATE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.notify_appointment_change();


--
-- Name: miscellaneous_transactions update_misc_trx_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_misc_trx_updated_at BEFORE UPDATE ON public.miscellaneous_transactions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: system_configurations update_system_configurations_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_system_configurations_updated_at BEFORE UPDATE ON public.system_configurations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: users update_users_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: user_clinics user_clinics_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_clinics_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.user_clinics FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('user_id', 'clinic_id');


--
-- Name: user_roles user_roles_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_roles_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('user_id', 'role_id');


--
-- Name: user_services user_services_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_services_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.user_services FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('user_id', 'service_id');


--
-- Name: users users_audit_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER users_audit_trigger AFTER INSERT OR DELETE OR UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');


--
-- Name: abandonment_alerts abandonment_alerts_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abandonment_alerts
    ADD CONSTRAINT abandonment_alerts_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES public.users(id);


--
-- Name: abandonment_alerts abandonment_alerts_sequence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.abandonment_alerts
    ADD CONSTRAINT abandonment_alerts_sequence_id_fkey FOREIGN KEY (sequence_id) REFERENCES public.treatment_sequences(id) ON DELETE CASCADE;


--
-- Name: access_logs access_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_logs
    ADD CONSTRAINT access_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: aesthetic_consent_signatures aesthetic_consent_signatures_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_consent_signatures
    ADD CONSTRAINT aesthetic_consent_signatures_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: aesthetic_consent_signatures aesthetic_consent_signatures_reused_from_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_consent_signatures
    ADD CONSTRAINT aesthetic_consent_signatures_reused_from_id_fkey FOREIGN KEY (reused_from_id) REFERENCES public.aesthetic_consent_signatures(id);


--
-- Name: aesthetic_consent_signatures aesthetic_consent_signatures_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_consent_signatures
    ADD CONSTRAINT aesthetic_consent_signatures_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.aesthetic_sessions(id) ON DELETE CASCADE;


--
-- Name: aesthetic_consents aesthetic_consents_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_consents
    ADD CONSTRAINT aesthetic_consents_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.aesthetic_sessions(id) ON DELETE CASCADE;


--
-- Name: aesthetic_layers aesthetic_layers_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_layers
    ADD CONSTRAINT aesthetic_layers_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE SET NULL;


--
-- Name: aesthetic_layers aesthetic_layers_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_layers
    ADD CONSTRAINT aesthetic_layers_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.aesthetic_sessions(id) ON DELETE CASCADE;


--
-- Name: aesthetic_layers aesthetic_layers_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_layers
    ADD CONSTRAINT aesthetic_layers_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES public.measurement_units(id);


--
-- Name: aesthetic_marks aesthetic_marks_layer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_marks
    ADD CONSTRAINT aesthetic_marks_layer_id_fkey FOREIGN KEY (layer_id) REFERENCES public.aesthetic_layers(id) ON DELETE CASCADE;


--
-- Name: aesthetic_photos aesthetic_photos_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_photos
    ADD CONSTRAINT aesthetic_photos_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.aesthetic_sessions(id) ON DELETE CASCADE;


--
-- Name: aesthetic_service_consents aesthetic_service_consents_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_service_consents
    ADD CONSTRAINT aesthetic_service_consents_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.aesthetic_sessions(id) ON DELETE CASCADE;


--
-- Name: aesthetic_service_consents aesthetic_service_consents_signature_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_service_consents
    ADD CONSTRAINT aesthetic_service_consents_signature_id_fkey FOREIGN KEY (signature_id) REFERENCES public.aesthetic_consent_signatures(id);


--
-- Name: aesthetic_session_events aesthetic_session_events_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_session_events
    ADD CONSTRAINT aesthetic_session_events_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.aesthetic_sessions(id) ON DELETE CASCADE;


--
-- Name: aesthetic_session_notes aesthetic_session_notes_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_session_notes
    ADD CONSTRAINT aesthetic_session_notes_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.aesthetic_sessions(id) ON DELETE CASCADE;


--
-- Name: aesthetic_sessions aesthetic_sessions_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_sessions
    ADD CONSTRAINT aesthetic_sessions_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: aesthetic_sessions aesthetic_sessions_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_sessions
    ADD CONSTRAINT aesthetic_sessions_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;


--
-- Name: aesthetic_sessions aesthetic_sessions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.aesthetic_sessions
    ADD CONSTRAINT aesthetic_sessions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: alergias_paciente alergias_paciente_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alergias_paciente
    ADD CONSTRAINT alergias_paciente_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: alergias_paciente alergias_paciente_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alergias_paciente
    ADD CONSTRAINT alergias_paciente_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: alergias_paciente alergias_paciente_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alergias_paciente
    ADD CONSTRAINT alergias_paciente_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: alert_actions alert_actions_alert_instance_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_actions
    ADD CONSTRAINT alert_actions_alert_instance_id_fkey FOREIGN KEY (alert_instance_id) REFERENCES public.alert_instances(id) ON DELETE CASCADE;


--
-- Name: alert_instances alert_instances_rule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_instances
    ADD CONSTRAINT alert_instances_rule_id_fkey FOREIGN KEY (rule_id) REFERENCES public.alert_rules(id) ON DELETE CASCADE;


--
-- Name: alert_rules alert_rules_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules
    ADD CONSTRAINT alert_rules_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.alert_categories(id);


--
-- Name: alert_rules alert_rules_email_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules
    ADD CONSTRAINT alert_rules_email_template_id_fkey FOREIGN KEY (email_template_id) REFERENCES public.communication_templates(id);


--
-- Name: alert_rules alert_rules_sms_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules
    ADD CONSTRAINT alert_rules_sms_template_id_fkey FOREIGN KEY (sms_template_id) REFERENCES public.communication_templates(id);


--
-- Name: alert_rules alert_rules_whatsapp_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_rules
    ADD CONSTRAINT alert_rules_whatsapp_template_id_fkey FOREIGN KEY (whatsapp_template_id) REFERENCES public.communication_templates(id);


--
-- Name: antecedentes_familiares antecedentes_familiares_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_familiares
    ADD CONSTRAINT antecedentes_familiares_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: antecedentes_familiares antecedentes_familiares_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_familiares
    ADD CONSTRAINT antecedentes_familiares_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: antecedentes_familiares antecedentes_familiares_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_familiares
    ADD CONSTRAINT antecedentes_familiares_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: antecedentes_personales antecedentes_personales_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_personales
    ADD CONSTRAINT antecedentes_personales_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: antecedentes_personales antecedentes_personales_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_personales
    ADD CONSTRAINT antecedentes_personales_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: antecedentes_personales antecedentes_personales_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.antecedentes_personales
    ADD CONSTRAINT antecedentes_personales_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: appointment_action_tokens appointment_action_tokens_alert_instance_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_action_tokens
    ADD CONSTRAINT appointment_action_tokens_alert_instance_id_fkey FOREIGN KEY (alert_instance_id) REFERENCES public.alert_instances(id) ON DELETE SET NULL;


--
-- Name: appointment_action_tokens appointment_action_tokens_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_action_tokens
    ADD CONSTRAINT appointment_action_tokens_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE CASCADE;


--
-- Name: appointments appointments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: appointments appointments_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;


--
-- Name: appointments appointments_treatment_seq_step_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_treatment_seq_step_id_fkey FOREIGN KEY (treatment_seq_step_id) REFERENCES public.treatment_seq_steps(id) ON DELETE SET NULL;


--
-- Name: appointments appointments_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT appointments_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: archivos_adjuntos_sesion archivos_adjuntos_sesion_sesion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.archivos_adjuntos_sesion
    ADD CONSTRAINT archivos_adjuntos_sesion_sesion_id_fkey FOREIGN KEY (sesion_id) REFERENCES public.sesiones_clinicas(id) ON DELETE CASCADE;


--
-- Name: audit_log audit_log_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.users(id);


--
-- Name: availability_exceptions availability_exceptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_exceptions
    ADD CONSTRAINT availability_exceptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: availability_rules availability_rules_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.availability_rules
    ADD CONSTRAINT availability_rules_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: calendar_color_source calendar_color_source_calendar_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_color_source
    ADD CONSTRAINT calendar_color_source_calendar_id_fkey FOREIGN KEY (calendar_id) REFERENCES public.calendar_sources(id) ON DELETE CASCADE;


--
-- Name: calendar_color_source calendar_color_source_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_color_source
    ADD CONSTRAINT calendar_color_source_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE CASCADE;


--
-- Name: calendar_status_display calendar_status_display_calendar_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_status_display
    ADD CONSTRAINT calendar_status_display_calendar_id_fkey FOREIGN KEY (calendar_id) REFERENCES public.calendar_sources(id) ON DELETE CASCADE;


--
-- Name: calendar_status_display calendar_status_display_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_status_display
    ADD CONSTRAINT calendar_status_display_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE CASCADE;


--
-- Name: calendar_users calendar_users_calendar_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_users
    ADD CONSTRAINT calendar_users_calendar_source_id_fkey FOREIGN KEY (calendar_source_id) REFERENCES public.calendar_sources(id) ON DELETE CASCADE;


--
-- Name: calendar_users calendar_users_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_users
    ADD CONSTRAINT calendar_users_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: cash_movements cash_movements_cash_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_movements
    ADD CONSTRAINT cash_movements_cash_session_id_fkey FOREIGN KEY (cash_session_id) REFERENCES public.cash_sessions(id);


--
-- Name: cash_movements cash_movements_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_movements
    ADD CONSTRAINT cash_movements_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: cash_movements cash_movements_payment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_movements
    ADD CONSTRAINT cash_movements_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id);


--
-- Name: cash_movements cash_movements_payment_method_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_movements
    ADD CONSTRAINT cash_movements_payment_method_id_fkey FOREIGN KEY (payment_method_id) REFERENCES public.payment_methods(id);


--
-- Name: cash_movements cash_movements_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_movements
    ADD CONSTRAINT cash_movements_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: cash_movements cash_movements_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_movements
    ADD CONSTRAINT cash_movements_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: cash_session_currencies cash_session_currencies_session_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_session_currencies
    ADD CONSTRAINT cash_session_currencies_session_fkey FOREIGN KEY (cash_session_id) REFERENCES public.cash_sessions(id) ON DELETE RESTRICT;


--
-- Name: cash_sessions cash_sessions_cash_point_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_sessions
    ADD CONSTRAINT cash_sessions_cash_point_id_fkey FOREIGN KEY (cash_point_id) REFERENCES public.cash_points(id) ON DELETE RESTRICT;


--
-- Name: cash_sessions cash_sessions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_sessions
    ADD CONSTRAINT cash_sessions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: cash_sessions cash_sessions_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_sessions
    ADD CONSTRAINT cash_sessions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: cash_sessions cash_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_sessions
    ADD CONSTRAINT cash_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: clinic_exceptions clinic_exceptions_sede_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_exceptions
    ADD CONSTRAINT clinic_exceptions_sede_id_fkey FOREIGN KEY (sede_id) REFERENCES public.sedes(id) ON DELETE SET NULL;


--
-- Name: clinic clinic_patient_portal_default_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic
    ADD CONSTRAINT clinic_patient_portal_default_service_id_fkey FOREIGN KEY (patient_portal_default_service_id) REFERENCES public.service_catalog(id) ON DELETE SET NULL;


--
-- Name: clinic_preferences clinic_preferences_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_preferences
    ADD CONSTRAINT clinic_preferences_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE CASCADE;


--
-- Name: communication_templates communication_templates_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_templates
    ADD CONSTRAINT communication_templates_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.alert_categories(id);


--
-- Name: communication_templates communication_templates_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communication_templates
    ADD CONSTRAINT communication_templates_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: conversation_audit_logs conversation_audit_logs_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_audit_logs
    ADD CONSTRAINT conversation_audit_logs_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;


--
-- Name: conversation_audit_logs conversation_audit_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversation_audit_logs
    ADD CONSTRAINT conversation_audit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: conversations conversations_channel_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_channel_id_fkey FOREIGN KEY (channel_id) REFERENCES public.communication_channels(id);


--
-- Name: conversations conversations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.conversations
    ADD CONSTRAINT conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: datos_periodontograma datos_periodontograma_periodontograma_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.datos_periodontograma
    ADD CONSTRAINT datos_periodontograma_periodontograma_id_fkey FOREIGN KEY (periodontograma_id) REFERENCES public.periodontogramas(id) ON DELETE CASCADE;


--
-- Name: error_logs error_logs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.error_logs
    ADD CONSTRAINT error_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: alert_categories fk_alert_categories_notification_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.alert_categories
    ADD CONSTRAINT fk_alert_categories_notification_category FOREIGN KEY (notification_category_slug) REFERENCES public.notification_categories(slug) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: invoice_allocations fk_allocation_source; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_allocations
    ADD CONSTRAINT fk_allocation_source FOREIGN KEY (source_id) REFERENCES public.invoices(id) ON DELETE RESTRICT;


--
-- Name: invoice_allocations fk_allocation_target; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_allocations
    ADD CONSTRAINT fk_allocation_target FOREIGN KEY (target_id) REFERENCES public.invoices(id) ON DELETE RESTRICT;


--
-- Name: appointments fk_appointments_assignee_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointments_assignee_id FOREIGN KEY (assignee_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: appointments fk_appointments_calendar_source_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointments_calendar_source_id FOREIGN KEY (calendar_source_id) REFERENCES public.calendar_sources(id) ON DELETE SET NULL;


--
-- Name: appointments fk_appointments_parent_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointments_parent_id FOREIGN KEY (parent_appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: appointments fk_appointments_patient_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointments_patient_id FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: appointments fk_appointments_study_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointments_study_order FOREIGN KEY (study_order_id) REFERENCES public.study_orders(id) ON DELETE SET NULL;


--
-- Name: appointments fk_appointments_technician; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointments
    ADD CONSTRAINT fk_appointments_technician FOREIGN KEY (technician_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: appointment_service_catalog fk_asc_appointment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_service_catalog
    ADD CONSTRAINT fk_asc_appointment FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE CASCADE;


--
-- Name: appointment_service_catalog fk_asc_service; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.appointment_service_catalog
    ADD CONSTRAINT fk_asc_service FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE RESTRICT;


--
-- Name: calendar_settings fk_calendar_settings_user_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_settings
    ADD CONSTRAINT fk_calendar_settings_user_id FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: calendar_sources fk_calendar_sources_sede; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.calendar_sources
    ADD CONSTRAINT fk_calendar_sources_sede FOREIGN KEY (sede_id) REFERENCES public.sedes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: cash_points fk_cash_points_sede; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cash_points
    ADD CONSTRAINT fk_cash_points_sede FOREIGN KEY (sede_id) REFERENCES public.sedes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: clinic_schedules fk_clinic_schedules_sede; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.clinic_schedules
    ADD CONSTRAINT fk_clinic_schedules_sede FOREIGN KEY (sede_id) REFERENCES public.sedes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: invoice_allocations fk_invoice_allocations_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_allocations
    ADD CONSTRAINT fk_invoice_allocations_created_by FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: invoices fk_invoices_sede; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT fk_invoices_sede FOREIGN KEY (sede_id) REFERENCES public.sedes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ai_generated_appointments fk_medico_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generated_appointments
    ADD CONSTRAINT fk_medico_id FOREIGN KEY (medico_id) REFERENCES public.users(id);


--
-- Name: miscellaneous_attachments fk_misc_attach_transaction; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_attachments
    ADD CONSTRAINT fk_misc_attach_transaction FOREIGN KEY (miscellaneous_transaction_id) REFERENCES public.miscellaneous_transactions(id) ON DELETE CASCADE;


--
-- Name: miscellaneous_attachments fk_misc_attach_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_attachments
    ADD CONSTRAINT fk_misc_attach_user FOREIGN KEY (uploaded_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: miscellaneous_transactions fk_misc_trx_cash_session; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_transactions
    ADD CONSTRAINT fk_misc_trx_cash_session FOREIGN KEY (cash_session_id) REFERENCES public.cash_sessions(id) ON DELETE SET NULL;


--
-- Name: miscellaneous_transactions fk_misc_trx_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_transactions
    ADD CONSTRAINT fk_misc_trx_category FOREIGN KEY (category_id) REFERENCES public.miscellaneous_categories(id) ON DELETE RESTRICT;


--
-- Name: miscellaneous_transactions fk_misc_trx_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_transactions
    ADD CONSTRAINT fk_misc_trx_created_by FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: miscellaneous_transactions fk_misc_trx_payment_method; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_transactions
    ADD CONSTRAINT fk_misc_trx_payment_method FOREIGN KEY (payment_method_id) REFERENCES public.payment_methods(id) ON DELETE SET NULL;


--
-- Name: sesiones fk_paciente; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones
    ADD CONSTRAINT fk_paciente FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ai_generated_appointments fk_paciente_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generated_appointments
    ADD CONSTRAINT fk_paciente_id FOREIGN KEY (paciente_id) REFERENCES public.users(id);


--
-- Name: miscellaneous_categories fk_parent_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_categories
    ADD CONSTRAINT fk_parent_category FOREIGN KEY (parent_id) REFERENCES public.miscellaneous_categories(id) ON DELETE SET NULL;


--
-- Name: payment_allocations fk_pay_alloc_invoice; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT fk_pay_alloc_invoice FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE RESTRICT;


--
-- Name: payment_allocations fk_pay_alloc_payment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT fk_pay_alloc_payment FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE RESTRICT;


--
-- Name: payments fk_payments_payment_method; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT fk_payments_payment_method FOREIGN KEY (payment_method_id) REFERENCES public.payment_methods(id);


--
-- Name: quotes fk_quotes_sede; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes
    ADD CONSTRAINT fk_quotes_sede FOREIGN KEY (sede_id) REFERENCES public.sedes(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: reminders fk_reminders_alert_instance_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT fk_reminders_alert_instance_id FOREIGN KEY (alert_instance_id) REFERENCES public.alert_instances(id) ON DELETE SET NULL;


--
-- Name: reminders fk_reminders_calendar_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT fk_reminders_calendar_id FOREIGN KEY (calendar_id) REFERENCES public.calendar_sources(id) ON DELETE SET NULL;


--
-- Name: reminders fk_reminders_completed_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT fk_reminders_completed_by FOREIGN KEY (completed_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: reminders fk_reminders_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT fk_reminders_created_by FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: sedes fk_sede_clinic; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sedes
    ADD CONSTRAINT fk_sede_clinic FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: service_catalog fk_service_catalog_category; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_catalog
    ADD CONSTRAINT fk_service_catalog_category FOREIGN KEY (category_id) REFERENCES public.miscellaneous_categories(id) ON DELETE SET NULL;


--
-- Name: ai_generated_appointments fk_service_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generated_appointments
    ADD CONSTRAINT fk_service_id FOREIGN KEY (service_id) REFERENCES public.service_catalog(id);


--
-- Name: sesiones fk_sesiones_appointment; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones
    ADD CONSTRAINT fk_sesiones_appointment FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: study_order_events fk_study_order_events_actor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_events
    ADD CONSTRAINT fk_study_order_events_actor FOREIGN KEY (actor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_order_events fk_study_order_events_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_events
    ADD CONSTRAINT fk_study_order_events_order FOREIGN KEY (study_order_id) REFERENCES public.study_orders(id) ON DELETE CASCADE;


--
-- Name: study_order_items fk_study_order_items_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_items
    ADD CONSTRAINT fk_study_order_items_order FOREIGN KEY (study_order_id) REFERENCES public.study_orders(id) ON DELETE CASCADE;


--
-- Name: study_order_items fk_study_order_items_service; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_items
    ADD CONSTRAINT fk_study_order_items_service FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE RESTRICT;


--
-- Name: study_order_options fk_study_order_options_service; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_options
    ADD CONSTRAINT fk_study_order_options_service FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE CASCADE;


--
-- Name: study_order_booking_tokens fk_study_order_tokens_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_booking_tokens
    ADD CONSTRAINT fk_study_order_tokens_order FOREIGN KEY (study_order_id) REFERENCES public.study_orders(id) ON DELETE CASCADE;


--
-- Name: study_orders fk_study_orders_doctor; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT fk_study_orders_doctor FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: study_orders fk_study_orders_patient; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT fk_study_orders_patient FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_orders fk_study_orders_sede; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT fk_study_orders_sede FOREIGN KEY (preferred_sede_id) REFERENCES public.sedes(id) ON DELETE SET NULL;


--
-- Name: study_orders fk_study_orders_source_intake; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT fk_study_orders_source_intake FOREIGN KEY (source_intake_id) REFERENCES public.whatsapp_order_intakes(id) ON DELETE SET NULL;


--
-- Name: tratamientos_sesion fk_tratamientos_sesion_service_catalog; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tratamientos_sesion
    ADD CONSTRAINT fk_tratamientos_sesion_service_catalog FOREIGN KEY (service_catalog_id) REFERENCES public.service_catalog(id) ON DELETE SET NULL;


--
-- Name: user_balances fk_user_balances_user; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_balances
    ADD CONSTRAINT fk_user_balances_user FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: ai_generated_appointments fk_user_id; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generated_appointments
    ADD CONSTRAINT fk_user_id FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: users fk_users_active_sede; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT fk_users_active_sede FOREIGN KEY (active_sede_id) REFERENCES public.sedes(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: whatsapp_order_intakes fk_whatsapp_order_intakes_created_by; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_order_intakes
    ADD CONSTRAINT fk_whatsapp_order_intakes_created_by FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: whatsapp_order_intakes fk_whatsapp_order_intakes_order; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_order_intakes
    ADD CONSTRAINT fk_whatsapp_order_intakes_order FOREIGN KEY (study_order_id) REFERENCES public.study_orders(id) ON DELETE SET NULL;


--
-- Name: whatsapp_order_intakes fk_whatsapp_order_intakes_patient; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_order_intakes
    ADD CONSTRAINT fk_whatsapp_order_intakes_patient FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: whatsapp_order_intakes fk_whatsapp_order_intakes_resolver; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_order_intakes
    ADD CONSTRAINT fk_whatsapp_order_intakes_resolver FOREIGN KEY (resolved_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: whatsapp_order_intakes fk_whatsapp_order_intakes_sede; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_order_intakes
    ADD CONSTRAINT fk_whatsapp_order_intakes_sede FOREIGN KEY (chosen_sede_id) REFERENCES public.sedes(id) ON DELETE SET NULL;


--
-- Name: whatsapp_order_intakes fk_whatsapp_order_intakes_sender; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_order_intakes
    ADD CONSTRAINT fk_whatsapp_order_intakes_sender FOREIGN KEY (sender_user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: fotos_odontograma_sesion fotos_odontograma_sesion_sesion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fotos_odontograma_sesion
    ADD CONSTRAINT fotos_odontograma_sesion_sesion_id_fkey FOREIGN KEY (sesion_id) REFERENCES public.sesiones(id) ON DELETE CASCADE;


--
-- Name: global_notification_settings global_notification_settings_category_slug_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.global_notification_settings
    ADD CONSTRAINT global_notification_settings_category_slug_fkey FOREIGN KEY (category_slug) REFERENCES public.notification_categories(slug);


--
-- Name: global_notification_settings global_notification_settings_channel_slug_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.global_notification_settings
    ADD CONSTRAINT global_notification_settings_channel_slug_fkey FOREIGN KEY (channel_slug) REFERENCES public.notification_platforms(platform_name);


--
-- Name: group_patients group_patients_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_patients
    ADD CONSTRAINT group_patients_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE CASCADE;


--
-- Name: group_patients group_patients_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_patients
    ADD CONSTRAINT group_patients_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: group_provider group_provider_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_provider
    ADD CONSTRAINT group_provider_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups_prov(id) ON DELETE CASCADE;


--
-- Name: group_provider group_provider_provider_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_provider
    ADD CONSTRAINT group_provider_provider_id_fkey FOREIGN KEY (provider_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: group_services group_services_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_services
    ADD CONSTRAINT group_services_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.groups(id);


--
-- Name: group_services group_services_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_services
    ADD CONSTRAINT group_services_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id);


--
-- Name: groups groups_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.groups
    ADD CONSTRAINT groups_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: habitos_paciente habitos_paciente_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.habitos_paciente
    ADD CONSTRAINT habitos_paciente_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: habitos_paciente habitos_paciente_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.habitos_paciente
    ADD CONSTRAINT habitos_paciente_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: habitos_paciente habitos_paciente_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.habitos_paciente
    ADD CONSTRAINT habitos_paciente_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: hallazgos_odontograma hallazgos_odontograma_condicion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hallazgos_odontograma
    ADD CONSTRAINT hallazgos_odontograma_condicion_id_fkey FOREIGN KEY (condicion_id) REFERENCES public.catalogo_condiciones_dentales(id) ON DELETE RESTRICT;


--
-- Name: hallazgos_odontograma hallazgos_odontograma_odontograma_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hallazgos_odontograma
    ADD CONSTRAINT hallazgos_odontograma_odontograma_id_fkey FOREIGN KEY (odontograma_id) REFERENCES public.odontogramas(id) ON DELETE CASCADE;


--
-- Name: hallazgos_odontograma hallazgos_odontograma_superficie_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hallazgos_odontograma
    ADD CONSTRAINT hallazgos_odontograma_superficie_id_fkey FOREIGN KEY (superficie_id) REFERENCES public.catalogo_superficies_dentales(id) ON DELETE RESTRICT;


--
-- Name: historial_medicamentos_paciente historial_medicamentos_paciente_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_medicamentos_paciente
    ADD CONSTRAINT historial_medicamentos_paciente_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: historial_medicamentos_paciente historial_medicamentos_paciente_medicamento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_medicamentos_paciente
    ADD CONSTRAINT historial_medicamentos_paciente_medicamento_id_fkey FOREIGN KEY (medicamento_id) REFERENCES public.catalogo_medicamentos(id);


--
-- Name: historial_medicamentos_paciente historial_medicamentos_paciente_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_medicamentos_paciente
    ADD CONSTRAINT historial_medicamentos_paciente_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: historial_medicamentos_paciente historial_medicamentos_paciente_prescription_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_medicamentos_paciente
    ADD CONSTRAINT historial_medicamentos_paciente_prescription_item_id_fkey FOREIGN KEY (prescription_item_id) REFERENCES public.patient_prescription_items(id) ON DELETE CASCADE;


--
-- Name: historial_medicamentos_paciente historial_medicamentos_paciente_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_medicamentos_paciente
    ADD CONSTRAINT historial_medicamentos_paciente_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: hook_execution_log hook_execution_log_registry_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_execution_log
    ADD CONSTRAINT hook_execution_log_registry_id_fkey FOREIGN KEY (registry_id) REFERENCES public.hook_registry(id) ON DELETE SET NULL;


--
-- Name: hook_registry hook_registry_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_registry
    ADD CONSTRAINT hook_registry_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE CASCADE;


--
-- Name: hook_registry hook_registry_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_registry
    ADD CONSTRAINT hook_registry_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: hook_registry hook_registry_event_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_registry
    ADD CONSTRAINT hook_registry_event_code_fkey FOREIGN KEY (event_code) REFERENCES public.hook_events(code) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: hook_registry hook_registry_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.hook_registry
    ADD CONSTRAINT hook_registry_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: invoice_allocations invoice_allocations_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_allocations
    ADD CONSTRAINT invoice_allocations_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: invoice_items invoice_items_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: invoice_items invoice_items_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id);


--
-- Name: invoice_items invoice_items_order_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_order_item_id_fkey FOREIGN KEY (order_item_id) REFERENCES public.order_items(id);


--
-- Name: invoice_items invoice_items_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE SET NULL;


--
-- Name: invoice_items invoice_items_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoice_items
    ADD CONSTRAINT invoice_items_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: invoices invoices_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: invoices invoices_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: invoices invoices_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: invoices invoices_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.invoices(id) ON DELETE SET NULL;


--
-- Name: invoices invoices_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: invoices invoices_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: lab_order_items lab_order_items_lab_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_items
    ADD CONSTRAINT lab_order_items_lab_order_id_fkey FOREIGN KEY (lab_order_id) REFERENCES public.lab_orders(id) ON DELETE CASCADE;


--
-- Name: lab_order_items lab_order_items_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_items
    ADD CONSTRAINT lab_order_items_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id);


--
-- Name: lab_order_stage_history lab_order_stage_history_changed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_stage_history
    ADD CONSTRAINT lab_order_stage_history_changed_by_fkey FOREIGN KEY (changed_by) REFERENCES public.users(id);


--
-- Name: lab_order_stage_history lab_order_stage_history_from_stage_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_stage_history
    ADD CONSTRAINT lab_order_stage_history_from_stage_id_fkey FOREIGN KEY (from_stage_id) REFERENCES public.lab_stages(id);


--
-- Name: lab_order_stage_history lab_order_stage_history_lab_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_stage_history
    ADD CONSTRAINT lab_order_stage_history_lab_order_id_fkey FOREIGN KEY (lab_order_id) REFERENCES public.lab_orders(id) ON DELETE CASCADE;


--
-- Name: lab_order_stage_history lab_order_stage_history_to_stage_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_order_stage_history
    ADD CONSTRAINT lab_order_stage_history_to_stage_id_fkey FOREIGN KEY (to_stage_id) REFERENCES public.lab_stages(id);


--
-- Name: lab_orders lab_orders_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: lab_orders lab_orders_current_stage_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_current_stage_id_fkey FOREIGN KEY (current_stage_id) REFERENCES public.lab_stages(id);


--
-- Name: lab_orders lab_orders_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id);


--
-- Name: lab_orders lab_orders_due_stage_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_due_stage_id_fkey FOREIGN KEY (due_stage_id) REFERENCES public.lab_stages(id) ON DELETE SET NULL;


--
-- Name: lab_orders lab_orders_laboratory_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_laboratory_id_fkey FOREIGN KEY (laboratory_id) REFERENCES public.users(id);


--
-- Name: lab_orders lab_orders_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id);


--
-- Name: lab_orders lab_orders_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_orders
    ADD CONSTRAINT lab_orders_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id);


--
-- Name: lab_stage_alerts lab_stage_alerts_stage_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.lab_stage_alerts
    ADD CONSTRAINT lab_stage_alerts_stage_id_fkey FOREIGN KEY (stage_id) REFERENCES public.lab_stages(id) ON DELETE CASCADE;


--
-- Name: logout_log logout_log_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.logout_log
    ADD CONSTRAINT logout_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: messages messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.conversations(id) ON DELETE CASCADE;


--
-- Name: messages messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id);


--
-- Name: miscellaneous_transactions miscellaneous_transactions_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.miscellaneous_transactions
    ADD CONSTRAINT miscellaneous_transactions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_reminder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_reminder_id_fkey FOREIGN KEY (reminder_id) REFERENCES public.reminders(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.sesiones_clinicas(id) ON DELETE SET NULL;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: odontogramas odontogramas_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.odontogramas
    ADD CONSTRAINT odontogramas_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: odontogramas odontogramas_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.odontogramas
    ADD CONSTRAINT odontogramas_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: order_items order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- Name: order_items order_items_quote_item_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_quote_item_id_fkey FOREIGN KEY (quote_item_id) REFERENCES public.quote_items(id);


--
-- Name: orders orders_quote_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_quote_id_fkey FOREIGN KEY (quote_id) REFERENCES public.quotes(id);


--
-- Name: orders orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: patient_file_annotations patient_file_annotations_file_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_file_annotations
    ADD CONSTRAINT patient_file_annotations_file_id_fkey FOREIGN KEY (file_id) REFERENCES public.patient_files(id) ON DELETE CASCADE;


--
-- Name: patient_file_tags patient_file_tags_file_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_file_tags
    ADD CONSTRAINT patient_file_tags_file_id_fkey FOREIGN KEY (file_id) REFERENCES public.patient_files(id) ON DELETE CASCADE;


--
-- Name: patient_files patient_files_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_files
    ADD CONSTRAINT patient_files_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: patient_medical_instructions patient_medical_instructions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_instructions
    ADD CONSTRAINT patient_medical_instructions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: patient_medical_instructions patient_medical_instructions_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_instructions
    ADD CONSTRAINT patient_medical_instructions_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id);


--
-- Name: patient_medical_instructions patient_medical_instructions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_instructions
    ADD CONSTRAINT patient_medical_instructions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id);


--
-- Name: patient_medical_instructions patient_medical_instructions_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_instructions
    ADD CONSTRAINT patient_medical_instructions_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.medical_instruction_templates(id);


--
-- Name: patient_medical_instructions patient_medical_instructions_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_medical_instructions
    ADD CONSTRAINT patient_medical_instructions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: patient_prescription_items patient_prescription_items_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescription_items
    ADD CONSTRAINT patient_prescription_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: patient_prescription_items patient_prescription_items_medicamento_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescription_items
    ADD CONSTRAINT patient_prescription_items_medicamento_id_fkey FOREIGN KEY (medicamento_id) REFERENCES public.catalogo_medicamentos(id) ON DELETE SET NULL;


--
-- Name: patient_prescription_items patient_prescription_items_prescription_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescription_items
    ADD CONSTRAINT patient_prescription_items_prescription_id_fkey FOREIGN KEY (prescription_id) REFERENCES public.patient_prescriptions(id) ON DELETE CASCADE;


--
-- Name: patient_prescription_items patient_prescription_items_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescription_items
    ADD CONSTRAINT patient_prescription_items_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: patient_prescriptions patient_prescriptions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescriptions
    ADD CONSTRAINT patient_prescriptions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: patient_prescriptions patient_prescriptions_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescriptions
    ADD CONSTRAINT patient_prescriptions_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id);


--
-- Name: patient_prescriptions patient_prescriptions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescriptions
    ADD CONSTRAINT patient_prescriptions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id);


--
-- Name: patient_prescriptions patient_prescriptions_template_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescriptions
    ADD CONSTRAINT patient_prescriptions_template_id_fkey FOREIGN KEY (template_id) REFERENCES public.prescription_templates(id) ON DELETE SET NULL;


--
-- Name: patient_prescriptions patient_prescriptions_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.patient_prescriptions
    ADD CONSTRAINT patient_prescriptions_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payment_allocations payment_allocations_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payment_allocations payment_allocations_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payment_allocations
    ADD CONSTRAINT payment_allocations_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payments payments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payments payments_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payments payments_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id);


--
-- Name: payments payments_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payments payments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: payroll_ausencias payroll_ausencias_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_ausencias
    ADD CONSTRAINT payroll_ausencias_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE SET NULL;


--
-- Name: payroll_ausencias payroll_ausencias_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_ausencias
    ADD CONSTRAINT payroll_ausencias_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_ausencias payroll_ausencias_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_ausencias
    ADD CONSTRAINT payroll_ausencias_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.payroll_employees(id) ON DELETE CASCADE;


--
-- Name: payroll_categories payroll_categories_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_categories
    ADD CONSTRAINT payroll_categories_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_concepts payroll_concepts_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_concepts
    ADD CONSTRAINT payroll_concepts_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_contracts payroll_contracts_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_contracts
    ADD CONSTRAINT payroll_contracts_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE RESTRICT;


--
-- Name: payroll_contracts payroll_contracts_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_contracts
    ADD CONSTRAINT payroll_contracts_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_contracts payroll_contracts_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_contracts
    ADD CONSTRAINT payroll_contracts_employee_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: payroll_documents payroll_documents_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_documents
    ADD CONSTRAINT payroll_documents_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE SET NULL;


--
-- Name: payroll_documents payroll_documents_generated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_documents
    ADD CONSTRAINT payroll_documents_generated_by_fkey FOREIGN KEY (generated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_documents payroll_documents_payroll_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_documents
    ADD CONSTRAINT payroll_documents_payroll_period_id_fkey FOREIGN KEY (payroll_period_id) REFERENCES public.payroll_periods(id) ON DELETE CASCADE;


--
-- Name: payroll_egresos payroll_egresos_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_egresos
    ADD CONSTRAINT payroll_egresos_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_egresos payroll_egresos_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_egresos
    ADD CONSTRAINT payroll_egresos_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.payroll_employees(id) ON DELETE RESTRICT;


--
-- Name: payroll_egresos payroll_egresos_employment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_egresos
    ADD CONSTRAINT payroll_egresos_employment_id_fkey FOREIGN KEY (employment_id) REFERENCES public.payroll_employments(id) ON DELETE RESTRICT;


--
-- Name: payroll_employees payroll_employees_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employees
    ADD CONSTRAINT payroll_employees_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE RESTRICT;


--
-- Name: payroll_employees payroll_employees_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employees
    ADD CONSTRAINT payroll_employees_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_employees payroll_employees_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employees
    ADD CONSTRAINT payroll_employees_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_employments payroll_employments_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employments
    ADD CONSTRAINT payroll_employments_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.payroll_categories(id) ON DELETE SET NULL;


--
-- Name: payroll_employments payroll_employments_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employments
    ADD CONSTRAINT payroll_employments_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE RESTRICT;


--
-- Name: payroll_employments payroll_employments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employments
    ADD CONSTRAINT payroll_employments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_employments payroll_employments_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_employments
    ADD CONSTRAINT payroll_employments_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.payroll_employees(id) ON DELETE CASCADE;


--
-- Name: payroll_entries payroll_entries_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE SET NULL;


--
-- Name: payroll_entries payroll_entries_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_entries payroll_entries_doctor_contract_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_doctor_contract_id_fkey FOREIGN KEY (doctor_contract_id) REFERENCES public.payroll_contracts(id) ON DELETE SET NULL;


--
-- Name: payroll_entries payroll_entries_payroll_employment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_payroll_employment_id_fkey FOREIGN KEY (payroll_employment_id) REFERENCES public.payroll_employments(id) ON DELETE SET NULL;


--
-- Name: payroll_entries payroll_entries_payroll_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_payroll_period_id_fkey FOREIGN KEY (payroll_period_id) REFERENCES public.payroll_periods(id) ON DELETE CASCADE;


--
-- Name: payroll_entries payroll_entries_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_entries
    ADD CONSTRAINT payroll_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: payroll_family_charges payroll_family_charges_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_family_charges
    ADD CONSTRAINT payroll_family_charges_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_family_charges payroll_family_charges_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_family_charges
    ADD CONSTRAINT payroll_family_charges_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.payroll_employees(id) ON DELETE CASCADE;


--
-- Name: payroll_honorarios payroll_honorarios_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_honorarios
    ADD CONSTRAINT payroll_honorarios_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE SET NULL;


--
-- Name: payroll_honorarios payroll_honorarios_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_honorarios
    ADD CONSTRAINT payroll_honorarios_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_honorarios payroll_honorarios_payroll_period_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_honorarios
    ADD CONSTRAINT payroll_honorarios_payroll_period_id_fkey FOREIGN KEY (payroll_period_id) REFERENCES public.payroll_periods(id) ON DELETE CASCADE;


--
-- Name: payroll_honorarios payroll_honorarios_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_honorarios
    ADD CONSTRAINT payroll_honorarios_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: payroll_manual_adjustments payroll_manual_adjustments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_manual_adjustments
    ADD CONSTRAINT payroll_manual_adjustments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_manual_adjustments payroll_manual_adjustments_payroll_entry_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_manual_adjustments
    ADD CONSTRAINT payroll_manual_adjustments_payroll_entry_id_fkey FOREIGN KEY (payroll_entry_id) REFERENCES public.payroll_entries(id) ON DELETE CASCADE;


--
-- Name: payroll_periods payroll_periods_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_periods
    ADD CONSTRAINT payroll_periods_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_periods payroll_periods_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_periods
    ADD CONSTRAINT payroll_periods_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE RESTRICT;


--
-- Name: payroll_periods payroll_periods_closed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_periods
    ADD CONSTRAINT payroll_periods_closed_by_fkey FOREIGN KEY (closed_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_periods payroll_periods_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_periods
    ADD CONSTRAINT payroll_periods_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_periods payroll_periods_generated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_periods
    ADD CONSTRAINT payroll_periods_generated_by_fkey FOREIGN KEY (generated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_portal_requests payroll_portal_requests_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_portal_requests
    ADD CONSTRAINT payroll_portal_requests_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_portal_requests payroll_portal_requests_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_portal_requests
    ADD CONSTRAINT payroll_portal_requests_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.payroll_employees(id) ON DELETE SET NULL;


--
-- Name: payroll_portal_requests payroll_portal_requests_respondido_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_portal_requests
    ADD CONSTRAINT payroll_portal_requests_respondido_por_fkey FOREIGN KEY (respondido_por) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_portal_requests payroll_portal_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_portal_requests
    ADD CONSTRAINT payroll_portal_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: payroll_retentions payroll_retentions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_retentions
    ADD CONSTRAINT payroll_retentions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_retentions payroll_retentions_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_retentions
    ADD CONSTRAINT payroll_retentions_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.payroll_employees(id) ON DELETE CASCADE;


--
-- Name: payroll_session_assignments payroll_session_assignments_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_session_assignments
    ADD CONSTRAINT payroll_session_assignments_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE SET NULL;


--
-- Name: payroll_session_assignments payroll_session_assignments_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_session_assignments
    ADD CONSTRAINT payroll_session_assignments_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_session_assignments payroll_session_assignments_payroll_entry_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_session_assignments
    ADD CONSTRAINT payroll_session_assignments_payroll_entry_id_fkey FOREIGN KEY (payroll_entry_id) REFERENCES public.payroll_entries(id) ON DELETE CASCADE;


--
-- Name: payroll_session_assignments payroll_session_assignments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_session_assignments
    ADD CONSTRAINT payroll_session_assignments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: payroll_settings payroll_settings_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_settings
    ADD CONSTRAINT payroll_settings_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_settings payroll_settings_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_settings
    ADD CONSTRAINT payroll_settings_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_work_calendar payroll_work_calendar_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_calendar
    ADD CONSTRAINT payroll_work_calendar_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE CASCADE;


--
-- Name: payroll_work_calendar payroll_work_calendar_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_calendar
    ADD CONSTRAINT payroll_work_calendar_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_work_log payroll_work_log_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_log
    ADD CONSTRAINT payroll_work_log_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinic(id) ON DELETE SET NULL;


--
-- Name: payroll_work_log payroll_work_log_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_log
    ADD CONSTRAINT payroll_work_log_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: payroll_work_log payroll_work_log_employee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_log
    ADD CONSTRAINT payroll_work_log_employee_id_fkey FOREIGN KEY (employee_id) REFERENCES public.payroll_employees(id) ON DELETE CASCADE;


--
-- Name: payroll_work_log payroll_work_log_employment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.payroll_work_log
    ADD CONSTRAINT payroll_work_log_employment_id_fkey FOREIGN KEY (employment_id) REFERENCES public.payroll_employments(id) ON DELETE SET NULL;


--
-- Name: perio_exam_amendments perio_exam_amendments_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exam_amendments
    ADD CONSTRAINT perio_exam_amendments_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.perio_exams(id) ON DELETE CASCADE;


--
-- Name: perio_exam_events perio_exam_events_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exam_events
    ADD CONSTRAINT perio_exam_events_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.perio_exams(id) ON DELETE CASCADE;


--
-- Name: perio_exams perio_exams_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exams
    ADD CONSTRAINT perio_exams_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: perio_exams perio_exams_guide_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exams
    ADD CONSTRAINT perio_exams_guide_exam_id_fkey FOREIGN KEY (guide_exam_id) REFERENCES public.perio_exams(id) ON DELETE SET NULL;


--
-- Name: perio_exams perio_exams_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exams
    ADD CONSTRAINT perio_exams_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;


--
-- Name: perio_exams perio_exams_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_exams
    ADD CONSTRAINT perio_exams_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: perio_sites perio_sites_exam_id_tooth_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_sites
    ADD CONSTRAINT perio_sites_exam_id_tooth_fkey FOREIGN KEY (exam_id, tooth) REFERENCES public.perio_teeth(exam_id, tooth) ON DELETE CASCADE;


--
-- Name: perio_teeth perio_teeth_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.perio_teeth
    ADD CONSTRAINT perio_teeth_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.perio_exams(id) ON DELETE CASCADE;


--
-- Name: periodontogramas periodontogramas_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.periodontogramas
    ADD CONSTRAINT periodontogramas_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: periodontogramas periodontogramas_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.periodontogramas
    ADD CONSTRAINT periodontogramas_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: quote_items quote_items_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quote_items
    ADD CONSTRAINT quote_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: quote_items quote_items_quote_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quote_items
    ADD CONSTRAINT quote_items_quote_id_fkey FOREIGN KEY (quote_id) REFERENCES public.quotes(id) ON DELETE CASCADE;


--
-- Name: quote_items quote_items_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quote_items
    ADD CONSTRAINT quote_items_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id);


--
-- Name: quote_items quote_items_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quote_items
    ADD CONSTRAINT quote_items_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: quotes quotes_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes
    ADD CONSTRAINT quotes_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: quotes quotes_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes
    ADD CONSTRAINT quotes_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: quotes quotes_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes
    ADD CONSTRAINT quotes_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: quotes quotes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quotes
    ADD CONSTRAINT quotes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


--
-- Name: reminder_series reminder_series_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminder_series
    ADD CONSTRAINT reminder_series_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: reminders reminders_series_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reminders
    ADD CONSTRAINT reminders_series_id_fkey FOREIGN KEY (series_id) REFERENCES public.reminder_series(id) ON DELETE SET NULL;


--
-- Name: role_channel_permissions role_channel_permissions_channel_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_channel_permissions
    ADD CONSTRAINT role_channel_permissions_channel_id_fkey FOREIGN KEY (channel_id) REFERENCES public.communication_channels(id) ON DELETE CASCADE;


--
-- Name: role_channel_permissions role_channel_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_channel_permissions
    ADD CONSTRAINT role_channel_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_create_uid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_create_uid_fkey FOREIGN KEY (create_uid) REFERENCES public.users(id);


--
-- Name: role_permissions role_permissions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.permissions(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


--
-- Name: role_permissions role_permissions_write_uid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_write_uid_fkey FOREIGN KEY (write_uid) REFERENCES public.users(id);


--
-- Name: sequence_notes sequence_notes_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequence_notes
    ADD CONSTRAINT sequence_notes_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: sequence_notes sequence_notes_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequence_notes
    ADD CONSTRAINT sequence_notes_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id);


--
-- Name: sequence_notes sequence_notes_sequence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sequence_notes
    ADD CONSTRAINT sequence_notes_sequence_id_fkey FOREIGN KEY (sequence_id) REFERENCES public.treatment_sequences(id) ON DELETE CASCADE;


--
-- Name: service_aesthetic_config service_aesthetic_config_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_aesthetic_config
    ADD CONSTRAINT service_aesthetic_config_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE CASCADE;


--
-- Name: service_aesthetic_config service_aesthetic_config_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_aesthetic_config
    ADD CONSTRAINT service_aesthetic_config_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES public.measurement_units(id);


--
-- Name: service_catalog service_catalog_lab_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_catalog
    ADD CONSTRAINT service_catalog_lab_category_id_fkey FOREIGN KEY (lab_category_id) REFERENCES public.groups_prov(id) ON DELETE SET NULL;


--
-- Name: service_catalog service_catalog_unit_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_catalog
    ADD CONSTRAINT service_catalog_unit_id_fkey FOREIGN KEY (unit_id) REFERENCES public.measurement_units(id);


--
-- Name: service_consent_templates service_consent_templates_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.service_consent_templates
    ADD CONSTRAINT service_consent_templates_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE CASCADE;


--
-- Name: sesiones_clinicas sesiones_clinicas_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_clinicas
    ADD CONSTRAINT sesiones_clinicas_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: sesiones_clinicas sesiones_clinicas_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_clinicas
    ADD CONSTRAINT sesiones_clinicas_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE RESTRICT;


--
-- Name: sesiones_clinicas sesiones_clinicas_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_clinicas
    ADD CONSTRAINT sesiones_clinicas_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;


--
-- Name: sesiones_clinicas sesiones_clinicas_paciente_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_clinicas
    ADD CONSTRAINT sesiones_clinicas_paciente_id_fkey FOREIGN KEY (paciente_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: sesiones_clinicas sesiones_clinicas_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones_clinicas
    ADD CONSTRAINT sesiones_clinicas_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: sesiones sesiones_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones
    ADD CONSTRAINT sesiones_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: sesiones sesiones_invoice_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones
    ADD CONSTRAINT sesiones_invoice_id_fkey FOREIGN KEY (invoice_id) REFERENCES public.invoices(id) ON DELETE SET NULL;


--
-- Name: sesiones sesiones_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sesiones
    ADD CONSTRAINT sesiones_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: sticky_notes sticky_notes_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.sticky_notes
    ADD CONSTRAINT sticky_notes_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id);


--
-- Name: study_order_items study_order_items_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_items
    ADD CONSTRAINT study_order_items_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_order_items study_order_items_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_items
    ADD CONSTRAINT study_order_items_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_order_options study_order_options_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_options
    ADD CONSTRAINT study_order_options_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_order_options study_order_options_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_options
    ADD CONSTRAINT study_order_options_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_order_review_items study_order_review_items_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_review_items
    ADD CONSTRAINT study_order_review_items_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id);


--
-- Name: study_order_review_items study_order_review_items_study_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_order_review_items
    ADD CONSTRAINT study_order_review_items_study_order_id_fkey FOREIGN KEY (study_order_id) REFERENCES public.study_orders(id) ON DELETE CASCADE;


--
-- Name: study_orders study_orders_assigned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT study_orders_assigned_by_fkey FOREIGN KEY (assigned_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_orders study_orders_assigned_to_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT study_orders_assigned_to_fkey FOREIGN KEY (assigned_to) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_orders study_orders_delivered_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT study_orders_delivered_by_fkey FOREIGN KEY (delivered_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: study_orders study_orders_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_orders
    ADD CONSTRAINT study_orders_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: system_configurations system_configurations_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.system_configurations
    ADD CONSTRAINT system_configurations_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id);


--
-- Name: token_blacklist token_blacklist_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.token_blacklist
    ADD CONSTRAINT token_blacklist_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: tratamientos_sesion tratamientos_sesion_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tratamientos_sesion
    ADD CONSTRAINT tratamientos_sesion_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: tratamientos_sesion tratamientos_sesion_sesion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tratamientos_sesion
    ADD CONSTRAINT tratamientos_sesion_sesion_id_fkey FOREIGN KEY (sesion_id) REFERENCES public.sesiones_clinicas(id) ON DELETE CASCADE;


--
-- Name: tratamientos_sesion tratamientos_sesion_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tratamientos_sesion
    ADD CONSTRAINT tratamientos_sesion_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: treatment_seq_steps treatment_seq_steps_appointment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_seq_steps
    ADD CONSTRAINT treatment_seq_steps_appointment_id_fkey FOREIGN KEY (appointment_id) REFERENCES public.appointments(id) ON DELETE SET NULL;


--
-- Name: treatment_seq_steps treatment_seq_steps_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_seq_steps
    ADD CONSTRAINT treatment_seq_steps_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: treatment_seq_steps treatment_seq_steps_sequence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_seq_steps
    ADD CONSTRAINT treatment_seq_steps_sequence_id_fkey FOREIGN KEY (sequence_id) REFERENCES public.treatment_sequences(id) ON DELETE CASCADE;


--
-- Name: treatment_seq_steps treatment_seq_steps_sesion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_seq_steps
    ADD CONSTRAINT treatment_seq_steps_sesion_id_fkey FOREIGN KEY (sesion_id) REFERENCES public.sesiones_clinicas(id) ON DELETE SET NULL;


--
-- Name: treatment_seq_steps treatment_seq_steps_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_seq_steps
    ADD CONSTRAINT treatment_seq_steps_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: treatment_sequences treatment_sequences_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sequences
    ADD CONSTRAINT treatment_sequences_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: treatment_sequences treatment_sequences_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sequences
    ADD CONSTRAINT treatment_sequences_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id);


--
-- Name: treatment_sequences treatment_sequences_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sequences
    ADD CONSTRAINT treatment_sequences_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id);


--
-- Name: treatment_sequences treatment_sequences_started_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sequences
    ADD CONSTRAINT treatment_sequences_started_by_fkey FOREIGN KEY (started_by) REFERENCES public.users(id);


--
-- Name: treatment_sequences treatment_sequences_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_sequences
    ADD CONSTRAINT treatment_sequences_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: treatment_steps treatment_steps_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT treatment_steps_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: treatment_steps treatment_steps_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT treatment_steps_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE CASCADE;


--
-- Name: treatment_steps treatment_steps_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.treatment_steps
    ADD CONSTRAINT treatment_steps_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: user_app_preferences user_app_preferences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_app_preferences
    ADD CONSTRAINT user_app_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_clinics user_clinics_clinic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_clinics
    ADD CONSTRAINT user_clinics_clinic_id_fkey FOREIGN KEY (clinic_id) REFERENCES public.clinics(id) ON DELETE CASCADE;


--
-- Name: user_clinics user_clinics_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_clinics
    ADD CONSTRAINT user_clinics_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_communication_preferences user_communication_preferences_category_slug_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_communication_preferences
    ADD CONSTRAINT user_communication_preferences_category_slug_fkey FOREIGN KEY (category_slug) REFERENCES public.notification_categories(slug) ON DELETE CASCADE;


--
-- Name: user_communication_preferences user_communication_preferences_channel_slug_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_communication_preferences
    ADD CONSTRAINT user_communication_preferences_channel_slug_fkey FOREIGN KEY (channel_slug) REFERENCES public.notification_platforms(platform_name) ON DELETE CASCADE;


--
-- Name: user_communication_preferences user_communication_preferences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_communication_preferences
    ADD CONSTRAINT user_communication_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_create_uid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_create_uid_fkey FOREIGN KEY (create_uid) REFERENCES public.users(id);


--
-- Name: user_roles user_roles_role_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_role_id_fkey FOREIGN KEY (role_id) REFERENCES public.roles(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_write_uid_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_write_uid_fkey FOREIGN KEY (write_uid) REFERENCES public.users(id);


--
-- Name: user_services user_services_service_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_services
    ADD CONSTRAINT user_services_service_id_fkey FOREIGN KEY (service_id) REFERENCES public.service_catalog(id) ON DELETE CASCADE;


--
-- Name: user_services user_services_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_services
    ADD CONSTRAINT user_services_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: users users_calendar_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_calendar_source_id_fkey FOREIGN KEY (calendar_source_id) REFERENCES public.calendar_sources(id) ON DELETE SET NULL;


--
-- Name: users users_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: users users_doctor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_doctor_id_fkey FOREIGN KEY (doctor_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: users users_mutual_society_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_mutual_society_id_fkey FOREIGN KEY (mutual_society_id) REFERENCES public.mutual_societies(id) ON DELETE SET NULL;


--
-- Name: users users_preferred_platform_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_preferred_platform_id_fkey FOREIGN KEY (preferred_platform_id) REFERENCES public.notification_platforms(platform_id) ON DELETE SET NULL;


--
-- Name: users users_responsible_contact_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_responsible_contact_id_fkey FOREIGN KEY (responsible_contact_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: users users_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: whatsapp_agent_sandbox_messages whatsapp_agent_sandbox_messages_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_agent_sandbox_messages
    ADD CONSTRAINT whatsapp_agent_sandbox_messages_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.whatsapp_agent_sandbox_sessions(id) ON DELETE CASCADE;


--
-- Name: whatsapp_agent_sandbox_sessions whatsapp_agent_sandbox_sessions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_agent_sandbox_sessions
    ADD CONSTRAINT whatsapp_agent_sandbox_sessions_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- Name: whatsapp_agent_sandbox_sessions whatsapp_agent_sandbox_sessions_patient_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_agent_sandbox_sessions
    ADD CONSTRAINT whatsapp_agent_sandbox_sessions_patient_id_fkey FOREIGN KEY (patient_id) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- Name: whatsapp_conversation_activity whatsapp_conversation_activity_paused_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.whatsapp_conversation_activity
    ADD CONSTRAINT whatsapp_conversation_activity_paused_by_fkey FOREIGN KEY (paused_by) REFERENCES public.users(id) ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--


-- pg_dump deja el search_path vacío: se restaura para lo que siga en la misma sesión.
SELECT pg_catalog.set_config('search_path', 'public', false);
