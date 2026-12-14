"""Clasifica las columnas `timestamp without time zone` de la base (doc 12, §3).

Para cada columna arma la evidencia y una propuesta de convención (`local`, `utc`, `mixed`, `civil`):

1. Quién la escribe y cómo, leyendo:
   - el DEFAULT de la columna y los triggers de la tabla (`NEW.col := now()`),
   - las funciones de la base (INSERT/UPDATE dentro de plpgsql/sql),
   - los workflows de n8n (SQL de los nodos Postgres y el mapeo de columnas de insert/update/upsert).
2. Una muestra de la base: solo la distribución por hora del día (nunca los valores), para ver si la
   actividad cae en horario de la clínica leída como hora local o leída como UTC, y si son todas 00:00
   (fecha civil guardada como timestamp).

Solo lee. Salida: docs/backend-migration/inventario/columnas-fecha.{md,json}. La propuesta se revisa al
migrar cada módulo y lo confirmado pasa a apps/api/src/invokeia/core/dates/legacy_columns.py.

Uso: pnpm migration:dates [--src <carpeta de workflows>] [--no-sample]
"""

from __future__ import annotations

import argparse
import asyncio
import json
import re
import sys
from collections import Counter, defaultdict
from dataclasses import asdict, dataclass, field
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

import asyncpg

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "docs/backend-migration/inventario"
sys.path.insert(0, str(ROOT / "apps/api/src"))

from invokeia.settings import get_settings  # noqa: E402

NOW_FUNCS = r"(now\s*\(\s*\)|current_timestamp|localtimestamp|clock_timestamp\s*\(\s*\)|transaction_timestamp\s*\(\s*\)|statement_timestamp\s*\(\s*\))"
RE_ZONE = re.compile(r"at\s+time\s+zone\s+'([^']+)'|timezone\s*\(\s*'([^']+)'", re.I)
RE_NOW = re.compile(NOW_FUNCS, re.I)
RE_PARAM = re.compile(r"^\$(\d+)(::[\w ]+)?$")
RE_IDENT = r'(?:"?[\w]+"?\.)?"?([\w]+)"?'

# ───────────────────────────── evidencia ─────────────────────────────


@dataclass
class Writer:
    source: str  # default | trigger | function | workflow | workflow-mapping
    where: str
    kind: str  # utc | local | civil-utc | app | other
    expr: str
    active: bool = True


@dataclass
class Column:
    table: str
    column: str
    default: str | None
    writers: list[Writer] = field(default_factory=list)
    sample_n: int = 0
    midnight_share: float | None = None
    hours: list[int] = field(default_factory=lambda: [0] * 24)
    share_local_hours: float | None = None  # si se lee como hora local: % en horario de la clínica
    share_utc_hours: float | None = None  # si se lee como UTC: % en horario de la clínica
    sample_says: str | None = None
    proposal: str = "revisar"
    assume: str | None = None
    confidence: str = "baja"
    reason: str = ""


def classify_expr(expr: str, replacements: list[str] | None = None) -> str:
    """Tipo de valor que una expresión SQL (o de n8n) deja en una columna sin zona."""
    e = re.sub(r"\s+", " ", expr.strip().lstrip("=")).strip()
    low = e.lower()
    if not low or low == "null" or low.startswith("excluded."):
        return ""
    if m := RE_PARAM.match(low):
        if replacements and int(m.group(1)) <= len(replacements):
            return classify_expr(replacements[int(m.group(1)) - 1])
        return "app"
    zones = [z or y for z, y in RE_ZONE.findall(e)]
    if zones:
        return "utc" if all(z.upper() in ("UTC", "ETC/UTC", "GMT") for z in zones) else "local"
    if "{{" in e:
        if re.search(r"\$now|DateTime\.now|\$today|\.toFormat\(", e):
            return "local"
        if re.search(r"toISOString\(|new Date\(", e):
            return "utc"
        return "app"
    if RE_NOW.search(low):
        return "utc"
    if re.search(r"\bcurrent_date\b", low):
        return "civil-utc"
    return "other"


# ───────────────────────── parseo liviano de SQL ─────────────────────────


