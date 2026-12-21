"""Raíces y medidas estimadas (etapa 4), sobre la segmentación del CBCT.

Por diente:
- **Eje y ápice:** eje mayor del diente (componentes principales), orientado hacia apical.
- **Cresta:** primer nivel del eje, desde oclusal, en el que más de la mitad del borde del diente
  toca hueso. La raíz es lo que queda apical a la cresta; se guarda como malla `root`.
- **Medidas:** largo de raíz, distancia entre raíces vecinas (o solape), hueso vestibular y lingual a
  mitad de raíz y distancia del ápice al canal mandibular.

Cada medida lleva un margen: tamaño de vóxel, confianza de la segmentación, artefacto metálico y, si
hay un STL registrado, su error en ese diente. Son estimaciones y así se muestran.
"""

import gzip
from dataclasses import dataclass
from uuid import UUID

import numpy as np
from scipy import ndimage as ndi

from dental3d import repo, storage
from dental3d.processing.segment import load_grid, to_mesh

ENGINE = "dental3d.roots v1 (eje principal, cresta por contacto óseo)"
BONE_LABELS = (1, 2)  # maxilar, mandíbula
CANAL_LABEL = 5


@dataclass
class ToothAnalysis:
    fdi: int
    axis: np.ndarray  # unitario, hacia apical (en mm, ejes x, y, z)
    apex_mm: np.ndarray  # (x, y, z) en mm dentro de la grilla
    crest_mm: np.ndarray
    root_mask: np.ndarray  # booleano, misma forma que la región
    root_length_mm: float
    mid_root_mm: np.ndarray


def _voxel_mm(idx_zyx: np.ndarray, spacing_xyz: np.ndarray) -> np.ndarray:
    """Índices (z, y, x) -> mm en el orden (x, y, z) de la grilla (sin el origen)."""
    return idx_zyx[:, ::-1] * spacing_xyz


def analyze_tooth(
    tooth: np.ndarray, bone: np.ndarray, spacing_xyz: np.ndarray, upper: bool, fdi: int = 0
) -> ToothAnalysis | None:
    idx = np.argwhere(tooth)
    if len(idx) < 50:
        return None
    pts = _voxel_mm(idx, spacing_xyz)
    center = pts.mean(0)
    _, _, vt = np.linalg.svd(pts - center, full_matrices=False)
    axis = vt[0]
    # Apical = hacia craneal en los superiores (+z) y hacia caudal en los inferiores.
    if (axis[2] < 0) == upper:
        axis = -axis
    t = (pts - center) @ axis
    step = float(min(spacing_xyz))
    bone_near = ndi.binary_dilation(bone, iterations=max(1, round(1.0 / step)))
    border = tooth & ~ndi.binary_erosion(tooth)
    b_idx = np.argwhere(border)
    b_t = (_voxel_mm(b_idx, spacing_xyz) - center) @ axis
    b_bone = bone_near[tuple(b_idx.T)]
    edges = np.arange(t.min(), t.max() + step, step)
    crest_t = None
    for lo in edges:
        sel = (b_t >= lo) & (b_t < lo + step)
        if sel.sum() >= 8 and b_bone[sel].mean() > 0.5:
            crest_t = lo
            break
    if crest_t is None:
        return None
    apex_sel = t >= t.max() - step
    apex = pts[apex_sel].mean(0)
    crest = center + axis * crest_t
    length = float((apex - crest) @ axis)
    root = np.zeros_like(tooth)
    root[tuple(idx[t >= crest_t].T)] = True
    mid = crest + axis * (length / 2)
    return ToothAnalysis(fdi, axis, apex, crest, root, length, mid)


def march(
    mask: np.ndarray,
    start_mm: np.ndarray,
    direction: np.ndarray,
    spacing_xyz: np.ndarray,
    max_mm: float = 20.0,
    step_mm: float = 0.1,
) -> float:
    """Distancia recorrida desde `start_mm` en `direction` mientras se está dentro de `mask` (0 si arranca fuera)."""
    d = direction / np.linalg.norm(direction)
    shape = np.array(mask.shape)
    n = int(max_mm / step_mm)
    for k in range(n + 1):
        p = start_mm + d * k * step_mm
        ijk = np.round(p / spacing_xyz).astype(int)  # x, y, z
        zyx = ijk[::-1]
        if np.any(zyx < 0) or np.any(zyx >= shape) or not mask[tuple(zyx)]:
            return k * step_mm
    return max_mm


def surface_exit(mask: np.ndarray, start_mm: np.ndarray, direction: np.ndarray, spacing_xyz: np.ndarray) -> np.ndarray:
    """Primer punto fuera de `mask` siguiendo `direction` desde un punto interior."""
    d = direction / np.linalg.norm(direction)
    return start_mm + d * march(mask, start_mm, d, spacing_xyz)


