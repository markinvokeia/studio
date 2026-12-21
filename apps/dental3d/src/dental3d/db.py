"""Conexión a Postgres y migraciones propias del módulo (apps/dental3d/migrations)."""

import re
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from dental3d.settings import MIGRATIONS_DIR, get_settings

_pool: ConnectionPool | None = None
_NAME = re.compile(r"^(\d{4})_\d{8}_[a-z0-9-]+\.sql$")


def pool() -> ConnectionPool:
    global _pool
    if _pool is None:
        _pool = ConnectionPool(get_settings().database_url, min_size=1, max_size=8,
                               kwargs={"row_factory": dict_row}, open=True)
    return _pool


def close_pool() -> None:
    global _pool
    if _pool is not None:
        _pool.close()
        _pool = None


@contextmanager
def connection() -> Iterator[psycopg.Connection]:
    with pool().connection() as conn:
        yield conn


def migration_files(directory: Path = MIGRATIONS_DIR) -> list[Path]:
    files = sorted(p for p in directory.glob("*.sql"))
    for p in files:
        if not _NAME.match(p.name):
            raise ValueError(f"Nombre de migración inválido: {p.name} (se espera 0001_AAAAMMDD_nombre.sql)")
    return files


def migrate(database_url: str | None = None, directory: Path = MIGRATIONS_DIR) -> list[str]:
    """Aplica las migraciones pendientes, cada una en su transacción. Devuelve las aplicadas."""
    applied: list[str] = []
    with psycopg.connect(database_url or get_settings().database_url, autocommit=True) as conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS dental3d_schema_version ("
            " version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())"
        )
        done = {r[0] for r in conn.execute("SELECT version FROM dental3d_schema_version").fetchall()}
        for path in migration_files(directory):
            version = path.stem
            if version in done:
                continue
            with conn.transaction():
                conn.execute(path.read_text(encoding="utf-8"))  # type: ignore[arg-type]
                conn.execute("INSERT INTO dental3d_schema_version (version) VALUES (%s)", (version,))
            applied.append(version)
    return applied


if __name__ == "__main__":
    for v in migrate():
        print("aplicada", v)
    print("migraciones al día")