def _scan(s: str, i: int, stop: re.Pattern[str] | None = None, close: bool = False) -> int:
    """Avanza desde i respetando comillas, {{ }} y paréntesis. Con close=True termina en el ')' que cierra;
    si no, en el primer `stop` (regex) o ';' a profundidad 0."""
    depth = 0
    n = len(s)
    while i < n:
        c = s[i]
        if s.startswith("{{", i):
            j = s.find("}}", i + 2)
            i = n if j < 0 else j + 2
            continue
        if c == "'":
            j = i + 1
            while j < n and not (s[j] == "'" and (j + 1 >= n or s[j + 1] != "'")):
                j += 2 if s[j] == "'" else 1
            i = j + 1
            continue
        if c == "(":
            depth += 1
        elif c == ")":
            if depth == 0 and close:
                return i
            depth -= 1
        elif depth == 0 and not close:
            if c == ";":
                return i
            if stop and stop.match(s, i) and (i == 0 or not (s[i - 1].isalnum() or s[i - 1] == "_")):
                return i
        i += 1
    return n


def _split_top(s: str) -> list[str]:
    parts, depth, cur, i, n = [], 0, [], 0, len(s)
    while i < n:
        if s.startswith("{{", i):
            j = s.find("}}", i + 2)
            j = n if j < 0 else j + 2
            cur.append(s[i:j])
            i = j
            continue
        c = s[i]
        if c == "'":
            j = i + 1
            while j < n and not (s[j] == "'" and (j + 1 >= n or s[j + 1] != "'")):
                j += 2 if s[j] == "'" else 1
            cur.append(s[i : j + 1])
            i = j + 1
            continue
        if c == "(":
            depth += 1
        elif c == ")":
            depth -= 1
        if c == "," and depth == 0:
            parts.append("".join(cur).strip())
            cur = []
        else:
            cur.append(c)
        i += 1
    if "".join(cur).strip():
        parts.append("".join(cur).strip())
    return parts


RE_UPDATE = re.compile(rf"\bupdate\s+(?:only\s+)?{RE_IDENT}(?:\s+(?:as\s+)?\w+)?\s+set\b", re.I)
RE_INSERT = re.compile(rf"\binsert\s+into\s+{RE_IDENT}(?:\s+as\s+\w+)?\s*\(", re.I)
RE_CONFLICT_SET = re.compile(r"\bdo\s+update\s+set\b", re.I)
RE_SET_END = re.compile(r"(where|from|returning)\b", re.I)
RE_SELECT_END = re.compile(r"(from|where|on\s+conflict|returning|union)\b", re.I)


def _assignments(s: str, start: int) -> list[tuple[str, str]]:
    end = _scan(s, start, RE_SET_END)
    out = []
    for part in _split_top(s[start:end]):
        if m := re.match(r'\s*(?:\w+\.)?"?(\w+)"?\s*=\s*(.+)$', part, re.S):
            out.append((m.group(1).lower(), m.group(2)))
    return out


def sql_writes(sql: str) -> list[tuple[str, str, str]]:
    """(tabla, columna, expresión) de cada INSERT/UPDATE/ON CONFLICT del texto."""
    out: list[tuple[str, str, str]] = []
    for m in RE_UPDATE.finditer(sql):
        table = m.group(1).lower()
        out += [(table, c, e) for c, e in _assignments(sql, m.end())]
    for m in RE_INSERT.finditer(sql):
        table = m.group(1).lower()
        close = _scan(sql, m.end(), close=True)
        cols = [re.sub(r'[\s"]', "", c).lower() for c in _split_top(sql[m.end() : close])]
        rest = sql[close + 1 :]
        if v := re.match(r"\s*values\s*\(", rest, re.I):
            vstart = close + 1 + v.end()
            vals = _split_top(sql[vstart : _scan(sql, vstart, close=True)])
        elif v := re.match(r"\s*select\b", rest, re.I):
            sstart = close + 1 + v.end()
            vals = _split_top(sql[sstart : _scan(sql, sstart, RE_SELECT_END)])
            vals = [re.sub(r"\s+as\s+\w+\s*$", "", x, flags=re.I) for x in vals]
        else:
            vals = []
        if len(vals) == len(cols):
            out += [(table, c, e) for c, e in zip(cols, vals, strict=True)]
        stmt_end = _scan(sql, close + 1)
        if cm := RE_CONFLICT_SET.search(sql, close, stmt_end if stmt_end > close else len(sql)):
            out += [(table, c, e) for c, e in _assignments(sql, cm.end())]
    return out


