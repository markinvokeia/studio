"""GET /v1/meta: el front enciende un adaptador solo si su operación figura acá."""

from collections.abc import Iterator

import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient

from invokeia import main
from invokeia.core.security import public
from invokeia.settings import get_settings


@pytest.fixture
def make_client(monkeypatch: pytest.MonkeyPatch) -> Iterator[object]:
    monkeypatch.setenv("N8N_BASE_URL", "http://n8n.test")
    router = APIRouter()

    @router.get("/users", operation_id="users.list")
    @public("prueba unitaria")
    async def users() -> list[str]:
        return []

    @router.get("/users/{id}", operation_id="users.get")
    @public("prueba unitaria")
    async def user(id: str) -> str:
        return id

    @router.get("/sin-adaptador")  # operationId automático: no es un adaptador
    @public("prueba unitaria")
    async def other() -> None:
        return None

    monkeypatch.setattr(main, "V1_ROUTERS", [router])

    def make(disabled: str = "") -> TestClient:
        monkeypatch.setenv("V1_DISABLED_OPERATIONS", disabled)
        get_settings.cache_clear()
        return TestClient(main.create_app())

    yield make
    get_settings.cache_clear()


def test_lista_las_operaciones_v1(make_client: object) -> None:
    r = make_client().get("/v1/meta")  # type: ignore[operator]
    assert r.status_code == 200
    body = r.json()
    assert body["api"] == "invokeia"
    assert "users.list" in body["operations"] and "users.get" in body["operations"]
    assert "meta" not in body["operations"]


def test_vuelta_atras_por_operacion(make_client: object) -> None:
    body = make_client("users.list").get("/v1/meta").json()  # type: ignore[operator]
    assert "users.list" not in body["operations"]
    assert "users.get" in body["operations"]


def test_meta_no_pide_token_ni_va_a_n8n(make_client: object) -> None:
    r = make_client().get("/v1/meta")  # type: ignore[operator]
    assert r.headers["x-served-by"] == "api"


def test_funciona_con_la_documentacion_apagada(make_client: object, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    body = make_client().get("/v1/meta").json()  # type: ignore[operator]
    assert "users.list" in body["operations"]
