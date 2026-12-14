"""Documentación de la API: visible en local, apagada en producción, y el listado de rutas migradas."""

from collections.abc import Iterator

import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient

from invokeia import main
from invokeia.settings import get_settings


def _client(monkeypatch: pytest.MonkeyPatch, app_env: str) -> TestClient:
    monkeypatch.setenv("N8N_BASE_URL", "http://n8n.test")
    monkeypatch.setenv("APP_ENV", app_env)
    monkeypatch.setenv("GATEWAY_FORCE_N8N", "GET /auth/me")
    get_settings.cache_clear()
    migrated = APIRouter(tags=["auth"])

    @migrated.post("/api/auth/login", summary="Login")
    async def login() -> dict[str, str]:
        return {}

    monkeypatch.setattr(main, "MIGRATED_ROUTERS", [migrated])
    return TestClient(main.create_app())


@pytest.fixture(autouse=True)
def _reset() -> Iterator[None]:
    yield
    get_settings.cache_clear()


def test_swagger_y_redoc_en_local(monkeypatch: pytest.MonkeyPatch) -> None:
    c = _client(monkeypatch, "local")
    assert c.get("/_docs").status_code == 200
    assert c.get("/_redoc").status_code == 200
    schema = c.get("/_openapi.json").json()
    assert "/webhook/api/auth/login" in schema["paths"]
    assert schema["components"]["securitySchemes"]["bearerAuth"]["scheme"] == "bearer"


def test_la_ruta_comodin_del_gateway_no_aparece_en_la_documentacion(monkeypatch: pytest.MonkeyPatch) -> None:
    schema = _client(monkeypatch, "local").get("/_openapi.json").json()
    assert not any("{path" in p for p in schema["paths"])


def test_en_produccion_la_documentacion_se_apaga(monkeypatch: pytest.MonkeyPatch) -> None:
    c = _client(monkeypatch, "production")
    # Sin documentación, esas rutas no existen (y no van al gateway porque no empiezan con /webhook).
    assert c.get("/_docs").status_code == 404
    assert c.get("/_openapi.json").status_code == 404
    assert c.get("/_gateway/routes").status_code == 404


def test_gateway_routes_lista_lo_migrado_y_lo_forzado(monkeypatch: pytest.MonkeyPatch) -> None:
    body = _client(monkeypatch, "local").get("/_gateway/routes").json()
    assert body["python"] == [
        {"method": "POST", "path": "/api/auth/login", "name": "Login", "tags": ["auth"]}
    ]
    assert body["forced_to_n8n"] == ["GET /auth/me"]
