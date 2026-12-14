"""Contexto del request (o del job): quién, de qué tenant, desde dónde y con qué id de correlación.

Lo arma el middleware al entrar el request; la autenticación completa `user_id` y `session_id`. Todo el
código lo lee con `current_context()`: repositorios (filtro por tenant), auditoría (`SET LOCAL`), logs y
registro de ejecución.
"""

from __future__ import annotations

from contextvars import ContextVar
from dataclasses import dataclass, field
from uuid import uuid4


@dataclass
class RequestContext:
    request_id: str
    tenant_id: int
    user_id: str | None = None  # uuid del usuario autenticado
    session_id: str | None = None  # uuid de la sesión de login (claim sid)
    ip: str | None = None
    # Zona IANA de la clínica o sede del request (core.dates.zones la resuelve); None = la de settings.
    timezone: str | None = None
    permissions: frozenset[str] = field(default_factory=frozenset)


_ctx: ContextVar[RequestContext | None] = ContextVar("request_context", default=None)


def new_request_id() -> str:
    return str(uuid4())


def set_context(ctx: RequestContext) -> object:
    return _ctx.set(ctx)


def reset_context(token: object) -> None:
    _ctx.reset(token)  # type: ignore[arg-type]


def current_context() -> RequestContext | None:
    return _ctx.get()


def current_request_id() -> str:
    ctx = _ctx.get()
    return ctx.request_id if ctx else "-"
