"""Seguridad base (f0-feat0.10): JWT de n8n, permisos por endpoint, @public y catálogo con bitset."""

from __future__ import annotations

import json
import re
import time
from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

import jwt
import pytest
from fastapi import APIRouter, Depends, FastAPI
from fastapi.testclient import TestClient

from invokeia import main
from invokeia.core.security import CurrentUser, Perm, Principal, public, require
from invokeia.core.security import auth as auth_mod
from invokeia.core.security.auth import assert_routes_protected, unprotected_routes
from invokeia.core.security.bitset import UnknownPermissionError, decode, encode
from invokeia.core.security.perms import CATALOG_VERSION, INDEX
from invokeia.core.security.tokens import parse_duration, verify_token
from invokeia.settings import get_settings

REPO = Path(__file__).resolve().parents[4]
SECRET = "secreto-de-prueba-que-no-es-el-real-de-dev-0123456789"  # noqa: S105
USER = "283f09c7-7ba6-4eed-ad56-7b3be0c19909"


CanList = Annotated[Principal, Depends(require(Perm.USERS_VIEW_LIST))]
CanSave = Annotated[Principal, Depends(require(Perm.USERS_CREATE, Perm.USERS_UPDATE, mode="any"))]
CanPurge = Annotated[Principal, Depends(require(Perm.USERS_VIEW_LIST, Perm.USERS_UPDATE))]


def n8n_token(**overrides: object) -> str:
    """Un token con la forma exacta del que emite hoy *User Login Workflow* (sin exp)."""
    claims: dict[str, object] = {"userId": USER, "email": "e2e@invokeia.test", "expiresIn": "24h"}
    claims["iat"] = int(time.time())
    claims.update(overrides)
    return jwt.encode({k: v for k, v in claims.items() if v is not None}, SECRET, algorithm="HS256")