def n8n_replacements(raw: Any) -> list[str] | None:
    if not isinstance(raw, str) or not raw.strip():
        return None
    s = raw.strip().lstrip("=").strip()
    if s.startswith("{{") and s.endswith("}}"):
        inner = s[2:-2].strip()
        if inner.startswith("[") and inner.endswith("]"):
            return ["{{ " + x + " }}" for x in _split_top(inner[1:-1])]
        return None
    return _split_top(s)


# ─────────────────────────────── fuentes ───────────────────────────────


def workflow_writers(src: Path) -> list[tuple[str, str, Writer]]:
    found: list[tuple[str, str, Writer]] = []
    for f in sorted(src.glob("*.json")):
        try:
            wf = json.loads(f.read_text())
        except (OSError, json.JSONDecodeError):
            continue
        if wf.get("isArchived"):
            continue
        active = bool(wf.get("active"))
        for node in wf.get("nodes", []):
            if not node.get("type", "").endswith("postgres"):
                continue
            p = node.get("parameters", {})
            where = f"{wf.get('name')} › {node.get('name')}"
            op = p.get("operation", "executeQuery")
            if op == "executeQuery" and isinstance(p.get("query"), str):
                reps = n8n_replacements(p.get("options", {}).get("queryReplacement"))
                for table, col, expr in sql_writes(p["query"]):
                    if kind := classify_expr(expr, reps):
                        found.append((table, col, Writer("workflow", where, kind, _short(expr), active)))
            elif op in ("insert", "update", "upsert"):
                table = p.get("table", {})
                table = (table.get("value") if isinstance(table, dict) else table) or ""
                mapping = (p.get("columns") or {}).get("value") or {}
                for col, expr in mapping.items():
                    if isinstance(expr, str) and (kind := classify_expr(expr)):
                        found.append(
                            (
                                table.lower(),
                                col.lower(),
                                Writer("workflow-mapping", where, kind, _short(expr), active),
                            )
                        )
    return found


def _short(expr: str) -> str:
    e = re.sub(r"\s+", " ", expr.strip())
    return e if len(e) <= 110 else e[:107] + "…"


async def db_evidence(conn: asyncpg.Connection, sample: bool) -> dict[tuple[str, str], Column]:
    rows = await conn.fetch(
        """SELECT c.table_name, c.column_name, c.column_default
             FROM information_schema.columns c
             JOIN information_schema.tables t USING (table_schema, table_name)
            WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
              AND c.data_type = 'timestamp without time zone'
            ORDER BY 1, c.ordinal_position"""
    )
    cols = {
        (r["table_name"], r["column_name"]): Column(r["table_name"], r["column_name"], r["column_default"])
        for r in rows
    }
    for c in cols.values():
        if c.default and (kind := classify_expr(c.default)):
            c.writers.append(Writer("default", "DEFAULT", kind, _short(c.default)))

    # Triggers: NEW.col := expr
    trig = await conn.fetch(
        """SELECT tg.tgrelid::regclass::text AS tbl, tg.tgname, p.proname, p.prosrc
             FROM pg_trigger tg JOIN pg_proc p ON p.oid = tg.tgfoid
            WHERE NOT tg.tgisinternal AND tg.tgrelid::regclass::text NOT LIKE '%.%'"""
    )
    for r in trig:
        for col, expr in re.findall(r"\bNEW\s*\.\s*\"?(\w+)\"?\s*:?=\s*([^;]+);", r["prosrc"], re.I):
            key = (r["tbl"].strip('"'), col.lower())
            if key in cols and (kind := classify_expr(expr)):
                cols[key].writers.append(
                    Writer("trigger", f"{r['tgname']} → {r['proname']}()", kind, _short(expr))
                )

    # Funciones: INSERT/UPDATE en su cuerpo
    funcs = await conn.fetch(
        """SELECT p.proname, p.prosrc FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
            WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p')"""
    )
    for r in funcs:
        for table, col, expr in sql_writes(r["prosrc"] or ""):
            if (table, col) in cols and (kind := classify_expr(expr)):
                cols[(table, col)].writers.append(Writer("function", f"{r['proname']}()", kind, _short(expr)))

    if sample:
        await conn.execute("SET statement_timeout = '5s'")
        for c in cols.values():
            q = (
                f"SELECT extract(hour FROM v)::int AS h, count(*) AS n, count(*) FILTER (WHERE v::time = time '00:00') AS m "
                f'FROM (SELECT "{c.column}" AS v FROM public."{c.table}" WHERE "{c.column}" IS NOT NULL LIMIT 5000) s GROUP BY 1'
            )
            try:
                hist = await conn.fetch(q)
            except (asyncpg.PostgresError, TimeoutError):
                continue
            for h in hist:
                c.hours[h["h"]] = h["n"]
            c.sample_n = sum(c.hours)
            if c.sample_n:
                c.midnight_share = round(sum(h["m"] for h in hist) / c.sample_n, 3)
    return cols


