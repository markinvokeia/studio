"""Implementaciones en memoria de cada puerto."""

from __future__ import annotations

import hashlib
import hmac
from collections.abc import Mapping
from dataclasses import dataclass, field, replace
from itertools import count

from invokeia.core.ports.calendar import CalendarEvent
from invokeia.core.ports.email import EmailMessage
from invokeia.core.ports.events import LiveEvent
from invokeia.core.ports.llm import ChatMessage, Completion
from invokeia.core.ports.messaging import OutgoingMessage
from invokeia.core.ports.results import SendResult
from invokeia.core.ports.storage import StoredFile

_ids = count(1)


def _next_id(prefix: str) -> str:
    return f"{prefix}-{next(_ids)}"


@dataclass
class FakeEmailSender:
    provider: str = "fake"
    sent: list[EmailMessage] = field(default_factory=list)

    async def send(self, message: EmailMessage) -> SendResult:
        self.sent.append(message)
        return SendResult(self.provider, _next_id("email"))


@dataclass
class FakeMessaging:
    """Firma los webhooks con HMAC-SHA256 del cuerpo y `secret` (cabecera x-fake-signature)."""

    provider: str = "fake"
    secret: str = "fake-secret"  # noqa: S105 — solo para tests
    sent: list[OutgoingMessage] = field(default_factory=list)

    async def send(self, message: OutgoingMessage) -> SendResult:
        self.sent.append(message)
        return SendResult(self.provider, _next_id("msg"))

    def sign(self, raw_body: bytes) -> str:
        return hmac.new(self.secret.encode(), raw_body, hashlib.sha256).hexdigest()

    def verify_webhook(self, headers: Mapping[str, str], raw_body: bytes) -> bool:
        given = {k.lower(): v for k, v in headers.items()}.get("x-fake-signature", "")
        return hmac.compare_digest(given, self.sign(raw_body))


@dataclass
class FakeStorage:
    provider: str = "fake"
    files: dict[str, tuple[StoredFile, bytes]] = field(default_factory=dict)

    async def put(
        self, name: str, content: bytes, content_type: str, *, folder: str | None = None
    ) -> StoredFile:
        stored = StoredFile(_next_id("file"), name, len(content), content_type, url=None)
        self.files[stored.id] = (stored, content)
        return stored

    async def get(self, file_id: str) -> bytes:
        return self.files[file_id][1]

    async def delete(self, file_id: str) -> None:
        self.files.pop(file_id, None)


@dataclass
class FakePdfRenderer:
    provider: str = "fake"
    rendered: list[str] = field(default_factory=list)

    async def render_html(self, html: str, *, landscape: bool = False) -> bytes:
        self.rendered.append(html)
        return b"%PDF-1.7\n% fake\n"


@dataclass
class FakeCalendar:
    provider: str = "fake"
    events: dict[str, CalendarEvent] = field(default_factory=dict)

    async def upsert_event(self, event: CalendarEvent) -> str:
        event_id = event.event_id or _next_id("evt")
        self.events[event_id] = replace(event, event_id=event_id)
        return event_id

    async def delete_event(self, calendar_id: str, event_id: str) -> None:
        self.events.pop(event_id, None)

    async def list_changes(self, calendar_id: str, sync_token: str | None) -> tuple[list[CalendarEvent], str]:
        return [e for e in self.events.values() if e.calendar_id == calendar_id], _next_id("sync")


@dataclass
class FakeTextGenerator:
    """Responde en orden las respuestas cargadas en `replies` (o un eco si no quedan)."""

    provider: str = "fake"
    replies: list[str] = field(default_factory=list)
    calls: list[tuple[str, list[ChatMessage]]] = field(default_factory=list)

    async def complete(
        self, profile: str, messages: list[ChatMessage], *, max_tokens: int | None = None
    ) -> Completion:
        self.calls.append((profile, messages))
        text = (
            self.replies.pop(0) if self.replies else f"[{profile}] {messages[-1].content if messages else ''}"
        )
        return Completion(text=text, model="fake", input_tokens=sum(len(m.content) for m in messages))


@dataclass
class FakeTranscriber:
    provider: str = "fake"
    text: str = "transcripción de prueba"

    async def transcribe(self, audio: bytes, content_type: str, *, language: str | None = None) -> str:
        return self.text


@dataclass
class FakeEventPusher:
    provider: str = "fake"
    pushed: list[LiveEvent] = field(default_factory=list)

    async def push(self, event: LiveEvent) -> None:
        self.pushed.append(event)
