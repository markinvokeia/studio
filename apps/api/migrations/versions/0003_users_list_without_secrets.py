"""get_users_filtered deja de devolver el hash de la contraseña y el token de primera contraseña.

Seguridad: GET /users (n8n «Users Workflows») hace SELECT * FROM get_users_filtered(...) y entregaba
password, password_setup_token y token_expiry de todos los usuarios a cualquier usuario logueado.
Ni el front ni el resto del workflow usan esos campos.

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
