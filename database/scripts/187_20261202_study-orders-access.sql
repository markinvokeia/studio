-- =====================================================================
-- Órdenes de estudio (3/3) — roles, permisos, notificaciones y configuración
--
--   1. Roles nuevos: operador (técnico que ejecuta la cita) y agente_ia
--      (usuario de servicio del agente de WhatsApp, sin acceso por interfaz).
--   2. Permisos STUDY_ORDERS_*, TECHNICIANS_*, TASKS_VIEW_MENU y
--      APPOINTMENTS_ASSIGN_TECHNICIAN, asignados BUSCANDO LOS ROLES POR NOMBRE.
--      Los scripts originales usaban ids fijos de DEV (2, 4, 8, 37, 97) que en
--      otra base son otros roles (p. ej. 37 = facturador en Clínica Imagen).
--      Un rol que no existe en el cliente simplemente no recibe nada.
--   3. get_users_filtered: se le AGREGA la rama OPERADOR sobre la definición
--      actual. No se reescribe entera (eso pisaba cambios posteriores de
--      la función, p. ej. la búsqueda por teléfono del responsable de la 146).
--   4. CHECK de notifications.type: se AGREGAN los tipos del módulo y se
--      conservan los que ya tiene la base (p. ej. lab_order_alert). La versión
--      anterior lo reconstruía con una lista fija y los borraba.
--   5. Claves whatsapp_orders_* en system_configurations (todo apagado).
--
-- Requiere 185.
--
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- =====================================================================

BEGIN;

-- -----------------------------------------------------------------------
-- 1. Roles y usuario de servicio
-- -----------------------------------------------------------------------
INSERT INTO public.roles (name, description)
SELECT 'operador', 'Técnico u operador que ejecuta los estudios y registra la sesión clínica'
 WHERE NOT EXISTS (SELECT 1 FROM public.roles WHERE lower(trim(name)) = 'operador');

INSERT INTO public.roles (name, description)
SELECT 'agente_ia', 'Agente de WhatsApp: crea y agenda órdenes de estudio en nombre de quien escribe. Usuario de servicio, sin acceso por interfaz.'
 WHERE NOT EXISTS (SELECT 1 FROM public.roles WHERE lower(trim(name)) = 'agente_ia');

INSERT INTO public.users (name, email, is_active)
SELECT 'Agente WhatsApp', 'agente-whatsapp@sistema.invokeia.invalid', true
 WHERE NOT EXISTS (SELECT 1 FROM public.users WHERE email = 'agente-whatsapp@sistema.invokeia.invalid');

INSERT INTO public.user_roles (user_id, role_id, is_active)
SELECT u.id, r.id, true
  FROM public.users u
  JOIN public.roles r ON r.name = 'agente_ia'
 WHERE u.email = 'agente-whatsapp@sistema.invokeia.invalid'
ON CONFLICT (user_id, role_id) DO UPDATE SET is_active = true;

