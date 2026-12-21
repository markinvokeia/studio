"""Registro automático STL -> CBCT (etapa 3).

- Destino: las coronas de los dientes segmentados del CBCT (la parte oclusal de cada diente).
- Inicio: la última alineación guardada (por ejemplo, la manual) o, si el STL trae el FDI por
  triángulo (bytes de atributo del STL binario), pares de centros por FDI con Kabsch robusto.
- Ajuste: ICP punto a plano de toda la arcada, descartando los peores pares (encía, base, metal) y,
  si hay numeración, emparejando solo puntos del mismo FDI.
- Error por diente: RMS y percentil 95 de la distancia de la corona del STL a la superficie del
  diente del CBCT. Se marca el diente que supera el umbral o que tiene artefacto metálico.

Una sola matriz rígida por arcada: entre los dos estudios los dientes no se movieron. El ajuste por
diente solo sirve para diagnosticar.
"""

import struct
from dataclasses import dataclass, field
from uuid import UUID

import numpy as np
import trimesh
from scipy.spatial import cKDTree

from dental3d import repo, storage
from dental3d.geometry import kabsch

ENGINE = "dental3d.icp v1 (punto a plano, recortado)"
CROWN_HEIGHT_MM = 9.0
FLAG_RMS_MM = 0.5


@dataclass
class Target:
    points: np.ndarray  # (n, 3) LPS
    normals: np.ndarray
    fdi: np.ndarray  # (n,)
    metal: set[int] = field(default_factory=set)


@dataclass
class RegistrationResult:
    matrix: np.ndarray
    rms: float
    per_tooth: list[dict]
    iterations: int
    inlier_fraction: float


