-- =====================================================================
-- Imagen Lab — Asignar a producción: la solicitud (NP) origina sus órdenes
-- de trabajo (OT)
--
--   Requiere 194-197. Diseño: docs/imagenlab-solicitud-pedido-diseno.md §6.1.
--
--   Regla (GAP-O2C-03, propuesta en uso hasta que se firme el acta G1):
--     · Una OT por trabajo (lab_request_items). La cantidad y el bimaxilar no
--       la dividen. Lo garantiza un UNIQUE, no sólo la función.
--     · Se asigna la solicitud entera, ya validada: si a un trabajo le falta
--       algo, esperan todos.
--     · Ventas valida (LAB_REQUESTS_VALIDATE) y coordinación asigna
--       (LAB_REQUESTS_ASSIGN). Son dos permisos: los puede tener la misma
--       persona. Cada OT nace con un responsable.
--
--   1. lab_work_orders: la OT. Nace 'assigned'; las etapas del taller son otra
--      tarea. No repite datos: odontólogo, paciente, especificaciones y
--      archivos se leen del trabajo, que ya no se puede modificar.
--   2. Estado 'assigned' de la solicitud. lab_request_save y
--      lab_request_change_status no cambian: ya rechazan editar, reabrir o
--      cancelar un estado que no sea de los suyos.
--   3. lab_request_assign(id, versión, responsables, actor)
--      lab_work_order_responsibles()
--      lab_request_detail: cada trabajo con su OT. El resto es igual a la 196.
--   4. Permisos LAB_REQUESTS_ASSIGN y LAB_WORK_ORDERS_RESPONSIBLE.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Órdenes de trabajo
-- ---------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.lab_work_orders_number_seq;

CREATE TABLE IF NOT EXISTS public.lab_work_orders (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    work_order_number  varchar(20)  NOT NULL
                       DEFAULT ('OT-' || to_char(now(), 'YYYY') || '-' ||
                                lpad(nextval('public.lab_work_orders_number_seq')::text, 6, '0')),
    request_item_id    uuid         NOT NULL REFERENCES public.lab_request_items(id) ON DELETE RESTRICT,
    status             varchar(20)  NOT NULL DEFAULT 'assigned',
    responsible_id     uuid         NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
    assigned_at        timestamptz  NOT NULL DEFAULT now(),
    assigned_by        uuid         REFERENCES public.users(id) ON DELETE SET NULL,
    created_at         timestamptz  NOT NULL DEFAULT now(),
    updated_at         timestamptz  NOT NULL DEFAULT now(),
    CONSTRAINT lab_work_orders_number_key UNIQUE (work_order_number),
    CONSTRAINT lab_work_orders_item_key UNIQUE (request_item_id),
    CONSTRAINT chk_lab_work_orders_status CHECK (status IN ('assigned'))
);
CREATE INDEX IF NOT EXISTS idx_lab_work_orders_responsible ON public.lab_work_orders (responsible_id, status);

COMMENT ON TABLE public.lab_work_orders IS
    'Imagen Lab: orden de trabajo (OT), una por trabajo de la solicitud. Se crea con lab_request_assign. No confundir con lab_orders (trabajos que una clínica manda a un laboratorio externo).';
COMMENT ON COLUMN public.lab_work_orders.status IS
    'assigned = recién asignada. Las etapas de producción se agregan con su tarea.';
COMMENT ON COLUMN public.lab_work_orders.responsible_id IS
    'Quién la tiene que hacer. Tiene el permiso LAB_WORK_ORDERS_RESPONSIBLE al momento de asignarla.';

DROP TRIGGER IF EXISTS set_updated_at ON public.lab_work_orders;
CREATE TRIGGER set_updated_at BEFORE UPDATE ON public.lab_work_orders
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DO $$
BEGIN
    IF to_regproc('public.log_changes_function') IS NOT NULL THEN
        DROP TRIGGER IF EXISTS trg_audit_generic ON public.lab_work_orders;
        CREATE TRIGGER trg_audit_generic AFTER INSERT OR UPDATE OR DELETE ON public.lab_work_orders
            FOR EACH ROW EXECUTE FUNCTION public.log_changes_function('id');
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- 2. Estado y evento nuevos de la solicitud
-- ---------------------------------------------------------------------
ALTER TABLE public.lab_requests DROP CONSTRAINT IF EXISTS chk_lab_requests_status;
ALTER TABLE public.lab_requests ADD CONSTRAINT chk_lab_requests_status
    CHECK (status IN ('received', 'clarification', 'validated', 'assigned', 'cancelled'));

