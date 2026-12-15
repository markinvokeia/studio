"""Calendario externo (hoy Google Calendar: push, pull y backfill de citas)."""

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol, runtime_checkable


@dataclass(frozen=True, slots=True)
class CalendarEvent:
    calendar_id: str
    summary: str
    start: datetime  # con zona (doc 12)
    end: datetime
    description: str | None = None
    event_id: str | None = None  # None al crear
    attendees: tuple[str, ...] = ()

    def __post_init__(self) -> None:
        if self.start.tzinfo is None or self.end.tzinfo is None:
            raise ValueError("Los eventos de calendario van con zona horaria")
        if self.end <= self.start:
            raise ValueError("El fin del evento tiene que ser después del inicio")


@runtime_checkable
class CalendarProvider(Protocol):
    provider: str

    async def upsert_event(self, event: CalendarEvent) -> str:
        """Crea o actualiza; devuelve el id del evento en el proveedor."""
        ...

    async def delete_event(self, calendar_id: str, event_id: str) -> None: ...

    async def list_changes(self, calendar_id: str, sync_token: str | None) -> tuple[list[CalendarEvent], str]:
        """Cambios desde `sync_token` (None = todo) y el token para la próxima vez."""
        ...
