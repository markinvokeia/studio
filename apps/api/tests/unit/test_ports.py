"""Puertos de integración (f0-feat0.11): fakes que cumplen las interfaces, registro, cliente HTTP base con
reintentos y registro de pasos, y el Event Pusher con el contrato de n8n."""

import json
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta

import httpx
import pytest
import respx

from invokeia.core import outbox, ports
from invokeia.core.execution import Run, end_run, start_run
from invokeia.core.ports.errors import IntegrationError, NotConfiguredError
from invokeia.handlers import events as events_handler
from invokeia.integrations import fake, registry
from invokeia.integrations.event_pusher import EventPusherClient
from invokeia.integrations.http import HttpIntegration
from invokeia.settings import get_settings


@pytest.fixture(autouse=True)
def _clean(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("N8N_BASE_URL", "http://n8n.test")
    get_settings.cache_clear()
    registry.reset()
    yield
    registry.reset()
    get_settings.cache_clear()


def test_los_fakes_cumplen_las_interfaces() -> None:
    pairs = [
        (fake.FakeEmailSender(), ports.EmailSender),
        (fake.FakeMessaging(), ports.MessagingChannel),
        (fake.FakeStorage(), ports.FileStorage),
        (fake.FakePdfRenderer(), ports.PdfRenderer),
        (fake.FakeCalendar(), ports.CalendarProvider),
        (fake.FakeTextGenerator(), ports.TextGenerator),
        (fake.FakeTranscriber(), ports.Transcriber),
        (fake.FakeEventPusher(), ports.EventPusher),
    ]
    for adapter, port in pairs:
        assert isinstance(adapter, port), type(adapter).__name__


def test_reglas_de_los_datos() -> None:
    with pytest.raises(ValueError):
        ports.OutgoingMessage(to="+59899000000")  # sin texto, plantilla ni adjunto
    now = datetime.now(UTC)
    with pytest.raises(ValueError):
        ports.CalendarEvent("c", "x", start=now.replace(tzinfo=None), end=now + timedelta(hours=1))
    with pytest.raises(ValueError):
        ports.CalendarEvent("c", "x", start=now, end=now)


def test_firma_de_webhook_del_fake() -> None:
    m = fake.FakeMessaging(secret="s")  # noqa: S106 — secreto de prueba
    body = b'{"x":1}'
    assert m.verify_webhook({"X-Fake-Signature": m.sign(body)}, body)
    assert not m.verify_webhook({"X-Fake-Signature": m.sign(body)}, b'{"x":2}')
    assert not m.verify_webhook({}, body)


def test_registro_en_local_usa_fakes_y_se_puede_reemplazar(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("APP_ENV", "local")
    get_settings.cache_clear()
    assert isinstance(registry.email(), fake.FakeEmailSender)
    assert registry.email() is registry.email()  # una instancia por proceso
    mine = fake.FakeEmailSender(provider="mio")
    with registry.use(registry.Port.EMAIL, mine):
        assert registry.email() is mine
    assert registry.email() is not mine


def test_registro_real_sin_configurar_avisa(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("INTEGRATIONS_MODE", "real")
    get_settings.cache_clear()
    with pytest.raises(NotConfiguredError):
        registry.events()
    with pytest.raises(NotConfiguredError):
        registry.email()  # todavía sin adaptador real
    monkeypatch.setenv("EVENT_PUSHER_URL", "http://pusher.test")
    monkeypatch.setenv("EVENT_PUSHER_API_KEY", "k")
    get_settings.cache_clear()
    registry.reset()
    assert isinstance(registry.events(), EventPusherClient)


class Provider(HttpIntegration):
    provider = "prueba"


@respx.mock
async def test_http_reintenta_lo_idempotente_y_registra_el_paso() -> None:
    route = respx.get("http://p.test/x").mock(side_effect=[httpx.Response(503), httpx.Response(200, json={})])
    client = Provider("http://p.test", backoff_s=0)
    run = Run(id="r", kind="job", entry="t")
    token = start_run(run)
    try:
        resp = await client.request("GET", "/x", op="leer")
    finally:
        end_run(token)
    assert resp.status_code == 200 and route.call_count == 2
    assert [(s.name, s.details.get("status"), s.details.get("attempts")) for s in run.steps] == [
        ("prueba.leer", 200, 2)
    ]


@respx.mock
async def test_http_no_reintenta_un_post_ni_un_4xx() -> None:
    post = respx.post("http://p.test/x").mock(return_value=httpx.Response(503))
    client = Provider("http://p.test", backoff_s=0)
    with pytest.raises(IntegrationError) as e:
        await client.request("POST", "/x", op="crear")
    assert post.call_count == 1 and e.value.retryable is True and e.value.upstream_status == 503

    bad = respx.get("http://p.test/y").mock(return_value=httpx.Response(404))
    with pytest.raises(IntegrationError) as e2:
        await client.request("GET", "/y", op="leer")
    assert bad.call_count == 1 and e2.value.retryable is False


@respx.mock
async def test_http_caida_de_red_es_reintentable() -> None:
    respx.get("http://p.test/x").mock(side_effect=httpx.ConnectError("caído"))
    with pytest.raises(IntegrationError) as e:
        await Provider("http://p.test", retries=1, backoff_s=0).request("GET", "/x", op="leer")
    assert e.value.retryable is True


@respx.mock
async def test_event_pusher_usa_el_contrato_de_n8n() -> None:
    route = respx.post("http://pusher.test/events/push").mock(return_value=httpx.Response(200))
    client = EventPusherClient("http://pusher.test/", api_key="clave", client_id="cliente-1")
    await client.push(
        ports.LiveEvent("calendar_changed", user_ids=("u1",), channels=("calendar",), payload={"id": 5})
    )
    req = route.calls.last.request
    assert req.headers["x-api-key"] == "clave"

    assert json.loads(req.content) == {
        "client_id": "cliente-1",
        "event_type": "calendar_changed",
        "user_ids": ["u1"],
        "channels": ["calendar"],
        "payload": {"id": 5},
    }


def _msg(payload: dict[str, object]) -> outbox.OutboxMessage:
    return outbox.OutboxMessage(
        id=1, kind="events.push", payload=payload, attempts=1, idempotency_key=None, tenant_id=1
    )


async def test_handler_de_eventos_manda_al_puerto() -> None:
    pusher = fake.FakeEventPusher()
    with registry.use(registry.Port.EVENTS, pusher):
        await events_handler.push(
            _msg({"event_type": "x", "user_ids": ["u"], "channels": [], "payload": {"a": 1}})
        )
    assert pusher.pushed == [ports.LiveEvent("x", user_ids=("u",), payload={"a": 1})]


async def test_handler_de_eventos_error_permanente_no_se_reintenta() -> None:
    class Rechaza:
        provider = "x"

        async def push(self, event: ports.LiveEvent) -> None:
            raise IntegrationError("401", provider="x", retryable=False, status=401)

    with registry.use(registry.Port.EVENTS, Rechaza()), pytest.raises(outbox.PermanentError):
        await events_handler.push(_msg({"event_type": "x"}))
