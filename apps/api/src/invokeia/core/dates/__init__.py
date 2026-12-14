"""Fechas con zona (doc 12, decisión D8).

Reglas:
- Todo instante es un `datetime` con zona. Un `datetime` sin zona es un error (Ruff DTZ lo frena en el
  código; `ensure_aware` lo frena en los datos que llegan).
- El servidor, la base y el worker trabajan en UTC. La zona es un dato de la clínica o de la sede
  (`clinic.timezone`, `sedes.timezone`), que viaja en el contexto del request.
- «Hoy», «esta semana» y «este mes» se calculan en la zona de la clínica, nunca con `date.today()` ni con
  `current_date` de la base (en UTC, entre las 21:00 y las 24:00 de Montevideo ya es mañana). Los rangos se
  devuelven en UTC y semiabiertos `[inicio, fin)`, listos para filtrar columnas `timestamptz`.
- La API entrega instantes en ISO 8601 con offset y fechas civiles como `YYYY-MM-DD`.

Las columnas `timestamp without time zone` que n8n todavía escribe se leen y escriben con
`legacy_columns` hasta el corte.
"""

from __future__ import annotations

from datetime import UTC, date, datetime, time, timedelta, tzinfo
from functools import lru_cache
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from invokeia.core.context import RequestContext, current_context
from invokeia.settings import get_settings

__all__ = [
    "UTC",
    "NaiveDatetimeError",
    "context_zone",
    "date_to_api",
    "day_range",
    "ensure_aware",
    "is_valid_zone",
    "local_now",
    "month_range",
    "now_utc",
    "parse_api_date",
    "parse_api_datetime",
    "to_api",
    "today",
    "week_range",
    "zone",
]


class NaiveDatetimeError(ValueError):
    """Llegó un `datetime` sin zona donde se espera un instante."""


@lru_cache(maxsize=64)
def _zone(name: str) -> ZoneInfo:
    return ZoneInfo(name)


def is_valid_zone(name: str | None) -> bool:
    if not name or ("/" not in name and name != "UTC"):
        return False
    try:
        _zone(name)
    except (ZoneInfoNotFoundError, ValueError):
        return False
    return True


def zone(name: str | None = None) -> ZoneInfo:
    """La zona IANA `name`, o la por defecto de settings si viene vacía o inválida."""
    if name and is_valid_zone(name):
        return _zone(name)
    return _zone(get_settings().default_timezone)


def context_zone(ctx: RequestContext | None = None) -> ZoneInfo:
    """La zona del request (clínica o sede); sin contexto, la por defecto."""
    ctx = ctx or current_context()
    return zone(ctx.timezone if ctx else None)


def _tz(where: tzinfo | RequestContext | None) -> tzinfo:
    if isinstance(where, tzinfo):
        return where
    return context_zone(where)


def now_utc() -> datetime:
    return datetime.now(UTC)


def local_now(where: tzinfo | RequestContext | None = None) -> datetime:
    return now_utc().astimezone(_tz(where))


def today(where: tzinfo | RequestContext | None = None) -> date:
    """La fecha de hoy en la zona de la clínica (o la zona dada)."""
    return local_now(where).date()


def ensure_aware(dt: datetime, *, assume: tzinfo | None = None) -> datetime:
    """Devuelve `dt` con zona. Si no la tiene, la toma de `assume`; sin `assume`, es un error."""
    if dt.tzinfo is not None and dt.utcoffset() is not None:
        return dt
    if assume is None:
        raise NaiveDatetimeError(f"Fecha sin zona horaria: {dt.isoformat()}")
    return dt.replace(tzinfo=assume)


def _start_of(d: date, tz: tzinfo) -> datetime:
    """Primer instante del día civil `d` en `tz`, en UTC.

    Si en esa zona la medianoche no existe (adelantan la hora a las 00:00), `fold=0` la interpreta con el
    offset de antes del salto, que cae justo en la 01:00 nueva: el primer instante real del día.
    """
    return datetime.combine(d, time(0), tzinfo=tz).astimezone(UTC)


def day_range(
    d: date | None = None, where: tzinfo | RequestContext | None = None
) -> tuple[datetime, datetime]:
    """`[inicio, fin)` del día civil `d` (hoy si es None) en la zona, en UTC. Un día puede durar 23 o 25 h."""
    tz = _tz(where)
    d = d or today(tz)
    return _start_of(d, tz), _start_of(d + timedelta(days=1), tz)


def week_range(
    d: date | None = None, where: tzinfo | RequestContext | None = None, *, week_start: int = 0
) -> tuple[datetime, datetime]:
    """`[inicio, fin)` de la semana que contiene `d`, en UTC. `week_start`: 0 = lunes (ISO) … 6 = domingo."""
    tz = _tz(where)
    d = d or today(tz)
    first = d - timedelta(days=(d.weekday() - week_start) % 7)
    return _start_of(first, tz), _start_of(first + timedelta(days=7), tz)


def month_range(
    d: date | None = None, where: tzinfo | RequestContext | None = None
) -> tuple[datetime, datetime]:
    """`[inicio, fin)` del mes que contiene `d`, en UTC."""
    tz = _tz(where)
    d = d or today(tz)
    first = d.replace(day=1)
    nxt = (
        first.replace(year=first.year + 1, month=1)
        if first.month == 12
        else first.replace(month=first.month + 1)
    )
    return _start_of(first, tz), _start_of(nxt, tz)


def to_api(dt: datetime | None, where: tzinfo | RequestContext | None = None) -> str | None:
    """Instante para la API: ISO 8601 con el offset de la zona de la clínica (`2026-12-14T09:00:00-03:00`)."""
    if dt is None:
        return None
    return ensure_aware(dt).astimezone(_tz(where)).isoformat()


def date_to_api(d: date | None) -> str | None:
    """Fecha civil para la API: `YYYY-MM-DD`."""
    if d is None:
        return None
    if isinstance(d, datetime):
        raise TypeError("date_to_api recibe una fecha civil (date), no un instante (datetime)")
    return d.isoformat()


def parse_api_datetime(value: str, *, assume: tzinfo | RequestContext | None = None) -> datetime:
    """Instante que llega de la API. Acepta `Z` y offsets. Sin zona solo si se indica `assume` (las páginas
    viejas mandan hora local sin zona: el adaptador lo declara explícitamente)."""
    s = value.strip()
    if s.endswith(("Z", "z")):
        s = s[:-1] + "+00:00"
    dt = datetime.fromisoformat(s)
    if dt.tzinfo is None:
        if assume is None:
            raise NaiveDatetimeError(f"Fecha sin zona horaria: {value!r}")
        return dt.replace(tzinfo=_tz(assume))
    return dt


def parse_api_date(value: str) -> date:
    """Fecha civil `YYYY-MM-DD`. Rechaza instantes (con hora) para no perder el día por la zona."""
    s = value.strip()
    if len(s) != 10:
        raise ValueError(f"Fecha civil inválida (se espera YYYY-MM-DD): {value!r}")
    return date.fromisoformat(s)
