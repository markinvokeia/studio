"""Resultado común de los envíos."""

from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class SendResult:
    provider: str
    message_id: str | None = None
