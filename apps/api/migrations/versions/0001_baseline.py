"""Esquema inicial: la base de DEV al 14/12/2026 (antes manejada con Liquibase y database/scripts).

- En una base vacía (tests, entornos nuevos) crea todo el esquema desde baseline/0001_dev_schema.sql.
- En las bases que ya existen (DEV y los clientes) NO se ejecuta: se marcan con `alembic stamp 0001`.

Revisión: 0001 · Anterior: ninguna
"""

from collections.abc import Sequence
from pathlib import Path

from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SCHEMA_SQL = Path(__file__).resolve().parents[1] / "baseline" / "0001_dev_schema.sql"


def upgrade() -> None:
    # Directo a psycopg 3 y SIN parámetros: así usa el protocolo simple (acepta el script completo) y no
    # interpreta los % del SQL de las funciones como marcadores (SQLAlchemy siempre manda parámetros).
    dbapi_conn = op.get_bind().connection.driver_connection
    assert dbapi_conn is not None
    dbapi_conn.execute(SCHEMA_SQL.read_text())


def downgrade() -> None:
    # Volver atrás del esquema inicial es borrar todo: solo tiene sentido en una base de prueba.
    raise RuntimeError("0001 no tiene vuelta atrás: en una base de prueba, borrarla y recrearla.")
