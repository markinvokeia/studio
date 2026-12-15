"""HTML → PDF (hoy Gotenberg)."""

from typing import Protocol, runtime_checkable


@runtime_checkable
class PdfRenderer(Protocol):
    provider: str

    async def render_html(self, html: str, *, landscape: bool = False) -> bytes: ...
