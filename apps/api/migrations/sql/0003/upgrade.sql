-- 0003: registro de ejecución paso a paso (el equivalente a la vista de ejecuciones de n8n).
-- Una fila en exec_runs por request, job o cron; una fila en exec_steps por paso (= nodo de n8n reemplazado).
-- Se escriben con una conexión aparte, después de la transacción del negocio: sobreviven al rollback.
CREATE TABLE public.exec_runs (
    id              uuid        PRIMARY KEY,           -- = request_id (cabecera X-Request-Id)
    tenant_id       bigint,
    kind            text        NOT NULL,              -- http | proxy | job | cron
    entry           text        NOT NULL,              -- 'POST /v1/appointments', 'outbox.process'…
    flow            text,                              -- workflow de n8n que reemplaza
    user_id         uuid,
    status          text        NOT NULL,              -- ok | error
    http_status     integer,
    started_at      timestamptz NOT NULL,
    finished_at     timestamptz NOT NULL,
    duration_ms     integer     NOT NULL,
    input           jsonb,                             -- redactado
    output          jsonb,                             -- redactado y truncado
    error_code      text,
    error_message   text,
    error_step      text,
    parent_run_id   uuid,                              -- p. ej. el request que encoló un job
    CONSTRAINT exec_runs_status_check CHECK (status IN ('ok', 'error'))
);
CREATE INDEX exec_runs_started_idx ON public.exec_runs (started_at DESC);
CREATE INDEX exec_runs_errors_idx ON public.exec_runs (started_at DESC) WHERE status = 'error';
CREATE INDEX exec_runs_flow_idx ON public.exec_runs (flow, started_at DESC);

CREATE TABLE public.exec_steps (
    run_id          uuid        NOT NULL REFERENCES public.exec_runs (id) ON DELETE CASCADE,
    seq             integer     NOT NULL,
    name            text        NOT NULL,              -- nombre exacto del nodo de n8n
    status          text        NOT NULL,              -- ok | error
    started_at      timestamptz NOT NULL,
    duration_ms     integer     NOT NULL,
    detail          jsonb,                             -- rama tomada, filas, ids afectados (redactado)
    error_type      text,
    error_message   text,
    stack           text,
    PRIMARY KEY (run_id, seq),
    CONSTRAINT exec_steps_status_check CHECK (status IN ('ok', 'error'))
);

COMMENT ON TABLE public.exec_runs IS 'Registro de ejecución: una fila por request, job o cron del backend.';
COMMENT ON TABLE public.exec_steps IS 'Registro de ejecución: un paso (nodo de n8n reemplazado) de un exec_run.';
