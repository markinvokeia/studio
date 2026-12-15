"""Errores de las integraciones."""

from invokeia.core.errors import ExternalServiceError


class IntegrationError(ExternalServiceError):
    """Falló un servicio externo. `retryable` dice si tiene sentido reintentar (red, 5xx, 429) o no (4xx)."""

    code = "integration.error"

    def __init__(self, detail: str, *, provider: str, retryable: bool, status: int | None = None) -> None:
        super().__init__(detail, code=f"integration.{provider}")
        self.provider = provider
        self.retryable = retryable
        self.upstream_status = status


class NotConfiguredError(IntegrationError):
    """El puerto no tiene proveedor configurado (falta la URL, la clave o el adaptador)."""

    def __init__(self, port: str, reason: str) -> None:
        super().__init__(f"{port}: {reason}", provider=port, retryable=False)
