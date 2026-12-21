"""Orientación oclusal de un STL de una arcada, sin segmentar (estimación).

Lleva el escaneo de las coordenadas del escáner a un marco de paciente como el del CBCT (LPS):
anterior = -y, craneal = +z, izquierda del paciente = +x, con el origen en el centro de las coronas.
Así una arcada superior queda con las coronas hacia abajo y una inferior hacia arriba, las dos de frente.

- **Plano oclusal:** normal = eje de menor varianza de la arcada (es casi plana).
- **Lado de mordida:** en un escaneo abierto, hacia donde miran las caras (suma de normales por área);
  en un modelo cerrado, lo contrario de la base plana más grande.
- **Frente:** la herradura pasa por la línea media solo adelante; atrás quedan las dos ramas abiertas.
- **Arcada:** el nombre del archivo; si no lo dice, una superior tiene paladar (hay superficie en el
  centro de la herradura) y una inferior no (el lugar de la lengua está vacío).

Es una estimación: el resultado se guarda con sus indicadores y la alineación con el CBCT la corrige.
"""

from dataclasses import dataclass

import numpy as np
import trimesh

CROWN_BAND_MM = 8.0


@dataclass
class Orientation:
    matrix: np.ndarray  # 4x4: escáner -> marco de paciente centrado en las coronas
    arch: str  # upper | lower
    arch_source: str  # name | palate
    bite_source: str  # normals | base
    front_contrast: float  # cuán clara es la herradura (0..1): bajo = frente dudoso

    def as_dict(self) -> dict:
        return {"matrix": self.matrix.ravel().round(6).tolist(), "arch": self.arch, "archSource": self.arch_source,
                "biteSource": self.bite_source, "frontContrast": round(self.front_contrast, 3), "estimate": True}


def _bite_direction(mesh: trimesh.Trimesh, normal: np.ndarray) -> tuple[np.ndarray, str]:
    if mesh.is_watertight:
        # Modelo cerrado: la base es la región plana grande; la mordida está del lado contrario.
        n = mesh.face_normals
        w = mesh.area_faces
        aligned = np.abs(n @ normal) > 0.95
        side = np.sign((w[aligned] * (n[aligned] @ normal)).sum()) if aligned.any() else 1.0
        return -side * normal, "base"
    s = (mesh.area_faces[:, None] * mesh.face_normals).sum(0) @ normal
    return (normal if s >= 0 else -normal), "normals"


def _front_axis(p2: np.ndarray) -> tuple[np.ndarray, float]:
    """En el plano oclusal (coordenadas 2D centradas): dirección anterior y contraste de la herradura."""
    best: tuple[float, np.ndarray] | None = None
    for axis in (np.array([1.0, 0.0]), np.array([0.0, 1.0])):
        depth = p2 @ axis
        width = p2 @ np.array([-axis[1], axis[0]])
        mid = np.abs(width) < 4.0  # franja de la línea media
        if mid.sum() < 20:
            continue
        lo, hi = np.quantile(depth, [0.1, 0.9])
        at_hi = (mid & (depth > hi)).sum() / max(1, (depth > hi).sum())
        at_lo = (mid & (depth < lo)).sum() / max(1, (depth < lo).sum())
        contrast = abs(at_hi - at_lo) / max(at_hi + at_lo, 1e-6)
        direction = axis if at_hi > at_lo else -axis
        if best is None or contrast > best[0]:
            best = (contrast, direction)
    if best is None:
        return np.array([0.0, 1.0]), 0.0
    return best[1], float(best[0])


def _has_palate(p2: np.ndarray, front: np.ndarray) -> bool:
    """Superficie en el centro de la herradura (paladar) a media profundidad."""
    depth = p2 @ front
    width = p2 @ np.array([-front[1], front[0]])
    lo, hi = np.quantile(depth, [0.2, 0.6])
    band = (depth > lo) & (depth < hi)
    center = band & (np.abs(width) < 6.0)
    return center.sum() > 0.08 * max(1, band.sum())


def orient_arch(mesh: trimesh.Trimesh, arch_hint: str | None = None) -> Orientation:
    pts = mesh.triangles_center
    if len(pts) > 60_000:
        pts = pts[np.random.default_rng(0).choice(len(pts), 60_000, replace=False)]
    c = pts.mean(0)
    _, _, vt = np.linalg.svd(pts - c, full_matrices=False)
    bite, bite_source = _bite_direction(mesh, vt[2])
    # Base 2D del plano oclusal
    u = vt[0] - (vt[0] @ bite) * bite
    u /= np.linalg.norm(u)
    v = np.cross(bite, u)
    p2 = np.c_[(pts - c) @ u, (pts - c) @ v]
    front2, contrast = _front_axis(p2)
    anterior = front2[0] * u + front2[1] * v
    if arch_hint in ("upper", "lower"):
        arch, arch_source = arch_hint, "name"
    else:
        arch, arch_source = ("upper" if _has_palate(p2, front2) else "lower"), "palate"
    superior = -bite if arch == "upper" else bite  # las coronas superiores miran hacia abajo
    posterior = -anterior
    posterior -= (posterior @ superior) * superior
    posterior /= np.linalg.norm(posterior)
    left = np.cross(posterior, superior)
    r = np.vstack([left, posterior, superior])  # filas: ejes x, y, z del marco del paciente en el escáner
    # Origen en el centro de la franja de las coronas (lo más oclusal).
    h = (pts - c) @ bite
    crowns = pts[h >= h.max() - CROWN_BAND_MM]
    m = np.eye(4)
    m[:3, :3] = r
    m[:3, 3] = -r @ crowns.mean(0)
    if not np.all(np.isfinite(m)):
        raise ValueError("La forma no parece una arcada: no se pudo estimar la orientación")
    return Orientation(m, arch, arch_source, bite_source, contrast)


def backfill() -> int:
    """Calcula la orientación de los STL subidos antes de que existiera (solo toca dental3d_study.meta)."""
    from psycopg.types.json import Jsonb

    from dental3d import storage
    from dental3d.db import connection
    from dental3d.stl_ingest import guess_arch

    done = 0
    with connection() as c:
        rows = c.execute("SELECT id, original_name, arch, meta FROM dental3d_study WHERE kind = 'stl'"
                         " AND deleted_at IS NULL AND NOT (meta->'stl' ? 'orientation')").fetchall()
    for r in rows:
        mesh = trimesh.load(storage.study_dir(r["id"]) / "original.stl", file_type="stl", process=True)
        o = orient_arch(mesh, r["arch"] or guess_arch(r["original_name"] or "")).as_dict()
        meta = r["meta"]
        meta.setdefault("stl", {})["orientation"] = o
        with connection() as c:
            c.execute("UPDATE dental3d_study SET meta = %s WHERE id = %s", (Jsonb(meta), r["id"]))
        done += 1
    return done


if __name__ == "__main__":
    print("orientaciones calculadas:", backfill())
