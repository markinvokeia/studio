"""Conexión a Postgres (en local: la base de DEV).

Por ahora solo el engine y una sesión por request. La UnitOfWork con `SET LOCAL` de actor y tenant
(docs/backend-migration/04) llega con la primera ruta que escribe.
"""

from collections.abc import AsyncIterator
from typing import TYPE_CHECKING, Any

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from invokeia.settings import get_settings

if TYPE_CHECKING:
    from invokeia.core.context import RequestContext

_engine: AsyncEngine | None = None
_sessionmaker: async_sessionmaker[AsyncSession] | None = None


def get_engine() -> AsyncEngine:
    global _engine, _sessionmaker
    if _engine is None:
        url = get_settings().database_url
        if url is None:
            raise RuntimeError("DATABASE_URL no está configurada (apps/api/.env)")
        _engine = create_async_engine(
            url.get_secret_value(),
            pool_size=5,
            max_overflow=5,
            pool_pre_ping=True,
            connect_args={"server_settings": {"application_name": "invokeia-api"}},
        )
        _sessionmaker = async_sessionmaker(_engine, expire_on_commit=False)
    return _engine


def get_sessionmaker() -> async_sessionmaker[AsyncSession]:
    get_engine()
    assert _sessionmaker is not None
    return _sessionmaker


async def get_session() -> AsyncIterator[AsyncSession]:
    async with get_sessionmaker()() as session:
        yield session


async def dispose_engine() -> None:
    global _engine, _sessionmaker
    if _engine is not None:
        await _engine.dispose()
    _engine = None
    _sessionmaker = None


class UnitOfWork:
    """Una transacción por caso de uso (docs/backend-migration/04).

        async with UnitOfWork(session) as uow:
            ...                                   # cambios de negocio
            await uow.outbox("email.send", {...})  # efecto externo: sale solo si hay commit

    - Al empezar setea (SET LOCAL, solo para esta transacción) el actor, el tenant, el request, la IP y la
      sesión. Los triggers de auditoría (`log_changes_function`, `stamp_actor_columns`) los leen.
    - Si algo lanza, rollback y no queda nada escrito. Si termina bien, commit y recién entonces avisa al
      worker que despache el outbox.
    - Los servicios no hacen commit: lo hace el UnitOfWork.
    """

    def __init__(self, session: AsyncSession, ctx: "RequestContext | None" = None) -> None:
        from invokeia.core.context import current_context

        self.session = session
        self.ctx = ctx or current_context()
        self._outbox_ids: list[int] = []

    async def __aenter__(self) -> "UnitOfWork":
        await self.session.begin()
        await self._set_locals()
        return self

    async def __aexit__(self, exc_type: object, exc: object, tb: object) -> None:
        if exc is not None:
            await self.session.rollback()
            self._outbox_ids.clear()
            return
        await self.session.commit()
        if self._outbox_ids:
            from invokeia.core import outbox

            await outbox.kick(*self._outbox_ids)

    async def _set_locals(self) -> None:
        ctx = self.ctx
        if ctx is None:
            return
        # Solo las que tienen valor: el trigger de auditoría hace current_setting(...)::uuid / ::inet, y un
        # texto vacío haría fallar el cast (y con él la escritura).
        values = {
            "app.request_id": ctx.request_id,
            "app.tenant_id": str(ctx.tenant_id) if ctx.tenant_id is not None else None,
            "app.current_user_id": ctx.user_id,
            "app.current_session_id": ctx.session_id,
            "app.current_ip_address": ctx.ip,
        }
        for name, value in values.items():
            if value:
                await self.session.execute(
                    text("SELECT set_config(:name, :value, true)"), {"name": name, "value": value}
                )

    async def outbox(self, kind: str, payload: dict[str, Any], **kwargs: Any) -> int | None:
        from invokeia.core import outbox

        ctx = self.ctx
        message_id = await outbox.add(
            self.session,
            kind,
            payload,
            tenant_id=kwargs.pop("tenant_id", ctx.tenant_id if ctx else None),
            created_by=kwargs.pop("created_by", ctx.user_id if ctx else None),
            **kwargs,
        )
        if message_id is not None:
            self._outbox_ids.append(message_id)
        return message_id
