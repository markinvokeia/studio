"""Eventos en vivo al front: se anotan en el outbox dentro de la transacción del caso de uso y el worker
los manda al Event Pusher después del commit (docs/backend-migration/06 §2).

    async with UnitOfWork(session, ctx) as uow:
        ...
        await events.publish(uow, "calendar_changed", channels=["calendar"], payload={"id": appt_id})
"""

from __future__ import annotations

from collections.abc import Iterable
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from invokeia.core.db import UnitOfWork

KIND = "events.push"


async def publish(
    uow: UnitOfWork,
    event_type: str,
    *,
    user_ids: Iterable[str] = (),
    channels: Iterable[str] = (),
    payload: dict[str, Any] | None = None,
    idempotency_key: str | None = None,
) -> int | None:
    return await uow.outbox(
        KIND,
        {
            "event_type": event_type,
            "user_ids": [str(u) for u in user_ids],
            "channels": list(channels),
            "payload": payload or {},
        },
        idempotency_key=idempotency_key,
    )
