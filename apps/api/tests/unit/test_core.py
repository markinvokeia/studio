"""Núcleo: errores RFC 9457, límite de tamaño, registro de pasos y redacción de datos sensibles."""

from collections.abc import Iterator

import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient
from pydantic import BaseModel

from invokeia import main
from invokeia.core.errors import Conflict
from invokeia.core.execution import Run, current_run, end_run, flow, redact, start_run, step
from invokeia.core.security import public
from invokeia.settings import get_settings


class Body(BaseModel):
    name: str
    age: int


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("N8N_BASE_URL", "http://n8n.test")
    monkeypatch.setenv("MAX_BODY_MB", "1")
    get_settings.cache_clear()
    router = APIRouter()

    @router.post("/conflict")
    @public("prueba unitaria")
    async def conflict() -> None:
        raise Conflict("El horario se superpone con otra cita", code="appointment.overlap")

    @router.post("/validate")
    @public("prueba unitaria")
    async def validate(body: Body) -> Body:
        return body

    @router.get("/boom")
    @public("prueba unitaria")
    async def boom() -> None:
        raise RuntimeError("detalle interno que no tiene que salir")

    monkeypatch.setattr(main, "V1_ROUTERS", [router])
    app = main.create_app()
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c
    get_settings.cache_clear()


def test_error_de_negocio_en_rfc9457(client: TestClient) -> None:
    r = client.post("/v1/conflict")
    assert r.status_code == 409
    assert r.headers["content-type"].startswith("application/problem+json")
    b = r.json()
    assert b["type"].endswith("/appointment.overlap")
    assert b["title"] == "Conflicto"
    assert b["detail"] == "El horario se superpone con otra cita"
    assert b["code"] == "appointment.overlap"
    assert b["instance"] == "/v1/conflict"
    assert b["request_id"] == r.headers["x-request-id"]


def test_validacion_es_422_con_un_error_por_campo(client: TestClient) -> None:
    r = client.post("/v1/validate", json={"name": "Ana", "age": "no-es-numero"})
    assert r.status_code == 422
    b = r.json()
    assert b["code"] == "validation_error"
    assert [e["field"] for e in b["errors"]] == ["age"]


def test_error_inesperado_no_filtra_detalles(client: TestClient) -> None:
    r = client.get("/v1/boom")
    assert r.status_code == 500
    assert "detalle interno" not in r.text
    assert r.json()["code"] == "internal_error"


def test_ruta_inexistente_fuera_del_gateway_es_404_rfc9457(client: TestClient) -> None:
    r = client.get("/v1/no-existe")
    assert r.status_code == 404
    assert r.json()["code"] == "not_found"


def test_pedido_demasiado_grande_es_413(client: TestClient) -> None:
    r = client.post(
        "/v1/validate", content=b"x" * (1024 * 1024 + 1), headers={"content-type": "application/json"}
    )
    assert r.status_code == 413
    assert r.json()["code"] == "payload_too_large"


async def test_pasos_con_nombre_del_nodo_y_paso_que_fallo() -> None:
    run = Run(id="00000000-0000-0000-0000-000000000001", kind="http", entry="POST /v1/x")
    token = start_run(run)

    @flow("All Appointment Workflows")
    async def caso() -> None:
        async with step("Check Overlap") as s:
            s.detail(branch="free")
        async with step("Upsert Appointment"):
            raise ValueError("falló el insert")

    try:
        with pytest.raises(ValueError):
            await caso()
    finally:
        end_run(token)
    assert current_run() is None
    assert run.flow == "All Appointment Workflows"
    assert [(s.seq, s.name, s.status) for s in run.steps] == [
        (1, "Check Overlap", "ok"),
        (2, "Upsert Appointment", "error"),
    ]
    assert run.steps[0].details == {"branch": "free"}
    assert run.error_step == "Upsert Appointment"
    assert "falló el insert" in (run.steps[1].stack or "")


def test_redaccion_de_datos_sensibles() -> None:
    data = {
        "email": "a@b.c",
        "password": "x",
        "nested": [{"token": "t", "Authorization": "Bearer y"}],
        "ok": 1,
    }
    assert redact(data) == {
        "email": "a@b.c",
        "password": "***",
        "nested": [{"token": "***", "Authorization": "***"}],
        "ok": 1,
    }
