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


# ---------------------------------------------------------------- búsqueda global (orientación automática)

OCCLUSAL_BAND_MM = 10.0  # franja de las coronas desde la punta más oclusal
ACCEPT_FRACTION = 0.45  # mínimo de la franja a menos de 0,5 mm del CBCT para aceptar


@dataclass
class GlobalResult:
    result: RegistrationResult
    arch: str
    fraction: float  # parte de la franja oclusal a menos de 0,5 mm de las coronas del CBCT
    runner_up: float  # la misma medida del mejor candidato con otra orientación
    candidates: int


def _pca(points: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    c = points.mean(0)
    _, _, vt = np.linalg.svd(points - c, full_matrices=False)
    return c, vt  # filas = ejes, de mayor a menor varianza


def _rotation_candidates(src_axes: np.ndarray, dst_axes: np.ndarray) -> list[np.ndarray]:
    """Rotaciones que llevan los ejes principales del STL a los del CBCT: signos y los dos primeros ejes
    intercambiados (en una arcada el ancho y la profundidad pueden parecerse)."""
    out = []
    for perm in ((0, 1, 2), (1, 0, 2)):
        a = src_axes[list(perm)]
        for sx in (1, -1):
            for sy in (1, -1):
                for sz in (1, -1):
                    r = dst_axes.T @ np.diag([sx, sy, sz]) @ a
                    if np.linalg.det(r) > 0.5:
                        out.append(r)
    return out


def occlusal_band(points: np.ndarray, upper: bool, band_mm: float = OCCLUSAL_BAND_MM) -> np.ndarray:
    """Máscara de la franja de las coronas en LPS: las superiores apuntan a -z, las inferiores a +z."""
    z = points[:, 2]
    return z <= z.min() + band_mm if upper else z >= z.max() - band_mm


def oriented_search(src: np.ndarray, target: Target, orientation: np.ndarray, arch: str) -> GlobalResult:
    """Arranque desde la orientación oclusal del STL: solo quedan la posición y giros chicos alrededor de z."""
    from dental3d.geometry import rotation, translation

    tree = cKDTree(target.points)
    oriented = transform(orientation, src)
    band = occlusal_band(oriented, arch == "upper")
    pts = src[band]
    if len(pts) > 15_000:
        pts = pts[np.random.default_rng(0).choice(len(pts), 15_000, replace=False)]
    scored = []
    for yaw in (0, -10, 10, -20, 20):
        init = translation(target.points.mean(0)) @ rotation([0, 0, 1], yaw) @ orientation
        res = register(pts, target, init, None, max_distance_mm=6.0, keep_fraction=0.6, iterations=60)
        d, _ = tree.query(transform(res.matrix, pts))
        scored.append((float((d < 0.5).mean()), res))
    scored.sort(key=lambda x: -x[0])
    # Los candidatos son giros chicos de la misma orientación: no hay un «segundo» distinto que informar.
    return GlobalResult(scored[0][1], arch, scored[0][0], 0.0, len(scored))


def global_search(src: np.ndarray, targets: dict[str, Target]) -> GlobalResult:
    """Prueba todas las orientaciones (y las dos arcadas si no se sabe) y se queda con la de más coincidencia."""
    scored: list[tuple[float, str, RegistrationResult, np.ndarray]] = []
    src_c, src_axes = _pca(src)
    for arch, target in targets.items():
        upper = arch == "upper"
        _, dst_axes = _pca(target.points)
        tree = cKDTree(target.points)
        for r in _rotation_candidates(src_axes, dst_axes):
            rotated = (src - src_c) @ r.T
            band = occlusal_band(rotated, upper)
            if band.sum() < 200:
                continue
            m = np.eye(4)
            m[:3, :3] = r
            m[:3, 3] = target.points.mean(0) - rotated[band].mean(0) - r @ src_c
            pts = src[band]
            if len(pts) > 15_000:
                pts = pts[np.random.default_rng(0).choice(len(pts), 15_000, replace=False)]
            res = register(pts, target, m, None, max_distance_mm=4.0, keep_fraction=0.7, iterations=40)
            d, _ = tree.query(transform(res.matrix, pts))
            scored.append((float((d < 0.5).mean()), arch, res, r))
    if not scored:
        raise RuntimeError("El STL no tiene una franja de coronas reconocible")
    scored.sort(key=lambda x: -x[0])
    best = scored[0]
    # Segundo mejor con una orientación claramente distinta (más de 30°).
    runner = next((f for f, _, res, _ in scored[1:]
                   if np.degrees(np.arccos(np.clip((np.trace(res.matrix[:3, :3] @ best[2].matrix[:3, :3].T) - 1) / 2,
                                                   -1, 1))) > 30), 0.0)
    return GlobalResult(best[2], best[1], best[0], runner, len(scored))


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
    mesh = trimesh.load(trimesh.util.wrap_as_stream(data), file_type="stl", process=True)
    labels = read_stl_labels(data)
    # En modo global sin arcada conocida, la búsqueda prueba las dos y carga su propio destino.
    needs_target = job["params"].get("mode") != "global" or study["arch"] is not None
    target = load_target(reference_id, study["arch"]) if needs_target else None

    rng = np.random.default_rng(3)
    tri = rng.choice(len(mesh.faces), size=min(len(mesh.faces), 40_000), replace=False)
    src = mesh.triangles_center[tri]
    src_fdi = labels[tri] if labels is not None else None

    cached: dict[str, np.ndarray] = {}

    def stl_orientation() -> np.ndarray:
        """Orientación oclusal del STL (guardada al subirlo o calculada ahora)."""
        if "m" not in cached:
            o = ((study["meta"] or {}).get("stl") or {}).get("orientation")
            if o is None:
                from dental3d.orientation import orient_arch

                o = orient_arch(mesh, study["arch"]).as_dict()
            cached["m"] = np.array(o["matrix"]).reshape(4, 4)
        return cached["m"]

    mode = job["params"].get("mode", "auto")  # auto: refina lo que haya; global: busca orientación y posición
    previous = repo.latest_registration(study_id, reference_id)
    search: GlobalResult | None = None
    if mode != "global" and previous is not None and target is not None:
        initial, start = np.array(previous["matrix"]).reshape(4, 4), "saved"
    elif (mode != "global" and src_fdi is not None and target is not None
          and (m := initial_from_labels(src, src_fdi, target)) is not None):
        initial, start = m, "fdi_centroids"
    else:
        arches = [study["arch"]] if study["arch"] in ("upper", "lower") else ["upper", "lower"]
        targets = {}
        for a in arches:
            try:
                targets[a] = load_target(reference_id, a)
            except RuntimeError:
                continue
        if not targets:
            raise RuntimeError("El CBCT necesita una segmentación con dientes para alinear automáticamente")
        search = None
        orientation = ((study["meta"] or {}).get("stl") or {}).get("orientation")
        if orientation is None:
            from dental3d.orientation import orient_arch

            orientation = orient_arch(mesh, study["arch"]).as_dict()
        o_arch = study["arch"] or orientation["arch"]
        if o_arch in targets:
            search = oriented_search(src, targets[o_arch], np.array(orientation["matrix"]).reshape(4, 4), o_arch)
        if search is None or search.fraction < ACCEPT_FRACTION:
            fallback = global_search(src, targets)  # sin orientación: todas las orientaciones posibles
            if search is None or fallback.fraction > search.fraction:
                search = fallback
        if search.fraction < ACCEPT_FRACTION:
            raise RuntimeError(
                f"No se encontró una alineación confiable: en el mejor caso solo el {round(search.fraction * 100)} %"
                f" de las coronas queda a menos de 0,5 mm del CBCT (hace falta {round(ACCEPT_FRACTION * 100)} %)."
                " Revisá que el STL sea del mismo paciente y alineá por puntos.")
        target = targets[search.arch]
        initial, start = search.result.matrix, "global"
        if study["arch"] is None:
            repo.update_study(study_id, None, search.arch, False)

    # Ajuste final solo con la franja de las coronas: la encía y la base del STL no existen en el CBCT.
    # La franja se corta en el marco oclusal del propio STL (el plano oclusal puede estar inclinado en el CBCT).
    upper = bool(np.isin(target.fdi // 10, (1, 2)).mean() >= 0.5)
    band = occlusal_band(transform(stl_orientation(), src), upper)
    if band.sum() >= 500:
        src, src_fdi = src[band], (src_fdi[band] if src_fdi is not None else None)
    result = register(src, target, initial, src_fdi, max_distance_mm=2.0)
    reg = repo.insert_registration(study_id, reference_id, result.matrix.ravel().tolist(), "auto", None,
                                   result.rms, result.per_tooth, "proposed", ENGINE, None)
    flagged = [t["fdi"] for t in result.per_tooth if t["flagged"]]
    # Con el STL ya alineado, se numera por transferencia desde el CBCT (no hace falta otro trabajo).
    try:
        from dental3d.processing.stl_labels import label_study

        labels = label_study(study_id, reference_id, result.matrix, job["id"])
    except RuntimeError as exc:
        labels = {"labelsError": str(exc)}
    return {"registrationId": str(reg["id"]), "rmsMm": round(result.rms, 3), "start": start,
            "iterations": result.iterations, "inlierFraction": round(result.inlier_fraction, 3),
            "flaggedTeeth": flagged, "labeled": src_fdi is not None,
            "labels": labels,
            **({"arch": search.arch, "matchFraction": round(search.fraction, 3),
                "runnerUpFraction": round(search.runner_up, 3), "candidates": search.candidates}
               if search else {})}, ENGINE
