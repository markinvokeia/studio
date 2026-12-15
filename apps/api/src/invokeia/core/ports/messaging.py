"""Mensajería con pacientes (WhatsApp por YCloud, WhatsApp Cloud o Evolution; Telegram)."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Protocol, runtime_checkable

from invokeia.core.ports.results import SendResult


@dataclass(frozen=True, slots=True)
class TemplateRef:
    name: str
    language: str
    params: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class OutgoingMessage:
    to: str  # E.164 (+598…) o el id del chat según el canal
    text: str | None = None
    template: TemplateRef | None = None
    media_url: str | None = None
    media_type: str | None = None  # image | audio | document | video

    def __post_init__(self) -> None:
        if not (self.text or self.template or self.media_url):
            raise ValueError("Un mensaje necesita texto, plantilla o adjunto")


@runtime_checkable
class MessagingChannel(Protocol):
    provider: str

    async def send(self, message: OutgoingMessage) -> SendResult: ...

    def verify_webhook(self, headers: Mapping[str, str], raw_body: bytes) -> bool:
        """True si el webhook entrante lo firmó el proveedor (cada proveedor firma distinto)."""
        ...
