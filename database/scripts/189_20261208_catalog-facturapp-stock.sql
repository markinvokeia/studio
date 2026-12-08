-- =====================================================================
-- Catálogo: campos de FacturApp, productos tangibles y stock
--
--   Prepara service_catalog para importar (y más adelante sincronizar) los
--   artículos de FacturApp, y agrega el control de stock de los productos
--   que el laboratorio fabrica o compra.
--
--   1. service_catalog — campos nuevos:
--        · code                 código del artículo (codigo de FacturApp).
--                               Único cuando está cargado.
--        · is_tangible          producto físico (corona, placa, insumo…).
--        · track_stock          se controla su stock. Separado de is_tangible
--                               porque hay productos que se fabrican a pedido
--                               y nunca quedan en existencia.
--        · stock_min            mínimo para avisar (stockMinimo).
--        · tax_rate             % de IVA del artículo (ivaPorcentaje). El
--                               precio se guarda SIN IVA; el IVA se calcula
--                               al facturar.
--        · cost_price           costo de referencia (precioCompra). El costo
--                               real de cada compra queda en la factura de
--                               compra y en stock_movements.unit_cost.
--        · is_purchasable       "se compra". is_sales sigue siendo "se
--                               vende": un artículo que se compra y se vende
--                               es UNA sola fila (el stock no se puede
--                               repartir entre dos). Los servicios de compra
--                               que ya existían (is_sales = false) quedan
--                               con is_purchasable = true.
--        · barcode, supplier_code, price_valid_from (codigoBarras,
--          codigoProveedor, fechaVigenciaPrecio).
--        · external_branch_id, external_family_id, external_group_id,
--          external_brand_id, external_supplier_id: idRamo, idFamilia,
--          idGrupo, idMarca e idProveedor de FacturApp, tal cual.
--        · external_updated_at  fechaUpdate de FacturApp, para saltear las
--                               filas que no cambiaron al reimportar.
--        El id original va en external_id ('facturapp:art:<id>'), que ya
--        tiene índice único.
--
--   2. Se quita UNIQUE(name): FacturApp tiene artículos distintos con el
--      mismo nombre (p. ej. "Corona Feldespatica" con 8 códigos). El
--      identificador pasa a ser code / external_id. Queda un índice común
--      por nombre para las búsquedas.
--
--   3. stock_movements: un movimiento por entrada o salida (stock único para
--      toda la clínica, sin sede). El stock actual es la suma de los
--      movimientos: vista v_service_stock.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. service_catalog — campos nuevos
-- ---------------------------------------------------------------------
ALTER TABLE public.service_catalog
    ADD COLUMN IF NOT EXISTS code                 varchar(50),
    ADD COLUMN IF NOT EXISTS is_tangible          boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS track_stock          boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS stock_min            numeric(14,3),
    ADD COLUMN IF NOT EXISTS tax_rate             numeric(5,2),
    ADD COLUMN IF NOT EXISTS cost_price           numeric(14,2),
    ADD COLUMN IF NOT EXISTS is_purchasable       boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS barcode              varchar(100),
    ADD COLUMN IF NOT EXISTS supplier_code        varchar(100),
    ADD COLUMN IF NOT EXISTS price_valid_from     timestamp without time zone,
    ADD COLUMN IF NOT EXISTS external_branch_id   text,
    ADD COLUMN IF NOT EXISTS external_family_id   text,
    ADD COLUMN IF NOT EXISTS external_group_id    text,
    ADD COLUMN IF NOT EXISTS external_brand_id    text,
    ADD COLUMN IF NOT EXISTS external_supplier_id text,
    ADD COLUMN IF NOT EXISTS external_updated_at  timestamp without time zone;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'chk_service_catalog_tax_rate'
                     AND conrelid = 'public.service_catalog'::regclass) THEN
        ALTER TABLE public.service_catalog
            ADD CONSTRAINT chk_service_catalog_tax_rate
            CHECK (tax_rate IS NULL OR (tax_rate >= 0 AND tax_rate <= 100));
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'chk_service_catalog_stock_min'
                     AND conrelid = 'public.service_catalog'::regclass) THEN
        ALTER TABLE public.service_catalog
            ADD CONSTRAINT chk_service_catalog_stock_min
            CHECK (stock_min IS NULL OR stock_min >= 0);
    END IF;

    -- Controlar stock sólo tiene sentido en un producto tangible
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                   WHERE conname = 'chk_service_catalog_track_stock_tangible'
                     AND conrelid = 'public.service_catalog'::regclass) THEN
        ALTER TABLE public.service_catalog
            ADD CONSTRAINT chk_service_catalog_track_stock_tangible
            CHECK (NOT track_stock OR is_tangible);
    END IF;
END $$;

-- Los servicios de compra que ya existían siguen apareciendo en Compras
-- cuando esa pantalla pase a filtrar por is_purchasable.
UPDATE public.service_catalog
   SET is_purchasable = true
 WHERE is_sales = false
   AND is_purchasable = false;