def min_distance(a: np.ndarray, b: np.ndarray, spacing_xyz: np.ndarray) -> float:
    """Distancia mínima entre dos máscaras (0 si se tocan o se solapan)."""
    if (a & b).any():
        return 0.0
    dist = ndi.distance_transform_edt(~a, sampling=spacing_xyz[::-1])
    return float(dist[b].min()) if b.any() else float("inf")


def margin_for(spacing: float, confidence: float | None, metal: bool, reg_error: float | None) -> tuple[float, str]:
    margin = 1.5 * spacing + (1 - (confidence if confidence is not None else 0.5)) * 1.0
    if metal:
        margin += 0.5
    if reg_error is not None:
        margin += reg_error
    level = "high" if margin < 0.8 and not metal else "medium" if margin < 1.3 else "low"
    return round(margin, 2), level


def neighbors(fdis: list[int]) -> list[tuple[int, int]]:
    s = set(fdis)
    pairs = [(f, f + 1) for f in fdis if f % 10 < 8 and f + 1 in s]
    pairs += [p for p in ((11, 21), (31, 41)) if p[0] in s and p[1] in s]
    return pairs


def run(job: dict) -> tuple[dict, str]:
    study_id: UUID = job["study_id"]
    study = repo.get_study(study_id)
    teeth_rows, _ = repo.latest_segmentation(study_id)
    if not teeth_rows:
        raise RuntimeError("Primero hay que segmentar el CBCT")
    seg_job = teeth_rows[0]["job_id"]
    seg = repo.get_job(seg_job)
    vol = load_grid(seg["result"], study_id)
    shape = vol.voxels.shape
    labels = np.frombuffer(
        gzip.decompress(storage.resolve(seg["result"]["labelsPath"]).read_bytes()), np.uint8
    ).reshape(shape)
    fdi_map = np.frombuffer(
        gzip.decompress(storage.resolve(seg["result"]["teethPath"]).read_bytes()), np.uint8
    ).reshape(shape)
    spacing = np.array(vol.spacing)
    step = float(spacing.max())
    bone = np.isin(labels, BONE_LABELS)
    canal = labels == CANAL_LABEL
    rows = {t["fdi"]: t for t in teeth_rows if t["status"] != "rejected"}

    # Error de registro por diente de los STL alineados (suma al margen).
    reg_error: dict[int, float] = {}
    for sid in job["params"].get("stlStudyIds", []) or []:
        reg = repo.latest_registration(UUID(str(sid)), study_id)
        for t in (reg or {}).get("per_tooth") or []:
            reg_error[t["fdi"]] = max(reg_error.get(t["fdi"], 0.0), t["rmsMm"])

    out_dir = storage.study_dir(study_id) / "derived" / f"roots-{job['id']}"
    out_dir.mkdir(parents=True, exist_ok=True)
    tooth_ids = {f: repo.upsert_tooth(study["patient_id"], f) for f in rows}
    analyses: dict[int, ToothAnalysis] = {}
    roots_full: dict[int, tuple[tuple[slice, ...], np.ndarray]] = {}
    pad = int(np.ceil(6 / step))
    count = 0

    arch_center = {q: None for q in (1, 2)}
    for upper in (True, False):
        cents = [
            np.argwhere(fdi_map == f).mean(0) for f in rows if (f // 10 in (1, 2)) == upper and (fdi_map == f).any()
        ]
        arch_center[1 if upper else 2] = np.mean(cents, 0) if cents else None

    for fdi, row in rows.items():
        m = fdi_map == fdi
        if not m.any():
            continue
        lo = np.maximum(np.argwhere(m).min(0) - pad, 0)
        hi = np.minimum(np.argwhere(m).max(0) + pad + 1, shape)
        box = tuple(slice(int(a), int(b)) for a, b in zip(lo, hi, strict=True))
        upper = fdi // 10 in (1, 2)
        a = analyze_tooth(m[box], bone[box], spacing, upper, fdi)
        if a is None:
            continue
        analyses[fdi] = a
        roots_full[fdi] = (box, a.root_mask)
        conf, metal = row["confidence"], bool((row["details"] or {}).get("metalArtifact"))
        margin, level = margin_for(step, conf, metal, reg_error.get(fdi))
        offset_mm = lo[::-1] * spacing  # mm de la esquina de la caja (x, y, z)
        details = {
            "axis": a.axis.round(4).tolist(),
            "apexLps": (vol.ijk_to_lps @ np.r_[(a.apex_mm + offset_mm) / spacing, 1])[:3].round(2).tolist(),
            "crestLps": (vol.ijk_to_lps @ np.r_[(a.crest_mm + offset_mm) / spacing, 1])[:3].round(2).tolist(),
            "estimate": True,
        }
        repo.insert_measurement(
            study_id,
            job["id"],
            tooth_ids[fdi],
            None,
            "root_length",
            None,
            round(a.root_length_mm, 2),
            margin,
            level,
            details,
        )
        count += 1

        mesh = to_mesh(a.root_mask, tuple(int(v) for v in lo), vol.ijk_to_lps, smooth=6)
        if mesh is not None:
            path = out_dir / f"root-{fdi}.stl"
            mesh.export(path)
            repo.insert_tooth_geometry(
                tooth_ids[fdi],
                study_id,
                job["id"],
                "root",
                "ai",
                ENGINE,
                storage.relative(path),
                int(a.root_mask.sum()),
                float(a.root_mask.sum() * np.prod(spacing)),
                conf,
                {"estimate": True, "crestLps": details["crestLps"], "apexLps": details["apexLps"]},
            )

        # Hueso vestibular y lingual a mitad de raíz: dirección horizontal desde el centro de la arcada.
        center = arch_center[1 if upper else 2]
        if center is not None:
            tooth_c = np.argwhere(m).mean(0)
            out_dir_vec = (tooth_c - center)[::-1] * spacing  # (x, y, z) mm
            out_dir_vec[2] = 0
            out_dir_vec -= a.axis * (out_dir_vec @ a.axis)
            if np.linalg.norm(out_dir_vec) > 1e-6:
                bone_box = bone[box]
                for kind, sign in (("cortical_buccal", 1), ("cortical_lingual", -1)):
                    direction = sign * out_dir_vec / np.linalg.norm(out_dir_vec)
                    exit_root = surface_exit(m[box], a.mid_root_mm, direction, spacing)
                    # Hueso desde la superficie de la raíz hacia afuera; 0 = sin hueso (posible dehiscencia).
                    thickness = march(bone_box, exit_root + direction * 0.1, direction, spacing)
                    repo.insert_measurement(
                        study_id,
                        job["id"],
                        tooth_ids[fdi],
                        None,
                        kind,
                        "mitad de raíz",
                        round(thickness, 2),
                        margin,
                        level,
                        {"estimate": True},
                    )
                    count += 1

        if not upper and canal.any():
            apex_zyx = np.round((a.apex_mm + offset_mm) / spacing).astype(int)[::-1]
            r = int(np.ceil(15 / step))
            lo2 = np.maximum(apex_zyx - r, 0)
            hi2 = np.minimum(apex_zyx + r + 1, shape)
            win = tuple(slice(int(x), int(y)) for x, y in zip(lo2, hi2, strict=True))
            if canal[win].any():
                dist = ndi.distance_transform_edt(~canal[win], sampling=spacing[::-1])
                value = float(dist[tuple(apex_zyx - lo2)])
                repo.insert_measurement(
                    study_id,
                    job["id"],
                    tooth_ids[fdi],
                    None,
                    "canal",
                    "ápice",
                    round(value, 2),
                    margin,
                    level,
                    {"estimate": True},
                )
                count += 1

    # Entre raíces vecinas: distancia mínima o solape.
    for f1, f2 in neighbors(sorted(analyses)):
        (b1, r1), (b2, r2) = roots_full[f1], roots_full[f2]
        lo = np.minimum([s.start for s in b1], [s.start for s in b2])
        hi = np.maximum([s.stop for s in b1], [s.stop for s in b2])
        g1 = np.zeros(tuple(hi - lo), bool)
        g2 = np.zeros_like(g1)
        g1[tuple(slice(s.start - o, s.stop - o) for s, o in zip(b1, lo, strict=True))] = r1
        g2[tuple(slice(s.start - o, s.stop - o) for s, o in zip(b2, lo, strict=True))] = r2
        d = min_distance(g1, g2, spacing)
        conf = min(rows[f1]["confidence"] or 0.5, rows[f2]["confidence"] or 0.5)
        metal = any((rows[f]["details"] or {}).get("metalArtifact") for f in (f1, f2))
        margin, level = margin_for(step, conf, metal, max(reg_error.get(f1, 0), reg_error.get(f2, 0)) or None)
        repo.insert_measurement(
            study_id,
            job["id"],
            tooth_ids[f1],
            tooth_ids[f2],
            "collision" if d == 0 else "root_root",
            None,
            round(d, 2),
            margin,
            level,
            {"estimate": True},
        )
        count += 1

    return {
        "teeth": sorted(analyses),
        "measurements": count,
        "stlStudies": job["params"].get("stlStudyIds", []),
    }, ENGINE
