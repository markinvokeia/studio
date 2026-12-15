"""Qué adaptador atiende cada puerto.

Hoy se elige por configuración (`INTEGRATIONS_MODE`): `fake` usa las versiones en memoria (tests y local)
y `real` los adaptadores reales. En la fase 2 (multitenant) se elige por tenant (`tenant_integrations`),
con la credencial del tenant: por eso cada getter recibe `tenant_id`.

En tests: `with registry.use(Port.EVENTS, fake): ...` reemplaza un puerto solo dentro del bloque.
"""

from __future__ import annotations

from collections.abc import Iterator
from contextlib import contextmanager
from enum import StrEnum
from typing import Any, cast

from invokeia.core.ports import (
    CalendarProvider,
    EmailSender,
    EventPusher,
    FileStorage,
    MessagingChannel,
    PdfRenderer,
    TextGenerator,
    Transcriber,
)
from invokeia.core.ports.errors import NotConfiguredError
from invokeia.integrations import fake
from invokeia.settings import get_settings


class Port(StrEnum):
    EMAIL = "email"
    MESSAGING = "messaging"
    STORAGE = "storage"
    PDF = "pdf"
    CALENDAR = "calendar"
    LLM = "llm"
    TRANSCRIPTION = "transcription"
    EVENTS = "events"


_FAKES: dict[Port, type] = {
    Port.EMAIL: fake.FakeEmailSender,
    Port.MESSAGING: fake.FakeMessaging,
    Port.STORAGE: fake.FakeStorage,
    Port.PDF: fake.FakePdfRenderer,
    Port.CALENDAR: fake.FakeCalendar,
    Port.LLM: fake.FakeTextGenerator,
    Port.TRANSCRIPTION: fake.FakeTranscriber,
    Port.EVENTS: fake.FakeEventPusher,
}
_overrides: dict[Port, Any] = {}
_instances: dict[tuple[Port, str], Any] = {}


def _real(port: Port) -> Any:
    settings = get_settings()
    if port is Port.EVENTS:
        if not (settings.event_pusher_url and settings.event_pusher_api_key):
            raise NotConfiguredError(port, "faltan EVENT_PUSHER_URL y/o EVENT_PUSHER_API_KEY")
        from invokeia.integrations.event_pusher import EventPusherClient

        return EventPusherClient(
            settings.event_pusher_url,
            api_key=settings.event_pusher_api_key.get_secret_value(),
            client_id=settings.client_id,
        )
    # El resto llega con el primer módulo que lo use (correo en ola 7, WhatsApp en ola 10…).
    raise NotConfiguredError(port, "todavía no hay adaptador real")


def get(port: Port, tenant_id: int | None = None) -> Any:
    if port in _overrides:
        return _overrides[port]
    mode = get_settings().integrations_mode
    key = (port, mode)
    if key not in _instances:
        _instances[key] = _FAKES[port]() if mode == "fake" else _real(port)
    return _instances[key]


@contextmanager
def use(port: Port, adapter: Any) -> Iterator[Any]:
    previous = _overrides.get(port)
    _overrides[port] = adapter
    try:
        yield adapter
    finally:
        if previous is None:
            _overrides.pop(port, None)
        else:
            _overrides[port] = previous


def reset() -> None:
    """Olvida las instancias creadas (tests, o al cambiar la configuración)."""
    _instances.clear()
    _overrides.clear()


def email(tenant_id: int | None = None) -> EmailSender:
    return cast(EmailSender, get(Port.EMAIL, tenant_id))


def messaging(tenant_id: int | None = None) -> MessagingChannel:
    return cast(MessagingChannel, get(Port.MESSAGING, tenant_id))


def storage(tenant_id: int | None = None) -> FileStorage:
    return cast(FileStorage, get(Port.STORAGE, tenant_id))


def pdf(tenant_id: int | None = None) -> PdfRenderer:
    return cast(PdfRenderer, get(Port.PDF, tenant_id))


def calendar(tenant_id: int | None = None) -> CalendarProvider:
    return cast(CalendarProvider, get(Port.CALENDAR, tenant_id))


def llm(tenant_id: int | None = None) -> TextGenerator:
    return cast(TextGenerator, get(Port.LLM, tenant_id))


def transcription(tenant_id: int | None = None) -> Transcriber:
    return cast(Transcriber, get(Port.TRANSCRIPTION, tenant_id))


def events(tenant_id: int | None = None) -> EventPusher:
    return cast(EventPusher, get(Port.EVENTS, tenant_id))