-- -----------------------------------------------------------------------
-- 2. Permisos
-- -----------------------------------------------------------------------
INSERT INTO public.permissions (name, description, code, module, submenu, permission_type)
VALUES
    ('Ver Menú de Órdenes de Estudio', 'Acceder al menú de órdenes de estudio',
     'STUDY_ORDERS_VIEW_MENU', 'study_orders', 'study-orders', 'view'),
    ('Ver Mis Órdenes', 'Ver únicamente las órdenes que el propio doctor derivó',
     'STUDY_ORDERS_VIEW_MINE', 'study_orders', 'study-orders', 'view'),
    ('Ver Todas las Órdenes', 'Ver la bandeja con las órdenes de todos los derivadores',
     'STUDY_ORDERS_VIEW_ALL', 'study_orders', 'study-orders', 'view'),
    ('Ver Detalle de Orden', 'Abrir el detalle de una orden de estudio',
     'STUDY_ORDERS_VIEW_DETAIL', 'study_orders', 'study-orders', 'view'),
    ('Crear Orden de Estudio', 'Crear una orden de estudio en borrador',
     'STUDY_ORDERS_CREATE', 'study_orders', 'study-orders', 'write'),
    ('Crear Orden en Nombre de un Doctor', 'Cargar una orden que llegó por teléfono, a nombre de otro derivador',
     'STUDY_ORDERS_CREATE_FOR_DOCTOR', 'study_orders', 'study-orders', 'write'),
    ('Editar Orden de Estudio', 'Modificar una orden en borrador',
     'STUDY_ORDERS_UPDATE', 'study_orders', 'study-orders', 'write'),
    ('Eliminar Orden de Estudio', 'Eliminar una orden en borrador',
     'STUDY_ORDERS_DELETE', 'study_orders', 'study-orders', 'delete'),
    ('Enviar Orden a la Clínica', 'Enviar la orden y dejarla inmutable',
     'STUDY_ORDERS_SUBMIT', 'study_orders', 'study-orders', 'write'),
    ('Anular Orden de Estudio', 'Anular una orden ya enviada, con motivo',
     'STUDY_ORDERS_CANCEL', 'study_orders', 'study-orders', 'write'),
    ('Tomar Orden de Estudio', 'Marcar la orden como recibida por la clínica',
     'STUDY_ORDERS_ACKNOWLEDGE', 'study_orders', 'study-orders', 'write'),
    ('Agendar Orden de Estudio', 'Crear citas a partir de una orden',
     'STUDY_ORDERS_SCHEDULE', 'study_orders', 'study-orders', 'write'),
    ('Compartir Link de Agenda', 'Generar el link para que el paciente elija horario',
     'STUDY_ORDERS_SHARE_LINK', 'study_orders', 'study-orders', 'write'),
    ('Buscar Pacientes para Orden', 'Buscar y dar de alta pacientes desde el formulario de orden, sin acceso al padrón completo',
     'STUDY_ORDERS_SEARCH_PATIENT', 'study_orders', 'study-orders', 'view'),
    ('Asignar Orden de Estudio', 'Asignar una orden a un responsable de la clínica para que la revise y la lleve adelante',
     'STUDY_ORDERS_ASSIGN', 'study_orders', 'study-orders', 'write'),
    ('Entregar Orden de Estudio', 'Marcar como entregada una orden con los estudios completados',
     'STUDY_ORDERS_DELIVER', 'study_orders', 'study-orders', 'write'),
    ('Ver Menú de Técnicos', 'Acceder a la configuración de técnicos y operadores',
     'TECHNICIANS_VIEW_MENU', 'business_config', 'technicians', 'view'),
    ('Ver Técnicos', 'Ver el listado de técnicos y operadores',
     'TECHNICIANS_VIEW_LIST', 'business_config', 'technicians', 'view'),
    ('Crear Técnicos', 'Dar de alta técnicos y operadores',
     'TECHNICIANS_CREATE', 'business_config', 'technicians', 'write'),
    ('Editar Técnicos', 'Editar los datos de un técnico u operador',
     'TECHNICIANS_UPDATE', 'business_config', 'technicians', 'write'),
    ('Activar/Desactivar Técnicos', 'Cambiar el estado de un técnico u operador',
     'TECHNICIANS_TOGGLE_STATUS', 'business_config', 'technicians', 'write'),
    ('Ver Mis Tareas', 'Acceder al panel de tareas asignadas',
     'TASKS_VIEW_MENU', 'dashboard', 'tasks', 'view'),
    ('Asignar Técnico a una Cita', 'Elegir qué técnico ejecuta una cita',
     'APPOINTMENTS_ASSIGN_TECHNICIAN', 'appointments', 'appointments', 'write')
ON CONFLICT (code) DO NOTHING;