@pytest.fixture(autouse=True)
def _settings(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("N8N_BASE_URL", "http://n8n.test")
    monkeypatch.setenv("JWT_SECRET", SECRET)
    get_settings.cache_clear()
    auth_mod.clear_auth_cache()
    yield
    get_settings.cache_clear()
    auth_mod.clear_auth_cache()


# ------------------------------------------------------------------ token


def test_acepta_el_token_de_n8n() -> None:
    claims = verify_token(n8n_token())
    assert claims.user_id == USER
    assert claims.email == "e2e@invokeia.test"
    assert claims.expires_at - claims.issued_at == 24 * 3600


def test_el_token_de_n8n_vence_a_las_24_horas_aunque_n8n_no_lo_venza() -> None:
    old = int(time.time()) - 25 * 3600
    with pytest.raises(Exception) as e:
        verify_token(n8n_token(iat=old))
    assert getattr(e.value, "code", "") == "auth.token_expired"


def test_sin_expiresin_usa_el_maximo_configurado(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_LEGACY_MAX_AGE_HOURS", "2")
    get_settings.cache_clear()
    claims = verify_token(n8n_token(expiresIn=None))
    assert claims.expires_at - claims.issued_at == 2 * 3600
    with pytest.raises(Exception, match="venció"):
        verify_token(n8n_token(expiresIn=None, iat=int(time.time()) - 3 * 3600))


def test_si_trae_exp_manda_exp() -> None:
    now = int(time.time())
    assert verify_token(n8n_token(exp=now + 60)).expires_at == now + 60
    with pytest.raises(Exception, match="venció"):
        verify_token(n8n_token(exp=now - 3600))


@pytest.mark.parametrize(
    "token",
    [
        pytest.param(jwt.encode({"userId": USER, "iat": int(time.time())}, "otro", "HS256"), id="otra-firma"),
        pytest.param(jwt.encode({"userId": USER, "iat": int(time.time())}, SECRET, "HS512"), id="hs512"),
        pytest.param(
            jwt.encode({"userId": USER, "iat": int(time.time())}, None, "none"),  # type: ignore[arg-type]
            id="alg-none",
        ),
        pytest.param(jwt.encode({"userId": USER}, SECRET, "HS256"), id="sin-iat"),
        pytest.param(n8n_token(iat=int(time.time()) + 3600), id="iat-futuro"),
        pytest.param(n8n_token(userId="no-es-uuid"), id="userid-no-uuid"),
        pytest.param(n8n_token(userId=None), id="sin-usuario"),
        pytest.param("no.es.jwt", id="basura"),
    ],
)
def test_rechaza_tokens_invalidos(token: str) -> None:
    with pytest.raises(Exception) as e:
        verify_token(token)
    assert getattr(e.value, "status_code", 0) == 401


def test_sub_sirve_si_no_hay_userid() -> None:
    assert verify_token(n8n_token(userId=None, sub=USER)).user_id == USER


def test_sin_secreto_configurado_no_acepta_nada(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "")
    get_settings.cache_clear()
    with pytest.raises(Exception) as e:
        verify_token(n8n_token())
    assert getattr(e.value, "code", "") == "auth.not_configured"


@pytest.mark.parametrize(
    ("value", "seconds"),
    [
        ("24h", 86400),
        ("7d", 604800),
        ("60m", 3600),
        ("3600", 3600),
        (90, 90),
        ("2 H", 7200),
        ("x", None),
        (True, None),
    ],
)
def test_parse_duration(value: object, seconds: int | None) -> None:
    assert parse_duration(value) == seconds


# ------------------------------------------------------------------ catálogo y bitset


def test_el_catalogo_generado_coincide_con_el_json_y_cubre_el_front() -> None:
    catalog = json.loads((REPO / "packages/permissions/catalog.json").read_text())
    assert catalog["version"] == CATALOG_VERSION
    assert len(catalog["codes"]) == len(INDEX)
    assert len(set(catalog["codes"])) == len(catalog["codes"])
    front = set(re.findall(r":\s*'([A-Z][A-Z0-9_]+)'", (REPO / "src/constants/permissions.ts").read_text()))
    assert front <= {p.value for p in Perm}


def test_bitset_ida_y_vuelta_con_todos_los_permisos() -> None:
    everything = {p.value for p in Perm}
    packed = encode(everything)
    assert decode(packed) == everything
    assert len(packed) < 120  # un admin entra holgado en una cabecera (la lista ocupa ~12 KB)


def test_bitset_vacio_y_parcial() -> None:
    assert encode([]) == ""
    assert decode("") == frozenset()
    some = {Perm.USERS_CREATE, Perm.USERS_UPDATE}
    assert decode(encode(some)) == some


def test_bitset_ignora_bits_fuera_del_catalogo() -> None:
    packed = encode([Perm.USERS_CREATE]) + "____"  # bits de un catálogo más nuevo
    assert Perm.USERS_CREATE in decode(packed)


def test_bitset_rechaza_codigos_desconocidos() -> None:
    with pytest.raises(UnknownPermissionError):
        encode(["NO_EXISTE"])


# ------------------------------------------------------------------ endpoints


class FakeStates:
    """Reemplaza la consulta a la base: estado por usuario y tokens revocados."""

    def __init__(self) -> None:
        self.users: dict[str, auth_mod._UserState] = {}
        self.calls = 0

    def set(self, perms: set[str], *, active: bool = True, revoked: bool = False) -> None:
        self.users[USER] = auth_mod._UserState(
            active=active, revoked=revoked, roles=("recepcionista",), permissions=frozenset(perms)
        )

    async def __call__(self, user_id: str, token: str) -> auth_mod._UserState | None:
        self.calls += 1
        return self.users.get(user_id)


@pytest.fixture
def states(monkeypatch: pytest.MonkeyPatch) -> FakeStates:
    fake = FakeStates()
    monkeypatch.setattr(auth_mod, "load_user_state", fake)
    return fake


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    router = APIRouter()

    @router.get("/usuarios", operation_id="users.list")
    async def usuarios(user: CanList) -> dict[str, object]:
        return {"user": user.user_id, "roles": list(user.roles)}

    @router.post("/usuarios", operation_id="users.save")
    async def guardar(user: CanSave) -> dict[str, bool]:
        return {"ok": True}

    @router.delete("/usuarios", operation_id="users.purge")
    async def purgar(user: CanPurge) -> dict[str, bool]:
        return {"ok": True}

    @router.get("/yo", operation_id="auth.me")
    async def yo(user: CurrentUser) -> dict[str, object]:
        from invokeia.core.context import current_context

        ctx = current_context()
        return {"ctx_user": ctx.user_id if ctx else None, "perms": sorted(user.permissions)}

    @router.get("/abierta", operation_id="public.thing")
    @public("Prueba: dato sin información personal")
    async def abierta() -> dict[str, bool]:
        return {"ok": True}

    monkeypatch.setattr(main, "V1_ROUTERS", [router])
    return TestClient(main.create_app())


def bearer(token: str | None = None) -> dict[str, str]:
    return {"Authorization": f"Bearer {token or n8n_token()}"}


def test_sin_token_401_con_www_authenticate(client: TestClient, states: FakeStates) -> None:
    r = client.get("/v1/usuarios")
    assert r.status_code == 401
    assert r.headers["www-authenticate"] == "Bearer"
    assert r.json()["code"] == "auth.missing_token"


def test_token_de_otra_firma_401(client: TestClient, states: FakeStates) -> None:
    states.set({Perm.USERS_VIEW_LIST})
    bad = jwt.encode({"userId": USER, "iat": int(time.time())}, "otro", "HS256")
    assert client.get("/v1/usuarios", headers=bearer(bad)).status_code == 401


def test_sin_el_permiso_403_con_lo_que_falta(client: TestClient, states: FakeStates) -> None:
    states.set({Perm.USERS_CREATE})
    r = client.get("/v1/usuarios", headers=bearer())
    assert r.status_code == 403
    body = r.json()
    assert body["code"] == "auth.forbidden"
    assert body["details"]["missing"] == ["USERS_VIEW_LIST"]


def test_con_el_permiso_200(client: TestClient, states: FakeStates) -> None:
    states.set({Perm.USERS_VIEW_LIST})
    r = client.get("/v1/usuarios", headers=bearer())
    assert r.status_code == 200
    assert r.json() == {"user": USER, "roles": ["recepcionista"]}


def test_modo_any_alcanza_con_uno(client: TestClient, states: FakeStates) -> None:
    states.set({Perm.USERS_UPDATE})
    assert client.post("/v1/usuarios", headers=bearer()).status_code == 200
    states.set(set())
    auth_mod.clear_auth_cache()
    assert client.post("/v1/usuarios", headers=bearer()).status_code == 403


def test_modo_all_exige_todos(client: TestClient, states: FakeStates) -> None:
    states.set({Perm.USERS_VIEW_LIST})
    assert client.delete("/v1/usuarios", headers=bearer()).status_code == 403
    states.set({Perm.USERS_VIEW_LIST, Perm.USERS_UPDATE})
    auth_mod.clear_auth_cache()
    assert client.delete("/v1/usuarios", headers=bearer()).status_code == 200


def test_solo_sesion_completa_el_contexto(client: TestClient, states: FakeStates) -> None:
    states.set({Perm.USERS_CREATE})
    r = client.get("/v1/yo", headers=bearer())
    assert r.status_code == 200
    assert r.json() == {"ctx_user": USER, "perms": ["USERS_CREATE"]}


@pytest.mark.parametrize(
    ("kwargs", "code"),
    [
        ({"revoked": True}, "auth.token_revoked"),
        ({"active": False}, "auth.user_inactive"),
    ],
)
def test_token_revocado_o_usuario_inactivo_401(
    client: TestClient, states: FakeStates, kwargs: dict[str, bool], code: str
) -> None:
    states.set({Perm.USERS_VIEW_LIST}, **kwargs)
    r = client.get("/v1/usuarios", headers=bearer())
    assert r.status_code == 401
    assert r.json()["code"] == code


def test_usuario_que_no_existe_401(client: TestClient, states: FakeStates) -> None:
    assert client.get("/v1/yo", headers=bearer()).status_code == 401


def test_publica_no_pide_token(client: TestClient, states: FakeStates) -> None:
    assert client.get("/v1/abierta").json() == {"ok": True}
    assert states.calls == 0


def test_la_cache_evita_ir_a_la_base_en_cada_request(client: TestClient, states: FakeStates) -> None:
    states.set({Perm.USERS_VIEW_LIST})
    token = n8n_token()
    for _ in range(3):
        assert client.get("/v1/usuarios", headers=bearer(token)).status_code == 200
    assert states.calls == 1


def test_cache_apagada_va_siempre_a_la_base(
    client: TestClient, states: FakeStates, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("AUTH_CACHE_SECONDS", "0")
    get_settings.cache_clear()
    states.set({Perm.USERS_VIEW_LIST})
    token = n8n_token()
    for _ in range(2):
        client.get("/v1/usuarios", headers=bearer(token))
    assert states.calls == 2


def test_openapi_documenta_permiso_401_403_y_lo_publico(client: TestClient) -> None:
    paths = client.app.openapi()["paths"]  # type: ignore[attr-defined]
    listar = paths["/v1/usuarios"]["get"]
    assert listar["security"] == [{"bearerAuth": []}]
    assert listar["x-permissions"] == [{"codes": ["USERS_VIEW_LIST"], "mode": "all"}]
    assert {"401", "403"} <= set(listar["responses"])
    yo = paths["/v1/yo"]["get"]
    assert "401" in yo["responses"] and "403" not in yo["responses"]
    abierta = paths["/v1/abierta"]["get"]
    assert abierta["security"] == []
    assert abierta["x-public-reason"].startswith("Prueba")


# ------------------------------------------------------------------ control de rutas


def test_la_app_no_arranca_con_un_endpoint_sin_proteccion(monkeypatch: pytest.MonkeyPatch) -> None:
    router = APIRouter()

    @router.get("/olvidada")
    async def olvidada() -> None:
        return None

    monkeypatch.setattr(main, "V1_ROUTERS", [router])
    with pytest.raises(RuntimeError, match="/v1/olvidada"):
        main.create_app()


def test_la_proteccion_del_router_cuenta() -> None:
    router = APIRouter(dependencies=[Depends(require(Perm.USERS_VIEW_LIST))])

    @router.get("/x")
    async def x() -> None:
        return None

    app = FastAPI()
    app.include_router(router, prefix="/v1")
    assert unprotected_routes(app) == []
    assert_routes_protected(app)


def test_la_app_real_tiene_todo_declarado() -> None:
    assert unprotected_routes(main.create_app()) == []


def test_require_valida_sus_argumentos() -> None:
    with pytest.raises(ValueError):
        require()
    with pytest.raises(TypeError):
        require("USERS_CREATE")  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        public("  ")
