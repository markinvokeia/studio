"""Zona de la clínica y de las sedes (revisión 0005) leída de la base. Solo lectura."""

from zoneinfo import ZoneInfo

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from invokeia.core.dates import zones


@pytest.fixture(autouse=True)
def _fresh_cache() -> None:
    zones.invalidate()


async def test_columnas_de_zona_existen(session: AsyncSession) -> None:
    rows = (
        await session.execute(
            text(
                "SELECT table_name, is_nullable, column_default FROM information_schema.columns "
                "WHERE table_schema = 'public' AND column_name = 'timezone' "
                "AND table_name IN ('clinic', 'sedes')"
            )
        )
    ).all()
    found = {r[0]: (r[1], r[2]) for r in rows}
    assert found["clinic"][0] == "NO" and "America/Montevideo" in found["clinic"][1]
    assert found["sedes"] == ("YES", None)


async def test_zona_de_la_clinica_y_sede_que_hereda(session: AsyncSession) -> None:
    expected = (
        await session.execute(text("SELECT timezone FROM public.clinic ORDER BY id LIMIT 1"))
    ).scalar_one()
    assert await zones.clinic_zone(session, tenant_id=1) == ZoneInfo(expected)
    sede = (
        await session.execute(text("SELECT id FROM public.sedes WHERE timezone IS NULL ORDER BY id LIMIT 1"))
    ).scalar_one_or_none()
    if sede is None:
        pytest.skip("No hay sedes sin zona propia")
    assert await zones.clinic_zone(session, tenant_id=1, sede_id=sede) == ZoneInfo(expected)
    # Sede inexistente: la de la clínica.
    assert await zones.clinic_zone(session, tenant_id=1, sede_id=-1) == ZoneInfo(expected)


async def test_la_zona_se_guarda_en_cache(session: AsyncSession) -> None:
    first = await zones.clinic_zone(session, tenant_id=1)
    assert (1, None) in zones._cache
    assert await zones.clinic_zone(session, tenant_id=1) == first
    zones.invalidate(1)
    assert (1, None) not in zones._cache
