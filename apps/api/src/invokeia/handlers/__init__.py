"""Handlers del outbox, uno por tipo de efecto externo. Cada módulo agrega acá los suyos al migrarse
(por ejemplo `email.send`, `whatsapp.send`). Importar este paquete los registra."""

from invokeia.handlers import events, system  # noqa: F401
