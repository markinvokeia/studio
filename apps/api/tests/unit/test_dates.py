"""Modelo de fechas (doc 12): «hoy» y rangos en la zona de la clínica, ISO con offset, columnas heredadas."""

import importlib.util
import sys
from collections.abc import Iterator
from datetime import UTC, date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

import pytest

from invokeia.core import dates
from invokeia.core.context import RequestContext, reset_context, set_context
from invokeia.core.dates import legacy_columns as lc

MVD = ZoneInfo("America/Montevideo")
MAD = ZoneInfo("Europe/Madrid")


NOW = datetime(2026, 12, 15, 1, 30, tzinfo=UTC)


@pytest.fixture
def frozen(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(dates, "now_utc", lambda: NOW)


@pytest.mark.usefixtures("frozen")
def test_hoy_es_el_de_la_clinica_no_el_del_servidor() -> None:
    # 01:30 UTC del 15 = 22:30 del 14 en Montevideo: en la clínica todavía es 14.
    assert dates.today(MVD) == date(2026, 12, 14)
    assert dates.today(ZoneInfo("UTC")) == date(2026, 12, 15)
    assert dates.local_now(MVD).hour == 22


@pytest.mark.usefixtures("frozen")
def test_la_zona_sale_del_contexto() -> None:
    token = set_context(RequestContext(request_id="r", tenant_id=1, timezone="Europe/Madrid"))
    try:
        assert dates.context_zone() == MAD
        assert dates.today() == date(2026, 12, 15)  # 02:30 en Madrid
    finally:
        reset_context(token)
    assert dates.context_zone() == MVD  # sin contexto: la por defecto de settings


def test_zona_invalida_cae_en_la_por_defecto() -> None:
    assert not dates.is_valid_zone("Montevideo")
    assert not dates.is_valid_zone("")
    assert not dates.is_valid_zone("America/NoExiste")
    assert dates.is_valid_zone("UTC")
    assert dates.zone("America/NoExiste") == MVD


def test_rango_del_dia_en_utc_semiabierto() -> None:
    start, end = dates.day_range(date(2026, 12, 14), MVD)
    assert start == datetime(2026, 12, 14, 3, tzinfo=UTC)
    assert end == datetime(2026, 12, 15, 3, tzinfo=UTC)


def test_dias_de_23_y_25_horas_por_cambio_de_hora() -> None:
    s, e = dates.day_range(date(2026, 3, 29), MAD)  # Madrid adelanta la hora
    assert (e - s).total_seconds() == 23 * 3600
    s, e = dates.day_range(date(2026, 10, 25), MAD)  # Madrid atrasa la hora
    assert (e - s).total_seconds() == 25 * 3600


def test_medianoche_inexistente_empieza_en_la_primera_hora_real() -> None:
    # Santiago de Chile adelanta la hora a las 00:00 (6/9/2026): el día empieza a la 01:00 local.
    scl = ZoneInfo("America/Santiago")
    start, _ = dates.day_range(date(2026, 9, 6), scl)
    assert start.astimezone(scl).hour == 1


def test_semana_y_mes() -> None:
    s, e = dates.week_range(date(2026, 12, 17), MVD)  # jueves
    assert s.astimezone(MVD).date() == date(2026, 12, 14)  # lunes
    assert e.astimezone(MVD).date() == date(2026, 12, 21)
    s, _ = dates.week_range(date(2026, 12, 17), MVD, week_start=6)
    assert s.astimezone(MVD).date() == date(2026, 12, 13)  # domingo
    s, e = dates.month_range(date(2026, 12, 31), MVD)
    assert (s.astimezone(MVD).date(), e.astimezone(MVD).date()) == (date(2026, 12, 1), date(2027, 1, 1))


def test_api_con_offset_y_fechas_civiles() -> None:
    dt = datetime(2026, 12, 14, 12, tzinfo=UTC)
    assert dates.to_api(dt, MVD) == "2026-12-14T09:00:00-03:00"
    assert dates.to_api(None) is None
    assert dates.date_to_api(date(2026, 1, 5)) == "2026-01-05"
    with pytest.raises(TypeError):
        dates.date_to_api(dt)


def test_parseo_exige_zona_salvo_que_se_declare() -> None:
    assert dates.parse_api_datetime("2026-12-14T12:00:00Z") == datetime(2026, 12, 14, 12, tzinfo=UTC)
    assert dates.parse_api_datetime("2026-12-14T09:00:00-03:00") == datetime(2026, 12, 14, 12, tzinfo=UTC)
    with pytest.raises(dates.NaiveDatetimeError):
        dates.parse_api_datetime("2026-12-14T09:00:00")
    legacy = dates.parse_api_datetime("2026-12-14T09:00:00", assume=MVD)
    assert legacy == datetime(2026, 12, 14, 12, tzinfo=UTC)
    assert dates.parse_api_date("2026-12-14") == date(2026, 12, 14)
    with pytest.raises(ValueError):
        dates.parse_api_date("2026-12-14T00:00:00Z")
    with pytest.raises(dates.NaiveDatetimeError):
        dates.ensure_aware(datetime(2026, 1, 1))  # noqa: DTZ001


@pytest.fixture
def registry() -> Iterator[dict[tuple[str, str], lc.LegacyColumn]]:
    saved = dict(lc.REGISTRY)
    lc.REGISTRY.clear()
    lc.register(
        lc.LegacyColumn("t", "local_col", lc.Storage.LOCAL),
        lc.LegacyColumn("t", "utc_col", lc.Storage.UTC),
        lc.LegacyColumn("t", "mixed_col", lc.Storage.MIXED, assume=lc.Storage.LOCAL),
        lc.LegacyColumn("t", "civil_col", lc.Storage.CIVIL),
    )
    yield lc.REGISTRY
    lc.REGISTRY.clear()
    lc.REGISTRY.update(saved)


@pytest.mark.usefixtures("registry")
def test_columnas_heredadas_ida_y_vuelta() -> None:
    naive = datetime(2026, 12, 14, 9, 0)  # noqa: DTZ001 — así llega de una columna sin zona
    instant = datetime(2026, 12, 14, 12, tzinfo=UTC)
    assert lc.read("t", "local_col", naive, MVD) == instant
    assert lc.write("t", "local_col", instant, MVD) == naive
    assert lc.read("t", "utc_col", naive, MVD) == datetime(2026, 12, 14, 9, tzinfo=UTC)
    assert lc.write("t", "utc_col", instant, MVD) == datetime(2026, 12, 14, 12)  # noqa: DTZ001
    assert lc.read("t", "mixed_col", naive, MVD) == instant  # se lee con su assume
    assert lc.read("t", "local_col", None, MVD) is None
    aware = datetime(2026, 12, 14, 9, tzinfo=MVD)
    assert lc.read("t", "local_col", aware, MVD) is aware  # ya era timestamptz


@pytest.mark.usefixtures("registry")
def test_columnas_civiles_y_sin_clasificar() -> None:
    midnight = datetime(2026, 12, 14)  # noqa: DTZ001
    assert lc.read_civil("t", "civil_col", midnight) == date(2026, 12, 14)
    assert lc.write("t", "civil_col", date(2026, 12, 14), MVD) == midnight
    # Un instante del 15 a las 01:30 UTC es el 14 en la clínica.
    assert lc.write("t", "civil_col", datetime(2026, 12, 15, 1, 30, tzinfo=UTC), MVD) == midnight
    with pytest.raises(ValueError):
        lc.read_civil("t", "local_col", midnight)
    with pytest.raises(TypeError):
        lc.write("t", "local_col", date(2026, 12, 14), MVD)
    with pytest.raises(lc.UnclassifiedColumnError):
        lc.read("t", "nueva", midnight, MVD)
    with pytest.raises(ValueError):
        lc.LegacyColumn("t", "x", lc.Storage.MIXED)  # mixed sin assume
    with pytest.raises(ValueError):
        lc.register(lc.LegacyColumn("t", "local_col", lc.Storage.UTC))  # reclasificar a escondidas


def _classifier() -> object:
    path = Path(__file__).resolve().parents[4] / "scripts/migration/classify-date-columns.py"
    spec = importlib.util.spec_from_file_location("classify_date_columns", path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = mod  # dataclasses lo busca ahí
    spec.loader.exec_module(mod)
    return mod


def test_clasificador_de_expresiones_y_sql() -> None:
    c = _classifier()
    assert c.classify_expr("now()") == "utc"  # type: ignore[attr-defined]
    assert c.classify_expr("NOW() AT TIME ZONE 'America/Montevideo'") == "local"  # type: ignore[attr-defined]
    assert c.classify_expr("timezone('UTC', now())") == "utc"  # type: ignore[attr-defined]
    assert c.classify_expr("={{ $now.toISO() }}") == "local"  # type: ignore[attr-defined]
    assert c.classify_expr("={{ new Date().toISOString() }}") == "utc"  # type: ignore[attr-defined]
    assert c.classify_expr("={{ $json.body.start }}") == "app"  # type: ignore[attr-defined]
    assert c.classify_expr("$2", ["{{ $json.a }}", "{{ $now }}"]) == "local"  # type: ignore[attr-defined]
    assert c.classify_expr("NULL") == ""  # type: ignore[attr-defined]
    sql = (
        "INSERT INTO public.appointments (id, start_datetime, created_at) "
        "VALUES ($1, '{{ $json.x, 1 }}', now()) "
        "ON CONFLICT (id) DO UPDATE SET updated_at = NOW() AT TIME ZONE 'America/Montevideo', note = 'a, b'; "
        "UPDATE invoices i SET paid_at = now(), total = coalesce(x, 0) WHERE i.id = $1"
    )
    writes = {(t, col): e for t, col, e in c.sql_writes(sql)}  # type: ignore[attr-defined]
    assert writes[("appointments", "created_at")] == "now()"
    assert writes[("appointments", "start_datetime")] == "'{{ $json.x, 1 }}'"
    assert "America/Montevideo" in writes[("appointments", "updated_at")]
    assert writes[("invoices", "paid_at")] == "now()"
    assert ("invoices", "total") in writes
