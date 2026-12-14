"""Errores de la aplicación y su respuesta HTTP.

La forma es compatible con `src/services/api.ts` del front, que lee `message` y, si no está, `error`.
Se agregan `code` (estable, para traducir y filtrar) y `request_id` (para llegar a la ejecución).
"""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from invokeia.core.context import current_request_id
from invokeia.core.logging import log


class AppError(Exception):
    status_code = 500
    code = "internal_error"

    def __init__(
        self,
        message: str,
        *,
        code: str | None = None,
        details: dict[str, Any] | None = None,
        body: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        if code:
            self.code = code
        self.details = details or {}
        # Cuerpo exacto a devolver cuando el flujo de n8n respondía otra forma (compatibilidad).
        self.body = body


class ValidationError(AppError):
    status_code = 400
    code = "validation_error"


class AuthenticationError(AppError):
    status_code = 401
    code = "auth.unauthenticated"


class PermissionDenied(AppError):
    status_code = 403
    code = "auth.forbidden"


class NotFound(AppError):
    status_code = 404
    code = "not_found"


class Conflict(AppError):
    status_code = 409
    code = "conflict"


class ExternalServiceError(AppError):
    status_code = 502
    code = "external_service_error"


def error_body(message: str, code: str, details: dict[str, Any] | None = None) -> dict[str, Any]:
    body: dict[str, Any] = {
        "message": message,
        "error": message,
        "code": code,
        "request_id": current_request_id(),
    }
    if details:
        body["details"] = details
    return body


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        if exc.status_code >= 500:
            log.error("app_error", code=exc.code, message=exc.message)
        return JSONResponse(
            exc.body or error_body(exc.message, exc.code, exc.details), status_code=exc.status_code
        )

    @app.exception_handler(RequestValidationError)
    async def _validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        # El front trata los 400 como errores de validación; Pydantic devuelve 422 por defecto.
        return JSONResponse(
            error_body("Validation error", "validation_error", {"errors": exc.errors()}), status_code=400
        )

    @app.exception_handler(Exception)
    async def _unexpected(_: Request, exc: Exception) -> JSONResponse:
        log.exception("unexpected_error", error=str(exc))
        return JSONResponse(error_body("Internal server error", "internal_error"), status_code=500)
