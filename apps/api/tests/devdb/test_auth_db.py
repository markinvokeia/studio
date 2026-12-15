"""Estado de sesión contra la base real (dev-migration): usuario inexistente y token revocado (logout).

El token revocado se inserta en `token_blacklist` con un valor de prueba y se borra al terminar.
"""

from uuid import uuid4

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from invokeia.core.security.auth import load_user_state

pytestmark = pytest.mark.devdb


async def test_usuario_inexistente(session: AsyncSession) -> None:
    assert await load_user_state(str(uuid4()), "token-que-no-existe") is None


async def test_token_en_la_lista_negra_queda_revocado(session: AsyncSession, prefix: str) -> None:
    token = f"{prefix}.token-revocado"
    try:
        async with session.begin():
            user_id = await session.scalar(text("SELECT id::text FROM users WHERE is_active LIMIT 1"))
            assert user_id
            await session.execute(
                text(
                    "INSERT INTO token_blacklist (token, user_id, blacklisted_at, expires_at) "
                    "VALUES (:t, CAST(:u AS uuid), now(), now() + interval '1 hour')"
                ),
                {"t": token, "u": user_id},
            )
        revoked = await load_user_state(user_id, token)
        assert revoked is not None and revoked.revoked
        other = await load_user_state(user_id, f"{prefix}.otro-token")
        assert other is not None and not other.revoked
        assert other.permissions == revoked.permissions
    finally:
        async with session.begin():
            await session.execute(
                text("DELETE FROM token_blacklist WHERE token LIKE :p"), {"p": f"{prefix}%"}
            )
