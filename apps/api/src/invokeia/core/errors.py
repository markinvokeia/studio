"""Errores de la aplicación y su respuesta HTTP: RFC 9457 (`application/problem+json`), decisión D10.

    {"type": ".../problems/appointment.overlap", "title": "Conflicto", "status": 409,
     "detail": "El horario se superpone con otra cita", "instance": "/v1/appointments",
     "code": "appointment.overlap", "request_id": "…", "errors": [...]?, "message": "…"}

`message` repite `detail`: es una extensión temporal para el `api.ts` actual del front, que lee `message`.
Se saca cuando `api.ts` lea `detail` (feature f0-feat0.8).
"""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from invokeia.core.context import current_request_id
from invokeia.core.execution import current_run
from invokeia.core.logging import log

PROBLEM_TYPE_BASE = "https://api.invokeia.com/problems/"
PROBLEM_JSON = "application/problem+json"


class AppError(Exception):
    status_code = 500
    code = "internal_error"
    title = "Error interno"
    default_headers: dict[str, str] = {}  # noqa: RUF012 — solo lectura; las subclases lo reemplazan

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        details: dict[str, Any] | None = None,
        errors: list[dict[str, Any]] | None = None,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if code:
            self.code = code
        self.details = details or {}
        self.errors = errors
        # Cabeceras de la respuesta (Allow, WWW-Authenticate, Retry-After…), además de las por defecto.
        self.headers = {**self.default_headers, **(headers or {})}


class ValidationError(AppError):
    status_code = 422
    code = "validation_error"
    title = "Datos inválidos"


class BusinessRuleError(AppError):
    status_code = 422
    code = "business_rule"
    title = "No se puede realizar la operación"


class AuthenticationError(AppError):
    status_code = 401
    code = "auth.unauthenticated"
    title = "No autenticado"
    default_headers = {"WWW-Authenticate": "Bearer"}  # noqa: RUF012 — RFC 6750


class PermissionDenied(AppError):
    status_code = 403
    code = "auth.forbidden"
    title = "Sin permiso"


class NotFound(AppError):
    status_code = 404
    code = "not_found"
    title = "No encontrado"


class Conflict(AppError):
    status_code = 409
    code = "conflict"
    title = "Conflicto"


class PayloadTooLarge(AppError):
    status_code = 413
    code = "payload_too_large"
    title = "Pedido demasiado grande"


class RateLimited(AppError):
    status_code = 429
    code = "rate_limited"
    title = "Demasiados pedidos"


class ExternalServiceError(AppError):
    status_code = 502
    code = "external_service_error"
    title = "Servicio externo no disponible"


def problem(
    status: int,
    title: str,
    detail: str,
    code: str,
    *,
    instance: str | None = None,
    errors: list[dict[str, Any]] | None = None,
    details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    body: dict[str, Any] = {
        "type": PROBLEM_TYPE_BASE + code,
        "title": title,
        "status": status,
        "detail": detail,
        "code": code,
        "request_id": current_request_id(),
        "message": detail,  # compatibilidad temporal con api.ts (ver docstring del módulo)
    }
    if instance:
        body["instance"] = instance
    if errors:
        body["errors"] = errors
    if details:
        body["details"] = details
    return body


def problem_response(exc: AppError, instance: str | None = None) -> JSONResponse:
    body = problem(
        exc.status_code,
        exc.title,
        exc.message,
        exc.code,
        instance=instance,
        errors=exc.errors,
        details=exc.details,
    )
    return JSONResponse(
        body, status_code=exc.status_code, media_type=PROBLEM_JSON, headers=exc.headers or None
    )


def _note_on_run(code: str, message: str) -> None:
    run = current_run()
    if run is not None and run.error_code is None:
        run.error_code, run.error_message = code, message[:2000]


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError) -> JSONResponse:
        if exc.status_code >= 500:
            log.error("app_error", code=exc.code, message=exc.message)
        _note_on_run(exc.code, exc.message)
        return problem_response(exc, request.url.path)

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError) -> JSONResponse:
        errors = [
            {"field": ".".join(str(p) for p in e.get("loc", ())[1:]) or None, "message": e.get("msg")}
            for e in exc.errors()
        ]
        _note_on_run("validation_error", "Datos inválidos")
        body = problem(
            422,
            "Datos inválidos",
            "Hay campos inválidos",
            "validation_error",
            instance=request.url.path,
            errors=errors,
        )
        return JSONResponse(body, status_code=422, media_type=PROBLEM_JSON)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = {404: "not_found", 405: "method_not_allowed"}.get(exc.status_code, f"http_{exc.status_code}")
        body = problem(exc.status_code, str(exc.detail), str(exc.detail), code, instance=request.url.path)
        # Las cabeceras de la excepción se conservan (por ejemplo Allow en un 405, RFC 9110).
        return JSONResponse(body, status_code=exc.status_code, media_type=PROBLEM_JSON, headers=exc.headers)

    @app.exception_handler(Exception)
    async def _unexpected(request: Request, exc: Exception) -> JSONResponse:
        log.exception("unexpected_error", error=str(exc))
        _note_on_run("internal_error", f"{type(exc).__name__}: {exc}")
        body = problem(
            500,
            "Error interno",
            "Se produjo un error inesperado",
            "internal_error",
            instance=request.url.path,
        )
        return JSONResponse(body, status_code=500, media_type=PROBLEM_JSON)
