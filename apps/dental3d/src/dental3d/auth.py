"""Verificación del token de sesión que emite n8n (HS256).

Mismo criterio que el backend nuevo de InvokeIA: solo HS256, vencimiento real (n8n no pone `exp`:
se vence a `iat + expiresIn`) y `userId` tiene que ser un uuid. El módulo no emite tokens.
"""

import re
import time
from dataclasses import dataclass
from typing import Annotated, Any
from uuid import UUID

import jwt
from fastapi import Depends, Header

from dental3d.errors import AuthError
from dental3d.settings import Settings, get_settings

_DURATION = re.compile(r"^\s*(\d+)\s*(ms|s|m|h|d|w|y)?\s*$", re.IGNORECASE)
_UNIT = {"ms": 0.001, "s": 1, "m": 60, "h": 3600, "d": 86400, "w": 604800, "y": 31557600}


@dataclass(frozen=True)
class User:
    id: str
    email: str | None


def parse_duration(value: object) -> int | None:
    if isinstance(value, bool):
        return None
    if isinstance(value, int | float):
        return int(value)
    if not isinstance(value, str) or not (m := _DURATION.match(value)):
        return None
    return int(int(m.group(1)) * _UNIT[(m.group(2) or "s").lower()])


def verify_token(token: str, settings: Settings, now: float | None = None) -> User:
    if settings.jwt_secret is None:
        raise AuthError("El servicio no tiene JWT_SECRET configurado", "auth.not_configured", 503)
    current = time.time() if now is None else now
    leeway = settings.jwt_leeway_seconds
    try:
        claims: dict[str, Any] = jwt.decode(
            token,
            settings.jwt_secret.get_secret_value(),
            algorithms=["HS256"],
            options={"require": ["iat"], "verify_exp": False, "verify_iat": False},
        )
    except jwt.InvalidTokenError as exc:
        raise AuthError("Token inválido", "auth.invalid_token") from exc
    iat = claims.get("iat")
    if not isinstance(iat, int | float) or iat > current + leeway:
        raise AuthError("Token inválido", "auth.invalid_token")
    if "exp" in claims:
        if not isinstance(claims["exp"], int | float):
            raise AuthError("Token inválido", "auth.invalid_token")
        expires_at = int(claims["exp"])
    else:
        expires_at = int(iat) + (parse_duration(claims.get("expiresIn")) or settings.jwt_legacy_max_age_hours * 3600)
    if current > expires_at + leeway and not settings.jwt_ignore_expiry:
        raise AuthError("La sesión venció", "auth.token_expired")
    try:
        user_id = str(UUID(str(claims.get("userId") or claims.get("sub"))))
    except ValueError as exc:
        raise AuthError("Token inválido", "auth.invalid_token") from exc
    email = claims.get("email")
    return User(id=user_id, email=email if isinstance(email, str) else None)


def current_user(
    authorization: Annotated[str | None, Header()] = None,
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> User:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise AuthError("Falta el token de sesión", "auth.missing_token")
    return verify_token(authorization[7:].strip(), settings)


CurrentUser = Annotated[User, Depends(current_user)]
