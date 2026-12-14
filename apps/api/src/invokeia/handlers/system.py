"""Handlers de sistema."""

from invokeia.core import outbox
from invokeia.core.logging import log


@outbox.handler("system.echo")
async def echo(msg: outbox.OutboxMessage) -> None:
    """Sin efecto externo: deja un log. Sirve para probar el circuito outbox → worker en cualquier entorno."""
    log.info("system_echo", id=msg.id, payload=msg.payload)
