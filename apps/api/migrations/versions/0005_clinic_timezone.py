"""Zona horaria de la clínica y de cada sede (modelo de fechas, doc 12).

clinic.timezone: zona IANA, por defecto America/Montevideo (la de todos los clientes hoy).
sedes.timezone: NULL = la de la clínica.

Revisión: 0005 · Anterior: 0004
"""

from collections.abc import Sequence

from invokeia.core.migrations import run_sql_file

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    run_sql_file("0005/upgrade.sql")


def downgrade() -> None:
    run_sql_file("0005/downgrade.sql")
