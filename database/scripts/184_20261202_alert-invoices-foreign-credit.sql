-- =====================================================================
-- Motor de alertas — v_alert_invoices: descontar el saldo a favor en OTRA
-- moneda (convertido con el tipo de cambio de la caja) antes de reclamar
--
-- Problema: la vista (script 124) sólo descuenta el saldo a favor de la
-- MISMA moneda que la factura. Un cliente registró un prepago en USD que no
-- se asignó a la factura en UYU: la factura seguía con is_collectible = true
-- y la regla INV_DUE_SOON le mandó el recordatorio de cobro a un paciente que
-- ya había pagado.
--
-- Solución (parche hasta que la asignación entre monedas se resuelva al
-- facturar/cobrar): la vista convierte el saldo a favor en otra moneda a la
-- moneda de la factura y lo descuenta, igual que el de la misma moneda.
--
--   · Tipo de cambio: opening_details->>'date_rate' de la sesión de caja
--     ABIERTA más reciente (unidades de la moneda principal por 1 de la
--     secundaria, el mismo que usa la app al cobrar). Sin sesión abierta, el
--     de la última sesión. Par de monedas: clinic.currency /
--     clinic.secondary_currency.
--   · Sólo el saldo que sobra después de cubrir las facturas de su propia
--     moneda (lo que ya consume credit_covered_amount no se cuenta dos veces).
--   · Se reparte FIFO (due_date, created_at, id) entre las facturas abiertas
--     del paciente en cada moneda, como el saldo de la misma moneda.
--   · Si cubre la factura → no se reclama. Si la cubre en parte → se reclama.
--   · Saldo que no se puede convertir (sin tipo de cambio, o una moneda fuera
--     del par de la clínica) → no se reclama (lado seguro).
--
-- Columnas nuevas (al final, las existentes no cambian de nombre ni orden):
--   has_foreign_credit      el paciente tiene saldo a favor sin asignar
--                           (> 0.01) en otra moneda, mismo lado
--                           (ventas/compras); sólo en facturas con saldo
--   foreign_credit_detail   ese saldo por moneda, p. ej. 'USD 25.00'
--   foreign_credit_rate     tipo de cambio usado (NULL si no hubo)
--   foreign_credit_covered  parte de effective_residual que cubre ese saldo,
--                           en la moneda de la factura
--   collectible_residual    effective_residual - foreign_credit_covered: lo
--                           que de verdad falta cobrar
--
-- Cambio de criterio:
--   is_collectible = collectible_residual > 0.01 y sin saldo inconvertible
--   (antes: effective_residual > 0.01). effective_residual,
--   effective_payment_state y los demás montos NO cambian.
--
-- Por qué en is_collectible y no en una condición nueva de la regla:
--   · INV_DUE_SOON ya filtra is_collectible = true → no hay que editarla.
--   · "Alert Email Auto-Send" y "Alert WhatsApp Auto-Send" vuelven a mirar
--     is_collectible justo antes de enviar → las alertas PENDING ya creadas
--     para facturas cubiertas tampoco se envían. Sin reimportar flujos.
--   · Esos flujos informan el monto con effective_residual (sin descontar el
--     saldo en otra moneda); para informar collectible_residual hay que
--     cambiarlos (pendiente).
--
-- DROP + CREATE (no CREATE OR REPLACE): la vista expande invoices.* al
-- crearse; si en un cliente invoices cambió de columnas desde el 124,
-- CREATE OR REPLACE fallaría. Ningún otro objeto de la base depende de la
-- vista (las reglas y los flujos la nombran en sus consultas).
--
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- Requiere el script 124 (índice idx_payments_invoice_id); igual se puede
-- aplicar sin él.
-- =====================================================================

BEGIN;

DROP VIEW IF EXISTS public.v_alert_invoices;

