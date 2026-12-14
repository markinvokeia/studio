"""Tabla outbox: efectos externos guardados en la transacción del negocio y despachados por el worker.

Revisión: 0002 · Anterior: 0001
"""

from collections.abc import Sequence

from invokeia.core.migrations import run_sql_file

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    run_sql_file("0002/upgrade.sql")


def downgrade() -> None:
    run_sql_file("0002/downgrade.sql")
