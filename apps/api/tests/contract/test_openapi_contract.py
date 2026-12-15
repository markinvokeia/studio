"""Contrato /v1 contra su OpenAPI (Schemathesis, decisión D13): para cada ruta genera pedidos válidos e
inválidos y verifica que la respuesta cumpla el esquema declarado, que no haya 5xx y que los errores
respeten HTTP (por ejemplo `Allow` en un 405). Corre en proceso (ASGI), sin levantar el servidor. Cada
ruta nueva bajo /v1 entra sola."""

from collections.abc import Iterator

import pytest
import schemathesis

from invokeia.main import create_app
from invokeia.settings import get_settings

pytestmark = pytest.mark.contract


@pytest.fixture
def api_schema(monkeypatch: pytest.MonkeyPatch) -> Iterator[schemathesis.BaseSchema]:
    monkeypatch.setenv("N8N_BASE_URL", "http://n8n.invalid")
    monkeypatch.setenv("EXEC_LOG_ENABLED", "false")
    monkeypatch.setenv("DOCS_ENABLED", "true")
    get_settings.cache_clear()
    yield schemathesis.openapi.from_asgi("/_openapi.json", create_app())
    get_settings.cache_clear()


# Solo el contrato REST nuevo: /_health/* y /_gateway/* son de operación, no del contrato.
schema = schemathesis.pytest.from_fixture("api_schema").include(path_regex="^/v1/")


@schema.parametrize()
def test_v1_cumple_su_contrato(case: schemathesis.Case) -> None:
    case.call_and_validate()
