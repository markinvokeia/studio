"""Outbox: el efecto existe solo si la transacción se confirma, y el worker lo despacha con reintentos."""

from collections.abc import Iterator

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from invokeia.core import outbox
from invokeia.settings import get_settings

pytestmark = pytest.mark.devdb


async def _row(session: AsyncSession, message_id: int) -> dict[str, object]:
    async with session.begin():
        r = await session.execute(text("SELECT * FROM public.outbox WHERE id=:id"), {"id": message_id})
        return dict(r.mappings().one())


async def _make_available(session: AsyncSession, message_id: int) -> None:
    async with session.begin():
        await session.execute(
            text("UPDATE public.outbox SET available_at = now() WHERE id=:id"), {"id": message_id}
        )


@pytest.fixture
def calls() -> Iterator[list[outbox.OutboxMessage]]:
    seen: list[outbox.OutboxMessage] = []
    yield seen


def _register(kind: str, fn: outbox.Handler) -> None:
    outbox.HANDLERS[kind] = fn


async def test_rollback_no_deja_efecto(session: AsyncSession, prefix: str) -> None:
    class Boom(Exception):
        pass

    with pytest.raises(Boom):
        async with session.begin():
            await outbox.add(session, f"{prefix}.x", {"a": 1})
            raise Boom
    async with session.begin():
        n = await session.scalar(
            text("SELECT count(*) FROM public.outbox WHERE kind = :k"), {"k": f"{prefix}.x"}
        )
    assert n == 0


async def test_commit_guarda_y_la_clave_de_idempotencia_no_duplica(
    session: AsyncSession, prefix: str
) -> None:
    async with session.begin():
        first = await outbox.add(session, f"{prefix}.x", {"a": 1}, idempotency_key=f"{prefix}:k")
        again = await outbox.add(session, f"{prefix}.x", {"a": 2}, idempotency_key=f"{prefix}:k")
    assert first is not None
    assert again is None
    row = await _row(session, first)
    assert row["status"] == "pending"
    assert row["payload"] == {"a": 1}


async def test_add_fuera_de_transaccion_es_error(session: AsyncSession, prefix: str) -> None:
    with pytest.raises(RuntimeError):
        await outbox.add(session, f"{prefix}.x", {})


async def test_procesa_una_vez_y_queda_hecho(
    session: AsyncSession, prefix: str, calls: list[outbox.OutboxMessage]
) -> None:
    async def ok(msg: outbox.OutboxMessage) -> None:
        calls.append(msg)

    _register(f"{prefix}.ok", ok)
    async with session.begin():
        mid = await outbox.add(session, f"{prefix}.ok", {"to": "x"})
    assert mid is not None
    assert await outbox.process(session, mid) == "done"
    assert await outbox.process(session, mid) == "skipped"  # ya hecho: no se repite
    assert [c.payload for c in calls] == [{"to": "x"}]
    row = await _row(session, mid)
    assert row["status"] == "done"
    assert row["done_at"] is not None


async def test_falla_se_reintenta_con_espera_y_muere_al_agotar_intentos(
    session: AsyncSession, prefix: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("OUTBOX_MAX_ATTEMPTS", "2")
    get_settings.cache_clear()

    async def boom(_: outbox.OutboxMessage) -> None:
        raise ConnectionError("proveedor caído")

    _register(f"{prefix}.boom", boom)
    async with session.begin():
        mid = await outbox.add(session, f"{prefix}.boom", {})
    assert mid is not None

    assert await outbox.process(session, mid) == "retry"
    row = await _row(session, mid)
    assert row["status"] == "pending"
    assert row["attempts"] == 1
    assert "proveedor caído" in str(row["last_error"])
    assert await outbox.process(session, mid) == "skipped"  # todavía en espera

    await _make_available(session, mid)
    assert await outbox.process(session, mid) == "dead"
    assert (await _row(session, mid))["status"] == "dead"


async def test_error_permanente_y_tipo_sin_handler_mueren_sin_reintentar(
    session: AsyncSession, prefix: str
) -> None:
    async def invalid(_: outbox.OutboxMessage) -> None:
        raise outbox.PermanentError("destinatario inexistente")

    _register(f"{prefix}.invalid", invalid)
    async with session.begin():
        a = await outbox.add(session, f"{prefix}.invalid", {})
        b = await outbox.add(session, f"{prefix}.unknown", {})
    assert a is not None and b is not None
    assert await outbox.process(session, a) == "dead"
    assert await outbox.process(session, b) == "dead"
    assert "No hay handler" in str((await _row(session, b))["last_error"])


async def test_mensaje_de_un_worker_caido_se_retoma_al_vencer_el_prestamo(
    session: AsyncSession, prefix: str
) -> None:
    _register(f"{prefix}.ok", lambda _msg: _noop())
    async with session.begin():
        mid = await outbox.add(session, f"{prefix}.ok", {})
        await session.execute(
            text(
                "UPDATE public.outbox SET status='processing', attempts=1, "
                "locked_until = now() - interval '1 second' WHERE id=:id"
            ),
            {"id": mid},
        )
    assert mid in await outbox.due_ids(session, limit=10_000)
    assert await outbox.process(session, mid) == "done"


async def _noop() -> None:
    return None


def test_espera_creciente_con_tope() -> None:
    assert [outbox.backoff(n).total_seconds() for n in (1, 2, 3, 4)] == [30, 60, 120, 240]
    assert outbox.backoff(50).total_seconds() == 3600
