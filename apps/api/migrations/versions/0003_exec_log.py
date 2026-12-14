"""Registro de ejecución paso a paso: exec_runs y exec_steps.

Revisión: 0003 · Anterior: 0002
"""

from collections.abc import Sequence

from invokeia.core.migrations import run_sql_file

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    run_sql_file("0003/upgrade.sql")


def downgrade() -> None:
    run_sql_file("0003/downgrade.sql")
