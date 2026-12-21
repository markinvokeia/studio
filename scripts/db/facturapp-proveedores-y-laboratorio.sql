-- =====================================================================
-- FacturApp ya importado: proveedores y servicios de laboratorio
--
--   Corrige una base donde los clientes y artículos de FacturApp ya se
--   importaron con la versión anterior de los workflows "FacturApp -
--   Importar clientes/artículos". Las importaciones nuevas ya lo hacen solas.
--
--   1. Proveedores: FacturApp no tiene un maestro de proveedores aparte; el
--      idProveedor de un artículo es el id de un CLIENTE. Esos clientes
--      (users.external_id = 'facturapp:cli:<idProveedor>') pasan a proveedor
--      (is_sales = false) y pierden el rol paciente si no tienen historia
--      (citas, facturas, pagos, sesiones, órdenes de estudio, solicitudes de
--      laboratorio ni dependientes). Con historia quedan como paciente y
--      proveedor a la vez.
--
--   2. Servicios de laboratorio: is_lab = true en los artículos de venta
--      (is_sales) del ramo Imagen Labs (external_branch_id = '13'). Los
--      insumos de compra del ramo quedan sin marcar.
--
--   Idempotente. En DEV de Clínica Imagen (2026-12-18): 35 proveedores
--   (3 con historia conservan el rol paciente) y 188 servicios de laboratorio.
-- =====================================================================

BEGIN;

-- 1. Proveedores
WITH suppliers AS (
    SELECT DISTINCT 'facturapp:cli:' || external_supplier_id AS external_id
      FROM public.service_catalog
     WHERE external_supplier_id IS NOT NULL
)
UPDATE public.users u
   SET is_sales = false
  FROM suppliers s
 WHERE u.external_id = s.external_id
   AND u.is_sales IS DISTINCT FROM false;

WITH suppliers AS (
    SELECT DISTINCT 'facturapp:cli:' || external_supplier_id AS external_id
      FROM public.service_catalog
     WHERE external_supplier_id IS NOT NULL
)
DELETE FROM public.user_roles ur
 USING public.users u, suppliers s, public.roles r
 WHERE u.external_id = s.external_id
   AND ur.user_id = u.id
   AND r.id = ur.role_id
   AND r.name = 'paciente'
   AND NOT EXISTS (SELECT 1 FROM public.appointments a      WHERE a.patient_id  = u.id)
   AND NOT EXISTS (SELECT 1 FROM public.invoices i          WHERE i.user_id     = u.id)
   AND NOT EXISTS (SELECT 1 FROM public.payments p          WHERE p.user_id     = u.id)
   AND NOT EXISTS (SELECT 1 FROM public.sesiones_clinicas c WHERE c.paciente_id = u.id)
   AND NOT EXISTS (SELECT 1 FROM public.study_orders o      WHERE o.patient_id  = u.id)
   AND NOT EXISTS (SELECT 1 FROM public.lab_requests l      WHERE l.patient_id  = u.id)
   AND NOT EXISTS (SELECT 1 FROM public.users d             WHERE d.responsible_contact_id = u.id);

-- 2. Servicios de laboratorio
UPDATE public.service_catalog
   SET is_lab = true
 WHERE external_id LIKE 'facturapp:art:%'
   AND external_branch_id = '13'
   AND is_sales
   AND is_lab IS DISTINCT FROM true;

-- Comprobación (antes del COMMIT)
SELECT
    (SELECT count(*) FROM public.users
      WHERE is_sales = false AND external_id LIKE 'facturapp:cli:%')       AS proveedores,
    (SELECT count(*) FROM public.users u
       JOIN public.user_roles ur ON ur.user_id = u.id
       JOIN public.roles r ON r.id = ur.role_id AND r.name = 'paciente'
      WHERE u.is_sales = false AND u.external_id LIKE 'facturapp:cli:%')  AS proveedores_que_siguen_pacientes,
    (SELECT count(*) FROM public.service_catalog
      WHERE is_lab AND external_id LIKE 'facturapp:art:%')                 AS servicios_de_laboratorio;

COMMIT;