ALTER TABLE public.lab_request_events DROP CONSTRAINT IF EXISTS chk_lab_request_events_type;
ALTER TABLE public.lab_request_events ADD CONSTRAINT chk_lab_request_events_type CHECK (event_type IN (
    'created', 'updated', 'item_added', 'item_updated', 'item_removed',
    'clarification_requested', 'clarification_resolved', 'validated', 'reopened', 'cancelled',
    'attachment_added', 'attachment_removed', 'work_order_created'));

-- ---------------------------------------------------------------------
-- 3. Funciones
-- ---------------------------------------------------------------------

-- A quién se le puede asignar una OT: [{"id", "name"}]
CREATE OR REPLACE FUNCTION public.lab_work_order_responsibles()
RETURNS jsonb
LANGUAGE sql STABLE
AS $$
    SELECT COALESCE(jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name) ORDER BY u.name, u.id), '[]'::jsonb)
      FROM public.users u
     WHERE u.is_active IS NOT FALSE
       AND EXISTS (SELECT 1
                     FROM public.user_roles ur
                     JOIN public.role_permissions rp ON rp.role_id = ur.role_id
                     JOIN public.permissions p       ON p.id = rp.permission_id
                    WHERE ur.user_id = u.id
                      AND ur.is_active IS NOT FALSE
                      AND p.code = 'LAB_WORK_ORDERS_RESPONSIBLE');
$$;

-- El detalle: igual a la 196, con la OT de cada trabajo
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
                               'work_order', (
                                   SELECT jsonb_build_object(
                                              'id', w.id, 'number', w.work_order_number, 'status', w.status,
                                              'responsible_id', w.responsible_id, 'responsible_name', ru.name,
                                              'assigned_at', w.assigned_at, 'assigned_by_name', au.name)
                                     FROM public.lab_work_orders w
                                     JOIN public.users ru ON ru.id = w.responsible_id
                                     LEFT JOIN public.users au ON au.id = w.assigned_by
                                    WHERE w.request_item_id = i.id),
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

-- Asigna la solicitud a producción y crea una OT por trabajo.
--   p_version      la que vio quien asigna; si cambió, LAB_REQUEST_CONFLICT
--   p_assignments  [{"item_id": …, "responsible_id": …}], uno por trabajo
-- Repetirla sobre una solicitud ya asignada devuelve las OT que ya tiene.
CREATE OR REPLACE FUNCTION public.lab_request_assign(
    p_id uuid, p_version integer, p_assignments jsonb, p_actor uuid)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
DECLARE
    v_req     public.lab_requests%ROWTYPE;
    v_missing jsonb;
    v_allowed jsonb;
    v_resp    uuid;
    v_number  text;
    v_name    text;
    v_code    text;
    v_detail  text;
    i         record;