-- Qué recibe cada rol, por nombre (minúsculas, sin espacios en los extremos).
--   administrador, gerente      → todo el módulo + técnicos
--   super admin                 → configuración de técnicos y tareas
--   recepcionista               → bandeja operativa completa, menos borrar
--   medico, odontologo          → sólo sus órdenes (sin VIEW_ALL: no ve derivaciones de colegas)
--   operador                    → ve la bandeja y registra la sesión clínica.
--                                 NO lleva APPOINTMENTS_ASSIGN_TECHNICIAN: le dejaría ver la
--                                 agenda de sus compañeros; tomar una cita libre para sí no lo necesita.
--   agente_ia                   → lo mínimo para crear, confirmar y agendar
WITH grants (role_name, code) AS (
    SELECT r, c
      FROM unnest(ARRAY['administrador', 'gerente']) AS r
     CROSS JOIN unnest(ARRAY[
        'STUDY_ORDERS_VIEW_MENU', 'STUDY_ORDERS_VIEW_MINE', 'STUDY_ORDERS_VIEW_ALL', 'STUDY_ORDERS_VIEW_DETAIL',
        'STUDY_ORDERS_CREATE', 'STUDY_ORDERS_CREATE_FOR_DOCTOR', 'STUDY_ORDERS_UPDATE', 'STUDY_ORDERS_DELETE',
        'STUDY_ORDERS_SUBMIT', 'STUDY_ORDERS_CANCEL', 'STUDY_ORDERS_ACKNOWLEDGE', 'STUDY_ORDERS_SCHEDULE',
        'STUDY_ORDERS_SHARE_LINK', 'STUDY_ORDERS_SEARCH_PATIENT', 'STUDY_ORDERS_ASSIGN', 'STUDY_ORDERS_DELIVER',
        'TECHNICIANS_VIEW_MENU', 'TECHNICIANS_VIEW_LIST', 'TECHNICIANS_CREATE', 'TECHNICIANS_UPDATE',
        'TECHNICIANS_TOGGLE_STATUS', 'TASKS_VIEW_MENU', 'APPOINTMENTS_ASSIGN_TECHNICIAN']) AS c
    UNION ALL
    SELECT 'super admin', c
      FROM unnest(ARRAY[
        'TECHNICIANS_VIEW_MENU', 'TECHNICIANS_VIEW_LIST', 'TECHNICIANS_CREATE', 'TECHNICIANS_UPDATE',
        'TECHNICIANS_TOGGLE_STATUS', 'TASKS_VIEW_MENU', 'APPOINTMENTS_ASSIGN_TECHNICIAN']) AS c
    UNION ALL
    SELECT 'recepcionista', c
      FROM unnest(ARRAY[
        'STUDY_ORDERS_VIEW_MENU', 'STUDY_ORDERS_VIEW_MINE', 'STUDY_ORDERS_VIEW_ALL', 'STUDY_ORDERS_VIEW_DETAIL',
        'STUDY_ORDERS_CREATE', 'STUDY_ORDERS_CREATE_FOR_DOCTOR', 'STUDY_ORDERS_UPDATE', 'STUDY_ORDERS_SUBMIT',
        'STUDY_ORDERS_CANCEL', 'STUDY_ORDERS_ACKNOWLEDGE', 'STUDY_ORDERS_SCHEDULE', 'STUDY_ORDERS_SHARE_LINK',
        'STUDY_ORDERS_SEARCH_PATIENT', 'STUDY_ORDERS_ASSIGN', 'STUDY_ORDERS_DELIVER',
        'TECHNICIANS_VIEW_LIST', 'APPOINTMENTS_ASSIGN_TECHNICIAN']) AS c
    UNION ALL
    SELECT r, c
      FROM unnest(ARRAY['medico', 'odontologo']) AS r
     CROSS JOIN unnest(ARRAY[
        'STUDY_ORDERS_VIEW_MENU', 'STUDY_ORDERS_VIEW_MINE', 'STUDY_ORDERS_VIEW_DETAIL', 'STUDY_ORDERS_CREATE',
        'STUDY_ORDERS_UPDATE', 'STUDY_ORDERS_DELETE', 'STUDY_ORDERS_SUBMIT', 'STUDY_ORDERS_SEARCH_PATIENT']) AS c
    UNION ALL
    SELECT 'operador', c
      FROM unnest(ARRAY[
        'TASKS_VIEW_MENU', 'STUDY_ORDERS_VIEW_MENU', 'STUDY_ORDERS_VIEW_ALL', 'STUDY_ORDERS_VIEW_DETAIL',
        'TIMELINE_VIEW', 'CLINICAL_SESSION_CREATE', 'CLINICAL_SESSION_UPDATE', 'CLINICAL_SESSION_VIEW_DETAIL',
        'CLINICAL_SESSION_UPLOAD_ATTACHMENT', 'CLINICAL_SESSION_VIEW_ATTACHMENTS', 'HELP_ASSISTANT_USE']) AS c
    UNION ALL
    SELECT 'agente_ia', c
      FROM unnest(ARRAY[
        'STUDY_ORDERS_VIEW_DETAIL', 'STUDY_ORDERS_CREATE', 'STUDY_ORDERS_CREATE_FOR_DOCTOR', 'STUDY_ORDERS_SUBMIT',
        'STUDY_ORDERS_VIEW_ALL', 'STUDY_ORDERS_SCHEDULE', 'STUDY_ORDERS_SEARCH_PATIENT', 'HELP_ASSISTANT_USE']) AS c
)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM grants g
  JOIN public.roles r       ON lower(trim(r.name)) = g.role_name
  JOIN public.permissions p ON p.code = g.code
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Aviso: qué roles quedaron con el módulo y cuáles de la lista no existen acá.
DO $$
DECLARE resumen text; faltan text;
BEGIN
    SELECT string_agg(r.name || ' (' || n || ')', ', ' ORDER BY r.name) INTO resumen
      FROM (SELECT rp.role_id, count(*) AS n
              FROM public.role_permissions rp
              JOIN public.permissions p ON p.id = rp.permission_id
             WHERE p.code LIKE 'STUDY_ORDERS_%' OR p.code LIKE 'TECHNICIANS_%'
                OR p.code IN ('TASKS_VIEW_MENU', 'APPOINTMENTS_ASSIGN_TECHNICIAN')
             GROUP BY rp.role_id) x
      JOIN public.roles r ON r.id = x.role_id;
    RAISE NOTICE '[study-orders] Roles con permisos del módulo: %', resumen;

    SELECT string_agg(n, ', ') INTO faltan
      FROM unnest(ARRAY['administrador', 'gerente', 'super admin', 'recepcionista', 'medico', 'odontologo']) AS n
     WHERE NOT EXISTS (SELECT 1 FROM public.roles r WHERE lower(trim(r.name)) = n);
    IF faltan IS NOT NULL THEN
        RAISE NOTICE '[study-orders] Roles que no existen en esta base (no recibieron nada): %', faltan;
    END IF;
