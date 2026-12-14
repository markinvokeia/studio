"""Contexto del request: id de correlación y a dónde se atendió (Python o n8n)."""

from contextvars import ContextVar
from uuid import uuid4

request_id_var: ContextVar[str] = ContextVar("request_id", default="-")


def new_request_id() -> str:
    return uuid4().hex


def current_request_id() -> str:
    return request_id_var.get()
