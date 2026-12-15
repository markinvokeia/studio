"""Event Pusher (SSE al front): el mismo servicio y contrato que el subflujo «Events» de n8n.

POST {EVENT_PUSHER_URL}/events/push · X-Api-Key · {client_id, event_type, user_ids, channels, payload}
"""

from __future__ import annotations

from dataclasses import asdict

from invokeia.core.ports.events import LiveEvent
from invokeia.integrations.http import HttpIntegration


class EventPusherClient(HttpIntegration):
    provider = "event_pusher"

    def __init__(self, base_url: str, *, api_key: str, client_id: str, **kwargs: object) -> None:
        super().__init__(base_url, **kwargs)  # type: ignore[arg-type]
        self._api_key = api_key
        self._client_id = client_id

    async def push(self, event: LiveEvent) -> None:
        body = asdict(event)
        body["user_ids"] = list(event.user_ids)
        body["channels"] = list(event.channels)
        await self.request(
            "POST",
            "/events/push",
            op="push",
            json={"client_id": self._client_id, **body},
            headers={"X-Api-Key": self._api_key},
        )
