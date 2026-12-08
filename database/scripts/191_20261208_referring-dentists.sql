-- =====================================================================
-- Odontólogos derivantes (odontólogos de FacturApp)
--
--   Los odontólogos que derivan órdenes de estudio no atienden en la
--   clínica: no tienen agenda ni disponibilidad y no deben contar para el
--   límite de doctores de la licencia. Config › Doctores y la licencia
--   cuentan los roles medico y odontologo, así que van con un rol propio.
--
--   1. Rol "derivante", con los mismos permisos de órdenes de estudio que
--      medico/odontologo (script 187): sólo sus órdenes.
--
--   2. users — campos nuevos:
--        · external_dentist_id    id del odontólogo en FacturApp
--                                 ('facturapp:odo:<id>'). Único. Va aparte
--                                 de external_id (cliente) porque la misma
--                                 persona puede ser cliente y odontólogo.
--        · business_name          razón social.
--        · external_sucursal_ids  sucursales de FacturApp (ids tal cual,
--                                 hasta tener su correspondencia con sedes).
--      Que un odontólogo esté activo en FacturApp se guarda en el rol
--      (user_roles.is_active), no en el usuario: si además es paciente,
--      sigue activo como paciente.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Rol derivante y sus permisos
-- ---------------------------------------------------------------------
INSERT INTO public.roles (name, description)
SELECT 'derivante',
       'Odontólogo o médico externo que deriva órdenes de estudio. No atiende en la clínica ni cuenta para la licencia.'
 WHERE NOT EXISTS (SELECT 1 FROM public.roles WHERE lower(trim(name)) = 'derivante');

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
 CROSS JOIN unnest(ARRAY[
        'STUDY_ORDERS_VIEW_MENU', 'STUDY_ORDERS_VIEW_MINE', 'STUDY_ORDERS_VIEW_DETAIL', 'STUDY_ORDERS_CREATE',
        'STUDY_ORDERS_UPDATE', 'STUDY_ORDERS_DELETE', 'STUDY_ORDERS_SUBMIT', 'STUDY_ORDERS_SEARCH_PATIENT']) AS c(code)
  JOIN public.permissions p ON p.code = c.code
 WHERE lower(trim(r.name)) = 'derivante'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- 2. Campos nuevos
-- ---------------------------------------------------------------------
ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS external_dentist_id   text,
    ADD COLUMN IF NOT EXISTS business_name         varchar(200),
    ADD COLUMN IF NOT EXISTS external_sucursal_ids integer[];

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'users_external_dentist_id_key'
                     AND conrelid = 'public.users'::regclass) THEN
        ALTER TABLE public.users
            ADD CONSTRAINT users_external_dentist_id_key UNIQUE (external_dentist_id);
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '191_20261208_referring-dentists.sql',
    'v1',
    'Odontólogos derivantes: rol derivante (permisos de órdenes como medico), users.external_dentist_id, business_name, external_sucursal_ids'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- Rollback manual (sólo si no se importó nada todavía):
--   DELETE FROM public.role_permissions WHERE role_id = (SELECT id FROM public.roles WHERE name = 'derivante');
--   DELETE FROM public.roles WHERE name = 'derivante';
--   ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_external_dentist_id_key;
--   ALTER TABLE public.users
--     DROP COLUMN external_dentist_id, DROP COLUMN business_name, DROP COLUMN external_sucursal_ids;
-- =====================================================================
