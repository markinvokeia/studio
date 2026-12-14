"""Reenvío a n8n de las rutas que todavía no se migraron.

El front llama a `<API>/webhook/<ruta>`. Si la ruta está implementada en Python, la atiende FastAPI;
si no, este proxy la manda tal cual a `<N8N>/webhook/<ruta>` y devuelve lo que responda n8n
(estado, cabeceras y cuerpo, en streaming para PDFs e imágenes). El front no nota la diferencia.
"""

import httpx
from fastapi import Request
from starlette.background import BackgroundTask
from starlette.requests import ClientDisconnect
from starlette.responses import Response, StreamingResponse

from invokeia.core.errors import ExternalServiceError
from invokeia.core.logging import log
from invokeia.settings import get_settings

# Cabeceras que no se reenvían (salto a salto, o que el propio servidor recalcula).
HOP_BY_HOP = {
    "connection",
    "keep-alive",
    "proxy-authenticate",
    "proxy-authorization",
    "te",
    "trailers",
    "transfer-encoding",
    "upgrade",
    "host",
    "content-length",
}
# CORS lo pone el middleware de la API: si se copiaran las de n8n, quedarían duplicadas.
STRIP_FROM_N8N = HOP_BY_HOP | {
    "access-control-allow-origin",
    "access-control-allow-credentials",
    "access-control-allow-methods",
    "access-control-allow-headers",
    "access-control-expose-headers",
    "access-control-max-age",
    "vary",
}

_client: httpx.AsyncClient | None = None


def get_client() -> httpx.AsyncClient:
    global _client
    if _client is None:
        settings = get_settings()
        _client = httpx.AsyncClient(
            base_url=settings.n8n_base_url,
            timeout=httpx.Timeout(settings.gateway_timeout_s, connect=10.0),
            follow_redirects=False,
        )
    return _client


async def close_client() -> None:
    global _client
    if _client is not None:
        await _client.aclose()
    _client = None


# Código que usa Nginx cuando el cliente cierra la conexión antes de la respuesta.
CLIENT_CLOSED_REQUEST = 499


async def proxy_to_n8n(request: Request, path: str) -> Response:
    try:
        # Se lee el cuerpo entero (también los multipart de archivos) y se manda con Content-Length:
        # reenviarlo en streaming obliga a usar chunked, que algunos proxies y n8n toleran mal.
        body = await request.body()
    except ClientDisconnect:
        # El navegador canceló el pedido (cambio de página, fetch abortado): no es un error nuestro.
        log.info("client_disconnected", path=path)
        return Response(status_code=CLIENT_CLOSED_REQUEST)
    headers = {k: v for k, v in request.headers.items() if k.lower() not in HOP_BY_HOP}
    # n8n tiene que ver el request como si viniera del navegador (por ejemplo, para su CORS y logs).
    if request.client:
        headers["x-forwarded-for"] = request.client.host
    upstream = get_client().build_request(
        request.method,
        f"/webhook/{path}",
        params=list(request.query_params.multi_items()),
        headers=headers,
        content=body,
    )
    try:
        resp = await get_client().send(upstream, stream=True)
    except httpx.TimeoutException as exc:
        raise ExternalServiceError("n8n no respondió a tiempo", code="gateway.n8n_timeout") from exc
    except httpx.HTTPError as exc:
        raise ExternalServiceError("No se pudo contactar a n8n", code="gateway.n8n_unreachable") from exc

    request.state.served_by = "n8n"
    # aiter_raw: los bytes tal cual llegaron (si vienen comprimidos, se conserva content-encoding).
    response = StreamingResponse(
        resp.aiter_raw(), status_code=resp.status_code, background=BackgroundTask(resp.aclose)
    )
    # raw_headers conserva las cabeceras repetidas (set-cookie) que un dict perdería.
    response.raw_headers = [
        (k.lower().encode("latin-1"), v.encode("latin-1"))
        for k, v in resp.headers.multi_items()
        if k.lower() not in STRIP_FROM_N8N
    ]
    return response
