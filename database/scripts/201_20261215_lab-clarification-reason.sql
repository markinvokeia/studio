-- =====================================================================
-- Imagen Lab — Motivo de la aclaración
--
--   Requiere 196 y 198. lab_request_change_status: al pedir una aclaración
--   por "Otro motivo" el detalle es obligatorio (LAB_REQUEST_REASON_REQUIRED,
--   el mismo código que cuando falta el motivo). El resto es igual a la 196.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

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
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '201_20261215_lab-clarification-reason.sql',
    'v1',
    'Imagen Lab: pedir aclaración por "Otro motivo" exige el detalle (lab_request_change_status)'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
