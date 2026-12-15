"""Paridad de la seguridad base (f0-feat0.10) con datos reales.

1. Un token **recién emitido por n8n DEV** (login del usuario E2E) lo acepta el verificador del backend
   con el `JWT_SECRET` configurado: n8n y el backend comparten el secreto.
2. Los permisos y roles que calcula el backend sobre `dev-migration` son **los mismos** que devuelve n8n en
   `/auth/me` (workflow *User Data*) sobre DEV: mismo juego de datos, mismo resultado.

Solo lee (el login de n8n actualiza `last_login_timestamp` en DEV, como el caso `login-ok`).
"""

from __future__ import annotations

import asyncio
from typing import Any

import httpx
import pytest

from invokeia.core import db
from invokeia.core.security.auth import load_user_state
from invokeia.core.security.tokens import verify_token
from invokeia.settings import get_settings
from tests.parity.harness import e2e_credentials, n8n_url

pytestmark = pytest.mark.parity


def _n8n_login_and_me() -> tuple[str, dict[str, Any]]:
    user, pwd = e2e_credentials()
    with httpx.Client(timeout=60) as client:
        login = client.post(f"{n8n_url()}/webhook/api/auth/login", json={"email": user, "password": pwd})
        login.raise_for_status()
        token = str(login.json()["token"])
        me = client.get(f"{n8n_url()}/webhook/auth/me", headers={"Authorization": f"Bearer {token}"})
        me.raise_for_status()
    body = me.json()
    return token, body[0] if isinstance(body, list) else body


def test_backend_acepta_el_token_de_n8n_y_calcula_los_mismos_permisos() -> None:
    get_settings.cache_clear()
    settings = get_settings()
    if settings.jwt_secret is None or settings.database_url is None:
        pytest.skip("Falta JWT_SECRET o DATABASE_URL en apps/api/.env")
    assert not settings.database_url.get_secret_value().split("?")[0].endswith("/n8n_project")

    token, me = _n8n_login_and_me()
    claims = verify_token(token)
    assert claims.user_id == me["id"]

    n8n_roles = sorted(r["role_name"] for r in me.get("roles_and_permissions") or [])
    n8n_codes = {
        p["code"] for r in me.get("roles_and_permissions") or [] for p in r["permissions"] if p.get("code")
    }

    async def backend_state() -> Any:
        try:
            return await load_user_state(claims.user_id, token)
        finally:
            await db.dispose_engine()

    state = asyncio.run(backend_state())
    assert state is not None and state.active and not state.revoked
    assert sorted(state.roles) == n8n_roles
    assert state.permissions == n8n_codes, (
        f"solo backend: {sorted(state.permissions - n8n_codes)[:10]} · "
        f"solo n8n: {sorted(n8n_codes - state.permissions)[:10]}"
    )
    print(f"\nUsuario E2E: {len(n8n_roles)} roles, {len(n8n_codes)} permisos, iguales en los dos lados.")
