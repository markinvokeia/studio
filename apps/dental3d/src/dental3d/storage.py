"""Archivos del módulo en disco. Los originales no se modifican nunca: cada derivado es un archivo nuevo."""

import shutil
from pathlib import Path
from uuid import UUID

from dental3d.settings import get_settings


def study_dir(study_id: UUID | str) -> Path:
    d = get_settings().storage_dir / "studies" / str(UUID(str(study_id)))
    d.mkdir(parents=True, exist_ok=True)
    return d


def resolve(relative: str) -> Path:
    """Ruta absoluta de un archivo guardado, sin salir de STORAGE_DIR."""
    root = get_settings().storage_dir.resolve()
    path = (root / relative).resolve()
    if root not in path.parents:
        raise ValueError("Ruta fuera del almacenamiento")
    return path


def relative(path: Path) -> str:
    return str(path.resolve().relative_to(get_settings().storage_dir.resolve()))


def remove_study_dir(study_id: UUID | str) -> None:
    shutil.rmtree(get_settings().storage_dir / "studies" / str(UUID(str(study_id))), ignore_errors=True)
