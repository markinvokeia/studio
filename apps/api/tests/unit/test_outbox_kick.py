"""kick falla abierto: si Redis no está, el mensaje ya quedó en Postgres y el barrido lo despacha."""

import pytest

from invokeia import worker
from invokeia.core import outbox


async def test_kick_no_falla_si_redis_no_responde(monkeypatch: pytest.MonkeyPatch) -> None:
    async def caido(*_: object, **__: object) -> None:
        raise ConnectionError("redis caído")

    monkeypatch.setattr(worker.process_outbox_message, "kiq", caido)
    await outbox.kick(1, None, 2)  # no levanta excepción


async def test_kick_encola_cada_id(monkeypatch: pytest.MonkeyPatch) -> None:
    encolados: list[int] = []

    async def kiq(message_id: int) -> None:
        encolados.append(message_id)

    monkeypatch.setattr(worker.process_outbox_message, "kiq", kiq)
    await outbox.kick(5, None, 7)
    assert encolados == [5, 7]


def test_hay_un_handler_de_prueba_registrado() -> None:
    import invokeia.handlers  # noqa: F401

    assert "system.echo" in outbox.HANDLERS
