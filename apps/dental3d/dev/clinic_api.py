"""API clínica de mentira para probar el visor con el caso completo, sin DEV ni n8n (solo desarrollo).

Sirve los endpoints que usan el odontograma, el periodontograma y la estética sobre la base local
`clinica_caso`, con las mismas funciones SQL que llaman los flujos de n8n: guardar desde la app funciona
de verdad, pero queda en local. Lo que no conoce responde vacío. Cualquier correo y contraseña entran como
la doctora local, así que solo escucha en 127.0.0.1.

    cd apps/dental3d && uv run python dev/clinic_api.py          # http://127.0.0.1:8020
    NEXT_PUBLIC_API_URL=http://127.0.0.1:8020 pnpm dev           # el front, en la raíz del repo
"""

# ruff: noqa: E501
import json
import re
import time
from pathlib import Path
from typing import Any

import jwt
import psycopg
import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row

from dental3d.settings import get_settings

DATABASE_URL = "postgresql://dental3d@localhost:5433/clinica_caso"
DOCTOR_ID = "00000000-0000-4000-8000-00000000d0c0"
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
    "users": (
        "SELECT id::text, id::text AS user_id, name, email, is_active, sex, birthday AS birth_date FROM users"
        " WHERE id <> '00000000-0000-4000-8000-00000000d0c0' AND (id::text = %s OR name ILIKE '%%' || %s || '%%')",
        ["search", "search"],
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


def save_odontogram(form: dict[str, Any]) -> list[dict[str, Any]]:
    values = [
        form.get("fecha_sesion"),
        form.get("descripcion"),
        form.get("notas"),
        form.get("estado_odontograma"),
        form.get("doctor_id") or DOCTOR_ID,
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


def user() -> dict[str, Any]:
    doctor = rows("SELECT id::text, name, email FROM users WHERE id = %s", [DOCTOR_ID])[0]
    permissions = [{"code": c, "name": c, "action": "read", "resource": c} for c in CODES]
    return {**doctor, "roles_and_permissions": [{"role_id": 1, "role_name": "medico", "permissions": permissions}]}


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
            secret = get_settings().jwt_secret
            if secret is None:
                return JSONResponse({"message": "Falta JWT_SECRET en apps/dental3d/.env"}, 503)
            claims = {
                "userId": DOCTOR_ID,
                "email": "paula.roldan@example.com",
                "iat": int(time.time()),
                "expiresIn": "24h",
            }
            return {"user": user(), "token": jwt.encode(claims, secret.get_secret_value(), "HS256")}
        if path == "auth/me":
            return user()
        if path in ("sedes", "config/sedes"):
            return jsonable(rows("SELECT id, clinic_id, name, is_active FROM sedes", []))
        if path == "users/active-sede":
            return rows("SELECT active_sede_id FROM users WHERE id = %s", [DOCTOR_ID])
        if path == "patient_odontograms":
            return jsonable(rows(ODONTOGRAMS, [query.get("user_id")]))
        if path == "upsert_odontogram":
            return save_odontogram(body)
        if path in READ and request.method == "GET":
            sql, keys = READ[path]
            found = jsonable(rows(sql, [query.get(k, "") for k in keys]))
            return {"data": found, "total": len(found)} if path == "users" else found
        if path in WRITE:
            sql, build = WRITE[path]
            return jsonable(rows(sql, [*build(body), DOCTOR_ID]))
    except psycopg.Error as exc:
        return JSONResponse({"message": str(exc).splitlines()[0]}, 400)
    return []


def jsonable(value: Any) -> Any:
    return json.loads(json.dumps(value, default=lambda v: v.isoformat() if hasattr(v, "isoformat") else str(v)))


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8020, log_level="warning")
