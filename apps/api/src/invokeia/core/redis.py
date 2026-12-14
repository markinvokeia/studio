"""Cliente de Redis compartido. Todo lo que usa Redis (caché, límites, idempotencia) falla abierto:
si Redis no responde, la operación sigue sin esa ayuda y se registra el problema."""

from redis.asyncio import Redis

from invokeia.settings import get_settings

_client: Redis | None = None


def get_redis() -> Redis | None:
    global _client
    url = get_settings().redis_url
    if url is None:
        return None
    if _client is None:
        _client = Redis.from_url(url, socket_connect_timeout=2, socket_timeout=2, decode_responses=True)
    return _client


async def ping() -> bool:
    client = get_redis()
    if client is None:
        return False
    try:
        return bool(await client.ping())
    except Exception:
        return False


async def close_redis() -> None:
    global _client
    if _client is not None:
        await _client.aclose()
    _client = None
