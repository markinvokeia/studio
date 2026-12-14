"""App FastAPI: rutas migradas bajo /webhook + reenvío a n8n de todo lo demás.

Orden de las rutas: primero las migradas (cada módulo agrega su router con prefijo /webhook) y AL
FINAL la ruta comodín del gateway, para que solo atienda lo que Python todavía no implementa.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from starlette.responses import Response

from invokeia.core.db import dispose_engine, get_engine
from invokeia.core.errors import install_error_handlers
from invokeia.core.logging import configure_logging
from invokeia.docs import gateway_router, install_bearer_scheme, openapi_kwargs
from invokeia.gateway.middleware import GatewayMiddleware
from invokeia.gateway.proxy import close_client, proxy_to_n8n
from invokeia.settings import get_settings

# Routers de los módulos migrados (se agregan acá, en orden de migración).
MIGRATED_ROUTERS: list[APIRouter] = []


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    await close_client()
    await dispose_engine()


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)
    app = FastAPI(lifespan=lifespan, **openapi_kwargs())
    install_error_handlers(app)
    install_bearer_scheme(app)

    # Starlette ejecuta los middlewares en orden inverso al que se agregan: CORS queda por fuera
    # y responde los preflight sin llegar al gateway.
    app.add_middleware(GatewayMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-Id", "X-Served-By", "Content-Disposition"],
    )

    health = APIRouter(prefix="/_health", tags=["sistema"])

    @health.get("", summary="El servicio está arriba")
    async def alive() -> dict[str, str]:
        return {"status": "ok"}

    @health.get("/db", summary="Conexión a la base")
    async def db() -> dict[str, str]:
        async with get_engine().connect() as conn:
            version = (await conn.execute(text("select version()"))).scalar_one()
        return {"status": "ok", "postgres": str(version).split(",")[0]}

    app.include_router(health)
    if settings.show_docs:
        app.include_router(gateway_router(app))
    for router in MIGRATED_ROUTERS:
        app.include_router(router, prefix="/webhook")

    @app.api_route(
        "/webhook/{path:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"],
        include_in_schema=False,
    )
    async def gateway(request: Request, path: str) -> Response:
        return await proxy_to_n8n(request, path)

    return app


app = create_app()
