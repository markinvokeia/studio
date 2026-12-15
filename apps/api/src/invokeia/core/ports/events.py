"""Eventos en vivo al front (Event Pusher → SSE). Se mandan siempre por el outbox, después del commit:
el front nunca recibe «cita creada» de una cita que hizo rollback (docs/backend-migration/06 §2)."""

from dataclasses import dataclass, field
from typing import Any, Protocol, runtime_checkable


@dataclass(frozen=True, slots=True)
class LiveEvent:
    event_type: str
    user_ids: tuple[str, ...] = ()
    channels: tuple[str, ...] = ()
    payload: dict[str, Any] = field(default_factory=dict)


@runtime_checkable
class EventPusher(Protocol):
    provider: str

    async def push(self, event: LiveEvent) -> None: ...
