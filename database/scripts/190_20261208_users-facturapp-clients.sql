-- =====================================================================
-- Pacientes: campos de FacturApp (clientes)
--
--   Prepara users para importar (y más adelante sincronizar) los clientes
--   de FacturApp como pacientes.
--
--   1. users — campos nuevos:
--        · external_id          id del cliente en FacturApp
--                               ('facturapp:cli:<id>'). Único.
--        · external_updated_at  fechaUpdate de FacturApp, para saltear los
--                               que no cambiaron al reimportar.
--        · city, department     ciudad y departamento (ciudad,
--                               departamento de FacturApp).
--        · is_final_consumer    consumidor final (e-ticket) o no (e-factura
--                               a un RUT). Por defecto true; false para los
--                               que tienen un RUT de 12 dígitos.
--      codigoInterno de FacturApp va en internal_id, que ya existía.
--
--   2. RUT mal cargados: 230 pacientes cargados en septiembre de 2026
--      tienen la cédula copiada también en rut (no son empresas: 226
--      tienen citas y ningún valor tiene los 12 dígitos de un RUT). Se
--      vacía rut cuando es igual al documento y no tiene forma de RUT.
--
--   3. Índices para vincular: documento normalizado (sólo dígitos y
--      letras, en mayúsculas; también lo aprovecha la búsqueda de pacientes
--      de Órdenes de estudio, que ya compara así) y lower(email).
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Campos nuevos
-- ---------------------------------------------------------------------
ALTER TABLE public.users
    ADD COLUMN IF NOT EXISTS external_id         text,
    ADD COLUMN IF NOT EXISTS external_updated_at timestamp without time zone,
    ADD COLUMN IF NOT EXISTS city                varchar(100),
    ADD COLUMN IF NOT EXISTS department          varchar(100),
    ADD COLUMN IF NOT EXISTS is_final_consumer   boolean NOT NULL DEFAULT true;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'users_external_id_key'
                     AND conrelid = 'public.users'::regclass) THEN
        ALTER TABLE public.users
            ADD CONSTRAINT users_external_id_key UNIQUE (external_id);
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- 2. RUT que en realidad son la cédula
-- ---------------------------------------------------------------------
UPDATE public.users
   SET rut = NULL
 WHERE rut IS NOT NULL
   AND rut = identity_document
   AND rut !~ '^[0-9]{12}$';

-- Con un RUT de verdad, no es consumidor final
UPDATE public.users
   SET is_final_consumer = false
 WHERE rut ~ '^[0-9]{12}$'
   AND is_final_consumer;

-- ---------------------------------------------------------------------
-- 3. Documento normalizado
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_identity_document_norm
    ON public.users (regexp_replace(upper(coalesce(identity_document, '')), '[^0-9A-Z]', '', 'g'))
    WHERE identity_document IS NOT NULL;

-- Correo sin distinguir mayúsculas: la importación vincula y detecta
-- correos ya usados por otro paciente con lower(email).
CREATE INDEX IF NOT EXISTS idx_users_email_lower
    ON public.users (lower(email))
    WHERE email IS NOT NULL;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '190_20261208_users-facturapp-clients.sql',
    'v1',
    'Pacientes: external_id, external_updated_at, city, department, is_final_consumer (clientes de FacturApp); rut vaciado donde era la cédula; índices por documento normalizado y lower(email)'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- Rollback manual:
--   DROP INDEX IF EXISTS public.idx_users_identity_document_norm;
--   DROP INDEX IF EXISTS public.idx_users_email_lower;
--   ALTER TABLE public.users DROP CONSTRAINT IF EXISTS users_external_id_key;
--   ALTER TABLE public.users
--     DROP COLUMN external_id, DROP COLUMN external_updated_at,
--     DROP COLUMN city, DROP COLUMN department, DROP COLUMN is_final_consumer;
--   Los rut vaciados en el paso 2 eran iguales a identity_document:
--     UPDATE public.users SET rut = identity_document WHERE <ids del backup>;
-- =====================================================================