END $$;

-- -----------------------------------------------------------------------
-- 3. get_users_filtered: filtro OPERADOR (pantalla de Técnicos y selector de la cita)
-- -----------------------------------------------------------------------
-- Se parte de la definición actual leída de la base y se le agrega SÓLO la
-- rama nueva; si ya la tiene, no se toca nada.
DO $$
DECLARE
    def text;
    anchor text := $anchor$            OR (p_filter_type = 'PROVEEDOR' AND u.is_sales IS FALSE)$anchor$;
    branch text := $branch$            OR (p_filter_type = 'OPERADOR' AND EXISTS (
                SELECT 1 FROM public.user_roles ur
                JOIN public.roles r ON ur.role_id = r.id
                WHERE ur.user_id = u.id AND r.name = 'operador'
            ))
$branch$;
BEGIN
    SELECT pg_get_functiondef(oid) INTO def
      FROM pg_proc WHERE proname = 'get_users_filtered' LIMIT 1;

    IF def IS NULL THEN
        RAISE NOTICE '[tecnicos] get_users_filtered no existe: la pantalla de Técnicos no va a filtrar. Revisar el flujo Users Workflows.';
        RETURN;
    END IF;

    IF position('''OPERADOR''' IN def) > 0 THEN
        RAISE NOTICE '[tecnicos] get_users_filtered ya conoce OPERADOR.';
        RETURN;
    END IF;

    IF position(anchor IN def) = 0 THEN
        RAISE EXCEPTION '[tecnicos] No se encontró el punto de anclaje en get_users_filtered. Agregar la rama OPERADOR a mano antes de seguir.';
    END IF;

    EXECUTE replace(def, anchor, branch || anchor);
    RAISE NOTICE '[tecnicos] get_users_filtered ahora acepta filter_type = OPERADOR.';
END $$;

-- -----------------------------------------------------------------------
-- 4. Tipos de notificación del módulo (se suman a los que ya hay)
-- -----------------------------------------------------------------------
DO $$
DECLARE
    con_name text;
    valores  text[];
    nuevos   text[] := ARRAY['study_order_submitted', 'study_order_status_changed',
                             'study_order_assigned', 'whatsapp_handoff_requested'];
    faltan   text[];
