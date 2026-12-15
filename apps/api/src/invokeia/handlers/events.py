"""Despacho de los eventos en vivo anotados con `core.events.publish`."""

from invokeia.core import outbox
from invokeia.core.events import KIND
from invokeia.core.ports.errors import IntegrationError
from invokeia.core.ports.events import LiveEvent
from invokeia.integrations import registry


@outbox.handler(KIND)
async def push(msg: outbox.OutboxMessage) -> None:
    p = msg.payload
    event = LiveEvent(
        event_type=str(p["event_type"]),
        user_ids=tuple(p.get("user_ids") or ()),
        channels=tuple(p.get("channels") or ()),
        payload=dict(p.get("payload") or {}),
    )
    try:
        await registry.events(msg.tenant_id).push(event)
    except IntegrationError as exc:
        if not exc.retryable:
            raise outbox.PermanentError(str(exc)) from exc
        raise
