-- =====================================================================
-- Imagen Lab — Vista de órdenes de trabajo (OT)
--
--   Requiere 198. Sólo lectura: las etapas del taller son otra tarea.
--
--   1. lab_work_order_search(filtros)   lista, con los responsables para filtrar
--      lab_work_order_detail(id)        todo lo que hace falta para producirla
--   2. Permiso LAB_WORK_ORDERS_VIEW_MENU. Separado del de las solicitudes: el
--      taller puede ver las OT sin entrar a la bandeja de Ventas.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Funciones
-- ---------------------------------------------------------------------

-- p: {search, responsible_id, due: overdue|today|week|none, sort: due_asc|assigned_desc, page, limit}
-- "week" = de hoy a 7 días. Las OT sin fecha de entrega van al final.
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

-- Sin artículos ni precios: son de Ventas. Archivos y links: los del trabajo y
-- los que valen para todo el pedido.
CREATE OR REPLACE FUNCTION public.lab_work_order_detail(p_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    SELECT jsonb_build_object(
        'id', w.id, 'work_order_number', w.work_order_number, 'status', w.status,
        'responsible_id', w.responsible_id, 'responsible_name', ru.name,
        'assigned_at', w.assigned_at, 'assigned_by_name', au.name,
        'request_id', r.id, 'request_number', r.request_number,
        'study_order_number', (SELECT so.order_number FROM public.study_orders so WHERE so.id = r.study_order_id),
        'doctor_name', d.name, 'customer_segment', d.customer_segment,
        'patient_name', COALESCE(pt.name, r.patient_name),
        'patient_document', COALESCE(NULLIF(trim(pt.identity_document), ''), r.patient_document),
        'received_at_lab', r.received_at_lab, 'sede_name', s.name,
        'internal_notes', r.internal_notes,
        'product_name', i.product_name, 'family_name', f.name, 'specifications_text', i.specifications_text,
        'origin', i.origin, 'quantity', i.quantity, 'teeth', to_jsonb(i.teeth), 'indications', i.indications,
        'due_date', i.due_date,
        'is_overdue', COALESCE(i.due_date < (now() AT TIME ZONE 'America/Montevideo')::date, false),
        'external_links', COALESCE((
            SELECT jsonb_agg(l) FROM jsonb_array_elements(r.external_links) l
             WHERE l ->> 'item_id' IS NULL OR l ->> 'item_id' = i.id::text), '[]'::jsonb),
        'attachments', COALESCE((
            SELECT jsonb_agg(to_jsonb(a) ORDER BY a.source_name DESC, a.id) FROM public.attachments a
             WHERE (a.source_name = 'lab_request_item' AND a.source_id = i.id::text)
                OR (a.source_name = 'lab_request' AND a.source_id = r.id::text)), '[]'::jsonb))
      FROM public.lab_work_orders w
      JOIN public.lab_request_items i    ON i.id = w.request_item_id
      JOIN public.lab_products lp        ON lp.id = i.product_id
      JOIN public.lab_product_families f ON f.id = lp.family_id
      JOIN public.lab_requests r         ON r.id = i.request_id
      JOIN public.users d                ON d.id = r.doctor_id
      JOIN public.users ru               ON ru.id = w.responsible_id
      LEFT JOIN public.users au          ON au.id = w.assigned_by
      LEFT JOIN public.users pt          ON pt.id = r.patient_id
      LEFT JOIN public.sedes s           ON s.id = r.sede_id
     WHERE w.id = p_id;
$$;

-- ---------------------------------------------------------------------
-- 2. Permiso
-- ---------------------------------------------------------------------
INSERT INTO public.permissions (name, description, code, module, submenu, permission_type)
VALUES ('Ver Órdenes de Trabajo del Laboratorio',
        'Ver la lista y el detalle de las órdenes de trabajo de Imagen Lab, con sus archivos',
        'LAB_WORK_ORDERS_VIEW_MENU', 'imagen_lab', 'lab-work-orders', 'view')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p ON p.code = 'LAB_WORK_ORDERS_VIEW_MENU'
 WHERE lower(trim(r.name)) IN ('administrador', 'gerente', 'super admin')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '199_20261215_lab-work-orders-view.sql',
    'v1',
    'Imagen Lab: vista de órdenes de trabajo (lab_work_order_search, lab_work_order_detail); permiso LAB_WORK_ORDERS_VIEW_MENU'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
