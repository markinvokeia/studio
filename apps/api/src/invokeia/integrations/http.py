"""Base de los adaptadores HTTP: timeout, reintentos con espera creciente y un paso del registro de
ejecución por llamada (proveedor, operación, estado, duración; nunca cabeceras ni cuerpos con secretos)."""

from __future__ import annotations

import asyncio
from collections.abc import Mapping
from typing import Any

import httpx

from invokeia.core.execution import step
from invokeia.core.logging import log
from invokeia.core.ports.errors import IntegrationError

RETRYABLE_STATUS = frozenset({408, 425, 429, 500, 502, 503, 504})


class HttpIntegration:
    """Cliente HTTP de un proveedor. Las subclases definen `provider` y llaman a `request`."""

    provider: str = "http"

    def __init__(
        self,
        base_url: str,
        *,
        timeout_s: float = 15.0,
        retries: int = 2,
        backoff_s: float = 0.5,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.retries = retries
        self.backoff_s = backoff_s
        self._client = client or httpx.AsyncClient(timeout=timeout_s)

    async def aclose(self) -> None:
        await self._client.aclose()

    async def request(
        self,
        method: str,
        path: str,
        *,
        op: str,
        json: Any = None,
        headers: Mapping[str, str] | None = None,
        params: Mapping[str, str] | None = None,
        idempotent: bool | None = None,
    ) -> httpx.Response:
        """Llama al proveedor. Reintenta errores de red y 408/425/429/5xx solo si la operación es idempotente
        (por defecto GET/PUT/DELETE; un POST se reintenta solo si el proveedor deduplica y se pasa
        `idempotent=True`). Los envíos por outbox ya tienen sus propios reintentos."""
        can_retry = (
            idempotent if idempotent is not None else method.upper() in {"GET", "PUT", "DELETE", "HEAD"}
        )
        attempts = 1 + (self.retries if can_retry else 0)
        url = f"{self.base_url}/{path.lstrip('/')}"
        async with step(f"{self.provider}.{op}", method=method.upper()) as s:
            last: IntegrationError | None = None
            for attempt in range(1, attempts + 1):
                try:
                    resp = await self._client.request(
                        method, url, json=json, headers=dict(headers or {}), params=params
                    )
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    last = IntegrationError(
                        f"{self.provider}: {type(exc).__name__}", provider=self.provider, retryable=True
                    )
                else:
                    s.detail(status=resp.status_code, attempts=attempt)
                    if resp.status_code < 400:
                        return resp
                    retryable = resp.status_code in RETRYABLE_STATUS
                    last = IntegrationError(
                        f"{self.provider}: HTTP {resp.status_code}",
                        provider=self.provider,
                        retryable=retryable,
                        status=resp.status_code,
                    )
                    if not retryable:
                        break
                if attempt < attempts:
                    log.warning("integration_retry", provider=self.provider, op=op, attempt=attempt)
                    await asyncio.sleep(self.backoff_s * 2 ** (attempt - 1))
            assert last is not None
            raise last