def read_stl_labels(data: bytes) -> np.ndarray | None:
    """FDI por triángulo desde los bytes de atributo del STL binario (convención de los exportadores dentales)."""
    if len(data) < 84:
        return None
    (n,) = struct.unpack("<I", data[80:84])
    if len(data) != 84 + 50 * n:
        return None
    attr = np.frombuffer(data[84:], dtype=[("v", "<f4", 12), ("a", "<u2")], count=n)["a"].astype(int)
    valid = np.isin(attr // 10, [1, 2, 3, 4]) & np.isin(attr % 10, range(1, 9))
    return attr if valid.mean() > 0.3 else None


def crown_part(points: np.ndarray, fdi: int) -> np.ndarray:
    """Máscara de la parte oclusal del diente: los `CROWN_HEIGHT_MM` más oclusales en z (LPS, +z craneal)."""
    z = points[:, 2]
    if fdi // 10 in (1, 2):  # superiores: la corona mira hacia abajo
        return z <= z.min() + CROWN_HEIGHT_MM
    return z >= z.max() - CROWN_HEIGHT_MM


def sample_mesh(mesh: trimesh.Trimesh, spacing_mm: float = 0.35) -> tuple[np.ndarray, np.ndarray]:
    count = int(max(200, mesh.area / spacing_mm**2))
    pts, faces = trimesh.sample.sample_surface_even(mesh, count, seed=7)
    return np.asarray(pts), np.asarray(mesh.face_normals[faces])


def _point_to_plane_step(src: np.ndarray, dst: np.ndarray, normals: np.ndarray) -> np.ndarray:
    """Una iteración lineal de ICP punto a plano: rotación pequeña + traslación."""
    a = np.c_[np.cross(src, normals), normals]
    b = np.einsum("ij,ij->i", dst - src, normals)
    x, *_ = np.linalg.lstsq(a, b, rcond=None)
    rx, ry, rz, tx, ty, tz = x
    r = np.array([[1, -rz, ry], [rz, 1, -rx], [-ry, rx, 1]])
    u, _, vt = np.linalg.svd(r)  # la rotación ortonormal más cercana
    r = u @ vt
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = r, [tx, ty, tz]
    return m


def transform(m: np.ndarray, p: np.ndarray) -> np.ndarray:
    return p @ m[:3, :3].T + m[:3, 3]


def initial_from_labels(src: np.ndarray, src_fdi: np.ndarray, target: Target) -> np.ndarray | None:
    """Kabsch sobre los centros de corona de los FDI comunes; descarta el peor par mientras el error sea alto."""
    common = sorted(set(np.unique(src_fdi)) & set(np.unique(target.fdi)) - {0})
    if len(common) < 3:
        return None
    a = np.array([src[src_fdi == f].mean(0) for f in common])
    b = np.array([target.points[target.fdi == f].mean(0) for f in common])
    keep = np.ones(len(common), bool)
    while True:
        fit = kabsch(a[keep], b[keep])
        res = np.linalg.norm(transform(fit.matrix, a) - b, axis=1)
        worst = int(np.argmax(np.where(keep, res, -1)))
        if res[worst] < 2.5 or keep.sum() <= 3:
            return fit.matrix
        keep[worst] = False


def register(src: np.ndarray, target: Target, initial: np.ndarray, src_fdi: np.ndarray | None = None,
             max_distance_mm: float = 3.0, keep_fraction: float = 0.8, iterations: int = 60) -> RegistrationResult:
    tree = cKDTree(target.points)
    by_fdi = {f: (np.nonzero(target.fdi == f)[0], cKDTree(target.points[target.fdi == f]))
              for f in np.unique(target.fdi)} if src_fdi is not None else {}
    m = initial.copy()
    used = 0

    def match(p: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        if src_fdi is None:
            return tree.query(p)
        d = np.full(len(p), np.inf)
        idx = np.zeros(len(p), int)
        for f, (members, sub) in by_fdi.items():
            sel = src_fdi == f
            if sel.any():
                dd, ii = sub.query(p[sel])
                d[sel], idx[sel] = dd, members[ii]
        return d, idx

    for it in range(iterations):
        p = transform(m, src)
        d, idx = match(p)
        ok = np.isfinite(d) & (d < max(max_distance_mm, 1.0) if it > 3 else np.isfinite(d))
        if ok.sum() < 30:
            break
        cutoff = np.quantile(d[ok], keep_fraction)
        sel = ok & (d <= cutoff)
        step = _point_to_plane_step(p[sel], target.points[idx[sel]], target.normals[idx[sel]])
        m = step @ m
        used = it + 1
        if np.linalg.norm(step[:3, 3]) < 1e-4 and np.abs(step[:3, :3] - np.eye(3)).max() < 1e-6:
            break

    p = transform(m, src)
    d, idx = match(p)
    plane = np.abs(np.einsum("ij,ij->i", p - target.points[idx], target.normals[idx]))
    inlier = np.isfinite(d) & (d < max_distance_mm)
    per_tooth = []
    for f in sorted(set(target.fdi[idx[inlier]].tolist())):
        sel = inlier & (target.fdi[idx] == f)
        if sel.sum() < 20:
            continue
        e = np.minimum(plane[sel], d[sel])
        rms = float(np.sqrt(np.mean(e**2)))
        flagged = rms > FLAG_RMS_MM or int(f) in target.metal
        reason = "metal" if int(f) in target.metal else ("error" if rms > FLAG_RMS_MM else None)
        per_tooth.append({"fdi": int(f), "rmsMm": round(rms, 3), "p95Mm": round(float(np.quantile(e, 0.95)), 3),
                          "points": int(sel.sum()), "flagged": flagged, "reason": reason})
    e_all = np.minimum(plane[inlier], d[inlier])
    rms = float(np.sqrt(np.mean(e_all**2))) if inlier.any() else float("inf")
    return RegistrationResult(m, rms, per_tooth, used, float(inlier.mean()))


def load_target(reference_id: UUID, arch: str | None) -> Target:
    teeth, _ = repo.latest_segmentation(reference_id)
    teeth = [t for t in teeth if t["status"] != "rejected"]
    if arch == "upper":
        teeth = [t for t in teeth if t["fdi"] // 10 in (1, 2)]
    elif arch == "lower":
        teeth = [t for t in teeth if t["fdi"] // 10 in (3, 4)]
    if len(teeth) < 3:
        raise RuntimeError("El CBCT necesita una segmentación con al menos 3 dientes de esa arcada")
    pts, nrm, lab, metal = [], [], [], set()
    for t in teeth:
        mesh = trimesh.load(storage.resolve(t["mesh_path"]), file_type="stl", process=True)
        p, n = sample_mesh(mesh)
        keep = crown_part(p, t["fdi"])
        pts.append(p[keep])
        nrm.append(n[keep])
        lab.append(np.full(keep.sum(), t["fdi"]))
        if (t["details"] or {}).get("metalArtifact"):
            metal.add(int(t["fdi"]))
    return Target(np.vstack(pts), np.vstack(nrm), np.concatenate(lab), metal)


def run(job: dict) -> tuple[dict, str]:
    study_id: UUID = job["study_id"]
    reference_id = UUID(str(job["params"]["referenceStudyId"]))
    study = repo.get_study(study_id)
    data = (storage.study_dir(study_id) / "original.stl").read_bytes()
    mesh = trimesh.load(trimesh.util.wrap_as_stream(data), file_type="stl", process=False)
    labels = read_stl_labels(data)
    target = load_target(reference_id, study["arch"])

    rng = np.random.default_rng(3)
    tri = rng.choice(len(mesh.faces), size=min(len(mesh.faces), 40_000), replace=False)
    src = mesh.triangles_center[tri]
    src_fdi = labels[tri] if labels is not None else None

    previous = repo.latest_registration(study_id, reference_id)
    if previous is not None:
        initial, start = np.array(previous["matrix"]).reshape(4, 4), "saved"
    elif src_fdi is not None and (m := initial_from_labels(src, src_fdi, target)) is not None:
        initial, start = m, "fdi_centroids"
    else:
        raise RuntimeError("Hace falta una alineación manual previa o un STL con el FDI por triángulo")

    result = register(src, target, initial, src_fdi)
    reg = repo.insert_registration(study_id, reference_id, result.matrix.ravel().tolist(), "auto", None,
                                   result.rms, result.per_tooth, "proposed", ENGINE, None)
    flagged = [t["fdi"] for t in result.per_tooth if t["flagged"]]
    return {"registrationId": str(reg["id"]), "rmsMm": round(result.rms, 3), "start": start,
            "iterations": result.iterations, "inlierFraction": round(result.inlier_fraction, 3),
            "flaggedTeeth": flagged, "labeled": src_fdi is not None}, ENGINE
