"""Registro de ejecución paso a paso (docs/backend-migration/04).

Cada request, job o cron tiene un `Run`; cada paso de un caso de uso es un `step` con el nombre EXACTO del
nodo de n8n que reemplaza (ver inventario/flujos). Se acumula en memoria y se guarda al final con una
conexión aparte: si la transacción del negocio hace rollback, el registro de qué pasó y dónde falló queda.

    @flow("All Appointment Workflows")
    async def create(self, data):
        async with step("Check Overlap") as s:
            ...
            s.detail(branch="free")
"""

from __future__ import annotations

import json
import time
import traceback
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from datetime import UTC, datetime
from functools import wraps
from typing import Any, ParamSpec, TypeVar

from sqlalchemy import text

from invokeia.core.logging import log

P = ParamSpec("P")
R = TypeVar("R")

MAX_JSON_CHARS = 8192
# Claves que nunca se guardan en claro (en cualquier nivel del JSON).
REDACT_KEYS = {
    "password",
    "new_password",
    "current_password",
    "password_setup_token",
    "token",
    "access_token",
    "refresh_token",
    "authorization",
    "secret",
    "api_key",
    "apikey",
    "jwt",
    "otp",
    "verification_code",
    "identity_document",
    "cedula",
    "document_number",
    "card_number",
    "cvv",
}


def redact(value: Any, depth: int = 0) -> Any:
    """Copia del valor con los datos sensibles enmascarados y truncada si es muy grande."""
    if depth > 8:
        return "…"
    if isinstance(value, dict):
        return {
            k: ("***" if str(k).lower() in REDACT_KEYS else redact(v, depth + 1)) for k, v in value.items()
        }
    if isinstance(value, list):
        items = [redact(v, depth + 1) for v in value[:50]]
        return [*items, f"… (+{len(value) - 50})"] if len(value) > 50 else items
    return value


def _jsonable(value: Any) -> str | None:
    if value is None:
        return None
    raw = json.dumps(redact(value), ensure_ascii=False, default=str)
    if len(raw) > MAX_JSON_CHARS:
        raw = json.dumps({"_truncated": True, "_chars": len(raw)})
    return raw


@dataclass
class Step:
    seq: int
    name: str
    started_at: datetime
    status: str = "ok"
    duration_ms: int = 0
    details: dict[str, Any] = field(default_factory=dict)
    error_type: str | None = None
    error_message: str | None = None
    stack: str | None = None

    def detail(self, **kwargs: Any) -> Step:
        self.details.update(kwargs)
        return self

    def rows(self, n: int) -> Step:
        return self.detail(rows=n)


@dataclass
class Run:
    id: str
    kind: str  # http | proxy | job | cron
    entry: str
    tenant_id: int | None = None
    user_id: str | None = None
    flow: str | None = None
    parent_run_id: str | None = None
    started_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    steps: list[Step] = field(default_factory=list)
    input: Any = None
    output: Any = None
    http_status: int | None = None
    error_code: str | None = None
    error_message: str | None = None
    error_step: str | None = None
    _t0: float = field(default_factory=time.perf_counter)

    @property
    def status(self) -> str:
        failed = self.error_code or self.error_message or (self.http_status or 0) >= 500
        return "error" if failed else "ok"


_run: ContextVar[Run | None] = ContextVar("exec_run", default=None)


def start_run(run: Run) -> object:
    return _run.set(run)


def end_run(token: object) -> None:
    _run.reset(token)  # type: ignore[arg-type]


def current_run() -> Run | None:
    return _run.get()


def flow(name: str) -> Callable[[Callable[P, Awaitable[R]]], Callable[P, Awaitable[R]]]:
    """Marca el caso de uso con el workflow de n8n que reemplaza."""

    def decorate(fn: Callable[P, Awaitable[R]]) -> Callable[P, Awaitable[R]]:
        @wraps(fn)
        async def wrapper(*args: P.args, **kwargs: P.kwargs) -> R:
            run = current_run()
            if run is not None and run.flow is None:
                run.flow = name
            return await fn(*args, **kwargs)

        return wrapper

    return decorate


@asynccontextmanager
async def step(name: str, **detail: Any) -> AsyncIterator[Step]:
    """Un paso del caso de uso. Si lanza, queda marcado con el error y el stack, y la excepción sigue."""
    run = current_run()
    s = Step(
        seq=len(run.steps) + 1 if run else 0, name=name, started_at=datetime.now(UTC), details=dict(detail)
    )
    t0 = time.perf_counter()
    try:
        yield s
    except BaseException as exc:
        s.status = "error"
        s.error_type = type(exc).__name__
        s.error_message = str(exc)[:2000]
        s.stack = "".join(traceback.format_exception(exc))[-8000:]
        if run is not None and run.error_step is None:
            run.error_step = name
        raise
    finally:
        s.duration_ms = round((time.perf_counter() - t0) * 1000)
        if run is not None:
            run.steps.append(s)


async def persist(run: Run) -> None:
    """Guarda el run y sus pasos con una conexión propia. Nunca lanza: si falla, deja un log."""
    from invokeia.core.db import get_engine  # import tardío: evita ciclos al arrancar

    finished = datetime.now(UTC)
    try:
        async with get_engine().begin() as conn:
            await conn.execute(
                text(
                    """
                    INSERT INTO public.exec_runs (id, tenant_id, kind, entry, flow, user_id, status,
                        http_status,
                        started_at, finished_at, duration_ms, input, output, error_code, error_message,
                        error_step, parent_run_id)
                    VALUES (CAST(:id AS uuid), :tenant_id, :kind, :entry, :flow, CAST(:user_id AS uuid),
                        :status, :http_status, :started_at, :finished_at, :duration_ms, CAST(:input AS jsonb),
                        CAST(:output AS jsonb), :error_code, :error_message, :error_step,
                        CAST(:parent_run_id AS uuid))
                    ON CONFLICT (id) DO NOTHING
                    """
                ),
                {
                    "id": run.id,
                    "tenant_id": run.tenant_id,
                    "kind": run.kind,
                    "entry": run.entry[:500],
                    "flow": run.flow,
                    "user_id": run.user_id,
                    "status": run.status,
                    "http_status": run.http_status,
                    "started_at": run.started_at,
                    "finished_at": finished,
                    "duration_ms": round((time.perf_counter() - run._t0) * 1000),
                    "input": _jsonable(run.input),
                    "output": _jsonable(run.output),
                    "error_code": run.error_code,
                    "error_message": (run.error_message or None),
                    "error_step": run.error_step,
                    "parent_run_id": run.parent_run_id,
                },
            )
            if run.steps:
                await conn.execute(
                    text(
                        """
                        INSERT INTO public.exec_steps (run_id, seq, name, status, started_at, duration_ms,
                            detail,
                            error_type, error_message, stack)
                        VALUES (CAST(:run_id AS uuid), :seq, :name, :status, :started_at, :duration_ms,
                            CAST(:detail AS jsonb), :error_type, :error_message, :stack)
                        ON CONFLICT DO NOTHING
                        """
                    ),
                    [
                        {
                            "run_id": run.id,
                            "seq": s.seq,
                            "name": s.name[:500],
                            "status": s.status,
                            "started_at": s.started_at,
                            "duration_ms": s.duration_ms,
                            "detail": _jsonable(s.details) if s.details else None,
                            "error_type": s.error_type,
                            "error_message": s.error_message,
                            "stack": s.stack,
                        }
                        for s in run.steps
                    ],
                )
    except Exception as exc:
        log.warning("exec_log_persist_failed", run_id=run.id, error=str(exc))