BEGIN
    SELECT conname INTO con_name
      FROM pg_constraint
     WHERE conrelid = 'public.notifications'::regclass
       AND contype  = 'c'
       AND pg_get_constraintdef(oid) ~ '\mtype\M'
       AND conname NOT IN ('notifications_priority_check', 'notifications_status_check')
     LIMIT 1;

    IF con_name IS NULL THEN
        RAISE NOTICE '[study-orders] notifications.type no tiene CHECK: no hay nada que ampliar.';
        RETURN;
    END IF;

    SELECT array_agg(m[1]) INTO valores
      FROM regexp_matches(
               (SELECT pg_get_constraintdef(oid) FROM pg_constraint
                 WHERE conrelid = 'public.notifications'::regclass AND conname = con_name),
               '''([^'']+)''', 'g') AS m;

    SELECT array_agg(n) INTO faltan
      FROM unnest(nuevos) AS n
     WHERE NOT (n = ANY (coalesce(valores, ARRAY[]::text[])));

    IF faltan IS NULL THEN
        RAISE NOTICE '[study-orders] % ya admite los tipos del módulo.', con_name;
        RETURN;
    END IF;

    EXECUTE format('ALTER TABLE public.notifications DROP CONSTRAINT %I', con_name);
    EXECUTE format(
        'ALTER TABLE public.notifications ADD CONSTRAINT %I CHECK (type IS NULL OR type::text = ANY (ARRAY[%s]))',
        con_name,
        (SELECT string_agg(quote_literal(v), ', ' ORDER BY v)
           FROM (SELECT DISTINCT v FROM unnest(coalesce(valores, ARRAY[]::text[]) || faltan) AS v) s));
    RAISE NOTICE '[study-orders] % ampliado con: %', con_name, array_to_string(faltan, ', ');
END $$;

CREATE INDEX IF NOT EXISTS idx_notifications_user_pending
    ON public.notifications (user_id, created_at DESC)
    WHERE status = 'pending';

-- -----------------------------------------------------------------------
-- 5. Configuración de las órdenes por WhatsApp / importación (apagadas)
-- -----------------------------------------------------------------------
INSERT INTO public.system_configurations (key, value, description, data_type, is_public)
SELECT v.key, v.value, v.description, v.data_type, false
  FROM (VALUES
    ('whatsapp_orders_enabled', 'false',
     'Si es true, el agente de WhatsApp procesa órdenes de estudio recibidas como foto o PDF.',
     'boolean'),
    ('whatsapp_orders_min_confidence', '0.85',
     'Confianza mínima (0 a 1) con la que se acepta una línea leída de la orden sin repreguntar al usuario.',
     'number'),
    ('whatsapp_orders_vision_model', 'gpt-5.6-luna',
     'Modelo de OpenAI que lee las órdenes (imagen y PDF), también en "Importar orden". Debe admitir entrada de imágenes y salida estructurada.',
     'string'),
    ('whatsapp_orders_calendar_ids', '',
     'Ids de calendar_sources (separados por coma) donde el agente puede agendar órdenes de estudio. Vacío = cualquier calendario activo de la sede elegida.',
     'string'),
    ('whatsapp_orders_intake_ttl_hours', '24',
     'Horas de inactividad tras las cuales un intake en curso se marca como abandonado.',
     'number'),
    ('whatsapp_orders_media_debounce_seconds', '60',
     'Segundos que el asistente espera tras el último mensaje cuando llegó una foto o PDF, para juntar frente y dorso de la orden.',
     'number'),
    ('whatsapp_orders_doctor_enabled', 'false',
     'Si es true, un doctor (con su teléfono cargado) puede mandar por WhatsApp la orden de un paciente y agendarla o recibir el link para el paciente.',
     'boolean')
  ) AS v(key, value, description, data_type)
 WHERE NOT EXISTS (SELECT 1 FROM public.system_configurations c WHERE c.key = v.key);

-- -----------------------------------------------------------------------
-- Registro de migración
-- -----------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '187_20261202_study-orders-access.sql',
    'v1',
    'Órdenes de estudio (3/3) — roles operador/agente_ia, permisos por nombre de rol, rama OPERADOR en get_users_filtered, tipos de notificación (aditivo) y claves whatsapp_orders_*'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
