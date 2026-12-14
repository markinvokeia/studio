"""Núcleo contra la base: el UnitOfWork setea actor y tenant para la auditoría, hace rollback ante un error
y despacha el outbox solo después del commit; el registro de ejecución se guarda aunque haya rollback."""

from uuid import uuid4

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from invokeia.core import db, outbox
from invokeia.core.context import RequestContext
from invokeia.core.db import UnitOfWork
from invokeia.core.execution import Run, end_run, persist, start_run, step

pytestmark = pytest.mark.devdb


def _ctx() -> RequestContext:
    return RequestContext(
        request_id=str(uuid4()), tenant_id=7, user_id=str(uuid4()), session_id=str(uuid4()), ip="10.1.2.3"
    )


async def _setting(session: AsyncSession, name: str) -> str | None:
    return await session.scalar(text("SELECT current_setting(:n, true)"), {"n": name})


async def test_uow_setea_actor_tenant_e_ip_solo_dentro_de_la_transaccion(session: AsyncSession) -> None:
    ctx = _ctx()
    async with UnitOfWork(session, ctx):
        assert await _setting(session, "app.current_user_id") == ctx.user_id
        assert await _setting(session, "app.tenant_id") == "7"
        assert await _setting(session, "app.current_ip_address") == "10.1.2.3"
        assert await _setting(session, "app.request_id") == ctx.request_id
    async with session.begin():
        assert not await _setting(session, "app.current_user_id")  # SET LOCAL: no sobrevive al commit


async def test_uow_sin_usuario_no_setea_valores_vacios(session: AsyncSession) -> None:
    ctx = RequestContext(request_id=str(uuid4()), tenant_id=1)
    async with UnitOfWork(session, ctx):
        # vacío haría fallar el ::uuid del trigger de auditoría
        assert not await _setting(session, "app.current_user_id")


async def test_uow_rollback_y_outbox_despues_del_commit(
    session: AsyncSession, prefix: str, monkeypatch: pytest.MonkeyPatch
) -> None:
    kicked: list[int] = []

    async def fake_kick(*ids: int | None) -> None:
        kicked.extend(i for i in ids if i is not None)

    monkeypatch.setattr(outbox, "kick", fake_kick)

    with pytest.raises(RuntimeError):
        async with UnitOfWork(session, _ctx()) as uow:
            await uow.outbox(f"{prefix}.a", {})
            raise RuntimeError("falla de negocio")
    assert kicked == []

    async with UnitOfWork(session, _ctx()) as uow:
        mid = await uow.outbox(f"{prefix}.b", {"x": 1})
    assert kicked == [mid]
    async with session.begin():
        kinds = (
            await session.execute(
                text("SELECT kind, tenant_id FROM public.outbox WHERE kind LIKE :p"), {"p": f"{prefix}%"}
            )
        ).all()
    assert [(k, t) for k, t in kinds] == [(f"{prefix}.b", 7)]


async def test_el_registro_de_ejecucion_se_guarda_con_sus_pasos(session: AsyncSession) -> None:
    run = Run(id=str(uuid4()), kind="http", entry="POST /v1/test", tenant_id=1)
    token = start_run(run)
    try:
        async with step("Paso 1") as s:
            s.rows(3)
        with pytest.raises(ValueError):
            async with step("Paso 2"):
                raise ValueError("boom")
    finally:
        end_run(token)
    run.http_status = 500
    run.input = {"password": "secreto", "name": "x"}
    await persist(run)
    try:
        async with session.begin():
            r = (
                (await session.execute(text("SELECT * FROM public.exec_runs WHERE id = :id"), {"id": run.id}))
                .mappings()
                .one()
            )
            steps = (
                await session.execute(
                    text("SELECT seq, name, status FROM public.exec_steps WHERE run_id = :id ORDER BY seq"),
                    {"id": run.id},
                )
            ).all()
        assert r["status"] == "error"
        assert r["error_step"] == "Paso 2"
        assert r["input"] == {"password": "***", "name": "x"}
        assert [tuple(x) for x in steps] == [(1, "Paso 1", "ok"), (2, "Paso 2", "error")]
    finally:
        async with session.begin():
            await session.execute(text("DELETE FROM public.exec_runs WHERE id = :id"), {"id": run.id})
        await db.dispose_engine()
