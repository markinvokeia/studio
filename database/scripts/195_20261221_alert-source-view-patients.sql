-- =====================================================================
-- Alertas — vista origen "Pacientes" (v_alert_patients)
-- Run on: dev / staging / prod
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- Requiere: 124 (vistas v_alert_* como origen de reglas).
-- =====================================================================
--
-- Una regla con origen "users" no puede quedarse solo con los pacientes: el
-- rol vive en user_roles/roles y el constructor de reglas solo filtra por
-- columnas del propio origen. Con "users" entran también doctores,
-- recepción y demás staff con teléfono.
--
-- Esta vista expone solo a los PACIENTES: usuarios con el rol paciente
-- activo y sin ningún otro rol activo (un doctor o recepcionista que además
-- está cargado como paciente queda afuera, para que un mensaje masivo no le
-- llegue al staff).
--
-- Uso típico: un mensaje a todos los pacientes (p. ej. felicitación de fin
-- de año) con una regla de recurrencia ONCE, condiciones
--     is_active = true
--     has_own_phone = true
-- y una plantilla de WhatsApp con entity_type 'patient'. user_id_field = id.
-- Para repartir el envío en varios días, una regla por tanda con un corte
-- estable por id (id < '<uuid>' / id >= '<uuid>').
--
-- has_own_phone: el paciente tiene teléfono propio. Filtrar por él deja
-- afuera a los dependientes sin teléfono, que si no recibirían en el
-- teléfono del responsable (y una familia con varios hijos recibiría el
-- mismo mensaje varias veces).
--
-- Las alert_instances siguen apuntando a la tabla real (reference_table
-- 'users', vía el COMMENT), como pide el envío de WhatsApp/email y el
-- anti-duplicado del Alert Scheduler. No hace falta reimportar ningún flujo.
-- =====================================================================

BEGIN;

CREATE OR REPLACE VIEW public.v_alert_patients AS
SELECT
    u.id,
    u.name,
    u.email,
    u.phone_number,
    u.identity_document,
    u.birthday,
    u.is_active,
    u.is_dependant,
    u.responsible_contact_id,
    u.created_at,
    (NULLIF(TRIM(u.phone_number), '') IS NOT NULL) AS has_own_phone,
    (NULLIF(TRIM(u.email), '') IS NOT NULL)        AS has_own_email
FROM public.users u
WHERE EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
        WHERE ur.user_id = u.id
          AND ur.is_active = true
          AND LOWER(TRIM(r.name)) IN ('paciente', 'patient')
      )
  AND NOT EXISTS (
        SELECT 1
        FROM public.user_roles ur
        JOIN public.roles r ON r.id = ur.role_id
        WHERE ur.user_id = u.id
          AND ur.is_active = true
          AND LOWER(TRIM(r.name)) NOT IN ('paciente', 'patient')
      );

COMMENT ON VIEW public.v_alert_patients IS
    '{"reference_table":"users","label":"Pacientes (sin staff)"}';

COMMIT;
