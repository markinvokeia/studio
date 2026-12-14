"""Las migraciones de Alembic se aplican sobre una base vacía y cada revisión vuelve atrás limpia.

Necesita Docker (testcontainers levanta un Postgres 17). Se corre con `pnpm api:test` si Docker está
disponible; si no, se saltea.
"""

from collections.abc import Iterator
from pathlib import Path

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from alembic.script import ScriptDirectory

API_ROOT = Path(__file__).resolve().parents[2]

pytestmark = pytest.mark.integration


@pytest.fixture(scope="module")
def pg_url() -> Iterator[str]:
    try:
        from testcontainers.postgres import PostgresContainer

        container = PostgresContainer("postgres:17", driver="psycopg")
        container.start()
    except Exception as exc:  # Docker apagado o sin permisos
        pytest.skip(f"Docker no disponible: {exc}")
    try:
        yield container.get_connection_url()
    finally:
        container.stop()


@pytest.fixture
def alembic_cfg(pg_url: str, monkeypatch: pytest.MonkeyPatch) -> Config:
    monkeypatch.setenv("ALEMBIC_DATABASE_URL", pg_url)
    return Config(str(API_ROOT / "alembic.ini"))


def _tables(url: str) -> set[str]:
    engine = sa.create_engine(url)
    with engine.connect() as conn:
        rows = conn.execute(
            sa.text("select table_name from information_schema.tables where table_schema='public'")
        )
        names = {r[0] for r in rows}
    engine.dispose()
    return names


def test_el_esquema_inicial_crea_la_base_de_dev(alembic_cfg: Config, pg_url: str) -> None:
    command.upgrade(alembic_cfg, "0001")
    tables = _tables(pg_url)
    # Una muestra de cada módulo: si el volcado de DEV se rompe, falta alguna.
    for t in [
        "users",
        "roles",
        "permissions",
        "appointments",
        "invoices",
        "payments",
        "cash_sessions",
        "sesiones_clinicas",
        "perio_exams",
        "lab_orders",
        "patient_files",
        "payroll_periods",
        "hook_registry",
        "audit_log",
        "v_user_permissions",
        "alembic_version",
    ]:
        assert t in tables, t
    assert len(tables) >= 200


def test_cada_revision_sube_baja_y_vuelve_a_subir(alembic_cfg: Config) -> None:
    command.upgrade(alembic_cfg, "head")
    revisions = list(ScriptDirectory.from_config(alembic_cfg).walk_revisions("0001", "head"))
    # Del más nuevo al más viejo, sin contar 0001 (que no tiene vuelta atrás: es el esquema entero).
    for rev in revisions:
        if rev.revision == "0001":
            continue
        command.downgrade(alembic_cfg, rev.down_revision or "base")
        command.upgrade(alembic_cfg, rev.revision)


def _columns_of_get_users_filtered(url: str) -> set[str]:
    engine = sa.create_engine(url)
    with engine.connect() as conn:
        result = conn.execute(sa.text("select * from public.get_users_filtered() limit 0"))
        cols = set(result.keys())
    engine.dispose()
    return cols


def test_0003_get_users_filtered_ya_no_devuelve_secretos(alembic_cfg: Config, pg_url: str) -> None:
    secrets = {"password", "password_setup_token", "token_expiry"}
    command.upgrade(alembic_cfg, "0003")
    cols = _columns_of_get_users_filtered(pg_url)
    assert not secrets & cols
    assert {"id", "email", "name", "total"} <= cols  # el resto de la forma no cambia
    command.downgrade(alembic_cfg, "0002")
    assert secrets <= _columns_of_get_users_filtered(pg_url)  # la vuelta atrás restaura el original
    command.upgrade(alembic_cfg, "head")
