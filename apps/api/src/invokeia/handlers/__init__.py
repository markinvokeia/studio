"""Handlers del outbox, uno por tipo de efecto externo. Cada módulo agrega acá los suyos al migrarse
(por ejemplo `email.send`, `event.push`, `whatsapp.send`). Importar este paquete los registra."""

from invokeia.handlers import system  # noqa: F401
