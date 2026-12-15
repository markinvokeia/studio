-- =====================================================================
-- Imagen Lab — Tablero de órdenes de trabajo (OT) por entrega
--
--   Requiere 199. Cada columna del tablero es un valor de `due`, sin que una
--   OT aparezca en dos: overdue | today | next | later | none.
--
--   lab_work_order_search: suma `next` (de mañana a 7 días) y `later` (más
--   allá). `week` (de hoy a 7 días) sigue igual: es el filtro de la lista.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- p: {search, responsible_id, due: overdue|today|week|next|later|none, sort: due_asc|assigned_desc, page, limit}
-- Las OT sin fecha de entrega van al final.
CREATE OR REPLACE FUNCTION public.lab_work_order_search(p jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    WITH args AS (
        SELECT LEAST(GREATEST(COALESCE((p ->> 'limit')::integer, 25), 1), 100) AS lim,
               GREATEST(COALESCE((p ->> 'page')::integer, 1), 1) AS page,
               lower(unaccent(trim(COALESCE(p ->> 'search', '')))) AS q,
               regexp_replace(COALESCE(p ->> 'search', ''), '\D', '', 'g') AS q_digits,
               (now() AT TIME ZONE 'America/Montevideo')::date AS today
    ),
    base AS (
        SELECT w.id, w.work_order_number, w.status, w.responsible_id, ru.name AS responsible_name, w.assigned_at,
               i.product_name, i.specifications_text, i.quantity, i.origin, i.due_date,
               r.id AS request_id, r.request_number,
               d.name AS doctor_name, d.customer_segment,
               COALESCE(pt.name, r.patient_name) AS patient_name,
               COALESCE(NULLIF(trim(pt.identity_document), ''), r.patient_document) AS patient_document,
               COALESCE(i.due_date < a.today, false) AS is_overdue
          FROM public.lab_work_orders w
          JOIN public.lab_request_items i ON i.id = w.request_item_id
          JOIN public.lab_requests r      ON r.id = i.request_id
          JOIN public.users d             ON d.id = r.doctor_id
          JOIN public.users ru            ON ru.id = w.responsible_id
          LEFT JOIN public.users pt       ON pt.id = r.patient_id
         CROSS JOIN args a
         WHERE (CASE p ->> 'due'
                    WHEN 'overdue' THEN i.due_date < a.today
                    WHEN 'today'   THEN i.due_date = a.today
                    WHEN 'week'    THEN i.due_date BETWEEN a.today AND a.today + 7
                    WHEN 'next'    THEN i.due_date BETWEEN a.today + 1 AND a.today + 7
                    WHEN 'later'   THEN i.due_date > a.today + 7
                    WHEN 'none'    THEN i.due_date IS NULL
                    ELSE true END)
           AND (a.q = ''
                OR strpos(lower(w.work_order_number), a.q) > 0
                OR strpos(lower(r.request_number), a.q) > 0
                OR strpos(lower(unaccent(i.product_name)), a.q) > 0
                OR strpos(lower(unaccent(d.name)), a.q) > 0
                OR strpos(lower(unaccent(COALESCE(pt.name, r.patient_name, ''))), a.q) > 0
                OR (length(a.q_digits) >= 4
                    AND strpos(regexp_replace(COALESCE(pt.identity_document, '') || ' ' || COALESCE(r.patient_document, ''),
                                              '\D', '', 'g'), a.q_digits) > 0))
    ),
    filtered AS (
        SELECT b.*, row_number() OVER (ORDER BY
                   CASE WHEN p ->> 'sort' = 'assigned_desc' THEN b.assigned_at END DESC NULLS LAST,
                   b.due_date ASC NULLS LAST, b.assigned_at, b.work_order_number) AS rn
          FROM base b
         WHERE NULLIF(p ->> 'responsible_id', '') IS NULL OR b.responsible_id::text = p ->> 'responsible_id'
    )
    SELECT jsonb_build_object(
        'total', (SELECT count(*) FROM filtered),
        -- Todos los que tienen alguna OT, aunque los demás filtros no dejen ninguna suya
        'responsibles', COALESCE((
            SELECT jsonb_agg(jsonb_build_object('id', x.responsible_id, 'name', x.name,
                                                'count', (SELECT count(*) FROM base b WHERE b.responsible_id = x.responsible_id))
                             ORDER BY x.name, x.responsible_id)
              FROM (SELECT DISTINCT w.responsible_id, u.name
                      FROM public.lab_work_orders w JOIN public.users u ON u.id = w.responsible_id) x), '[]'::jsonb),
        'items', COALESCE((
            SELECT jsonb_agg(to_jsonb(f) - 'rn' ORDER BY f.rn)
              FROM filtered f, args a
             WHERE f.rn > (a.page - 1) * a.lim AND f.rn <= a.page * a.lim), '[]'::jsonb));
$$;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '200_20261215_lab-work-orders-board.sql',
    'v1',
    'Imagen Lab: tablero de órdenes de trabajo por entrega (lab_work_order_search: due next y later)'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
