"""Worker de Taskiq: jobs, crons y el despacho del outbox.

    pnpm api:worker      # procesa tareas (taskiq worker)
    pnpm api:scheduler   # dispara los crons (taskiq scheduler); una sola instancia

Sin REDIS_URL (tests) usa un broker en memoria que ejecuta las tareas en el mismo proceso.
"""

from uuid import uuid4

from taskiq import AsyncBroker, InMemoryBroker, TaskiqEvents, TaskiqScheduler, TaskiqState
from taskiq.schedule_sources import LabelScheduleSource
from taskiq_redis import ListQueueBroker

from invokeia.core import outbox
from invokeia.core.db import dispose_engine, get_sessionmaker
from invokeia.core.execution import Run, end_run, persist, start_run
from invokeia.core.logging import configure_logging
from invokeia.settings import get_settings


def _make_broker() -> AsyncBroker:
    url = get_settings().redis_url
    if url is None:
        return InMemoryBroker()
    # socket_timeout=None: el worker espera mensajes con BRPOP bloqueante. redis-py 8 trae 5 s de timeout de
    # lectura por defecto y taskiq_redis no maneja ese TimeoutError: el worker se caía cada vez que estaba
    # ocioso. keepalive + health check detectan conexiones muertas sin depender de ese timeout.
    return ListQueueBroker(
        url,
        queue_name="invokeia",
        socket_timeout=None,
        socket_keepalive=True,
        health_check_interval=30,
    )


broker = _make_broker()
scheduler = TaskiqScheduler(broker, sources=[LabelScheduleSource(broker)])


@broker.on_event(TaskiqEvents.WORKER_STARTUP)
async def _startup(_: TaskiqState) -> None:
    configure_logging(get_settings().log_level)
    # Los handlers de cada módulo se registran al importarse.
    import invokeia.handlers  # noqa: F401


@broker.on_event(TaskiqEvents.WORKER_SHUTDOWN)
async def _shutdown(_: TaskiqState) -> None:
    await dispose_engine()


@broker.task(task_name="outbox.process")
async def process_outbox_message(message_id: int) -> str:
    run = Run(id=str(uuid4()), kind="job", entry="outbox.process", flow="outbox")
    token = start_run(run)
    try:
        async with get_sessionmaker()() as session:
            result = await outbox.process(session, message_id)
        run.output = {"message_id": message_id, "result": result}
        if result == "dead":
            run.error_code = "outbox.dead"
        return result
    except Exception as exc:
        run.error_code, run.error_message = "job_error", f"{type(exc).__name__}: {exc}"
        raise
    finally:
        end_run(token)
        if get_settings().exec_log_enabled and run.output != {"message_id": message_id, "result": "skipped"}:
            await persist(run)


@broker.task(task_name="outbox.sweep", schedule=[{"cron": "* * * * *"}])
async def sweep_outbox() -> int:
    """Cada minuto: encola lo pendiente que no se avisó (Redis caído, worker reiniciado, reintentos)."""
    async with get_sessionmaker()() as session:
        ids = await outbox.due_ids(session)
    for message_id in ids:
        await process_outbox_message.kiq(message_id)
    return len(ids)
