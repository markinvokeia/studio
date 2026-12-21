"""Lectura de STL: se valida y se guarda tal cual (la geometría original es inmutable)."""

import hashlib
import io
import re
import struct
from pathlib import Path

import numpy as np
import trimesh

_UPPER = re.compile(r"(upper|superior|maxil|arriba|_up\b|\bsup\b)", re.IGNORECASE)
_LOWER = re.compile(r"(lower|inferior|mandib|abajo|_low\b|\binf\b)", re.IGNORECASE)


class StlError(ValueError):
    pass


def guess_arch(name: str) -> str | None:
    up, low = bool(_UPPER.search(name)), bool(_LOWER.search(name))
    return "upper" if up and not low else "lower" if low and not up else None


def is_binary_stl(data: bytes) -> bool:
    if len(data) < 84:
        return False
    (n,) = struct.unpack("<I", data[80:84])
    return len(data) == 84 + 50 * n


def inspect(data: bytes, name: str) -> dict:
    if not is_binary_stl(data) and not data[:5].lower() == b"solid":
        raise StlError(f"{name}: no es un STL")
    try:
        mesh = trimesh.load(io.BytesIO(data), file_type="stl", process=True)
    except Exception as exc:
        raise StlError(f"{name}: el STL no se pudo leer") from exc
    if not isinstance(mesh, trimesh.Trimesh) or len(mesh.faces) == 0:
        raise StlError(f"{name}: el STL no tiene triángulos")
    lo, hi = mesh.bounds
    ext = hi - lo
    width = float(max(ext))
    units = "mm" if 5 < width < 200 else "m" if width < 0.5 else "desconocidas"
    fdi = re.search(r"(?<!\d)([1-4][1-8])(?!\d)", Path(name).stem)
    return {
        "triangles": len(mesh.faces),
        "vertices": len(mesh.vertices),
        "bounds": [lo.round(3).tolist(), hi.round(3).tolist()],
        "extentMm": ext.round(2).tolist(),
        "watertight": bool(mesh.is_watertight),
        "components": int(mesh.body_count),
        "units": units,
        "format": "binario" if is_binary_stl(data) else "ascii",
        "fdi": int(fdi.group(1)) if fdi and Path(name).stem.strip().isdigit() else None,
        "sha256": hashlib.sha256(data).hexdigest(),
        "centroid": np.asarray(mesh.centroid).round(3).tolist(),
        "labeledFdi": _labeled_fdi(data),
        # Orientación oclusal estimada: escáner -> marco del paciente (frente -y, craneal +z).
        "orientation": _orientation(mesh, name),
    }


def _orientation(mesh: trimesh.Trimesh, name: str) -> dict | None:
    from dental3d.orientation import orient_arch

    try:
        return orient_arch(mesh, guess_arch(name)).as_dict()
    except (ValueError, np.linalg.LinAlgError):
        return None


def _labeled_fdi(data: bytes) -> list[int]:
    """FDI presentes en los bytes de atributo (STL numerado por diente), o lista vacía."""
    from dental3d.processing.registration import read_stl_labels

    labels = read_stl_labels(data)
    return [] if labels is None else sorted({int(v) for v in np.unique(labels) if v})
