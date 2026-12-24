#!/usr/bin/env python3
"""Copia DEV a un Postgres local en Docker, para trabajar en el visor 3D sin tocar DEV.

DEV solo se lee (pg_dump en una transacción de solo lectura). El destino es fijo: `invokeia_local` en
127.0.0.1:5434, el contenedor de apps/dental3d/dev/compose.yml.

1. Levanta el contenedor (la primera vez genera su clave en apps/dental3d/.data/local-db.env).
2. Copia DEV a una base nueva y le pasa las tablas `dental3d_*` que hubiera en la local: los estudios 3D no se pierden.
3. Agrega la doctora local (demo@example.com / demo) y el caso de ejemplo del visor.
4. Recién ahí reemplaza la base anterior. Si algo falla antes, la anterior queda como estaba.

Lo editado en local en las tablas de DEV (odontogramas, sesiones…) se pierde al volver a copiar.

    python3 scripts/db/clone-dev-local.py             # muestra qué haría
    python3 scripts/db/clone-dev-local.py --confirm

Lee DEV_DATABASE_URL del entorno o de apps/api/.env. La copia tiene datos de pacientes: no compartirla.
"""

# ruff: noqa: S608  (los nombres de base son constantes de este archivo)
from __future__ import annotations

import argparse
import os
import re
import secrets
import subprocess
import sys
import tempfile
import urllib.parse as up
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APP = ROOT / "apps/dental3d"
SECRET = APP / ".data/local-db.env"
HOST, PORT, USER, NAME = "127.0.0.1", "5434", "visor", "invokeia_local"
BIN = Path("/opt/homebrew/opt/postgresql@17/bin")
OWN = "public.dental3d_*"


def read_env(path: Path, key: str) -> str | None:
    if not path.exists():
        return None
    m = re.search(rf"^\s*{key}\s*=\s*(.+)$", path.read_text(), re.M)
    return m.group(1).strip().strip("'\"") if m else None


def tool(name: str) -> str:
    return str(BIN / name) if (BIN / name).exists() else name


def run(cmd: list[str], env: dict[str, str], what: str) -> str:
    r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"Falló: {what}\n" + "\n".join(r.stderr.strip().splitlines()[-8:]))
    return r.stdout.strip()


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--confirm", action="store_true", help="hacerlo (sin esto solo simula)")
    args = ap.parse_args()

    url = os.environ.get("DEV_DATABASE_URL") or read_env(ROOT / "apps/api/.env", "DEV_DATABASE_URL")
    if not url:
        sys.exit("Falta DEV_DATABASE_URL (en el entorno o en apps/api/.env)")
    u = up.urlparse(url)
    print(f"Origen, solo lectura: {u.path.lstrip('/')} en {u.hostname}:{u.port or 5432}")
    print(f"Destino, se reemplaza: {NAME} en {HOST}:{PORT} (Docker, este equipo)")
    if not args.confirm:
        print("Simulación. Para hacerlo: --confirm")
        return

    if not SECRET.exists():
        SECRET.parent.mkdir(parents=True, exist_ok=True)
        SECRET.touch(mode=0o600)
        SECRET.write_text(f"LOCAL_DB_PASSWORD={secrets.token_urlsafe(24)}\n")
    password = read_env(SECRET, "LOCAL_DB_PASSWORD") or ""
    run(
        ["docker", "compose", "--env-file", str(SECRET), "-f", str(APP / "dev/compose.yml"), "up", "-d", "--wait"],
        dict(os.environ),
        "levantar el Postgres de Docker",
    )

    dev = dict(
        os.environ,
        PGHOST=u.hostname or "",
        PGPORT=str(u.port or 5432),
        PGUSER=up.unquote(u.username or ""),
        PGPASSWORD=up.unquote(u.password or ""),
        PGDATABASE=up.unquote(u.path.lstrip("/")),
        PGOPTIONS="-c default_transaction_read_only=on",
    )
    local = dict(os.environ, PGHOST=HOST, PGPORT=PORT, PGUSER=USER, PGPASSWORD=password, PGOPTIONS="")
    new, old = f"{NAME}_nueva", f"{NAME}_anterior"
    psql = [tool("psql"), "-X", "-q", "-v", "ON_ERROR_STOP=1"]

    def admin(sql: str) -> str:
        return run([*psql, "-d", "postgres", "-Atc", sql], local, sql)

    with tempfile.TemporaryDirectory() as tmp:  # el volcado tiene datos de pacientes: se borra al salir
        dump, own = f"{tmp}/dev.dump", f"{tmp}/dental3d.dump"
        print("Copiando DEV…")
        run([tool("pg_dump"), "-Fc", "--no-owner", "--no-privileges", "-f", dump], dev, "leer DEV")
        admin(f"DROP DATABASE IF EXISTS {new} WITH (FORCE)")
        admin(f"CREATE DATABASE {new}")
        # DEV no debería tener tablas del módulo; si las tuviera, las que valen son las locales
        run(
            [tool("pg_restore"), "-d", new, "--no-owner", "--no-privileges", "--exit-on-error", "-j", "4", dump],
            local,
            "restaurar la copia",
        )
        if admin(f"SELECT 1 FROM pg_database WHERE datname = '{NAME}'"):
            count = "SELECT count(*) FROM pg_tables WHERE tablename LIKE 'dental3d\\_%'"
            if run([*psql, "-d", NAME, "-Atc", count], local, "buscar estudios 3D") != "0":
                run(
                    [tool("pg_dump"), "-Fc", "--no-owner", "-t", OWN, "-d", NAME, "-f", own],
                    local,
                    "guardar los estudios 3D",
                )
                run(
                    [tool("pg_restore"), "-d", new, "--no-owner", "--exit-on-error", own],
                    local,
                    "pasar los estudios 3D",
                )
    for sql in (APP / "dev/usuario-local.sql", ROOT / "scripts/db/dev-seed-caso-3d.sql"):
        run([*psql, "-d", new, "-f", str(sql)], local, sql.name)

    admin(f"DROP DATABASE IF EXISTS {old} WITH (FORCE)")
    if admin(f"SELECT 1 FROM pg_database WHERE datname = '{NAME}'"):
        admin(f"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '{NAME}'")
        admin(f"ALTER DATABASE {NAME} RENAME TO {old}")
    admin(f"ALTER DATABASE {new} RENAME TO {NAME}")
    admin(f"DROP DATABASE IF EXISTS {old} WITH (FORCE)")
    print(
        f"Lista: {NAME}. Para usarla, en apps/dental3d/.env:\n"
        f"DENTAL3D_DATABASE_URL=postgresql://{USER}:<clave de .data/local-db.env>@{HOST}:{PORT}/{NAME}"
    )


if __name__ == "__main__":
    main()
