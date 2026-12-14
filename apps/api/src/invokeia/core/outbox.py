"""Outbox: efectos externos que solo ocurren si la transacción del negocio se confirma.

    async with session.begin():                       # transacción del negocio
        ... cambios ...
        msg_id = await outbox.add(session, "email.send", {...}, idempotency_key=f"invoice:{id}:sent")
    await outbox.kick(msg_id)                          # después del commit: aviso rápido al worker

- `add` escribe la fila en la MISMA transacción: si hay rollback, el efecto no existe.
- `kick` encola el procesamiento en Taskiq. Si Redis no está, no pasa nada: el barrido periódico
  (`sweep`) lo encuentra igual.
- `process` toma el mensaje con un préstamo (`locked_until`), confirma, llama al handler FUERA de toda
  transacción (nunca se deja una transacción abierta esperando a un tercero) y después lo marca como
  hecho, o lo reprograma con espera creciente, o lo da por muerto al agotar los intentos.
"""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from invokeia.core.context import current_request_id
from invokeia.core.logging import log
from invokeia.settings import get_settings


@dataclass(frozen=True)
class OutboxMessage:
    id: int
    kind: str
    payload: dict[str, Any]
    attempts: int  # incluye el intento en curso
    idempotency_key: str | None
    tenant_id: int | None


Handler = Callable[[OutboxMessage], Awaitable[None]]
HANDLERS: dict[str, Handler] = {}


def handler(kind: str) -> Callable[[Handler], Handler]:
    """Registra la función que ejecuta un tipo de efecto: @outbox.handler("email.send")."""

    def register(fn: Handler) -> Handler:
        if kind in HANDLERS and HANDLERS[kind] is not fn:
            raise ValueError(f"Ya hay un handler para {kind!r}")
        HANDLERS[kind] = fn
        return fn

    return register


class PermanentError(Exception):
    """El efecto no puede salir nunca (datos inválidos, destinatario inexistente): no se reintenta."""


async def add(
    session: AsyncSession,
    kind: str,
    payload: dict[str, Any],
    *,
    idempotency_key: str | None = None,
    tenant_id: int | None = None,
    created_by: str | None = None,
    delay: timedelta | None = None,
) -> int | None:
    """Guarda el efecto en la transacción en curso. Devuelve el id, o None si la clave ya existía."""
    if not session.in_transaction():
        raise RuntimeError("outbox.add tiene que llamarse dentro de la transacción del negocio")
    row = await session.execute(
        text(
            """
            INSERT INTO public.outbox (kind, payload, idempotency_key, tenant_id, request_id, created_by,
                                       available_at)
            VALUES (:kind, CAST(:payload AS jsonb), :key, :tenant_id, :request_id, CAST(:created_by AS uuid),
                    now() + make_interval(secs => :delay))
            ON CONFLICT (idempotency_key) DO NOTHING
            RETURNING id
            """
        ),
        {
            "kind": kind,
            "payload": _json(payload),
            "key": idempotency_key,
            "tenant_id": tenant_id,
            "request_id": current_request_id(),
            "created_by": created_by,
            "delay": delay.total_seconds() if delay else 0,
        },
    )
    return row.scalar_one_or_none()


def _json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, default=str)


def backoff(attempt: int) -> timedelta:
    """Espera antes del reintento: 30 s, 1 min, 2 min, 4 min… con tope de 1 hora."""
    return timedelta(seconds=min(30 * 2 ** max(attempt - 1, 0), 3600))


async def _claim(session: AsyncSession, message_id: int) -> OutboxMessage | None:
    lease = get_settings().outbox_lease_seconds
    async with session.begin():
        row = (
            (
                await session.execute(
                    text(
                        """
                    UPDATE public.outbox o
                       SET status = 'processing', attempts = o.attempts + 1,
                           locked_until = now() + make_interval(secs => :lease), updated_at = now()
                     WHERE o.id = (
                           SELECT id FROM public.outbox
                            WHERE id = :id
                              AND ((status = 'pending' AND available_at <= now())
                                   OR (status = 'processing' AND locked_until < now()))
                              FOR UPDATE SKIP LOCKED)
                    RETURNING o.id, o.kind, o.payload, o.attempts, o.idempotency_key, o.tenant_id
                    """
                    ),
                    {"id": message_id, "lease": lease},
                )
            )
            .mappings()
            .first()
        )
    if row is None:
        return None
    return OutboxMessage(
        id=row["id"],
        kind=row["kind"],
        payload=row["payload"] or {},
        attempts=row["attempts"],
        idempotency_key=row["idempotency_key"],
        tenant_id=row["tenant_id"],
    )


async def process(session: AsyncSession, message_id: int) -> str:
    """Procesa un mensaje. Devuelve el resultado: done | retry | dead | skipped."""
    msg = await _claim(session, message_id)
    if msg is None:
        return "skipped"  # ya lo tomó otro worker, ya está hecho o todavía no está disponible

    fn = HANDLERS.get(msg.kind)
    error: str | None = None
    permanent = False
    if fn is None:
        error, permanent = f"No hay handler para {msg.kind!r}", True
    else:
        try:
            await fn(msg)
        except PermanentError as exc:
            error, permanent = f"{type(exc).__name__}: {exc}", True
        except Exception as exc:  # cualquier otra falla se reintenta
            error = f"{type(exc).__name__}: {exc}"

    max_attempts = get_settings().outbox_max_attempts
    async with session.begin():
        if error is None:
            await session.execute(
                text(
                    "UPDATE public.outbox SET status='done', done_at=now(), locked_until=NULL, "
                    "last_error=NULL, updated_at=now() WHERE id=:id"
                ),
                {"id": msg.id},
            )
            result = "done"
        elif permanent or msg.attempts >= max_attempts:
            await session.execute(
                text(
                    "UPDATE public.outbox SET status='dead', locked_until=NULL, last_error=:err, "
                    "updated_at=now() WHERE id=:id"
                ),
                {"id": msg.id, "err": error[:2000]},
            )
            result = "dead"
        else:
            await session.execute(
                text(
                    "UPDATE public.outbox SET status='pending', locked_until=NULL, last_error=:err, "
                    "available_at=now() + make_interval(secs => :wait), updated_at=now() WHERE id=:id"
                ),
                {"id": msg.id, "err": error[:2000], "wait": backoff(msg.attempts).total_seconds()},
            )
            result = "retry"
    level = log.info if result == "done" else log.warning
    level("outbox", id=msg.id, kind=msg.kind, attempt=msg.attempts, result=result, error=error)
    return result


async def due_ids(session: AsyncSession, limit: int = 200) -> list[int]:
    """Mensajes listos para procesar: pendientes disponibles y tomados con el préstamo vencido."""
    async with session.begin():
        rows = await session.execute(
            text(
                """
                SELECT id FROM public.outbox
                 WHERE (status = 'pending' AND available_at <= now())
                    OR (status = 'processing' AND locked_until < now())
                 ORDER BY id
                 LIMIT :limit
                """
            ),
            {"limit": limit},
        )
        return [r[0] for r in rows]


async def kick(*message_ids: int | None) -> None:
    """Después del commit: pide al worker que procese ya esos mensajes.

    Si Redis no está, no pasa nada: el barrido periódico los encuentra igual.
    """
    from invokeia.worker import process_outbox_message  # import tardío: el worker importa este módulo

    for message_id in message_ids:
        if message_id is None:
            continue
        try:
            await process_outbox_message.kiq(message_id)
        except Exception as exc:  # fail open: el mensaje ya está guardado en Postgres
            log.warning("outbox_kick_failed", id=message_id, error=str(exc))
