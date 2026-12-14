"""Reporte de paridad: JSON (para la planilla) y Markdown (para el repo), en apps/api/parity-reports/."""

from __future__ import annotations

import json
import subprocess
from datetime import UTC, datetime
from pathlib import Path

from tests.parity.harness import Result, local_url, n8n_url

REPORTS = Path(__file__).resolve().parents[2] / "parity-reports"


def _git(*args: str) -> str:
    try:
        return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout.strip()  # noqa: S603, S607
    except (OSError, subprocess.CalledProcessError):
        return "?"


def _input(r: Result) -> str:
    parts = [f"{r.case.method} {r.case.path}"]
    if r.case.query:
        parts.append("?" + "&".join(f"{k}={v}" for k, v in r.case.query.items()))
    if r.case.body is not None:
        parts.append(
            "body="
            + (
                "<credenciales E2E>"
                if r.case.body == "__E2E_LOGIN__"
                else json.dumps(r.case.body, ensure_ascii=False)
            )
        )
    parts.append(f"auth={r.case.auth or 'sin token'}")
    return " ".join(parts)


def _output(side_status: int, side_ct: str, size: int) -> str:
    return f"{side_status} {side_ct or '-'} {size}B"


def write_report(results: list[Result], label: str) -> Path:
    REPORTS.mkdir(exist_ok=True)
    now = datetime.now(UTC).strftime("%Y-%m-%d %H:%M UTC")
    rows = [
        {
            "fecha": now,
            "etapa": label,
            "commit_base": _git("rev-parse", "--short", "HEAD"),
            "caso": r.case.id,
            "entrada": _input(r),
            "atendido_local_por": r.local.served_by,
            "salida_n8n": _output(r.n8n.status, r.n8n.content_type, r.n8n.size),
            "salida_local": _output(r.local.status, r.local.content_type, r.local.size),
            "resultado": "IGUAL"
            if r.equal and not r.intentional_found
            else ("IGUAL + DIF. A PROPÓSITO" if r.equal else "DISTINTO"),
            "diferencias": "; ".join(r.diffs),
            "diferencias_a_proposito": "; ".join(r.intentional_found),
            "nota": r.case.note,
        }
        for r in results
    ]
    (REPORTS / f"{label}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1) + "\n")
    ok = sum(1 for r in results if r.equal)
    md = [
        f"# Paridad n8n ↔ backend local · {label}",
        "",
        f"- Fecha: {now} · commit base `{rows[0]['commit_base'] if rows else '?'}`",
        f"- n8n: `{n8n_url()}` · local: `{local_url()}`",
        f"- **{ok}/{len(results)} iguales**",
        "",
        "| Caso | Entrada | Local atendido por | Salida n8n | Salida local | Resultado | Detalle |",
        "|---|---|---|---|---|---|---|",
    ]
    for row in rows:
        detail = row["diferencias"] or row["diferencias_a_proposito"] or ""
        md.append(
            f"| {row['caso']} | `{row['entrada']}` | {row['atendido_local_por']} | {row['salida_n8n']} | "
            f"{row['salida_local']} | {row['resultado']} | {detail.replace('|', '/')} |"
        )
    path = REPORTS / f"{label}.md"
    path.write_text("\n".join(md) + "\n")
    return path
