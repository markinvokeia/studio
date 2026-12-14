"""Columnas `timestamp without time zone` que n8n todavía escribe (doc 12, §3). Se borra en el corte.

Hoy una columna sin zona guarda la hora en una de estas convenciones:

- `local`: hora de la clínica (la escribe la app o n8n con `AT TIME ZONE 'America/Montevideo'`).
- `utc`: hora UTC (la llena `now()` / `DEFAULT now()`, porque la sesión de la base está en UTC).
- `mixed`: las dos, según quién escribió. Es un error de datos de hoy; mientras tanto se lee con la
  convención de `assume` (la del escritor principal) y se corrige en el corte.
- `civil`: una fecha civil guardada como timestamp a las 00:00 (debería ser `date`).

El backend aplica el modelo **en el borde**: al leer convierte a `datetime` con zona; al escribir devuelve
el valor a la convención de la columna, para que n8n y Python sigan leyendo lo mismo.

Cada módulo clasifica las columnas de sus tablas antes de migrarse (`pnpm migration:dates` arma la
propuesta en docs/backend-migration/inventario/columnas-fecha.md); una columna sin clasificar no se puede
leer ni escribir desde Python: `UnclassifiedColumnError`.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, date, datetime, time, tzinfo
from enum import StrEnum

from invokeia.core.dates import ensure_aware


class Storage(StrEnum):
    LOCAL = "local"
    UTC = "utc"
    MIXED = "mixed"
    CIVIL = "civil"


class UnclassifiedColumnError(LookupError):
    """La columna no está en el registro: clasificarla antes de usarla desde Python."""


@dataclass(frozen=True, slots=True)
class LegacyColumn:
    table: str
    column: str
    storage: Storage
    # Para `mixed`: con qué convención se lee hoy (la del escritor principal).
    assume: Storage | None = None
    # Quién la escribe y por qué se clasificó así (ficha del workflow, default, trigger, muestra).
    note: str = ""

    def __post_init__(self) -> None:
        if self.storage is Storage.MIXED and self.assume not in (Storage.LOCAL, Storage.UTC):
            raise ValueError(f"{self.table}.{self.column}: una columna mixed necesita assume=local|utc")

    @property
    def convention(self) -> Storage:
        return self.assume if self.storage is Storage.MIXED and self.assume else self.storage


REGISTRY: dict[tuple[str, str], LegacyColumn] = {}


def register(*columns: LegacyColumn) -> None:
    for c in columns:
        key = (c.table, c.column)
        if key in REGISTRY and REGISTRY[key] != c:
            raise ValueError(f"{c.table}.{c.column} ya está registrada con otra clasificación")
        REGISTRY[key] = c


def lookup(table: str, column: str) -> LegacyColumn:
    try:
        return REGISTRY[(table, column)]
    except KeyError:
        raise UnclassifiedColumnError(
            f"{table}.{column} no está clasificada en core/dates/legacy_columns.py (ver doc 12 §3)"
        ) from None


def read(table: str, column: str, value: datetime | None, tz: tzinfo) -> datetime | None:
    """Valor leído de la columna → `datetime` con zona."""
    if value is None:
        return None
    if value.tzinfo is not None:  # la columna ya es timestamptz
        return value
    conv = lookup(table, column).convention
    if conv is Storage.UTC:
        return value.replace(tzinfo=UTC)
    # local y civil: la hora (o la medianoche) es de la clínica.
    return value.replace(tzinfo=tz)


def read_civil(table: str, column: str, value: datetime | date | None) -> date | None:
    """Columna `civil` (fecha guardada como timestamp a las 00:00) → `date`."""
    if value is None:
        return None
    if lookup(table, column).storage is not Storage.CIVIL:
        raise ValueError(f"{table}.{column} no es una fecha civil")
    return value.date() if isinstance(value, datetime) else value


def write(table: str, column: str, value: datetime | date | None, tz: tzinfo) -> datetime | None:
    """`datetime` con zona (o `date` si es civil) → valor sin zona en la convención de la columna."""
    if value is None:
        return None
    col = lookup(table, column)
    if col.storage is Storage.CIVIL:
        d = value.astimezone(tz).date() if isinstance(value, datetime) else value
        return datetime.combine(d, time(0))  # la columna guarda la fecha sin zona, a propósito
    if not isinstance(value, datetime):
        raise TypeError(f"{table}.{column} guarda un instante: se espera datetime, no date")
    target = UTC if col.convention is Storage.UTC else tz
    return ensure_aware(value).astimezone(target).replace(tzinfo=None)
