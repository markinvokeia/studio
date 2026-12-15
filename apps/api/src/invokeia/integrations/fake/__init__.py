"""Versiones falsas de los puertos: guardan lo que se les pide para que los tests lo revisen. Son las que
usa el entorno local mientras no haya adaptador real (INTEGRATIONS_MODE=fake)."""

from invokeia.integrations.fake.adapters import (
    FakeCalendar,
    FakeEmailSender,
    FakeEventPusher,
    FakeMessaging,
    FakePdfRenderer,
    FakeStorage,
    FakeTextGenerator,
    FakeTranscriber,
)

__all__ = [
    "FakeCalendar",
    "FakeEmailSender",
    "FakeEventPusher",
    "FakeMessaging",
    "FakePdfRenderer",
    "FakeStorage",
    "FakeTextGenerator",
    "FakeTranscriber",
]
