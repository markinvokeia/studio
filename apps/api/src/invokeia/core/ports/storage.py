"""Archivos (hoy Google Drive, con carpeta por paciente; S3 o compatible como alternativa)."""

from dataclasses import dataclass
from typing import Protocol, runtime_checkable


@dataclass(frozen=True, slots=True)
class StoredFile:
    id: str
    name: str
    size: int
    content_type: str
    url: str | None = None


@runtime_checkable
class FileStorage(Protocol):
    provider: str

    async def put(
        self, name: str, content: bytes, content_type: str, *, folder: str | None = None
    ) -> StoredFile: ...

    async def get(self, file_id: str) -> bytes: ...

    async def delete(self, file_id: str) -> None: ...