# ─────────────────────────────── propuesta ───────────────────────────────

BUSINESS = (8, 20)  # horario típico de una clínica, en hora local: [8, 20)


def sample_verdict(c: Column, utc_offset_h: int) -> None:
    if c.sample_n < 50 or (c.midnight_share or 0) >= 0.95:
        return
    lo, hi = BUSINESS
    local = sum(c.hours[h] for h in range(lo, hi)) / c.sample_n
    as_utc = sum(c.hours[(h - utc_offset_h) % 24] for h in range(lo, hi)) / c.sample_n
    c.share_local_hours, c.share_utc_hours = round(local, 3), round(as_utc, 3)
    if local - as_utc >= 0.12:
        c.sample_says = "local"
    elif as_utc - local >= 0.12:
        c.sample_says = "utc"


def propose(c: Column) -> None:
    active = [w for w in c.writers if w.active]
    kinds = Counter(w.kind for w in active)
    definite = {k for k in kinds if k in ("utc", "local")}
    unknown = {k for k in kinds if k in ("app", "other")}
    s = c.sample_says

    if c.sample_n >= 20 and (c.midnight_share or 0) >= 0.95:
        c.proposal, c.confidence = "civil", "alta" if not definite - {"local"} else "media"
        c.reason = f"{c.midnight_share:.0%} de la muestra a las 00:00: es una fecha guardada como timestamp"
        return
    if not active:
        c.proposal = s or "revisar"
        c.confidence = "media" if s else "baja"
        c.reason = "nadie la escribe hoy (solo workflows inactivos o nada)" + (
            f"; la muestra dice {s}" if s else ""
        )
        return
    if len(definite) == 2:
        c.proposal = "mixed"
        c.assume = s or ("local" if kinds["local"] >= kinds["utc"] else "utc")
        c.confidence = "media"
        c.reason = f"escriben hora local ({kinds['local']}) y UTC ({kinds['utc']}); se lee como {c.assume}"
        return
    if len(definite) == 1:
        k = next(iter(definite))
        if s and s != k:
            c.proposal, c.assume, c.confidence = "mixed", s, "baja"
            c.reason = f"los escritores conocidos dejan {k} pero la muestra parece {s}" + (
                f"; además hay valores de la app ({kinds['app']})" if "app" in unknown else ""
            )
            return
        c.proposal = k
        c.confidence = "alta" if not unknown else "media"
        c.reason = (
            f"todos los escritores conocidos dejan {k}"
            + (
                f"; hay {sum(kinds[u] for u in unknown)} valor(es) de la app sin formato conocido"
                if unknown
                else ""
            )
            + ("; la muestra coincide" if s == k else "")
        )
        return
    c.proposal = s or "revisar"
    c.confidence = "media" if s else "baja"
    c.reason = "solo valores de la app (formato desconocido)" + (
        f"; la muestra dice {s}" if s else "; sin muestra concluyente"
    )


# ─────────────────────────────── salida ───────────────────────────────


