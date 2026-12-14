"""Tests que necesitan una base real con el esquema de Alembic al día.

Usan TEST_DATABASE_URL si está; si no, DATABASE_URL (dev-migration, el clon de DEV). Está en el servidor
compartido: cada test marca sus filas (kind 'test.<uuid>…') y las borra al terminar. Nunca corren en DEV.
"""

import os
from collections.abc import AsyncIterator, Iterator
from uuid import uuid4

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from invokeia.core import db
from invokeia.settings import get_settings

pytestmark = pytest.mark.devdb

# DEV real (la de n8n): los tests nunca escriben ahí.
PROTECTED_DATABASES = {"n8n_project"}


@pytest.fixture(autouse=True)
def _database_url(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    if url := os.environ.get("TEST_DATABASE_URL"):
        monkeypatch.setenv("DATABASE_URL", url)
    get_settings.cache_clear()
    if get_settings().database_url is None:
        pytest.skip("Sin TEST_DATABASE_URL ni DATABASE_URL")
    url = get_settings().database_url
    assert url is not None
    if url.get_secret_value().rsplit("/", 1)[-1].split("?")[0] in PROTECTED_DATABASES:
        pytest.exit(
            "Los tests con base corren en dev-migration, nunca en DEV (n8n_project). Ver apps/api/README.md"
        )
    yield
    get_settings.cache_clear()


@pytest.fixture
def prefix() -> str:
    return f"test.{uuid4().hex[:12]}"


@pytest.fixture
async def session(prefix: str) -> AsyncIterator[AsyncSession]:
    async with db.get_sessionmaker()() as s:
        yield s
    async with db.get_sessionmaker()() as s, s.begin():
        await s.execute(text("DELETE FROM public.outbox WHERE kind LIKE :p"), {"p": f"{prefix}%"})
    await db.dispose_engine()
