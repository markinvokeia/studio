"""App FastAPI: REST nuevo bajo /v1 + reenvío a n8n (solo DEV) de las rutas viejas bajo /webhook.

Cada módulo migrado agrega su router a V1_ROUTERS (se monta bajo /v1, decisión D1). Las rutas viejas
(/webhook/...) las sigue atendiendo n8n de DEV a través del gateway; el front las traduce a /v1 con sus
adaptadores a medida que se migran. La ruta comodín del gateway va AL
FINAL la ruta comodín del gateway, para que solo atienda lo que Python todavía no implementa.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from starlette.responses import JSONResponse, Response

from invokeia.core.db import dispose_engine, get_engine
from invokeia.core.errors import install_error_handlers
from invokeia.core.logging import configure_logging
from invokeia.core.redis import close_redis
from invokeia.core.redis import ping as redis_ping
from invokeia.core.security.auth import assert_routes_protected
from invokeia.docs import gateway_router, install_bearer_scheme, openapi_kwargs
from invokeia.gateway.middleware import GatewayMiddleware
from invokeia.gateway.proxy import close_client, proxy_to_n8n
from invokeia.meta import meta_router
from invokeia.settings import get_settings

# Routers de los módulos migrados (se agregan acá, en orden de migración).
V1_ROUTERS: list[APIRouter] = []


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    await close_client()
    await dispose_engine()
    await close_redis()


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

    @health.get("/live", summary="El proceso responde (no mira dependencias)")
    async def live() -> dict[str, str]:
        return {"status": "ok"}

    @health.get("/ready", summary="Listo para atender: base y Redis")
    async def ready() -> JSONResponse:
        checks: dict[str, str] = {}
        try:
            async with get_engine().connect() as conn:
                await conn.execute(text("select 1"))
            checks["database"] = "ok"
        except Exception as exc:
            checks["database"] = f"error: {type(exc).__name__}"
        # Redis no bloquea: caché y límites fallan abiertos y el outbox espera en Postgres.
        checks["redis"] = "ok" if await redis_ping() else "degraded"
        ok = checks["database"] == "ok"
        return JSONResponse(
            {"status": "ok" if ok else "error", "checks": checks}, status_code=200 if ok else 503
        )

    @health.get("/db", summary="Conexión a la base (versión de Postgres)")
    async def db() -> dict[str, str]:
        async with get_engine().connect() as conn:
            version = (await conn.execute(text("select version()"))).scalar_one()
        return {"status": "ok", "postgres": str(version).split(",")[0]}

    app.include_router(health)
    if settings.show_docs:
        app.include_router(gateway_router(app))
    for router in V1_ROUTERS:
        app.include_router(router, prefix="/v1")
    app.include_router(meta_router(app), prefix="/v1")

    @app.api_route(
        "/webhook/{path:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"],
        include_in_schema=False,
    )
    async def gateway(request: Request, path: str) -> Response:
        return await proxy_to_n8n(request, path)

    # Doc 03 §3: ningún endpoint sin permiso, sesión o @public declarado. Falla al arrancar, no en producción.
    assert_routes_protected(app)
    return app


app = create_app()
