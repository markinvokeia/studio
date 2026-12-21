"""Regla del módulo: las migraciones solo crean o tocan objetos con prefijo dental3d_."""

import re

from dental3d.db import migration_files

OBJECT = re.compile(
    r"\b(?:CREATE|ALTER|DROP|COMMENT\s+ON)\s+(?:UNIQUE\s+)?(?:TABLE|INDEX|VIEW|FUNCTION|TRIGGER|SEQUENCE|TYPE|"
    r"MATERIALIZED\s+VIEW|COLUMN)\s+(?:IF\s+(?:NOT\s+)?EXISTS\s+)?(?:OR\s+REPLACE\s+)?([a-z0-9_.\"]+)",
    re.IGNORECASE,
)
DML = re.compile(r"\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM|TRUNCATE)\s+([a-z0-9_.\"]+)", re.IGNORECASE)
REFERENCES = re.compile(r"\bREFERENCES\s+([a-z0-9_.\"]+)", re.IGNORECASE)
ON_TABLE = re.compile(r"\bON\s+([a-z0-9_.\"]+)\s*\(", re.IGNORECASE)


def _strip(sql: str) -> str:
    return re.sub(r"--[^\n]*", "", sql)


def test_migrations_only_touch_dental3d_objects():
    files = migration_files()
    assert files, "no hay migraciones"
    for path in files:
        sql = _strip(path.read_text())
        names = OBJECT.findall(sql) + DML.findall(sql) + REFERENCES.findall(sql) + ON_TABLE.findall(sql)
        for name in names:
            parts = [x for x in name.strip('"').lower().split(".") if x and x != "public"]
            base = parts[0] if parts else ""  # en COMMENT ON COLUMN tabla.columna, manda la tabla
            assert base.startswith("dental3d_"), f"{path.name} toca {name}: solo se permiten objetos dental3d_"
        assert not re.search(r"\bALTER\s+(SYSTEM|ROLE|DATABASE)\b|\bCREATE\s+EXTENSION\b", sql, re.I), path.name


def test_migration_numbering_is_sequential():
    numbers = [int(p.name[:4]) for p in migration_files()]
    assert numbers == list(range(1, len(numbers) + 1))
