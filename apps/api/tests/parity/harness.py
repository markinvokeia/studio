"""Comparación n8n DEV ↔ backend local: mismo pedido a los dos, misma respuesta.

Cada caso se manda a `N8N` (`<n8n DEV>/webhook/<ruta>`) y a `LOCAL` (`http://localhost:8000/webhook/<ruta>`).
Se comparan estado HTTP, tipo de contenido y cuerpo (JSON normalizado o hash de los bytes). Las
diferencias que son **a propósito** (por ejemplo, quitar el hash de la contraseña del login) se declaran
en el caso con su motivo y se informan aparte: no cuentan como falla, pero quedan en el reporte.
"""

from __future__ import annotations

import hashlib
import json
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import httpx

from invokeia.settings import get_settings

REPO_ROOT = Path(__file__).resolve().parents[4]


def _read_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if path.exists():
        for line in path.read_text().splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, _, v = line.partition("=")
                values[k.strip()] = v.strip().strip('"').strip("'")
    return values


def e2e_credentials() -> tuple[str, str]:
    """El mismo usuario que usan los E2E de Playwright (raíz del repo: .env.local o .env)."""
    env = {**_read_env_file(REPO_ROOT / ".env"), **_read_env_file(REPO_ROOT / ".env.local"), **os.environ}
    user, pwd = env.get("E2E_USER"), env.get("E2E_PASS")
    if not user or not pwd:
        raise RuntimeError("Faltan E2E_USER / E2E_PASS (en .env o .env.local de la raíz del repo)")
    return user, pwd


def n8n_url() -> str:
    return os.environ.get("PARITY_N8N_URL", get_settings().n8n_base_url).rstrip("/")


def local_url() -> str:
    return os.environ.get("PARITY_LOCAL_URL", "http://localhost:8000").rstrip("/")


@dataclass
class Case:
    """Un pedido a comparar. `auth`: None (sin token), 'e2e' (token del usuario E2E) o 'invalid'."""

    id: str
    method: str
    path: str
    body: Any = None
    query: dict[str, str] | None = None
    auth: str | None = "e2e"
    # Rutas dentro del JSON (formato 'a.b.0.c', '*' = cualquier índice o clave) que cambian en cada
    # llamada (fechas de generación, tokens) y se comparan solo por tipo.
    volatile: list[str] = field(default_factory=list)
    # Diferencias a propósito: ruta JSON → motivo. Se exige que la diferencia exista donde se declaró.
    intentional: dict[str, str] = field(default_factory=dict)
    note: str = ""


@dataclass
class Side:
    status: int
    content_type: str
    served_by: str
    body: Any
    raw_sha256: str
    size: int


@dataclass
class Result:
    case: Case
    n8n: Side
    local: Side
    diffs: list[str]
    intentional_found: list[str]

    @property
    def equal(self) -> bool:
        return not self.diffs


def _env() -> dict[str, str]:
    return {**_read_env_file(REPO_ROOT / ".env"), **_read_env_file(REPO_ROOT / ".env.local"), **os.environ}


def _token(client: httpx.Client, base: str) -> str:
    """E2E_TOKEN (.env.local) si está; si no, login con el usuario E2E contra n8n."""
    if token := _env().get("E2E_TOKEN"):
        return token
    user, pwd = e2e_credentials()
    r = client.post(f"{base}/webhook/api/auth/login", json={"email": user, "password": pwd})
    r.raise_for_status()
    return str(r.json()["token"])


def resolve_body(body: Any) -> Any:
    """Reemplaza los marcadores de credenciales para no escribirlas en los casos (ni en el reporte)."""
    user, pwd = e2e_credentials()
    if body == "__E2E_LOGIN__":
        return {"email": user, "password": pwd}
    if isinstance(body, dict):
        return {k: (user if v == "__E2E_USER__" else v) for k, v in body.items()}
    return body


