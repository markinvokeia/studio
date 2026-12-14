"""Esquema inicial: la base de DEV al 14/12/2026 (antes manejada con Liquibase y database/scripts).

- En una base vacía (tests, entornos nuevos) crea todo el esquema desde baseline/0001_dev_schema.sql.
- En las bases que ya existen (DEV y los clientes) NO se ejecuta: se marcan con `alembic stamp 0001`.

Revisión: 0001 · Anterior: ninguna
"""

from collections.abc import Sequence

from invokeia.core.migrations import run_sql_file

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    run_sql_file("../baseline/0001_dev_schema.sql")


def downgrade() -> None:
    # Volver atrás del esquema inicial es borrar todo: solo tiene sentido en una base de prueba.
    raise RuntimeError("0001 no tiene vuelta atrás: en una base de prueba, borrarla y recrearla.")
