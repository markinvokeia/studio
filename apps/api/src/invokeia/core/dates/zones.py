"""Zona horaria de la clínica y de cada sede (clinic.timezone, sedes.timezone; revisión 0005).

Se lee de la base y se guarda unos minutos en memoria: cambia muy de vez en cuando y se necesita en casi
todos los requests que calculan «hoy» o rangos. Al editar la clínica o una sede, `invalidate()`.
"""

from __future__ import annotations

import time
from zoneinfo import ZoneInfo

import structlog
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from invokeia.core.dates import is_valid_zone, zone

log = structlog.get_logger(__name__)

TTL_SECONDS = 300.0
_cache: dict[tuple[int, int | None], tuple[float, str]] = {}

# Mientras haya un cliente por base, `clinic` tiene una sola fila (la activa de menor id).
# Con multitenant (fase 2) el filtro pasa a ser tenant_id.
_SQL_CLINIC = text("SELECT timezone FROM public.clinic ORDER BY is_active DESC NULLS LAST, id LIMIT 1")
_SQL_SEDE = text(
    "SELECT COALESCE(s.timezone, c.timezone) FROM public.sedes s "
    "JOIN public.clinic c ON c.id = s.clinic_id WHERE s.id = :sede_id"
)


async def clinic_zone(session: AsyncSession, *, tenant_id: int, sede_id: int | None = None) -> ZoneInfo:
    """Zona de la sede (si tiene una) o de la clínica. Sin dato válido, la por defecto de settings."""
    key = (tenant_id, sede_id)
    hit = _cache.get(key)
    now = time.monotonic()
    if hit and hit[0] > now:
        return zone(hit[1])

    name: str | None
    if sede_id is not None:
        name = (await session.execute(_SQL_SEDE, {"sede_id": sede_id})).scalar_one_or_none()
        if name is None:
            return await clinic_zone(session, tenant_id=tenant_id)
    else:
        name = (await session.execute(_SQL_CLINIC)).scalar_one_or_none()

    if name and not is_valid_zone(name):
        log.warning("dates.invalid_zone", tenant_id=tenant_id, sede_id=sede_id, timezone=name)
        name = None
    resolved = zone(name)
    _cache[key] = (now + TTL_SECONDS, resolved.key)
    return resolved


def invalidate(tenant_id: int | None = None) -> None:
    """Olvida las zonas guardadas (de un tenant o de todos)."""
    for key in [k for k in _cache if tenant_id is None or k[0] == tenant_id]:
        del _cache[key]