CREATE VIEW public.v_alert_invoices AS
-- Montos en valor absoluto: el flujo Payment guarda en negativo los pagos de
-- compras (is_sales = false) y los de notas de crédito de venta (reembolsos).
WITH applied AS (
    -- Todo lo aplicado a cada factura, en la moneda de la factura:
    --   · pagos con invoice_id            → converted_amount
    --   · asignaciones de prepagos        → payment_allocations.target_amount
    --   · asignaciones de notas de crédito → invoice_allocations.target_amount
    SELECT x.invoice_id, SUM(x.amount) AS amount
    FROM (
        SELECT p.invoice_id, ABS(COALESCE(p.converted_amount, p.amount)) AS amount
        FROM public.payments p
        WHERE p.invoice_id IS NOT NULL
        UNION ALL
        SELECT pa.invoice_id, ABS(COALESCE(pa.target_amount, pa.amount))
        FROM public.payment_allocations pa
        UNION ALL
        SELECT ia.target_id, ABS(COALESCE(ia.target_amount, ia.amount))
        FROM public.invoice_allocations ia
    ) x
    GROUP BY x.invoice_id
),
payment_alloc AS (
    SELECT pa.payment_id, SUM(ABS(pa.amount)) AS amount
    FROM public.payment_allocations pa
    GROUP BY pa.payment_id
),
credit_note_alloc AS (
    SELECT ia.source_id, SUM(ABS(ia.amount)) AS amount
    FROM public.invoice_allocations ia
    GROUP BY ia.source_id
),
credit_note_refund AS (
    -- Nota de crédito devuelta en dinero: pago con invoice_id = la nota
    SELECT p.invoice_id, SUM(ABS(COALESCE(p.converted_amount, p.amount))) AS amount
    FROM public.payments p
    JOIN public.invoices nc ON nc.id = p.invoice_id AND nc.type = 'credit_note'
    GROUP BY p.invoice_id
),
available_credit AS (
    -- Saldo a favor sin asignar, por paciente / moneda / lado (en su moneda)
    SELECT s.user_id, s.currency, s.is_sales, SUM(s.remaining) AS amount
    FROM (
        -- Prepagos / pagos a cuenta: lo que todavía no se asignó a ninguna factura
        SELECT p.user_id, p.currency, p.is_sales,
               ABS(p.amount) - COALESCE(pa.amount, 0) AS remaining
        FROM public.payments p
        LEFT JOIN payment_alloc pa ON pa.payment_id = p.id
        WHERE p.invoice_id IS NULL
        UNION ALL
        -- Notas de crédito emitidas que todavía no se aplicaron a una factura
        -- ni se devolvieron en dinero
        SELECT nc.user_id, nc.currency, nc.is_sales,
               ABS(nc.total) - COALESCE(ca.amount, 0) - COALESCE(cr.amount, 0)
        FROM public.invoices nc
        LEFT JOIN credit_note_alloc ca ON ca.source_id = nc.id
        LEFT JOIN credit_note_refund cr ON cr.invoice_id = nc.id
        WHERE nc.type = 'credit_note'
          AND nc.status = 'booked'
    ) s
    WHERE s.remaining > 0
    GROUP BY s.user_id, s.currency, s.is_sales
),
base AS (
    SELECT i.*,
           COALESCE(a.amount, 0)::numeric                      AS applied_amount,
           GREATEST(ABS(i.total) - COALESCE(a.amount, 0), 0)::numeric AS residual_amount
    FROM public.invoices i
    LEFT JOIN applied a ON a.invoice_id = i.id
    WHERE i.type = 'invoice'
),
fifo AS (
    SELECT b.id,
           COALESCE(c.amount, 0) AS available_credit,
           SUM(b.residual_amount) OVER (
               PARTITION BY b.user_id, b.currency, b.is_sales
           ) AS open_balance,
           SUM(b.residual_amount) OVER (
               PARTITION BY b.user_id, b.currency, b.is_sales
               ORDER BY b.due_date NULLS LAST, b.created_at, b.id
           ) - b.residual_amount AS prior_open
    FROM base b
    LEFT JOIN available_credit c
           ON c.user_id = b.user_id
          AND c.currency = b.currency
          AND c.is_sales = b.is_sales
    WHERE b.status = 'booked'
      AND b.residual_amount > 0
),
calc AS (
    SELECT b.*,
           COALESCE(f.available_credit, ac.amount, 0)::numeric AS patient_available_credit,
           COALESCE(f.open_balance, 0)::numeric                 AS patient_open_balance,
           LEAST(
               b.residual_amount,
               GREATEST(COALESCE(f.available_credit, 0) - COALESCE(f.prior_open, 0), 0)
           )::numeric                                           AS credit_covered_amount
    FROM base b
    LEFT JOIN fifo f ON f.id = b.id
    LEFT JOIN available_credit ac
           ON f.id IS NULL
          AND ac.user_id = b.user_id
          AND ac.currency = b.currency
          AND ac.is_sales = b.is_sales
),
-- ── NUEVO (184): saldo a favor en otra moneda, convertido ─────────────
clinic_fx AS (
    -- Par de monedas de la clínica + tipo de cambio de la caja. LEFT JOIN
    -- sobre una fila fija: sin clinic o sin sesiones, las columnas quedan NULL.
    SELECT cl.currency           AS primary_currency,
           cl.secondary_currency AS secondary_currency,
           (SELECT r.rate
            FROM (
                SELECT s.status, s.opened_at,
                       CASE WHEN (s.opening_details->>'date_rate') ~ '^[0-9]+(\.[0-9]+)?$'
                            THEN (s.opening_details->>'date_rate')::numeric
                       END AS rate
                FROM public.cash_sessions s
            ) r
            WHERE r.rate > 0
            ORDER BY (r.status = 'OPEN') DESC, r.opened_at DESC
            LIMIT 1)             AS rate
    FROM (SELECT 1) one
    LEFT JOIN LATERAL (SELECT c.currency, c.secondary_currency FROM public.clinic c LIMIT 1) cl ON true
),
credit_left AS (
    -- Saldo a favor que sobra después de cubrir las facturas de su moneda
    SELECT ac.user_id, ac.currency, ac.is_sales,
           ac.amount - COALESCE(used.amount, 0) AS amount
    FROM available_credit ac
    LEFT JOIN (
        SELECT c.user_id, c.currency, c.is_sales, SUM(c.credit_covered_amount) AS amount
        FROM calc c
        GROUP BY c.user_id, c.currency, c.is_sales
    ) used
      ON used.user_id = ac.user_id
     AND used.currency = ac.currency
     AND used.is_sales = ac.is_sales
),
open_invoices AS (
    -- Facturas con algo que cobrar después del saldo de su propia moneda
    SELECT c.id, c.user_id, c.is_sales, c.currency, c.due_date, c.created_at,
           c.residual_amount - c.credit_covered_amount AS residual
    FROM calc c
    WHERE c.residual_amount - c.credit_covered_amount > 0.01
),
foreign_credit_groups AS (
    -- Por paciente / lado / moneda de factura: saldo en otras monedas,
    -- convertido a la moneda de la factura
    SELECT g.user_id, g.is_sales, g.currency,
           string_agg(
               cl.currency || ' ' || to_char(cl.amount, 'FM999999999990.00'),
               ', ' ORDER BY cl.currency
           )                         AS detail,
           SUM(cv.converted)         AS converted_amount,
           bool_or(cv.converted IS NULL) AS has_unconvertible,
           MAX(fx.rate)              AS rate
    FROM (SELECT DISTINCT o.user_id, o.is_sales, o.currency FROM open_invoices o) g
    JOIN credit_left cl
      ON cl.user_id = g.user_id
     AND cl.is_sales = g.is_sales
     AND cl.currency IS DISTINCT FROM g.currency
     AND cl.amount > 0.01
    CROSS JOIN clinic_fx fx
    CROSS JOIN LATERAL (
        SELECT CASE
                   WHEN NOT (fx.rate > 0) THEN NULL
                   WHEN cl.currency = fx.secondary_currency AND g.currency = fx.primary_currency
                       THEN round(cl.amount * fx.rate, 2)
                   WHEN cl.currency = fx.primary_currency AND g.currency = fx.secondary_currency
                       THEN round(cl.amount / fx.rate, 2)
               END AS converted
    ) cv
    GROUP BY g.user_id, g.is_sales, g.currency
),
foreign_fifo AS (
    -- Reparto FIFO del saldo convertido entre las facturas de esa moneda
    SELECT o.id, fg.detail, fg.has_unconvertible, fg.rate,
           LEAST(
               o.residual,
               GREATEST(
                   COALESCE(fg.converted_amount, 0)
                   - (SUM(o.residual) OVER (
                          PARTITION BY o.user_id, o.is_sales, o.currency
                          ORDER BY o.due_date NULLS LAST, o.created_at, o.id
                      ) - o.residual),
                   0
               )
           ) AS covered
    FROM open_invoices o
    JOIN foreign_credit_groups fg
      ON fg.user_id = o.user_id
     AND fg.is_sales = o.is_sales
     AND fg.currency = o.currency
)
SELECT c.*,
       (c.patient_open_balance - c.patient_available_credit)::numeric AS patient_net_balance,
       (c.residual_amount - c.credit_covered_amount)::numeric         AS effective_residual,
       (CASE
           WHEN c.residual_amount <= 0.01 THEN 'paid'
           WHEN c.residual_amount - c.credit_covered_amount <= 0.01 THEN 'covered_by_credit'
           WHEN c.residual_amount - c.credit_covered_amount < ABS(c.total) THEN 'partially_paid'
           ELSE 'unpaid'
       END)::varchar                                                   AS effective_payment_state,
       (c.residual_amount - c.credit_covered_amount - COALESCE(ff.covered, 0) > 0.01
           AND NOT COALESCE(ff.has_unconvertible, false))              AS is_collectible,
       (ff.id IS NOT NULL)                                             AS has_foreign_credit,
       ff.detail::text                                                 AS foreign_credit_detail,
       ff.rate::numeric                                                AS foreign_credit_rate,
       COALESCE(ff.covered, 0)::numeric                                AS foreign_credit_covered,
       GREATEST(c.residual_amount - c.credit_covered_amount - COALESCE(ff.covered, 0), 0)::numeric
                                                                       AS collectible_residual
FROM calc c
LEFT JOIN foreign_fifo ff ON ff.id = c.id;

COMMENT ON VIEW public.v_alert_invoices IS
    '{"reference_table":"invoices","label":"Facturas con saldo real (incluye prepagos y notas de crédito sin asignar)"}';

COMMIT;

-- ---------------------------------------------------------------------
-- ROLLBACK: volver a ejecutar el script 124 (124_20261002_alert-source-view-
-- invoices.sql). Como éste, recrea la vista; antes hay que hacer
--   DROP VIEW IF EXISTS public.v_alert_invoices;
-- porque CREATE OR REPLACE no puede quitar las columnas nuevas.
-- =====================================================================
