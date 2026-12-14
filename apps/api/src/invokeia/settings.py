"""Configuración del backend. Es el único lugar que lee variables de entorno."""

from functools import lru_cache
from pathlib import Path
from typing import Annotated

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

API_ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=API_ROOT / ".env", env_file_encoding="utf-8", extra="ignore")

    n8n_base_url: str = Field(description="URL del n8n al que se reenvían las rutas no migradas")
    database_url: SecretStr | None = None
    jwt_secret: SecretStr | None = None
    cors_origins: Annotated[list[str], NoDecode] = ["http://localhost:3000"]
    # "MÉTODO /ruta" separados por coma: rutas migradas que vuelven a n8n sin desplegar.
    gateway_force_n8n: Annotated[set[str], NoDecode] = set()
    gateway_timeout_s: float = 300.0
    log_level: str = "INFO"
    # Redis: caché, límites, idempotencia y la cola de Taskiq. Sin Redis la API sigue (fail open).
    redis_url: str | None = None
    # Outbox: intentos máximos por mensaje y cuánto dura el «préstamo» de un mensaje tomado por un worker.
    outbox_max_attempts: int = 8
    outbox_lease_seconds: int = 120
    app_env: str = "local"  # local | dev | staging | production
    # Swagger/ReDoc/OpenAPI. Por defecto apagado en producción: no publicar el mapa de la API.
    docs_enabled: bool | None = None

    @property
    def show_docs(self) -> bool:
        return self.docs_enabled if self.docs_enabled is not None else self.app_env != "production"

    @field_validator("database_url", "jwt_secret", "redis_url", mode="before")
    @classmethod
    def _empty_is_none(cls, v: object) -> object:
        return None if isinstance(v, str) and not v.strip() else v

    @field_validator("n8n_base_url")
    @classmethod
    def _strip_slash(cls, v: str) -> str:
        return v.rstrip("/")

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, v: object) -> object:
        if isinstance(v, str):
            return [o.strip() for o in v.split(",") if o.strip()]
        return v

    @field_validator("gateway_force_n8n", mode="before")
    @classmethod
    def _split_routes(cls, v: object) -> object:
        if isinstance(v, str):
            return {normalize_route_key(r) for r in v.split(",") if r.strip()}
        return v


def normalize_route_key(raw: str) -> str:
    """'post api/auth/login' → 'POST /api/auth/login'."""
    method, _, path = raw.strip().partition(" ")
    return f"{method.upper()} /{path.strip().lstrip('/')}"


@lru_cache
def get_settings() -> Settings:
    return Settings()
