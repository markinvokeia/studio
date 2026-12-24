"""API clínica local para trabajar en el visor 3D sin tocar DEV ni n8n (solo desarrollo).

Sirve los endpoints que usan el odontograma, el periodontograma y la estética sobre la copia local de DEV
(scripts/db/clone-dev-local.py), con las mismas funciones SQL que llaman los flujos de n8n: guardar desde la
app funciona de verdad, pero queda en este equipo. No envía correos ni mensajes. Lo que no conoce responde vacío.
La copia tiene datos de pacientes: pide usuario y clave (los de DEV, o demo@example.com / demo) y solo escucha
en 127.0.0.1.

    cd apps/dental3d && uv run python dev/clinic_api.py          # http://127.0.0.1:8020
    NEXT_PUBLIC_API_URL=http://127.0.0.1:8020 pnpm dev           # el front, en la raíz del repo
"""

# ruff: noqa: E501
import hashlib
import hmac
import json
import re
import time
from base64 import b64encode
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

import jwt
import psycopg
import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row

from dental3d.auth import verify_token
from dental3d.errors import AuthError
from dental3d.settings import get_settings

DATABASE_URL = get_settings().database_url
if urlsplit(DATABASE_URL).hostname not in ("127.0.0.1", "localhost"):
    raise SystemExit("Esta API escribe: solo puede usar una base de este equipo (DENTAL3D_DATABASE_URL)")
REPO = Path(__file__).resolve().parents[3]
CODES = sorted(set(re.findall(r":\s*'([A-Z][A-Z0-9_]+)'", (REPO / "src/constants/permissions.ts").read_text("utf-8"))))

app = FastAPI(title="Clínica local (caso 3D)")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3100"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ruta → (consulta, parámetros a partir del cuerpo o la query, clave con la que responde n8n)
ODONTOGRAMS = """
  SELECT s.id, s.paciente_id, s.fecha_sesion, s.descripcion, s.notas, s.estado_odontograma, s.doctor_id, u.name AS doctor_name,
         s.proximo_control_desc, s.fecha_proximo_control, s.tratamientos, s.appointment_id, '[]'::json AS archivos_adjuntos
  FROM sesiones s LEFT JOIN users u ON u.id = s.doctor_id WHERE s.paciente_id = %s::uuid ORDER BY s.fecha_sesion"""
READ = {
    "users/doctors": (
        "SELECT u.id, u.name, u.email, u.phone_number, u.is_active FROM users u JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active"
        " JOIN roles r ON r.id = ur.role_id AND r.name = 'medico' WHERE u.name ILIKE '%%' || %s || '%%'",
        ["search"],
    ),
    "roles/user_roles": (
        "SELECT ur.user_id, ur.role_id, ur.is_active, r.name, r.description FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = %s",
        ["user_id"],
    ),
    "perio/exams": ("SELECT perio_exams_list(NULLIF(%s, '')::uuid) AS exams", ["patient_id"]),
    "aesthetic/sessions": ("SELECT aesthetic_sessions_list(%s::uuid) AS sessions", ["patient_id"]),
    "measurement-units": ("SELECT * FROM measurement_units_list()", []),
    "services/units": ("SELECT * FROM service_units_list()", []),
    "services/aesthetic-config": ("SELECT * FROM service_aesthetic_config_list()", []),
    "services/consent-templates": ("SELECT * FROM service_consent_templates_list()", []),
}
WRITE = {
    "perio/exams/save": (
        "SELECT perio_exam_save(%s::jsonb, %s::uuid) AS exam",
        lambda b: [json.dumps(b.get("exam") or {})],
    ),
    "perio/exams/close": ("SELECT perio_exam_close(%s::bigint, %s::uuid) AS exam", lambda b: [b.get("id")]),
    "perio/exams/delete": ("SELECT * FROM perio_exam_delete(%s::bigint, %s::uuid)", lambda b: [b.get("id")]),
    "perio/exams/amend": (
        "SELECT perio_exam_amend(%s::bigint, %s, %s::uuid) AS exam",
        lambda b: [b.get("id"), b.get("body")],
    ),
    "aesthetic/sessions/save": (
        "SELECT aesthetic_session_save(%s::jsonb, %s::uuid) AS session",
        lambda b: [json.dumps(b.get("session") or {})],
    ),
    "aesthetic/sessions/delete": (
        "SELECT * FROM aesthetic_session_delete(%s::bigint, %s::uuid)",
        lambda b: [b.get("id")],
    ),
    "aesthetic/notes/add": (
        "SELECT aesthetic_note_add(%s::bigint, %s::jsonb, %s::uuid) AS session",
        lambda b: [b.get("session_id"), json.dumps({"body": b.get("body", ""), "kind": b.get("kind", "note")})],
    ),
}


def rows(sql: str, params: list[Any]) -> list[dict[str, Any]]:
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
        return conn.execute(sql, params).fetchall()  # type: ignore[arg-type]


