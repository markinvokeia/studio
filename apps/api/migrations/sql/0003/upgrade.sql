-- 0003: get_users_filtered deja de devolver password (hash), password_setup_token y token_expiry.
-- GET /users (n8n «Users Workflows», SELECT * FROM get_users_filtered) los mandaba al navegador de
-- cualquier usuario logueado: con el password_setup_token se puede fijar la contraseña de otra cuenta.
-- Cambia el tipo de retorno, así que hay que borrar y recrear la función (no tiene objetos dependientes).
DROP FUNCTION public.get_users_filtered(text, text, timestamp without time zone, timestamp without time zone, integer, integer, boolean, boolean, boolean);

CREATE FUNCTION public.get_users_filtered(p_search_term text DEFAULT ''::text, p_filter_type text DEFAULT NULL::text, p_date_from timestamp without time zone DEFAULT NULL::timestamp without time zone, p_date_to timestamp without time zone DEFAULT NULL::timestamp without time zone, p_limit integer DEFAULT 100, p_page integer DEFAULT 1, p_only_with_debt boolean DEFAULT false, p_only_active boolean DEFAULT true, p_only_staff boolean DEFAULT false) RETURNS TABLE(id uuid, email text, phone_number text, internal_id text, name text, created_at timestamp without time zone, updated_at timestamp without time zone, is_active boolean, facebook_psid text, instagram_sender_id text, linkedin_member_id text, telegram_user_id character varying, identity_document character varying, identity_document_type character varying, preferred_platform_id integer, last_login_timestamp timestamp without time zone, color public.color_hex, is_sales boolean, birthday date, notes text, address text, alternative_phone text, bank_account text, mutual_society_id integer, is_dependant boolean, responsible_contact_id uuid, calendar_source_id bigint, can_browse_calendars boolean, doctor_id uuid, sex public.sex_type, active_sede_id integer, total_invoiced jsonb, total_paid jsonb, current_debt jsonb, available_balance jsonb, responsible_contact_name text, responsible_phone_number text, matched_by_responsible boolean, total bigint)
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
        u.identity_document, u.identity_document_type, u.preferred_platform_id,
        u.last_login_timestamp,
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

