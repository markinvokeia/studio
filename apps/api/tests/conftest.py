"""Configuración común de los tests."""

import os

# Los tests unitarios no escriben el registro de ejecución en la base (los de tests/devdb lo prenden).
os.environ.setdefault("EXEC_LOG_ENABLED", "false")
