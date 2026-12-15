"""Documentación de la API (OpenAPI): Swagger UI en /_docs y ReDoc en /_redoc.

Solo aparecen las rutas **implementadas en Python**; las que siguen en n8n pasan por el gateway y no se
documentan acá. `GET /_gateway/routes` lista unas y otras.
"""

from typing import Any

from fastapi import APIRouter, FastAPI
from pydantic import BaseModel

from invokeia.settings import get_settings

DESCRIPTION = """
Backend de **Invoke IA**. Reemplaza a los workflows de n8n ruta por ruta, con el mismo contrato
nuevo bajo `/v1` (REST). Las rutas viejas (`/webhook/<ruta>`) las sigue atendiendo n8n de DEV por el gateway.

### Cómo leer esta documentación

- Acá están **solo las rutas ya migradas a Python**. El resto lo atiende n8n a través del gateway:
  ver `GET /_gateway/routes`.
- Cada ruta indica el **workflow y los nodos de n8n** que reemplaza, el **permiso** que exige y las
  diferencias a propósito con n8n (por ejemplo, correcciones de seguridad).

### Autenticación

`Authorization: Bearer <token>` (el mismo JWT que hoy emite el login). Usar el botón **Authorize**
para probar las rutas desde esta página.

### Cabeceras de todas las respuestas

| Cabecera | Valor |
| --- | --- |
| `X-Served-By` | `api` (Python) o `n8n` (reenviado por el gateway) |
| `X-Request-Id` | Id del request, para buscarlo en los logs y en el registro de ejecución |

### Errores

**RFC 9457** (`application/problem+json`): `{ "type", "title", "status", "detail", "code", "instance",
"request_id", "errors"? }`. Los errores de validación son **422** con `errors: [{ "field", "message" }]`.
Mientras haya páginas que lo lean, también viaja `message` (= `detail`).

### Front

`GET /v1/meta` lista las operaciones encendidas. El front genera su cliente de este OpenAPI
(`pnpm api:client`, en `src/services/v1/schema.d.ts`) y cada ruta vieja migrada tiene un adaptador en
`src/services/legacy-adapters/` que llama a `/v1` y devuelve la forma de siempre.
"""

TAGS: list[dict[str, Any]] = [
    {"name": "sistema", "description": "Salud del servicio y estado de la migración."},
]


class RouteInfo(BaseModel):
    method: str
    path: str
    name: str
    tags: list[str]


class GatewayRoutes(BaseModel):
    python: list[RouteInfo]
    everything_else: str


def openapi_kwargs() -> dict[str, Any]:
    show = get_settings().show_docs
    return {
        "title": "Invoke IA API",
        "version": "0.1.0",
        "description": DESCRIPTION,
        "openapi_tags": TAGS,
        "docs_url": "/_docs" if show else None,
        "redoc_url": "/_redoc" if show else None,
        "openapi_url": "/_openapi.json" if show else None,
        "swagger_ui_parameters": {
            "persistAuthorization": True,  # el token queda guardado al recargar la página
            "displayRequestDuration": True,
            "filter": True,
            "tryItOutEnabled": True,
            "docExpansion": "list",
        },
    }


def gateway_router(app: FastAPI) -> APIRouter:
    router = APIRouter(prefix="/_gateway", tags=["sistema"])

    @router.get("/routes", summary="Qué rutas atiende Python y cuáles n8n", response_model=GatewayRoutes)
    async def routes() -> GatewayRoutes:
        # Se lee del esquema OpenAPI: es la misma fuente que muestra Swagger y no depende de cómo
        # FastAPI guarda internamente los routers incluidos.
        paths: dict[str, dict[str, Any]] = app.openapi().get("paths", {})
        python = [
            RouteInfo(
                method=method.upper(),
                path=path,
                name=str(op.get("summary") or op.get("operationId") or ""),
                tags=[str(t) for t in op.get("tags", [])],
            )
            for path, ops in paths.items()
            if path.startswith("/v1/")
            for method, op in ops.items()
            if method.upper() != "HEAD"
        ]
        return GatewayRoutes(
            python=sorted(python, key=lambda x: (x.path, x.method)),
            everything_else="n8n (gateway)",
        )

    return router


def install_bearer_scheme(app: FastAPI) -> None:
    """Declara el esquema Bearer en el OpenAPI para que Swagger muestre el botón Authorize."""

    def custom_openapi() -> dict[str, Any]:
        if app.openapi_schema:
            return app.openapi_schema
        from fastapi.openapi.utils import get_openapi

        schema = get_openapi(
            title=app.title,
            version=app.version,
            description=app.description,
            routes=app.routes,
            tags=app.openapi_tags,
        )
        schemes = schema.setdefault("components", {}).setdefault("securitySchemes", {})
        schemes["bearerAuth"] = {
            "type": "http",
            "scheme": "bearer",
            "bearerFormat": "JWT",
            "description": "El JWT del login (el mismo que guarda el front en localStorage).",
        }
        # Permiso exigido, respuestas 401/403 y motivo de lo público, ruta por ruta.
        from invokeia.core.security.auth import document_security

        document_security(app, schema)
        app.openapi_schema = schema
        return schema

    app.openapi = custom_openapi  # type: ignore[method-assign]
