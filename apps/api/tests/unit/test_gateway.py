"""Gateway: reenvía a n8n sin cambiar nada y marca quién atendió. Sin red: n8n simulado con respx."""

from collections.abc import Iterator

import httpx
import pytest
import respx
from fastapi import APIRouter
from fastapi.testclient import TestClient

from invokeia import main
from invokeia.core.security import public
from invokeia.gateway import proxy
from invokeia.settings import get_settings

N8N = "http://n8n.test"


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("N8N_BASE_URL", N8N)
    get_settings.cache_clear()
    proxy._client = None
    migrated = APIRouter()

    @migrated.get("/migrada")
    @public("prueba unitaria")
    async def migrada() -> dict[str, str]:
        return {"desde": "python"}

    monkeypatch.setattr(main, "V1_ROUTERS", [migrated])
    with TestClient(main.create_app()) as c:
        yield c
    get_settings.cache_clear()


@respx.mock
def test_reenvia_metodo_ruta_query_cuerpo_y_token(client: TestClient) -> None:
    route = respx.post(f"{N8N}/webhook/appointments/upsert").mock(
        return_value=httpx.Response(201, json={"ok": True}, headers={"x-n8n": "1"})
    )
    r = client.post(
        "/webhook/appointments/upsert?x=1&x=2", json={"a": 1}, headers={"Authorization": "Bearer t"}
    )
    assert r.status_code == 201
    assert r.json() == {"ok": True}
    assert r.headers["x-n8n"] == "1"
    assert r.headers["x-served-by"] == "n8n"
    assert r.headers["x-request-id"]
    sent = route.calls.last.request
    assert sent.url.params.get_list("x") == ["1", "2"]
    assert sent.headers["authorization"] == "Bearer t"
    assert sent.content == b'{"a":1}'
    assert sent.headers["host"] == "n8n.test"  # el Host es el de n8n, no el del gateway


@respx.mock
def test_conserva_binarios_y_cabeceras_repetidas(client: TestClient) -> None:
    png = b"\x89PNG\r\n\x1a\n" + bytes(range(256))
    respx.get(f"{N8N}/webhook/clinic/logo").mock(
        return_value=httpx.Response(
            200,
            content=png,
            headers=[("content-type", "image/png"), ("set-cookie", "a=1"), ("set-cookie", "b=2")],
        )
    )
    r = client.get("/webhook/clinic/logo")
    assert r.content == png
    assert r.headers["content-type"] == "image/png"
    assert r.headers.get_list("set-cookie") == ["a=1", "b=2"]


@respx.mock
def test_no_duplica_cors_de_n8n(client: TestClient) -> None:
    respx.get(f"{N8N}/webhook/clinic").mock(
        return_value=httpx.Response(200, json={}, headers={"access-control-allow-origin": "*"})
    )
    r = client.get("/webhook/clinic", headers={"Origin": "http://localhost:3000"})
    assert r.headers.get_list("access-control-allow-origin") == ["http://localhost:3000"]


@respx.mock
def test_errores_de_n8n_pasan_tal_cual(client: TestClient) -> None:
    respx.post(f"{N8N}/webhook/api/auth/login").mock(
        return_value=httpx.Response(401, json={"message": "Invalid credentials"})
    )
    r = client.post("/webhook/api/auth/login", json={})
    assert r.status_code == 401
    assert r.json() == {"message": "Invalid credentials"}


@respx.mock
def test_n8n_caido_responde_502_en_formato_rfc9457(client: TestClient) -> None:
    respx.get(f"{N8N}/webhook/clinic").mock(side_effect=httpx.ConnectError("caído"))
    r = client.get("/webhook/clinic")
    assert r.status_code == 502
    assert r.headers["content-type"].startswith("application/problem+json")
    body = r.json()
    assert body["status"] == 502
    assert body["code"] == "gateway.n8n_unreachable"
    assert body["type"].endswith("/gateway.n8n_unreachable")
    assert body["detail"] == body["message"] == "No se pudo contactar a n8n"  # message: compat con api.ts
    assert body["instance"] == "/webhook/clinic"
    assert body["request_id"] == r.headers["x-request-id"]


@respx.mock
def test_ruta_migrada_la_atiende_python(client: TestClient) -> None:
    r = client.get("/v1/migrada")
    assert r.json() == {"desde": "python"}
    assert r.headers["x-served-by"] == "api"


def test_preflight_cors_no_llega_a_n8n(client: TestClient) -> None:
    r = client.options(
        "/webhook/auth/me",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization",
        },
    )
    assert r.status_code == 200
    assert r.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_origen_no_permitido_no_recibe_cors(client: TestClient) -> None:
    r = client.options(
        "/webhook/auth/me",
        headers={
            "Origin": "https://malicioso.example",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert "access-control-allow-origin" not in r.headers


@respx.mock
def test_cuerpo_se_reenvia_con_content_length_no_chunked(client: TestClient) -> None:
    route = respx.post(f"{N8N}/webhook/patients/upload").mock(return_value=httpx.Response(200, json={}))
    archivo = b"x" * 300_000
    client.post("/webhook/patients/upload", files={"file": ("a.pdf", archivo, "application/pdf")})
    sent = route.calls.last.request
    assert "transfer-encoding" not in sent.headers
    assert int(sent.headers["content-length"]) == len(sent.content)
    assert archivo in sent.content


async def test_cliente_que_corta_no_es_error_inesperado() -> None:
    from starlette.requests import Request

    async def receive() -> dict[str, object]:
        return {"type": "http.disconnect"}

    scope = {"type": "http", "method": "POST", "path": "/webhook/x", "headers": [], "query_string": b""}
    resp = await proxy.proxy_to_n8n(Request(scope, receive), "x")
    assert resp.status_code == proxy.CLIENT_CLOSED_REQUEST
