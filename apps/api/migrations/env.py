"""Entorno de Alembic.

- La URL sale de DATABASE_URL (la misma que usa la API) o de ALEMBIC_DATABASE_URL si se quiere apuntar a
  otra base (por ejemplo, una base local de prueba). Se usa el driver síncrono psycopg 3 solo para migrar:
  permite ejecutar scripts SQL con muchas sentencias (el esquema inicial).
- Cada revisión corre en su propia transacción (transaction_per_migration): si una falla, no queda a medias.
- Todavía no hay modelos de SQLAlchemy, así que no hay autogenerate: las revisiones se escriben a mano.
"""

import os

from alembic import context
from sqlalchemy import create_engine, pool

from invokeia.settings import get_settings


def database_url() -> str:
    url = os.environ.get("ALEMBIC_DATABASE_URL")
    if not url:
        secret = get_settings().database_url
        if secret is None:
            raise RuntimeError("Falta DATABASE_URL (apps/api/.env) o ALEMBIC_DATABASE_URL")
        url = secret.get_secret_value()
    return url.replace("postgresql+asyncpg://", "postgresql+psycopg://", 1)


def run_migrations_offline() -> None:
    context.configure(url=database_url(), literal_binds=True, version_table_schema="public")
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    engine = create_engine(database_url(), poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            version_table_schema="public",
            transaction_per_migration=True,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
