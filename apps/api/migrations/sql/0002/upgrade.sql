-- 0002: outbox. Efectos externos (correos, WhatsApp, eventos SSE, llamadas a Google…) que se guardan en la
-- misma transacción que el cambio de negocio y que el worker despacha después, con reintentos.
-- Si la transacción hace rollback, la fila no existe y el efecto nunca sale.
CREATE TABLE public.outbox (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tenant_id        bigint,                       -- FK a tenants cuando exista la tabla (multitenant)
    kind             text        NOT NULL,         -- handler que lo procesa: 'email.send', 'event.push'…
    payload          jsonb       NOT NULL DEFAULT '{}'::jsonb,
    idempotency_key  text,                         -- mismo valor = mismo efecto: no se encola dos veces
    status           text        NOT NULL DEFAULT 'pending',
    attempts         integer     NOT NULL DEFAULT 0,
    available_at     timestamptz NOT NULL DEFAULT now(),   -- no antes de esta hora (reintentos con espera)
    locked_until     timestamptz,                  -- préstamo del worker que lo tomó; vencido = se puede retomar
    last_error       text,
    request_id       text,                         -- request o job que lo generó (traza)
    created_by       uuid,
    created_at       timestamptz NOT NULL DEFAULT now(),
    updated_at       timestamptz NOT NULL DEFAULT now(),
    done_at          timestamptz,
    CONSTRAINT outbox_status_check CHECK (status IN ('pending', 'processing', 'done', 'dead')),
    CONSTRAINT outbox_idempotency_key_unique UNIQUE (idempotency_key)
);

-- Lo que el worker busca: pendientes ya disponibles y tomados con el préstamo vencido.
CREATE INDEX outbox_due_idx ON public.outbox (available_at) WHERE status = 'pending';
CREATE INDEX outbox_lease_idx ON public.outbox (locked_until) WHERE status = 'processing';

COMMENT ON TABLE public.outbox IS
    'Efectos externos pendientes: se escriben en la transacción del negocio y los despacha el worker (Taskiq).';