CREATE UNIQUE INDEX IF NOT EXISTS uq_service_catalog_code
    ON public.service_catalog (code)
    WHERE code IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_service_catalog_purchasable
    ON public.service_catalog (id)
    WHERE is_purchasable;

CREATE INDEX IF NOT EXISTS idx_service_catalog_track_stock
    ON public.service_catalog (id)
    WHERE track_stock;

-- ---------------------------------------------------------------------
-- 2. Nombre no único
-- ---------------------------------------------------------------------
ALTER TABLE public.service_catalog
    DROP CONSTRAINT IF EXISTS service_catalog_name_key;

CREATE INDEX IF NOT EXISTS idx_service_catalog_name
    ON public.service_catalog (name);

-- ---------------------------------------------------------------------
-- 3. Movimientos de stock
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stock_movements (
    id              bigserial PRIMARY KEY,
    service_id      integer       NOT NULL
                    REFERENCES public.service_catalog(id) ON DELETE RESTRICT,
    -- positiva = entra, negativa = sale
    quantity        numeric(14,3) NOT NULL CHECK (quantity <> 0),
    movement_type   varchar(20)   NOT NULL,
    unit_cost       numeric(14,2),
    currency        varchar(3),
    -- origen del movimiento (opcionales)
    invoice_item_id integer REFERENCES public.invoice_items(id) ON DELETE SET NULL,
    lab_order_id    integer REFERENCES public.lab_orders(id)    ON DELETE SET NULL,
    notes           text,
    occurred_at     timestamptz   NOT NULL DEFAULT now(),
    created_at      timestamptz   NOT NULL DEFAULT now(),
    created_by      uuid REFERENCES public.users(id) ON DELETE SET NULL,
    CONSTRAINT chk_stock_movements_type CHECK (movement_type IN (
        'initial',      -- conteo inicial
        'purchase',     -- compra a proveedor
        'production',   -- fabricado por el laboratorio
        'sale',         -- vendido / entregado al paciente
        'consumption',  -- insumo consumido en un tratamiento o en el laboratorio
        'adjustment'    -- corrección manual (rotura, pérdida, recuento)
    )),
    -- El signo tiene que ser coherente con el tipo
    CONSTRAINT chk_stock_movements_sign CHECK (
        (movement_type IN ('initial', 'purchase', 'production') AND quantity > 0)
     OR (movement_type IN ('sale', 'consumption')               AND quantity < 0)
     OR  movement_type = 'adjustment'
    )
);

CREATE INDEX IF NOT EXISTS idx_stock_movements_service
    ON public.stock_movements (service_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS idx_stock_movements_invoice_item
    ON public.stock_movements (invoice_item_id) WHERE invoice_item_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_stock_movements_lab_order
    ON public.stock_movements (lab_order_id) WHERE lab_order_id IS NOT NULL;

-- Stock actual de los artículos con control de stock
CREATE OR REPLACE VIEW public.v_service_stock AS
SELECT
    s.id                                   AS service_id,
    s.code,
    s.name,
    s.stock_min,
    COALESCE(m.stock_qty, 0)               AS stock_qty,
    m.last_movement_at,
    (s.stock_min IS NOT NULL
     AND COALESCE(m.stock_qty, 0) < s.stock_min) AS below_min
FROM public.service_catalog s
LEFT JOIN (
    SELECT service_id,
           SUM(quantity)    AS stock_qty,
           MAX(occurred_at) AS last_movement_at
      FROM public.stock_movements
     GROUP BY service_id
) m ON m.service_id = s.id
WHERE s.track_stock;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '189_20261208_catalog-facturapp-stock.sql',
    'v1',
    'Catálogo: campos de FacturApp (code, tax_rate, cost_price, ids externos…), is_tangible/track_stock/is_purchasable, sin UNIQUE(name), stock_movements + v_service_stock'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- Rollback manual (sólo si no se importó nada todavía):
--   DROP VIEW  IF EXISTS public.v_service_stock;
--   DROP TABLE IF EXISTS public.stock_movements;
--   ALTER TABLE public.service_catalog
--     DROP COLUMN code, DROP COLUMN is_tangible, DROP COLUMN track_stock,
--     DROP COLUMN stock_min, DROP COLUMN tax_rate, DROP COLUMN cost_price,
--     DROP COLUMN is_purchasable, DROP COLUMN barcode, DROP COLUMN supplier_code,
--     DROP COLUMN price_valid_from, DROP COLUMN external_branch_id,
--     DROP COLUMN external_family_id, DROP COLUMN external_group_id,
--     DROP COLUMN external_brand_id, DROP COLUMN external_supplier_id,
--     DROP COLUMN external_updated_at;
--   ALTER TABLE public.service_catalog ADD CONSTRAINT service_catalog_name_key UNIQUE (name);
--     (falla si ya hay nombres repetidos)
-- =====================================================================
