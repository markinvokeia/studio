"""Puertos de integración: lo que el negocio necesita de afuera, sin saber quién lo provee.

Los casos de uso piden un puerto al registro (`invokeia.integrations.registry`) y no conocen al proveedor:
cambiar Gmail por SES, YCloud por WhatsApp Cloud o un modelo de IA por otro no toca el negocio
(docs/backend-migration/02 §2 y 06 §4). Cada puerto tiene una versión falsa en `integrations/fake` para
los tests y el entorno local.
"""

from invokeia.core.ports.calendar import CalendarEvent, CalendarProvider
from invokeia.core.ports.email import EmailAttachment, EmailMessage, EmailSender
from invokeia.core.ports.errors import IntegrationError, NotConfiguredError
from invokeia.core.ports.events import EventPusher, LiveEvent
from invokeia.core.ports.llm import ChatMessage, Completion, TextGenerator, Transcriber
from invokeia.core.ports.messaging import MessagingChannel, OutgoingMessage, TemplateRef
from invokeia.core.ports.pdf import PdfRenderer
from invokeia.core.ports.results import SendResult
from invokeia.core.ports.storage import FileStorage, StoredFile

__all__ = [
    "CalendarEvent",
    "CalendarProvider",
    "ChatMessage",
    "Completion",
    "EmailAttachment",
    "EmailMessage",
    "EmailSender",
    "EventPusher",
    "FileStorage",
    "IntegrationError",
    "LiveEvent",
    "MessagingChannel",
    "NotConfiguredError",
    "OutgoingMessage",
    "PdfRenderer",
    "SendResult",
    "StoredFile",
    "TemplateRef",
    "TextGenerator",
    "Transcriber",
]
