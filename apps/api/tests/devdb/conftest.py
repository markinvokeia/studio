"""Tests que necesitan una base real con el esquema de Alembic al día.

Usan TEST_DATABASE_URL si está; si no, la base de DEV (DATABASE_URL). La base de DEV es compartida: cada
test marca sus filas (kind 'test.<uuid>…') y las borra al terminar.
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


@pytest.fixture(autouse=True)
def _database_url(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    if url := os.environ.get("TEST_DATABASE_URL"):
        monkeypatch.setenv("DATABASE_URL", url)
    get_settings.cache_clear()
    if get_settings().database_url is None:
        pytest.skip("Sin TEST_DATABASE_URL ni DATABASE_URL")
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
