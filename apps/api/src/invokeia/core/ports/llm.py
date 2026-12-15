"""Modelos de lenguaje y transcripción. El código pide un *perfil por tarea* (D9: `whatsapp_agent`,
`clinical_text`…) y el perfil decide proveedor y modelo (docs/backend-migration/07)."""

from dataclasses import dataclass
from typing import Literal, Protocol, runtime_checkable


@dataclass(frozen=True, slots=True)
class ChatMessage:
    role: Literal["system", "user", "assistant"]
    content: str


@dataclass(frozen=True, slots=True)
class Completion:
    text: str
    model: str
    input_tokens: int = 0
    output_tokens: int = 0


@runtime_checkable
class TextGenerator(Protocol):
    provider: str

    async def complete(
        self, profile: str, messages: list[ChatMessage], *, max_tokens: int | None = None
    ) -> Completion: ...


@runtime_checkable
class Transcriber(Protocol):
    provider: str

    async def transcribe(self, audio: bytes, content_type: str, *, language: str | None = None) -> str: ...