BEGIN
    -- El bloqueo ordena dos asignaciones a la vez, o una asignación y una reapertura
    SELECT * INTO v_req FROM public.lab_requests WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN
        PERFORM public.lab_request_fail('LAB_REQUEST_NOT_FOUND');
    END IF;
    IF v_req.status = 'assigned' THEN
        RETURN jsonb_build_object('ok', true, 'id', p_id, 'request', public.lab_request_detail(p_id));
    END IF;
    IF v_req.status <> 'validated' THEN
        PERFORM public.lab_request_fail('LAB_REQUEST_NOT_VALIDATED', jsonb_build_object('number', v_req.request_number));
    END IF;
    IF p_version IS DISTINCT FROM v_req.version THEN
        PERFORM public.lab_request_fail('LAB_REQUEST_CONFLICT', jsonb_build_object('number', v_req.request_number));
    END IF;

    -- El catálogo pudo cambiar después de validar
    v_missing := public.lab_request_missing(p_id);
    IF v_missing <> '[]'::jsonb THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_ASSIGN_INCOMPLETE',
                                  'params', jsonb_build_object('number', v_req.request_number,
                                                               'count', jsonb_array_length(v_missing)),
                                  'missing', v_missing);
    END IF;

    v_allowed := public.lab_work_order_responsibles();
    FOR i IN SELECT id, product_name FROM public.lab_request_items
              WHERE request_id = p_id ORDER BY sort_order, created_at LOOP
        v_resp := NULL;
        SELECT NULLIF(a ->> 'responsible_id', '')::uuid INTO v_resp
          FROM jsonb_array_elements(COALESCE(p_assignments, '[]'::jsonb)) a
         WHERE lower(a ->> 'item_id') = i.id::text
         LIMIT 1;
        IF v_resp IS NULL THEN
            PERFORM public.lab_request_fail('LAB_REQUEST_RESPONSIBLE_REQUIRED', jsonb_build_object('product', i.product_name));
        END IF;
        SELECT r ->> 'name' INTO v_name FROM jsonb_array_elements(v_allowed) r WHERE r ->> 'id' = v_resp::text;
        IF NOT FOUND THEN
            PERFORM public.lab_request_fail('LAB_REQUEST_RESPONSIBLE_INVALID', jsonb_build_object('product', i.product_name));
        END IF;

        INSERT INTO public.lab_work_orders (request_item_id, responsible_id, assigned_by)
        VALUES (i.id, v_resp, p_actor)
        RETURNING work_order_number INTO v_number;
        INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
        VALUES (p_id, 'work_order_created', p_actor, jsonb_build_object(
                    'work_order_number', v_number, 'product', i.product_name,
                    'responsible_id', v_resp, 'responsible_name', v_name));
    END LOOP;

    UPDATE public.lab_requests
       SET status = 'assigned', version = version + 1, updated_by = p_actor
     WHERE id = p_id;

    RETURN jsonb_build_object('ok', true, 'id', p_id, 'request', public.lab_request_detail(p_id));
EXCEPTION
    WHEN SQLSTATE 'LB001' THEN
        GET STACKED DIAGNOSTICS v_code = MESSAGE_TEXT, v_detail = PG_EXCEPTION_DETAIL;
        RETURN jsonb_build_object('ok', false, 'error_code', v_code, 'params', v_detail::jsonb);
    WHEN data_exception OR foreign_key_violation THEN
        RETURN jsonb_build_object('ok', false, 'error_code', 'LAB_REQUEST_INVALID_DATA',
                                  'params', '{}'::jsonb, 'detail', SQLERRM);
END;
$$;

-- ---------------------------------------------------------------------
-- 4. Permisos
-- ---------------------------------------------------------------------
INSERT INTO public.permissions (name, description, code, module, submenu, permission_type)
VALUES
    ('Asignar Solicitud del Laboratorio a producción',
     'Asignar una solicitud validada: crea una orden de trabajo por cada trabajo, con su responsable',
     'LAB_REQUESTS_ASSIGN', 'imagen_lab', 'lab-requests', 'write'),
    ('Ser responsable de órdenes de trabajo del Laboratorio',
     'Aparecer en la lista de responsables al asignar una solicitud a producción',
     'LAB_WORK_ORDERS_RESPONSIBLE', 'imagen_lab', 'lab-requests', 'write')
ON CONFLICT (code) DO NOTHING;

-- Como en la 196, sólo administración hasta que el Lab defina los puestos. Al
-- rol "laboratorio" no: es una entidad externa que hace análisis clínicos.
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  JOIN public.permissions p ON p.code IN ('LAB_REQUESTS_ASSIGN', 'LAB_WORK_ORDERS_RESPONSIBLE')
 WHERE lower(trim(r.name)) IN ('administrador', 'gerente', 'super admin')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '198_20261215_lab-work-orders.sql',
    'v1',
    'Imagen Lab: asignar a producción (lab_request_assign) crea una OT por trabajo (lab_work_orders); estado assigned; permisos LAB_REQUESTS_ASSIGN y LAB_WORK_ORDERS_RESPONSIBLE'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
