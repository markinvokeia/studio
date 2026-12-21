"""Configuración del servicio (variables de entorno con prefijo DENTAL3D_, salvo JWT_SECRET)."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

MIGRATIONS_DIR = Path(__file__).resolve().parents[2] / "migrations"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="DENTAL3D_", env_file=".env", extra="ignore")

    database_url: str = "postgresql://dental3d@localhost:5433/dental3d_dev"
    storage_dir: Path = Path(".data/storage")
    # Mismo secreto con el que n8n firma el token de sesión (HS256).
    jwt_secret: SecretStr | None = Field(default=None, validation_alias="JWT_SECRET")
    jwt_legacy_max_age_hours: int = 24
    jwt_leeway_seconds: int = 60
    # Solo desarrollo: aceptar tokens de n8n más viejos que su expiresIn (n8n no los vence nunca).
    # La firma se sigue verificando. Nunca encenderlo en un entorno compartido.
    jwt_ignore_expiry: bool = False
    cors_origins: list[str] = ["http://localhost:3000"]
    max_upload_mb: int = 1024
    device: str = "cpu"  # cpu | cuda | mps
    models_dir: Path = Path(".data/models")
    job_poll_seconds: float = 2.0


@lru_cache
def get_settings() -> Settings:
    return Settings()
