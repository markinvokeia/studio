"""Autenticación y autorización por endpoint (doc 03 §2 y §3).

Todo endpoint bajo `/v1` declara una de tres cosas, y la app no arranca si alguno no declaró nada:

    CanListUsers = Annotated[Principal, Depends(require(Perm.USERS_VIEW_LIST))]

    @router.get("/users", operation_id="users.list")
    async def list_users(user: CanListUsers): ...

    @router.get("/auth/me", operation_id="auth.me")
    async def me(user: CurrentUser): ...                      # solo sesión válida, sin permiso puntual

    @router.get("/public/clinic", operation_id="public.clinic")
    @public("Landing del portal del paciente, sin datos personales")
    async def public_clinic(): ...

Permisos efectivos: la unión de los permisos de los roles **activos** del usuario, y solo si el usuario
está activo. n8n (*User Data*, `/auth/me`) no mira ni `users.is_active` ni `user_roles.is_active`: es una
diferencia a propósito (con los datos de hoy da lo mismo: todos los roles asignados están activos).
El token revocado en `token_blacklist` (logout) tampoco vale, cosa que n8n no chequea (U11).

Los permisos se leen de la base con una caché corta (`AUTH_CACHE_SECONDS`): un permiso quitado deja de
valer en ese plazo. Cuando el login lo emita el backend (ola 1) el token traerá el bitset (`perms`, `pcv`)
y la versión de permisos del usuario (`pv`).
"""

from __future__ import annotations

import hashlib
import time
from collections import OrderedDict
from collections.abc import Awaitable, Callable, Iterable
from dataclasses import dataclass
from typing import Annotated, Any, Literal, TypeVar

from fastapi import Depends, FastAPI, Request
from fastapi.routing import APIRoute, RouteContext, iter_route_contexts
from sqlalchemy import text

from invokeia.core.context import current_context
from invokeia.core.db import get_engine
from invokeia.core.errors import AuthenticationError, PermissionDenied
from invokeia.core.logging import log
from invokeia.core.security.perms import Perm
from invokeia.core.security.tokens import TokenClaims, verify_token
from invokeia.settings import get_settings

GUARD_ATTR = "__invokeia_guard__"
PUBLIC_ATTR = "__invokeia_public__"
# Rutas fuera de la regla: sistema (/_health, /_docs, /_gateway) y el reenvío a n8n (n8n autentica).
EXEMPT_PREFIXES = ("/_", "/webhook/", "/docs", "/redoc", "/openapi.json")


@dataclass(frozen=True)
class Principal:
    user_id: str
    email: str | None
    session_id: str | None
    roles: tuple[str, ...]
    permissions: frozenset[str]

    def has(self, perm: Perm | str) -> bool:
        return str(perm) in self.permissions


@dataclass(frozen=True)
class _UserState:
    active: bool
    revoked: bool
    roles: tuple[str, ...]
    permissions: frozenset[str]


_STATE_SQL = text(
    """
    SELECT u.is_active IS NOT FALSE AS active,
           EXISTS (SELECT 1 FROM token_blacklist tb WHERE tb.token = :token) AS revoked,
           COALESCE(array_agg(DISTINCT r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles,
           COALESCE(array_agg(DISTINCT p.code) FILTER (WHERE p.code IS NOT NULL), '{}') AS codes
      FROM users u
      LEFT JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active IS NOT FALSE
      LEFT JOIN roles r ON r.id = ur.role_id
      LEFT JOIN role_permissions rp ON rp.role_id = ur.role_id
      LEFT JOIN permissions p ON p.id = rp.permission_id
     WHERE u.id = CAST(:user_id AS uuid)
     GROUP BY u.id
    """
)

_CACHE_MAX = 5000
_cache: OrderedDict[str, tuple[float, _UserState | None]] = OrderedDict()


def clear_auth_cache() -> None:
    _cache.clear()


async def load_user_state(user_id: str, token: str) -> _UserState | None:
    """Estado del usuario para este token. None = el usuario no existe."""
    async with get_engine().connect() as conn:
        row = (await conn.execute(_STATE_SQL, {"user_id": user_id, "token": token})).mappings().first()
    if row is None:
        return None
    return _UserState(
        active=bool(row["active"]),
        revoked=bool(row["revoked"]),
        roles=tuple(sorted(row["roles"])),
        permissions=frozenset(row["codes"]),
    )


async def _cached_state(user_id: str, token: str) -> _UserState | None:
    ttl = get_settings().auth_cache_seconds
    key = hashlib.sha256(token.encode()).hexdigest()
    now = time.monotonic()
    if ttl > 0 and (hit := _cache.get(key)) and hit[0] > now:
        _cache.move_to_end(key)
        return hit[1]
    state = await load_user_state(user_id, token)
    if ttl > 0:
        _cache[key] = (now + ttl, state)
        _cache.move_to_end(key)
        while len(_cache) > _CACHE_MAX:
            _cache.popitem(last=False)
    return state


