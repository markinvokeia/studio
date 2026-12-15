"""Los errores RFC 9457 conservan las cabeceras que exige HTTP (lo encontró Schemathesis)."""

from collections.abc import Iterator

import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient

from invokeia import main
from invokeia.core.errors import AuthenticationError, RateLimited
from invokeia.core.security import public
from invokeia.settings import get_settings


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("N8N_BASE_URL", "http://n8n.test")
    get_settings.cache_clear()
    router = APIRouter()

    @router.get("/privado")
    @public("prueba unitaria")
    async def privado() -> None:
        raise AuthenticationError("Falta el token")

    @router.get("/limite")
    @public("prueba unitaria")
    async def limite() -> None:
        raise RateLimited("Esperá un momento", headers={"Retry-After": "30"})

    monkeypatch.setattr(main, "V1_ROUTERS", [router])
    yield TestClient(main.create_app())
    get_settings.cache_clear()


def test_405_trae_allow(client: TestClient) -> None:
    r = client.post("/v1/privado")
    assert r.status_code == 405
    assert r.headers["allow"] == "GET"
    assert r.headers["content-type"].startswith("application/problem+json")


def test_401_trae_www_authenticate(client: TestClient) -> None:
    r = client.get("/v1/privado")
    assert r.status_code == 401 and r.headers["www-authenticate"] == "Bearer"


def test_cabeceras_propias_de_un_error(client: TestClient) -> None:
    r = client.get("/v1/limite")
    assert r.status_code == 429 and r.headers["retry-after"] == "30"
