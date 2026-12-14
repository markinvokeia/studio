"""Middleware del gateway: request_id, vuelta atrás a n8n por configuración y log de cada request.

Cada respuesta lleva:
- `X-Request-Id`: para buscar el request en los logs (y, más adelante, en el registro de ejecución).
- `X-Served-By`: `api` si lo atendió Python, `n8n` si se reenvió. Es lo que se mira en la pestaña Red
  del navegador para comprobar que una ruta quedó desacoplada de n8n.
"""

import time
from collections.abc import Awaitable, Callable

import structlog
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse, Response

from invokeia.core.context import new_request_id, request_id_var
from invokeia.core.errors import AppError, error_body
from invokeia.core.logging import log
from invokeia.gateway.proxy import proxy_to_n8n
from invokeia.settings import get_settings

WEBHOOK_PREFIX = "/webhook/"


def route_key(method: str, path: str) -> str:
    """('POST', '/webhook/api/auth/login') → 'POST /api/auth/login'."""
    sub = path[len(WEBHOOK_PREFIX) - 1 :] if path.startswith(WEBHOOK_PREFIX) else path
    return f"{method.upper()} {sub}"


class GatewayMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self, request: Request, call_next: Callable[[Request], Awaitable[Response]]
    ) -> Response:
        rid = new_request_id()
        token = request_id_var.set(rid)
        structlog.contextvars.bind_contextvars(request_id=rid)
        start = time.perf_counter()
        request.state.served_by = "api"
        key = route_key(request.method, request.url.path)
        try:
            if request.url.path.startswith(WEBHOOK_PREFIX) and key in get_settings().gateway_force_n8n:
                try:
                    response = await proxy_to_n8n(request, request.url.path[len(WEBHOOK_PREFIX) :])
                except AppError as exc:  # el handler de errores no corre para lo que pasa en el middleware
                    response = JSONResponse(error_body(exc.message, exc.code), status_code=exc.status_code)
                request.state.served_by = "n8n (forzado)"
            else:
                response = await call_next(request)
            served_by = getattr(request.state, "served_by", "api")
            response.headers["X-Request-Id"] = rid
            response.headers["X-Served-By"] = served_by
            log.info(
                "request",
                method=request.method,
                path=request.url.path,
                route=key,
                status=response.status_code,
                served_by=served_by,
                duration_ms=round((time.perf_counter() - start) * 1000, 1),
            )
            return response
        finally:
            structlog.contextvars.unbind_contextvars("request_id")
            request_id_var.reset(token)
