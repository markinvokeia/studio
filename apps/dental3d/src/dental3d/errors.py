"""Errores de la API con cuerpo application/problem+json (RFC 9457)."""

from fastapi import Request
from fastapi.responses import JSONResponse


class AppError(Exception):
    status = 400

    def __init__(self, detail: str, code: str = "bad_request", status: int | None = None) -> None:
        super().__init__(detail)
        self.detail, self.code = detail, code
        if status is not None:
            self.status = status


class AuthError(AppError):
    status = 401


class NotFound(AppError):
    status = 404

    def __init__(self, detail: str = "No existe", code: str = "not_found") -> None:
        super().__init__(detail, code)


async def app_error_handler(_: Request, exc: Exception) -> JSONResponse:
    assert isinstance(exc, AppError)
    return JSONResponse(
        {"type": "about:blank", "title": exc.code, "status": exc.status, "detail": exc.detail, "code": exc.code},
        status_code=exc.status,
        media_type="application/problem+json",
    )
