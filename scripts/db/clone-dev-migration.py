"""Recrea `dev-migration`, el clon de DEV donde trabaja el backend nuevo (apps/api).

DEV (`n8n_project`) es la base que usa n8n de DEV y es compartida: el backend nuevo no la toca. Todo lo de
la migración (revisiones de Alembic, tests contra base, registro de ejecución, outbox) va a `dev-migration`,
en el mismo servidor.

Qué hace, en orden:
1. Borra `dev-migration` (cerrando sus conexiones) y la crea vacía.
2. Copia DEV con pg_dump | pg_restore (TEMPLATE no sirve: n8n siempre tiene conexiones abiertas a DEV).
3. La marca en la revisión 0001 (DEV no tiene `alembic_version`: no se migra) y le aplica las revisiones
   pendientes (`alembic upgrade head`).

Así el clon tiene siempre **los mismos datos que DEV** con la estructura nueva: n8n (sobre DEV) y el backend
nuevo (sobre el clon) se prueban con el mismo juego de datos. Por eso cada revisión de Alembic tiene que
poder aplicarse sobre una copia fresca de DEV conservando los datos.

DEV solo se lee. Sin --confirm solo muestra lo que haría.

Uso: pnpm api:db:clone [--confirm]
     (lee DEV_DATABASE_URL y DATABASE_URL de apps/api/.env; DATABASE_URL tiene que apuntar a dev-migration)
"""

from __future__ import annotations

import argparse
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse as up
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
API = ROOT / "apps/api"
TARGET = "dev-migration"
PROTECTED = {"n8n_project", "postgres", "invokeia", "invokeia_crm", "template0", "template1"}


def read_env() -> dict[str, str]:
    env: dict[str, str] = {}
    for line in (API / ".env").read_text().splitlines():
        if m := re.match(r"^\s*([A-Z_]+)\s*=\s*(.*)$", line):
            env[m.group(1)] = m.group(2).strip()
    return env


def pg_env(url: str) -> tuple[dict[str, str], str]:
    u = up.urlparse(url.replace("postgresql+asyncpg", "postgresql"))
    env = dict(
        os.environ,
        PGHOST=u.hostname or "",
        PGPORT=str(u.port or 5432),
        PGUSER=up.unquote(u.username or ""),
        PGPASSWORD=up.unquote(u.password or ""),
    )
    return env, up.unquote(u.path.lstrip("/"))


def pg_bin(name: str) -> str:
    for d in ("/opt/homebrew/opt/postgresql@17/bin", "/usr/local/opt/postgresql@17/bin"):
        if (p := Path(d) / name).exists():
            return str(p)
    if p := shutil.which(name):
        return p
    sys.exit(f"No encuentro {name} (instalar: brew install postgresql@17)")


def run(cmd: list[str], env: dict[str, str]) -> None:
    r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    errors = [
        ln
        for ln in r.stderr.splitlines()
        if "collation version" not in ln and ln.startswith(("ERROR", "pg_"))
    ]
    if r.returncode != 0:
        sys.exit(f"Falló {Path(cmd[0]).name}: " + "\n".join(errors or r.stderr.splitlines()[-5:]))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--confirm", action="store_true", help="hacerlo de verdad (sin esto solo simula)")
    args = ap.parse_args()

    env = read_env()
    if not env.get("DEV_DATABASE_URL") or not env.get("DATABASE_URL"):
        sys.exit("Faltan DEV_DATABASE_URL y/o DATABASE_URL en apps/api/.env (ver .env.example)")
    src_env, source = pg_env(env["DEV_DATABASE_URL"])
    dst_env, target = pg_env(env["DATABASE_URL"])
    if target != TARGET or target in PROTECTED or target == source:
        sys.exit(f"DATABASE_URL apunta a {target!r}: este script solo recrea {TARGET!r}")
    if (src_env["PGHOST"], src_env["PGPORT"]) != (dst_env["PGHOST"], dst_env["PGPORT"]):
        sys.exit("DEV_DATABASE_URL y DATABASE_URL tienen que estar en el mismo servidor")

    print(f"Origen (solo lectura): {source} · destino (se borra y se recrea): {target} · {src_env['PGHOST']}")
    if not args.confirm:
        print("Simulación. Para hacerlo: pnpm api:db:clone --confirm")
        return

    psql = [pg_bin("psql"), "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q", "-c"]
    run([*psql, f'DROP DATABASE IF EXISTS "{target}" WITH (FORCE)'], dst_env)
    run([*psql, f'CREATE DATABASE "{target}"'], dst_env)
    with tempfile.TemporaryDirectory() as tmp:
        dump = str(Path(tmp) / "dev.dump")
        run([pg_bin("pg_dump"), "-d", source, "-Fc", "-f", dump], src_env)
        run([pg_bin("pg_restore"), "-d", target, "--no-owner", "--exit-on-error", dump], dst_env)
    # DEV no tiene alembic_version (no se migra): la copia es el esquema inicial 0001 y se marca así.
    print("Copia lista. Marcando la revisión 0001 y aplicando las pendientes…")
    r = subprocess.run(["uv", "run", "alembic", "stamp", "0001"], cwd=API, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit("alembic stamp 0001 falló:\n" + r.stderr[-2000:])
    r = subprocess.run(["uv", "run", "alembic", "upgrade", "head"], cwd=API, capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit("alembic upgrade head falló:\n" + r.stderr[-2000:])
    cur = subprocess.run(["uv", "run", "alembic", "current"], cwd=API, capture_output=True, text=True)
    print(f"{target} lista en la revisión {cur.stdout.strip().split()[0] if cur.stdout.strip() else '?'}")


if __name__ == "__main__":
    main()
