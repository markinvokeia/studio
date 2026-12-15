"""Catálogo de permisos con índice estable (f0-feat0.10, doc 03 §2).

    pnpm api:perms           # lee DEV (solo lectura) y el front, agrega los códigos nuevos y regenera
    pnpm api:perms --check   # sin base: el código generado está al día y el front no usa códigos fuera

Fuentes: la tabla `permissions` de DEV (lo que los roles pueden tener) y `src/constants/permissions.ts`
(lo que el front chequea). Cada código recibe un índice que **no cambia nunca**: los nuevos van al final y
los que desaparecen de las dos fuentes quedan como retirados (su índice no se reusa). Con ese orden el
token puede llevar los permisos como bitset (~100 caracteres en lugar de ~12 KB).

Escribe:
  packages/permissions/catalog.json                    fuente de verdad versionada (`version` = pcv del token)
  apps/api/src/invokeia/core/security/perms.py         enum Perm + índice, para el backend
"""

from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
CATALOG = REPO / "packages/permissions/catalog.json"
PY_OUT = REPO / "apps/api/src/invokeia/core/security/perms.py"
FRONT = REPO / "src/constants/permissions.ts"
CODE_RE = re.compile(r"^[A-Z][A-Z0-9_]*$")


def front_codes() -> set[str]:
    return set(re.findall(r":\s*'([A-Z][A-Z0-9_]+)'", FRONT.read_text(encoding="utf-8")))


def read_env() -> dict[str, str]:
    env: dict[str, str] = {}
    path = REPO / "apps/api/.env"
    if path.exists():
        for line in path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip()
    return {**env, **os.environ}


def db_codes() -> list[str]:
    """Códigos de `permissions` en DEV, por id (el orden inicial del catálogo). Solo lectura."""
    import psycopg

    url = read_env().get("DEV_DATABASE_URL", "")
    if not url:
        sys.exit("Falta DEV_DATABASE_URL en apps/api/.env")
    url = url.replace("postgresql+asyncpg://", "postgresql://")
    with psycopg.connect(url) as conn:
        conn.read_only = True
        rows = conn.execute("SELECT code FROM permissions WHERE code IS NOT NULL ORDER BY id").fetchall()
    return [str(r[0]) for r in rows]


def load_catalog() -> dict:
    if CATALOG.exists():
        return json.loads(CATALOG.read_text(encoding="utf-8"))
    return {"version": 0, "codes": [], "retired": []}


def render_py(catalog: dict) -> str:
    codes: list[str] = catalog["codes"]
    retired = set(catalog["retired"])
    members = "\n".join(f'    {c} = "{c}"' for c in codes if c not in retired)
    index = "\n".join(f'    "{c}",' if c not in retired else f"    None,  # {c} (retirado)" for c in codes)
    return f'''"""GENERADO por scripts/migration/gen-permissions-catalog.py desde packages/permissions/catalog.json.

No editar a mano: `pnpm api:perms` (agrega códigos nuevos) o `pnpm api:perms --check`.
"""

# ruff: noqa: S105 — códigos de permiso con «PASSWORD» en el nombre, no contraseñas.
from enum import StrEnum

CATALOG_VERSION = {catalog["version"]}


class Perm(StrEnum):
{members}


# Posición = bit en el bitset del token. None = código retirado (el índice no se reusa).
INDEX: tuple[str | None, ...] = (
{index}
)
'''


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="no toca la base: verifica que todo esté al día")
    args = ap.parse_args()

    catalog = load_catalog()
    front = front_codes()

    if args.check:
        problems = []
        if not CATALOG.exists():
            problems.append("falta packages/permissions/catalog.json (pnpm api:perms)")
        active = set(catalog["codes"]) - set(catalog["retired"])
        if missing := sorted(front - active):
            problems.append(f"el front usa códigos que no están en el catálogo: {missing} (pnpm api:perms)")
        if not PY_OUT.exists() or PY_OUT.read_text(encoding="utf-8") != render_py(catalog):
            problems.append("perms.py no coincide con catalog.json (pnpm api:perms)")
        if len(set(catalog["codes"])) != len(catalog["codes"]):
            problems.append("catalog.json tiene códigos repetidos")
        if problems:
            sys.exit("Catálogo de permisos desactualizado:\n  - " + "\n  - ".join(problems))
        print(f"Catálogo de permisos al día: v{catalog['version']}, {len(active)} códigos activos.")
        return

    db = db_codes()
    bad = [c for c in [*db, *front] if not CODE_RE.match(c)]
    if bad:
        sys.exit(f"Códigos con formato inválido: {bad}")

    known = set(catalog["codes"])
    db_set = set(db)
    new = [c for c in db if c not in known] + sorted(front - known - db_set)
    sources = db_set | front
    retired_now = sorted(c for c in catalog["codes"] if c not in sources and c not in catalog["retired"])
    revived = sorted(c for c in catalog["retired"] if c in sources)

    if new or retired_now or revived:
        catalog["codes"] = [*catalog["codes"], *new]
        catalog["retired"] = sorted((set(catalog["retired"]) | set(retired_now)) - set(revived))
        catalog["version"] += 1
        catalog["note"] = (
            "Generado por scripts/migration/gen-permissions-catalog.py. El índice de cada código es su "
            "posición y no cambia nunca; 'version' es el pcv del token."
        )
        CATALOG.parent.mkdir(parents=True, exist_ok=True)
        CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    PY_OUT.parent.mkdir(parents=True, exist_ok=True)
    PY_OUT.write_text(render_py(catalog), encoding="utf-8")

    only_front = sorted(front - db_set)
    print(
        f"Catálogo v{catalog['version']}: {len(catalog['codes'])} códigos "
        f"({len(new)} nuevos, {len(retired_now)} retirados, {len(revived)} recuperados)."
    )
    if only_front:
        print(f"  Aviso: el front chequea códigos que no existen en la base (nadie los tiene): {only_front}")


if __name__ == "__main__":
    main()