def write_outputs(cols: list[Column], zone_name: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    data = {
        "generated_at": datetime.now(UTC).isoformat(timespec="seconds"),
        "zone": zone_name,
        "business_hours_local": list(BUSINESS),
        "columns": [asdict(c) for c in cols],
    }
    (OUT / "columnas-fecha.json").write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")

    by = Counter(c.proposal for c in cols)
    conf = Counter(c.confidence for c in cols)
    lines = [
        "# Columnas de fecha sin zona (`timestamp without time zone`)",
        "",
        "Generado por `pnpm migration:dates` (`scripts/migration/classify-date-columns.py`). **No editar a mano.**",
        "Es la **propuesta** de convención de cada columna para `apps/api/src/invokeia/core/dates/legacy_columns.py`",
        "([doc 12 §3](../12-modelo-de-fechas.md)); cada módulo la confirma antes de migrarse.",
        "",
        f"Zona de referencia: `{zone_name}`. Horario de clínica para leer la muestra: {BUSINESS[0]}:00–{BUSINESS[1]}:00 local.",
        "La muestra es solo la distribución por hora del día de hasta 5000 filas: no se leen valores.",
        "",
        f"**{len(cols)} columnas** · " + " · ".join(f"{k}: {v}" for k, v in sorted(by.items())),
        " · confianza " + " · ".join(f"{k}: {v}" for k, v in sorted(conf.items())),
        "",
        "| Convención | Qué guarda | Al leer | Al escribir |",
        "| --- | --- | --- | --- |",
        "| `local` | Hora de la clínica | `replace(tzinfo=zona)` | `astimezone(zona)` sin zona |",
        "| `utc` | Hora UTC (`now()` con la sesión en UTC) | `replace(tzinfo=UTC)` | `astimezone(UTC)` sin zona |",
        "| `mixed` | Las dos según quién escribió (error de datos de hoy) | con `assume` | con `assume` |",
        "| `civil` | Una fecha a las 00:00 | `date` | `date` a las 00:00 |",
        "",
        "## Resumen por tabla",
        "",
        "| Tabla | Columna | Propuesta | Confianza | Escritores activos | Muestra (n · %00:00 · horario local / UTC) | Motivo |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for c in cols:
        w = Counter(f"{x.source}:{x.kind}" for x in c.writers if x.active)
        ws = ", ".join(f"{k}×{v}" if v > 1 else k for k, v in sorted(w.items())) or "—"
        sm = "—"
        if c.sample_n:
            sm = f"{c.sample_n} · {c.midnight_share:.0%}"
            if c.share_local_hours is not None:
                sm += f" · {c.share_local_hours:.0%} / {c.share_utc_hours:.0%}"
        prop = f"`{c.proposal}`" + (f" (lee {c.assume})" if c.assume else "")
        lines.append(f"| {c.table} | {c.column} | {prop} | {c.confidence} | {ws} | {sm} | {c.reason} |")

    lines += ["", "## Escritores por columna", ""]
    per_table: dict[str, list[Column]] = defaultdict(list)
    for c in cols:
        if c.writers:
            per_table[c.table].append(c)
    for table in sorted(per_table):
        lines.append(f"### {table}")
        lines.append("")
        for c in per_table[table]:
            lines.append(f"- **{c.column}** → `{c.proposal}`")
            for x in c.writers:
                flag = "" if x.active else " _(inactivo)_"
                lines.append(
                    f"  - {x.source} · `{x.kind}` · {x.where}{flag}: `{x.expr.replace('|', '¦').replace('`', 'ʼ')}`"
                )
        lines.append("")
    (OUT / "columnas-fecha.md").write_text("\n".join(lines) + "\n")


async def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=str(ROOT / "sync_workflows_invokeia/workflows"))
    ap.add_argument("--no-sample", action="store_true")
    args = ap.parse_args()

    settings = get_settings()
    if settings.database_url is None:
        sys.exit("DATABASE_URL no está configurada (apps/api/.env)")
    url = settings.database_url.get_secret_value().replace("postgresql+asyncpg", "postgresql")
    conn = await asyncpg.connect(url, server_settings={"application_name": "invokeia-classify-dates"})
    try:
        await conn.execute("SET default_transaction_read_only = on")
        cols = await db_evidence(conn, sample=not args.no_sample)
        zone_name = (
            await conn.fetchval("SELECT timezone FROM public.clinic ORDER BY id LIMIT 1")
            or settings.default_timezone
        )
    finally:
        await conn.close()

    for table, col, w in workflow_writers(Path(args.src)):
        if (table, col) in cols:
            cols[(table, col)].writers.append(w)

    offset = ZoneInfo(zone_name).utcoffset(datetime.now(UTC).replace(tzinfo=None))
    offset_h = int(offset.total_seconds() // 3600) if offset else 0
    ordered = sorted(cols.values(), key=lambda c: (c.table, c.column))
    for c in ordered:
        sample_verdict(c, offset_h)
        propose(c)
    write_outputs(ordered, zone_name)
    by = Counter(c.proposal for c in ordered)
    print(f"{len(ordered)} columnas → " + ", ".join(f"{k} {v}" for k, v in sorted(by.items())))
    print(f"Escrito: {OUT / 'columnas-fecha.md'}")


if __name__ == "__main__":
    asyncio.run(main())
