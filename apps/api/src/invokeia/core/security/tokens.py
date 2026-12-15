"""Verificación del JWT de acceso (doc 03 §2).

Mientras n8n atienda rutas, el token lo emite n8n (*User Login Workflow*) con HS256 y el secreto de la
credencial «JWT Auth account»; el backend lo verifica con el mismo secreto (`JWT_SECRET`). Diferencias
a propósito respecto de n8n, por seguridad:

- Solo HS256 (nada de `alg: none` ni otros algoritmos).
- **Vencimiento real.** Los tokens de n8n traen `iat` y `expiresIn: "24h"` pero no `exp`, y n8n no los
  vence nunca (U4). Acá: si hay `exp`, manda `exp`; si no, vence a `iat + expiresIn` (o
  `JWT_LEGACY_MAX_AGE_HOURS` si `expiresIn` falta o no se entiende).
- `userId` (o `sub`) tiene que ser un uuid.
"""

from __future__ import annotations

import re
import time
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import jwt

from invokeia.core.errors import AuthenticationError
from invokeia.settings import get_settings

ALGORITHMS = ["HS256"]
_DURATION = re.compile(r"^\s*(\d+)\s*(ms|s|m|h|d|w|y)?\s*$", re.IGNORECASE)
_UNIT_SECONDS = {"ms": 0.001, "s": 1, "m": 60, "h": 3600, "d": 86400, "w": 604800, "y": 31557600}


@dataclass(frozen=True)
class TokenClaims:
    user_id: str
    email: str | None
    session_id: str | None  # claim sid (tokens del backend nuevo)
    issued_at: int
    expires_at: int
    raw: dict[str, Any]


def parse_duration(value: object) -> int | None:
    """Segundos de un `expiresIn` como los de `jsonwebtoken` ("24h", "7d", "3600"); None si no se entiende."""
    if isinstance(value, bool):
        return None
    if isinstance(value, int | float):
        return int(value)
    if not isinstance(value, str) or not (m := _DURATION.match(value)):
        return None
    return int(int(m.group(1)) * _UNIT_SECONDS[(m.group(2) or "s").lower()])


def _secret() -> str:
    secret = get_settings().jwt_secret
    if secret is None:
        raise AuthenticationError("El backend no tiene JWT_SECRET configurado", code="auth.not_configured")
    return secret.get_secret_value()


def verify_token(token: str, *, now: float | None = None) -> TokenClaims:
    settings = get_settings()
    leeway = settings.jwt_leeway_seconds
    current = time.time() if now is None else now
    try:
        claims: dict[str, Any] = jwt.decode(
            token,
            _secret(),
            algorithms=ALGORITHMS,
            options={"require": ["iat"], "verify_exp": False, "verify_iat": False},
        )
    except jwt.InvalidTokenError as exc:
        raise AuthenticationError("Token inválido", code="auth.invalid_token") from exc

    iat = claims.get("iat")
    if not isinstance(iat, int | float) or iat > current + leeway:
        raise AuthenticationError("Token inválido", code="auth.invalid_token")
    if "exp" in claims:
        if not isinstance(claims["exp"], int | float):
            raise AuthenticationError("Token inválido", code="auth.invalid_token")
        expires_at = int(claims["exp"])
    else:
        age = parse_duration(claims.get("expiresIn")) or settings.jwt_legacy_max_age_hours * 3600
        expires_at = int(iat) + age
    if current > expires_at + leeway:
        raise AuthenticationError("La sesión venció", code="auth.token_expired")

    user_id = claims.get("userId") or claims.get("sub")
    try:
        user_id = str(UUID(str(user_id)))
    except ValueError as exc:
        raise AuthenticationError("Token inválido", code="auth.invalid_token") from exc

    email = claims.get("email")
    sid = claims.get("sid")
    return TokenClaims(
        user_id=user_id,
        email=email if isinstance(email, str) else None,
        session_id=sid if isinstance(sid, str) else None,
        issued_at=int(iat),
        expires_at=expires_at,
        raw=claims,
    )