def call(client: httpx.Client, base: str, case: Case, token: str | None) -> Side:
    headers = {"Accept": "application/json"}
    if case.auth == "e2e" and token:
        headers["Authorization"] = f"Bearer {token}"
    elif case.auth == "invalid":
        headers["Authorization"] = "Bearer eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOiJ4In0.invalid"
    r = client.request(
        case.method,
        f"{base}/webhook{case.path}",
        json=resolve_body(case.body),
        params=case.query,
        headers=headers,
    )
    ctype = r.headers.get("content-type", "").split(";")[0].strip()
    body: Any
    if "json" in ctype or (r.content[:1] in (b"{", b"[")):
        try:
            body = r.json()
        except ValueError:
            body = r.text
    elif ctype.startswith("text/"):
        body = r.text
    else:
        body = None  # binario: se compara por hash
    return Side(
        r.status_code,
        ctype,
        r.headers.get("x-served-by", "n8n (directo)"),
        body,
        hashlib.sha256(r.content).hexdigest(),
        len(r.content),
    )


def _match(pattern: str, path: str) -> bool:
    p, q = pattern.split("."), path.split(".")
    return len(p) == len(q) and all(a in ("*", b) for a, b in zip(p, q, strict=True))


def diff(a: Any, b: Any, path: str = "") -> list[tuple[str, str]]:
    """Diferencias (ruta, descripción) entre dos JSON."""
    if type(a) is not type(b):
        return [(path, f"tipo {type(a).__name__} ≠ {type(b).__name__}")]
    if isinstance(a, dict):
        out: list[tuple[str, str]] = []
        for k in sorted(set(a) | set(b)):
            sub = f"{path}.{k}" if path else str(k)
            if k not in b:
                out.append((sub, "falta en local"))
            elif k not in a:
                out.append((sub, "sobra en local"))
            else:
                out += diff(a[k], b[k], sub)
        return out
    if isinstance(a, list):
        if len(a) != len(b):
            return [(path, f"largo {len(a)} ≠ {len(b)}")]
        out = []
        for i, (x, y) in enumerate(zip(a, b, strict=True)):
            out += diff(x, y, f"{path}.{i}" if path else str(i))
        return out
    return (
        []
        if a == b
        else [(path, f"{json.dumps(a, ensure_ascii=False)[:80]} ≠ {json.dumps(b, ensure_ascii=False)[:80]}")]
    )


def compare(case: Case, n8n: Side, local: Side) -> Result:
    diffs: list[str] = []
    found: list[str] = []
    if n8n.status != local.status:
        diffs.append(f"estado {n8n.status} ≠ {local.status}")
    if n8n.content_type != local.content_type:
        diffs.append(f"content-type {n8n.content_type} ≠ {local.content_type}")
    if n8n.body is None or local.body is None:
        if n8n.raw_sha256 != local.raw_sha256:
            diffs.append(f"bytes distintos ({n8n.size} ≠ {local.size})")
    else:
        for p, d in diff(n8n.body, local.body):
            reason = next((r for pat, r in case.intentional.items() if _match(pat, p)), None)
            if reason:
                found.append(f"{p}: {reason}")
            elif (
                any(_match(pat, p) for pat in case.volatile)
                and not d.startswith("tipo")
                and not d.startswith("falta")
                and not d.startswith("sobra")
            ):
                continue
            else:
                diffs.append(f"{p}: {d}")
    missing = [pat for pat in case.intentional if not any(f.startswith(pat.split("*")[0]) for f in found)]
    diffs += [f"{pat}: se declaró como diferencia a propósito pero no se encontró" for pat in missing]
    return Result(case, n8n, local, diffs, found)


def run_cases(cases: list[Case]) -> list[Result]:
    with httpx.Client(timeout=60) as client:
        token = _token(client, n8n_url())
        return [
            compare(c, call(client, n8n_url(), c, token), call(client, local_url(), c, token)) for c in cases
        ]
