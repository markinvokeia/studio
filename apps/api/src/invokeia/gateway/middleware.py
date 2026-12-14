"""Middleware de entrada: contexto del request, registro de ejecución y límite de tamaño.

Cada respuesta lleva:
- `X-Request-Id`: para buscar el request en los logs y en exec_runs.
- `X-Served-By`: `api` si lo atendió Python, `n8n` si se reenvió. Es lo que se mira en la pestaña Red del
  navegador para comprobar que una ruta quedó desacoplada de n8n.

Se registra en exec_runs todo lo que entra por /webhook (reenvíos a n8n, kind=proxy) y por /v1 (kind=http),
y se guarda en segundo plano para no demorar la respuesta.
"""

import asyncio
import time
from collections.abc import Awaitable, Callable

import structlog
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse, Response

from invokeia.core.context import RequestContext, new_request_id, reset_context, set_context
from invokeia.core.errors import PROBLEM_JSON, AppError, PayloadTooLarge, problem
from invokeia.core.execution import Run, end_run, persist, start_run
from invokeia.core.logging import log
from invokeia.settings import get_settings

WEBHOOK_PREFIX = "/webhook/"
API_PREFIX = "/v1/"

CallNext = Callable[[Request], Awaitable[Response]]
_background: set[asyncio.Task[None]] = set()


def route_key(method: str, path: str) -> str:
    """('POST', '/webhook/api/auth/login') → 'POST /api/auth/login'."""
    sub = path[len(WEBHOOK_PREFIX) - 1 :] if path.startswith(WEBHOOK_PREFIX) else path
    return f"{method.upper()} {sub}"


def _error_response(exc: AppError, path: str) -> JSONResponse:
    body = problem(exc.status_code, exc.title, exc.message, exc.code, instance=path)
    return JSONResponse(body, status_code=exc.status_code, media_type=PROBLEM_JSON)


async def _handle(request: Request, call_next: CallNext, path: str) -> Response:
    settings = get_settings()
    length = request.headers.get("content-length")
    if length and length.isdigit() and int(length) > settings.max_body_mb * 1024 * 1024:
        return _error_response(
            PayloadTooLarge(f"El pedido supera el máximo de {settings.max_body_mb} MB"), path
        )
    return await call_next(request)


class GatewayMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: CallNext) -> Response:
        settings = get_settings()
        path = request.url.path
        rid = new_request_id()
        ctx = RequestContext(
            request_id=rid,
            tenant_id=settings.default_tenant_id,
            ip=request.client.host if request.client else None,
        )
        ctx_token = set_context(ctx)
        structlog.contextvars.bind_contextvars(request_id=rid)
        tracked = path.startswith((WEBHOOK_PREFIX, API_PREFIX))
        run = Run(id=rid, kind="http", entry=f"{request.method} {path}", tenant_id=ctx.tenant_id)
        run_token = start_run(run) if tracked else None
        start = time.perf_counter()
        request.state.served_by = "api"
        key = route_key(request.method, path)
        try:
            response = await _handle(request, call_next, path)
            served_by = getattr(request.state, "served_by", "api")
            response.headers["X-Request-Id"] = rid
            response.headers["X-Served-By"] = served_by
            log.info(
                "request",
                method=request.method,
                path=path,
                route=key,
                status=response.status_code,
                served_by=served_by,
                duration_ms=round((time.perf_counter() - start) * 1000, 1),
            )
            if tracked and settings.exec_log_enabled:
                run.kind = "http" if served_by == "api" else "proxy"
                run.http_status = response.status_code
                run.user_id = ctx.user_id
                run.input = {"query": dict(request.query_params)} if request.query_params else None
                task = asyncio.create_task(persist(run))
                _background.add(task)
                task.add_done_callback(_background.discard)
            return response
        finally:
            if run_token is not None:
                end_run(run_token)
            structlog.contextvars.unbind_contextvars("request_id")
            reset_context(ctx_token)
