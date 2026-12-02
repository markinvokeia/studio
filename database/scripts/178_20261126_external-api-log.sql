-- =====================================================================
-- API externa: registro de todas las peticiones (external_api_log)
-- Run on: la base de Brackets Up
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- =====================================================================
--
-- Una fila por petición a un flujo *_external de n8n (aceptada o rechazada):
-- parámetros de entrada, código de respuesta, si hubo error y cuál, y la
-- respuesta recortada a 4000 caracteres (response_truncated = true si se cortó).
-- La escribe cada flujo después de responder.
--
-- Despliegue: correr antes de activar el flujo «Laborarte - Brackets Up
-- External Integration». Si la tabla no existe el flujo responde igual,
-- pero no registra.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.external_api_log (
    id                  bigserial PRIMARY KEY,
    created_at          timestamptz NOT NULL DEFAULT now(),
    execution_id        text,                       -- id de la ejecución en n8n
    endpoint            text        NOT NULL,       -- path del webhook
    client              text,                       -- dueño de la key (NULL si la key no era válida)
    ip                  text,
    user_agent          text,
    request_params      jsonb,                      -- parámetros de entrada
    status_code         integer     NOT NULL,
    is_error            boolean     NOT NULL DEFAULT false,
    error_code          text,
    error_message       text,                       -- detalle interno, no se le devuelve al cliente
    response_body       text,                       -- respuesta, recortada
    response_chars      integer,                    -- largo original de la respuesta
    response_truncated  boolean     NOT NULL DEFAULT false,
    response_items      integer,                    -- cantidad de registros devueltos
    duration_ms         integer
);

CREATE INDEX IF NOT EXISTS external_api_log_created_at_idx
    ON public.external_api_log (created_at DESC);
CREATE INDEX IF NOT EXISTS external_api_log_endpoint_created_idx
    ON public.external_api_log (endpoint, created_at DESC);

COMMENT ON TABLE public.external_api_log IS 'Una fila por petición a los flujos *_external de n8n. response_body puede tener datos de pacientes.';

-- Consultas útiles (no se ejecutan):
--   SELECT created_at, client, endpoint, status_code, error_code, duration_ms, ip, request_params
--     FROM external_api_log ORDER BY created_at DESC LIMIT 50;
--   SELECT * FROM external_api_log WHERE is_error AND created_at > now() - interval '7 days' ORDER BY created_at DESC;
--   -- retención
--   DELETE FROM external_api_log WHERE created_at < now() - interval '180 days';
