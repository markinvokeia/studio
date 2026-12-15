"""Configuración del backend. Es el único lugar que lee variables de entorno."""

from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

API_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=API_ROOT / ".env", env_file_encoding="utf-8", extra="ignore")

    n8n_base_url: str = Field(description="URL del n8n al que se reenvían las rutas no migradas")
    database_url: SecretStr | None = None
    # Secreto HS256 de la credencial «JWT Auth account» de n8n: el backend verifica los mismos tokens.
    jwt_secret: SecretStr | None = None
    # Tokens de n8n sin `exp` ni `expiresIn` legible: vencen a las N horas de `iat` (n8n no los vence, U4).
    jwt_legacy_max_age_hours: int = 24
    jwt_leeway_seconds: int = 30
    # Caché de permisos, usuario activo y token revocado: un cambio de rol vale en este plazo.
    auth_cache_seconds: int = 30
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:3000"]
    # Vuelta atrás por operación: el front deja de usar /v1 para estas (vuelve a n8n). Ej.: users.list
    v1_disabled_operations: Annotated[list[str], NoDecode] = []
    gateway_timeout_s: float = 300.0
    log_level: str = "INFO"
    # Multitenant desde el día uno: mientras haya un solo cliente por base, el tenant sale de acá.
    default_tenant_id: int = 1
    # Zona horaria si la clínica no tiene una (doc 12). El servidor y la base trabajan en UTC.
    default_timezone: str = "America/Montevideo"
    # Registro de ejecución en exec_runs/exec_steps (los tests unitarios lo apagan).
    exec_log_enabled: bool = True
    # Tamaño máximo de un pedido (subidas incluidas).
    max_body_mb: int = 50
    # Redis: caché, límites, idempotencia y la cola de Taskiq. Sin Redis la API sigue (fail open).
    redis_url: str | None = None
    # Outbox: intentos máximos por mensaje y cuánto dura el «préstamo» de un mensaje tomado por un worker.
    outbox_max_attempts: int = 8
    outbox_lease_seconds: int = 120
    app_env: str = "local"  # local | dev | staging | production
    # Integraciones (core/ports): fake = en memoria; real = adaptadores reales. Por defecto, fake en local.
    integrations_mode_setting: Literal["fake", "real"] | None = Field(None, alias="INTEGRATIONS_MODE")
    # Event Pusher (SSE al front): el mismo de n8n (EVENT_PUSHER_URL, EVENT_PUSHER_N8N_API_KEY, CLIENT_ID).
    event_pusher_url: str | None = None
    event_pusher_api_key: SecretStr | None = None
    client_id: str = ""

    @property
    def integrations_mode(self) -> Literal["fake", "real"]:
        if self.integrations_mode_setting:
            return self.integrations_mode_setting
        return "fake" if self.app_env in ("local", "test") else "real"

    # Swagger/ReDoc/OpenAPI. Por defecto apagado en producción: no publicar el mapa de la API.
    docs_enabled: bool | None = None

    @property
    def show_docs(self) -> bool:
        return self.docs_enabled if self.docs_enabled is not None else self.app_env != "production"

    @field_validator(
        "database_url", "jwt_secret", "redis_url", "event_pusher_url", "event_pusher_api_key", mode="before"
    )
    @classmethod
    def _empty_is_none(cls, v: object) -> object:
        return None if isinstance(v, str) and not v.strip() else v

    @field_validator("default_timezone")
    @classmethod
    def _valid_zone(cls, v: str) -> str:
        from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

        try:
            ZoneInfo(v)
        except (ZoneInfoNotFoundError, ValueError) as e:
            raise ValueError(f"Zona horaria IANA inválida: {v!r}") from e
        return v

    @field_validator("n8n_base_url")
    @classmethod
    def _strip_slash(cls, v: str) -> str:
        return v.rstrip("/")

    @field_validator("cors_origins", "v1_disabled_operations", mode="before")
    @classmethod
    def _split_origins(cls, v: object) -> object:
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()
