"""`GET /v1/meta`: qué operaciones REST atiende este backend.

El front lo consulta una vez (src/services/legacy-adapters/capabilities.ts) para decidir qué adaptadores
encender: una ruta vieja pasa a `/v1` solo si su operación figura acá. Contra n8n esta ruta no existe y
los adaptadores quedan apagados solos, así que en el front lo único que cambia es NEXT_PUBLIC_API_URL.

Vuelta atrás por operación sin tocar el front: V1_DISABLED_OPERATIONS=users.list,… en el .env del backend.
"""

from fastapi import APIRouter, FastAPI
from pydantic import BaseModel, Field

from invokeia.core.security.auth import public
from invokeia.settings import get_settings


class Meta(BaseModel):
    api: str = Field("invokeia", description="Identifica al backend nuevo (n8n no responde esta ruta)")
    version: str
    operations: list[str] = Field(
        description="operationId de cada ruta /v1 encendida; el front enciende el adaptador con ese nombre"
    )


def v1_operations(app: FastAPI) -> list[str]:
    """operationId explícitos (con punto: `users.list`) de las rutas /v1, menos los apagados por config.

    Se leen del esquema OpenAPI, como `/_gateway/routes`: FastAPI envuelve los routers incluidos y no los
    expone como rutas sueltas. `app.openapi()` funciona aunque la documentación esté apagada.
    """
    disabled = set(get_settings().v1_disabled_operations)
    ops = {
        str(op["operationId"])
        for path, methods in app.openapi().get("paths", {}).items()
        if path.startswith("/v1/")
        for op in methods.values()
        if isinstance(op, dict) and "." in str(op.get("operationId", ""))
    }
    return sorted(ops - disabled)


def meta_router(app: FastAPI) -> APIRouter:
    router = APIRouter(tags=["sistema"])

    @router.get(
        "/meta",
        operation_id="meta",
        summary="Operaciones REST que atiende este backend",
        response_model=Meta,
    )
    @public("El front decide qué adaptadores encender; solo lista nombres de operaciones")
    async def meta() -> Meta:
        return Meta(version=app.version, operations=v1_operations(app))

    return router
