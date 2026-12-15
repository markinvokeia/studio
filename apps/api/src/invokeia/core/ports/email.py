"""Correo saliente (hoy Gmail; SMTP o un servicio transaccional más adelante)."""

from dataclasses import dataclass, field
from typing import Protocol, runtime_checkable

from invokeia.core.ports.results import SendResult


@dataclass(frozen=True, slots=True)
class EmailAttachment:
    filename: str
    content: bytes
    content_type: str = "application/octet-stream"


@dataclass(frozen=True, slots=True)
class EmailMessage:
    to: tuple[str, ...]
    subject: str
    html: str
    text: str | None = None
    cc: tuple[str, ...] = ()
    bcc: tuple[str, ...] = ()
    reply_to: str | None = None
    attachments: tuple[EmailAttachment, ...] = ()
    # Para rastrear el envío (plantilla, entidad): van al registro, no al destinatario.
    tags: dict[str, str] = field(default_factory=dict)


@runtime_checkable
class EmailSender(Protocol):
    provider: str

    async def send(self, message: EmailMessage) -> SendResult: ...
