"""Ayudas para las revisiones de Alembic."""

from pathlib import Path

from alembic import context, op

SQL_DIR = Path(__file__).resolve().parents[3] / "migrations" / "sql"


def run_sql_file(relative: str) -> None:
    """Ejecuta un archivo de migrations/sql tal cual.

    Va directo a psycopg 3 y SIN parámetros: así usa el protocolo simple (acepta varias sentencias) y no
    interpreta los % del SQL (LIKE '%…', format()) como marcadores, que SQLAlchemy sí haría.

    En modo offline (`alembic upgrade … --sql`) no ejecuta nada: escribe el archivo tal cual, para revisar
    el SQL exacto antes de aplicarlo en una base compartida.
    """
    sql = (SQL_DIR / relative).read_text()
    if context.is_offline_mode():
        op.get_context().impl.static_output(sql)
        return
    dbapi_conn = op.get_bind().connection.driver_connection
    assert dbapi_conn is not None
    dbapi_conn.execute(sql)