def _bearer(request: Request) -> str:
    header = request.headers.get("authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise AuthenticationError("Falta el token de sesión", code="auth.missing_token")
    return token.strip()


async def authenticate(request: Request) -> Principal:
    """Dependencia: sesión válida. Completa el contexto del request (usuario, sesión, permisos)."""
    token = _bearer(request)
    claims: TokenClaims = verify_token(token)
    state = await _cached_state(claims.user_id, token)
    if state is None:
        raise AuthenticationError("Token inválido", code="auth.invalid_token")
    if state.revoked:
        raise AuthenticationError("La sesión fue cerrada", code="auth.token_revoked")
    if not state.active:
        raise AuthenticationError("El usuario está inactivo", code="auth.user_inactive")

    principal = Principal(
        user_id=claims.user_id,
        email=claims.email,
        session_id=claims.session_id,
        roles=state.roles,
        permissions=state.permissions,
    )
    if ctx := current_context():
        ctx.user_id = principal.user_id
        ctx.session_id = principal.session_id
        ctx.permissions = principal.permissions
    return principal


setattr(authenticate, GUARD_ATTR, ("authenticated", ()))

CurrentUser = Annotated[Principal, Depends(authenticate)]


def require(*perms: Perm, mode: Literal["all", "any"] = "all") -> Callable[..., Awaitable[Principal]]:
    """Dependencia: sesión válida y los permisos dados (todos, o al menos uno con `mode="any"`)."""
    if not perms:
        raise ValueError("require() necesita al menos un permiso; para solo sesión usar CurrentUser")
    for perm in perms:
        if not isinstance(perm, Perm):
            raise TypeError(f"require() recibe Perm, no {perm!r}")
    codes = tuple(str(p) for p in perms)

    async def dependency(user: CurrentUser) -> Principal:
        granted = [c for c in codes if c in user.permissions]
        ok = len(granted) == len(codes) if mode == "all" else bool(granted)
        if not ok:
            missing = [c for c in codes if c not in user.permissions]
            log.info("permission_denied", user_id=user.user_id, required=codes, mode=mode)
            raise PermissionDenied(
                "No tienes permiso para esta operación",
                details={"required": list(codes), "mode": mode, "missing": missing},
            )
        return user

    setattr(dependency, GUARD_ATTR, ("require", codes, mode))
    dependency.__name__ = f"require_{mode}_{'_'.join(codes)}"[:120]
    return dependency


F = TypeVar("F", bound=Callable[..., Any])


def public(reason: str) -> Callable[[F], F]:
    """Marca un endpoint como público, con el motivo (queda en el OpenAPI y en el control de rutas)."""
    if not reason.strip():
        raise ValueError("@public necesita un motivo")

    def mark(fn: F) -> F:
        setattr(fn, PUBLIC_ATTR, reason)
        return fn

    return mark


# ---------------------------------------------------------------- control de rutas y OpenAPI


def _guards(route: RouteContext) -> list[tuple[Any, ...]]:
    found: list[tuple[Any, ...]] = []
    stack = list(route.dependant.dependencies)
    while stack:
        dep = stack.pop()
        if dep.call is not None and (g := getattr(dep.call, GUARD_ATTR, None)):
            found.append(g)
        stack.extend(dep.dependencies)
    return found


def route_protection(route: RouteContext) -> tuple[str, Any] | None:
    """Qué declaró la ruta: ('public', motivo), ('require', [(códigos, modo)…]), ('authenticated', None).

    None = no declaró nada.
    """
    if (reason := getattr(route.endpoint, PUBLIC_ATTR, None)) is not None:
        return ("public", reason)
    guards = _guards(route)
    requires = [(g[1], g[2]) for g in guards if g[0] == "require"]
    if requires:
        return ("require", requires)
    if guards:
        return ("authenticated", None)
    return None


def _app_routes(app: FastAPI) -> Iterable[RouteContext]:
    """Rutas efectivas (con el prefijo y las dependencias de su router), como las ve el OpenAPI.

    FastAPI ≥ 0.168 no copia las rutas de los routers incluidos a `app.routes`: hay que recorrerlas así.
    """
    for route in iter_route_contexts(app.routes):
        path = route.path_format or ""
        if isinstance(route.original_route, APIRoute) and not path.startswith(EXEMPT_PREFIXES):
            yield route


def unprotected_routes(app: FastAPI) -> list[str]:
    return [
        f"{','.join(sorted(r.methods or ()))} {r.path_format}"
        for r in _app_routes(app)
        if route_protection(r) is None
    ]


def assert_routes_protected(app: FastAPI) -> None:
    """La app no arranca con un endpoint que no declaró permiso, sesión o `@public` (doc 03 §3)."""
    if missing := unprotected_routes(app):
        raise RuntimeError(
            "Endpoints sin protección declarada (require(...), CurrentUser o @public): " + "; ".join(missing)
        )


_PROBLEM = {"application/problem+json": {"schema": {"$ref": "#/components/schemas/Problem"}}}


def document_security(app: FastAPI, schema: dict[str, Any]) -> None:
    """Agrega al OpenAPI el esquema de seguridad, el permiso exigido y las respuestas 401/403 de cada ruta."""
    components = schema.setdefault("components", {}).setdefault("schemas", {})
    components.setdefault(
        "Problem",
        {
            "type": "object",
            "description": "Error RFC 9457 (application/problem+json)",
            "properties": {
                "type": {"type": "string"},
                "title": {"type": "string"},
                "status": {"type": "integer"},
                "detail": {"type": "string"},
                "code": {"type": "string"},
                "request_id": {"type": "string"},
                "message": {"type": "string"},
            },
            "required": ["type", "title", "status", "code"],
        },
    )
    paths = schema.get("paths", {})
    for route in _app_routes(app):
        protection = route_protection(route)
        if protection is None:
            continue
        for method in route.methods or ():
            op = paths.get(route.path_format or "", {}).get(method.lower())
            if op is None:
                continue
            kind, data = protection
            if kind == "public":
                op["security"] = []
                op["x-public-reason"] = data
                continue
            op["security"] = [{"bearerAuth": []}]
            responses = op.setdefault("responses", {})
            responses.setdefault("401", {"description": "Sin sesión válida", "content": _PROBLEM})
            if kind == "require":
                op["x-permissions"] = [{"codes": list(codes), "mode": mode} for codes, mode in data]
                responses.setdefault("403", {"description": "Sin el permiso exigido", "content": _PROBLEM})