def save_odontogram(form: dict[str, Any], actor: str) -> list[dict[str, Any]]:
    values = [
        form.get("fecha_sesion"),
        form.get("descripcion"),
        form.get("notas"),
        form.get("estado_odontograma"),
        form.get("doctor_id") or actor,
        form.get("plan_proxima_cita"),
        form.get("fecha_proxima_cita") or None,
    ]
    if form.get("id"):
        return rows(
            "UPDATE sesiones SET fecha_sesion=%s, descripcion=%s, notas=%s, estado_odontograma=%s::jsonb, doctor_id=%s,"
            " proximo_control_desc=%s, fecha_proximo_control=%s WHERE id=%s RETURNING id",
            [*values, form["id"]],
        )
    return rows(
        "INSERT INTO sesiones (fecha_sesion, descripcion, notas, estado_odontograma, doctor_id, proximo_control_desc,"
        " fecha_proximo_control, paciente_id) VALUES (%s,%s,%s,%s::jsonb,%s,%s,%s,%s) RETURNING id",
        [*values, form.get("paciente_id")],
    )


def user(user_id: str) -> dict[str, Any]:
    """Como /auth/me, más los permisos que la rama declara y la copia de DEV todavía no tiene cargados."""
    found = rows(
        "SELECT id::text, name, email, internal_id, is_active, can_browse_calendars FROM users WHERE id = %s", [user_id]
    )
    if not found:
        raise AuthError("El usuario del token no existe en la base local", "auth.invalid_token")
    permissions = [{"code": c, "name": c, "action": "read", "resource": c} for c in CODES]
    return {**found[0], "roles_and_permissions": [{"role_id": 0, "role_name": "local", "permissions": permissions}]}


def login(body: dict[str, Any]) -> Any:
    secret = get_settings().jwt_secret
    if secret is None:
        return JSONResponse({"message": "Falta JWT_SECRET en apps/dental3d/.env"}, 503)
    # El mismo hash que compara el flujo de login de n8n
    given = b64encode(hashlib.sha256(str(body.get("password") or "").encode()).digest()).decode()
    sql = "SELECT id::text, email, password FROM users WHERE lower(email) = lower(%s) AND is_active AND password IS NOT NULL"
    match = [u for u in rows(sql, [body.get("email") or ""]) if hmac.compare_digest(u["password"], given)]
    if not match:
        return JSONResponse({"message": "Correo o contraseña incorrectos"}, 401)
    claims = {"userId": match[0]["id"], "email": match[0]["email"], "iat": int(time.time()), "expiresIn": "24h"}
    return {"user": user(match[0]["id"]), "token": jwt.encode(claims, secret.get_secret_value(), "HS256")}


def users(q: dict[str, str]) -> dict[str, Any]:
    flag = ("true", "1")
    found = rows(
        "SELECT * FROM get_users_filtered(%s, %s, %s::timestamp, %s::timestamp, %s::int, %s::int, %s, %s, %s)",
        [q.get("search", ""), q.get("filter_type") or None, q.get("date_from") or None, q.get("date_to") or None, q.get("limit") or 100,
         q.get("page") or 1, q.get("only_debtors") in flag, q.get("only_active", "true") in flag, q.get("only_staff") in flag],
    )  # fmt: skip
    hidden = ("password", "password_setup_token", "token_expiry")
    return {
        "data": [{k: v for k, v in u.items() if k not in hidden} for u in found],
        "total": found[0]["total"] if found else 0,
    }


@app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def any_route(path: str, request: Request) -> Any:
    path = path.removeprefix("webhook/").strip("/")
    query = dict(request.query_params)
    body: dict[str, Any] = {}
    if request.method != "GET":
        if "form" in request.headers.get("content-type", ""):
            body = {k: v for k, v in (await request.form()).items() if isinstance(v, str)}
        elif raw := await request.body():
            body = json.loads(raw)
    try:
        if path == "api/auth/login":
            return login(body)
        actor = verify_token(request.headers.get("authorization", "")[7:].strip(), get_settings()).id
        if path == "auth/me":
            return jsonable(user(actor))
        if path == "users":
            return jsonable(users(query))
        if path in ("sedes", "config/sedes"):
            return jsonable(rows("SELECT id, clinic_id, name, is_active FROM sedes", []))
        if path == "users/active-sede":
            return rows("SELECT active_sede_id FROM users WHERE id = %s", [actor])
        if path == "patient_odontograms":
            return jsonable(rows(ODONTOGRAMS, [query.get("user_id")]))
        if path == "upsert_odontogram":
            return save_odontogram(body, actor)
        if path in READ and request.method == "GET":
            sql, keys = READ[path]
            return jsonable(rows(sql, [query.get(k, "") for k in keys]))
        if path in WRITE:
            sql, build = WRITE[path]
            return jsonable(rows(sql, [*build(body), actor]))
    except AuthError as exc:
        return JSONResponse({"message": str(exc)}, 401)
    except psycopg.Error as exc:
        return JSONResponse({"message": str(exc).splitlines()[0]}, 400)
    return []


def jsonable(value: Any) -> Any:
    return json.loads(json.dumps(value, default=lambda v: v.isoformat() if hasattr(v, "isoformat") else str(v)))


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8020, log_level="warning")
