"""Eventos en vivo: se anotan en el outbox dentro de la transacción y salen después del commit."""

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from invokeia.core import events, outbox
from invokeia.core.context import RequestContext
from invokeia.core.db import UnitOfWork
from invokeia.core.ports import LiveEvent
from invokeia.integrations import fake, registry

pytestmark = pytest.mark.devdb


async def test_publish_va_por_el_outbox_y_llega_al_pusher(
    session: AsyncSession, prefix: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def no_kick(*ids: int | None) -> None:
        return None

    monkeypatch.setattr(outbox, "kick", no_kick)
    pusher = fake.FakeEventPusher()
    mid: int | None = None
    try:
        # Rollback: el evento no existe.
        with pytest.raises(RuntimeError):
            async with UnitOfWork(session, RequestContext(request_id=prefix, tenant_id=1)) as uow:
                await events.publish(uow, "calendar_changed", idempotency_key=f"{prefix}.rollback")
                raise RuntimeError("falla de negocio")
        async with session.begin():
            gone = await session.scalar(
                text("SELECT count(*) FROM public.outbox WHERE idempotency_key = :k"),
                {"k": f"{prefix}.rollback"},
            )
        assert gone == 0

        async with UnitOfWork(session, RequestContext(request_id=prefix, tenant_id=1)) as uow:
            mid = await events.publish(
                uow,
                "calendar_changed",
                channels=["calendar"],
                payload={"id": 9},
                idempotency_key=f"{prefix}.ok",
            )
        assert mid is not None
        with registry.use(registry.Port.EVENTS, pusher):
            assert await outbox.process(session, mid) == "done"
        assert pusher.pushed == [LiveEvent("calendar_changed", channels=("calendar",), payload={"id": 9})]
    finally:
        async with session.begin():
            await session.execute(
                text("DELETE FROM public.outbox WHERE idempotency_key LIKE :p"), {"p": f"{prefix}.%"}
            )
