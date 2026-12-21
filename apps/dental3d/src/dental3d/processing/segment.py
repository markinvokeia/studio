"""Segmentación del CBCT (etapa 2).

1. Recorta la zona dental (maxilar y mandíbula) para ahorrar tiempo y memoria.
2. nnU-Net (pesos DentalSegmentator v1.0.0, CC BY 4.0): maxilar, mandíbula, dientes superiores,
   dientes inferiores y canal mandibular.
3. Separa cada arcada en dientes (erosión + cuencas) y **estima** el FDI por la posición en la arcada.
   Con dientes ausentes la numeración puede correrse: por eso queda como propuesta.
4. Una malla por diente y por estructura (cubos marchantes), en el espacio del paciente (LPS, mm).

El resultado son propuestas de IA: el especialista confirma o rechaza cada diente.
"""

import gzip
import json
import time
from dataclasses import dataclass
from uuid import UUID

import numpy as np
import trimesh
from scipy import ndimage as ndi
from skimage import measure, segmentation

from dental3d import repo, storage
from dental3d.settings import get_settings

MODEL_NAME = "Dataset112_DentalSegmentator_v100"
ENGINE = "DentalSegmentator v1.0.0 (nnU-Net 3d_fullres, fold 0) + dental3d.instances v3"
LABELS = {1: "maxilla", 2: "mandible", 3: "upper_teeth", 4: "lower_teeth", 5: "canal"}
UPPER, LOWER = 3, 4


@dataclass
class LoadedVolume:
    voxels: np.ndarray  # (z, y, x) int16
    spacing: tuple[float, float, float]  # x, y, z
    ijk_to_lps: np.ndarray


def load_volume(study_id: UUID) -> LoadedVolume:
    d = storage.study_dir(study_id)
    g = json.loads((d / "volume.json").read_text())
    nx, ny, nz = g["dims"]
    vox = np.frombuffer(gzip.decompress((d / "volume.i16.gz").read_bytes()), "<i2").reshape(nz, ny, nx)
    return LoadedVolume(vox, tuple(g["spacing"]), np.array(g["ijkToLps"], float).reshape(4, 4))


WORKING_SPACING_MM = 0.3  # el modelo trabaja a ~0,3-0,43 mm: más fino solo cuesta memoria y tiempo


def working_grid(vol: LoadedVolume, target_mm: float = WORKING_SPACING_MM) -> LoadedVolume:
    """Grilla de trabajo: si el vóxel es mucho más fino que el del modelo, se promedia en bloques enteros."""
    f = int(np.floor(target_mm / min(vol.spacing)))
    if f < 2:
        return vol
    nz, ny, nx = (d // f for d in vol.voxels.shape)
    v = vol.voxels[: nz * f, : ny * f, : nx * f].astype(np.float32)
    v = v.reshape(nz, f, ny, f, nx, f).mean(axis=(1, 3, 5))
    scale = np.diag([f, f, f, 1.0])
    shift = np.eye(4)
    shift[:3, 3] = (f - 1) / 2  # centro del bloque, en vóxeles originales
    return LoadedVolume(np.rint(v).astype(np.int16), tuple(s * f for s in vol.spacing), vol.ijk_to_lps @ shift @ scale)


def load_grid(result: dict, study_id: UUID) -> LoadedVolume:
    """Grilla en la que se guardaron las etiquetas de una segmentación (sin vóxeles)."""
    g = result.get("grid")
    if g is None:
        return load_volume(study_id)
    return LoadedVolume(np.empty(tuple(g["shape"]), np.int16), tuple(g["spacing"]),
                        np.array(g["ijkToLps"], float).reshape(4, 4))


def dental_crop(vol: LoadedVolume) -> tuple[slice, slice, slice]:
    """Caja de la zona dental: alrededor de lo más denso (esmalte), con márgenes para raíces, canal y rama."""
    v = vol.voxels
    sx, sy, sz = vol.spacing
    sample = v[::2, ::2, ::2]
    dense = v > np.percentile(sample, 99.7)
    dense = ndi.binary_opening(dense, iterations=1)
    lab, n = ndi.label(dense)
    if n == 0:
        return slice(None), slice(None), slice(None)
    sizes = ndi.sum(dense, lab, range(1, n + 1))
    keep = np.isin(lab, 1 + np.argsort(sizes)[::-1][:12])  # los grupos más grandes: dientes y metal
    zz, yy, xx = np.nonzero(keep)

    def window(lo: float, hi: float, n_vox: int, step: float, before_mm: float, after_mm: float) -> slice:
        return slice(max(0, int(lo - before_mm / step)), min(n_vox, int(hi + after_mm / step) + 1))

    nz, ny, nx = v.shape
    # z crece hacia craneal; y hacia posterior (LPS). Mandíbula y canal quedan por debajo y por detrás.
    return (
        window(np.percentile(zz, 1), np.percentile(zz, 99), nz, sz, 45.0, 30.0),
        window(np.percentile(yy, 1), np.percentile(yy, 99), ny, sy, 15.0, 55.0),
        window(np.percentile(xx, 1), np.percentile(xx, 99), nx, sx, 25.0, 25.0),
    )


def predict(voxels: np.ndarray, spacing_xyz: tuple[float, float, float]) -> tuple[np.ndarray, np.ndarray]:
    """Etiquetas y probabilidad máxima por vóxel, en la grilla de entrada (z, y, x)."""
    import torch
    from nnunetv2.inference.predict_from_raw_data import nnUNetPredictor

    settings = get_settings()
    device = torch.device(settings.device)
    predictor = nnUNetPredictor(tile_step_size=0.5, use_gaussian=True, use_mirroring=False,
                                perform_everything_on_device=settings.device == "cuda", device=device,
                                verbose=False, verbose_preprocessing=False, allow_tqdm=False)
    model_dir = settings.models_dir / MODEL_NAME / "nnUNetTrainer__nnUNetPlans__3d_fullres"
    if not model_dir.exists():
        raise RuntimeError(f"Faltan los pesos del modelo en {model_dir}")
    predictor.initialize_from_trained_model_folder(
        str(model_dir), use_folds=(0,), checkpoint_name="checkpoint_final.pth"
    )
    image = voxels.astype(np.float32)[None]
    sx, sy, sz = spacing_xyz
    seg, probs = predictor.predict_single_npy_array(image, {"spacing": [sz, sy, sx]}, None, None, True)
    return seg.astype(np.uint8), probs.max(axis=0).astype(np.float16)


TOOTH_MM3 = (200.0, 1400.0)
SAME_TOOTH_INTERFACE_MM2 = 38.0  # volumen plausible de un diente entero (incisivo inferior a molar superior)


def _interfaces(inst: np.ndarray) -> dict[tuple[int, int], int]:
    pairs: dict[tuple[int, int], int] = {}
    for ax in range(3):
        a = np.moveaxis(inst, ax, 0)
        x, y = a[:-1], a[1:]
        sel = (x != y) & (x > 0) & (y > 0)
        for p, q in zip(x[sel].tolist(), y[sel].tolist(), strict=True):
            k = (min(p, q), max(p, q))
            pairs[k] = pairs.get(k, 0) + 1
    return pairs


def split_teeth(mask: np.ndarray, spacing_zyx: np.ndarray, metal: np.ndarray | None = None) -> np.ndarray:
    """Separa una arcada en dientes.

    Las semillas salen del interior del diente (distancia al borde mayor que r), sin el metal de brackets y
    alambres, que une dientes vecinos. r se elige por arcada: el que da más regiones de volumen plausible.
    Después, las regiones demasiado chicas (una raíz suelta) se unen a la vecina con la que más se tocan.
    """
    if not mask.any():
        return np.zeros(mask.shape, np.int32)
    voxel_mm3 = float(np.prod(spacing_zyx))
    core_mask = mask & ~metal if metal is not None else mask
    dist_core = ndi.distance_transform_edt(core_mask, sampling=spacing_zyx)
    dist = ndi.distance_transform_edt(mask, sampling=spacing_zyx)
    best: tuple[int, np.ndarray] | None = None
    for r in (1.0, 1.2, 1.4, 1.6, 1.8):
        seeds, n = ndi.label(dist_core > r)
        if n == 0:
            continue
        sizes = ndi.sum(seeds > 0, seeds, range(1, n + 1)) * voxel_mm3
        seeds[np.isin(seeds, 1 + np.nonzero(sizes < 8.0)[0])] = 0
        inst = segmentation.watershed(-dist, seeds, mask=mask)
        vols = np.bincount(inst.ravel())[1:] * voxel_mm3
        plausible = int(((vols >= TOOTH_MM3[0]) & (vols <= TOOTH_MM3[1])).sum())
        if best is None or plausible > best[0]:
            best = (plausible, inst)
    if best is None:
        return np.zeros(mask.shape, np.int32)
    inst = best[1].astype(np.int32)
    # Unir regiones chicas a la vecina de mayor contacto si el resultado sigue siendo plausible.
    for _ in range(30):
        vols = {int(i): float(c) * voxel_mm3 for i, c in enumerate(np.bincount(inst.ravel())) if i and c}
        small = [i for i, v in vols.items() if v < TOOTH_MM3[0]]
        if not small:
            break
        faces = _interfaces(inst)
        merged = False
        for i in sorted(small, key=lambda k: vols[k]):
            touching = [(c, q if p == i else p) for (p, q), c in faces.items() if i in (p, q)]
            touching = [(c, j) for c, j in touching if vols[j] + vols[i] <= TOOTH_MM3[1]]
            if touching:
                _, j = max(touching)
                inst[inst == i] = j
                merged = True
                break
        if not merged:
            break
    # Dos trozos del mismo diente (corona y raíz, o dos raíces) comparten un corte ancho; dos dientes vecinos,
    # solo el punto de contacto. Medido en dos CBCT: partidos 42-53 mm², contactos reales <= 32 mm².
    face_mm2 = float(np.mean([spacing_zyx[1] * spacing_zyx[2], spacing_zyx[0] * spacing_zyx[2],
                              spacing_zyx[0] * spacing_zyx[1]]))
    for _ in range(30):
        vols = {int(i): float(c) * voxel_mm3 for i, c in enumerate(np.bincount(inst.ravel())) if i and c}
        candidates = [(c * face_mm2, p, q) for (p, q), c in _interfaces(inst).items()
                      if c * face_mm2 > SAME_TOOTH_INTERFACE_MM2 and vols[p] + vols[q] <= TOOTH_MM3[1]]
        if not candidates:
            break
        _, p, q = max(candidates)
        inst[inst == q] = p
    return inst


def number_teeth(centroids_lps: dict[int, np.ndarray], upper: bool) -> dict[int, int]:
    """FDI estimado por posición: lado según la línea media (x en LPS) y orden desde el frente de la arcada."""
    if not centroids_lps:
        return {}
    ids = list(centroids_lps)
    pts = np.array([centroids_lps[i] for i in ids])
    mid_x = float((pts[:, 0].min() + pts[:, 0].max()) / 2)
    front_y = float(pts[:, 1].min())  # anterior = y menor en LPS
    center_y = float(np.median(pts[:, 1]))
    out: dict[int, int] = {}
    for side in ("right", "left"):  # derecha del paciente = x menor en LPS
        idx = [k for k, p in enumerate(pts) if (p[0] < mid_x) == (side == "right")]
        # Ángulo desde el frente alrededor de un centro detrás de los incisivos: crece hacia distal.
        cy = center_y + (center_y - front_y)
        ang = [abs(np.arctan2(pts[k, 0] - mid_x, cy - pts[k, 1])) for k in idx]
        quadrant = (1 if side == "right" else 2) if upper else (4 if side == "right" else 3)
        for rank, k in enumerate(np.array(idx)[np.argsort(ang)]):
            out[ids[int(k)]] = quadrant * 10 + min(rank + 1, 8)
    return out


def to_mesh(mask: np.ndarray, offset_zyx: tuple[int, int, int], ijk_to_lps: np.ndarray, step: int = 1,
            smooth: int = 8) -> trimesh.Trimesh | None:
    if mask.sum() < 20:
        return None
    padded = np.pad(mask, 1).astype(np.float32)
    padded = ndi.gaussian_filter(padded, 0.6)
    verts, faces, _, _ = measure.marching_cubes(padded, 0.5, step_size=step)
    verts = verts - 1 + np.array(offset_zyx)  # (z, y, x) del volumen original
    ijk = np.c_[verts[:, 2], verts[:, 1], verts[:, 0], np.ones(len(verts))]
    lps = (ijk @ ijk_to_lps.T)[:, :3]
    mesh = trimesh.Trimesh(lps, faces[:, ::-1] if np.linalg.det(ijk_to_lps[:3, :3]) > 0 else faces, process=True)
    if smooth:
        trimesh.smoothing.filter_taubin(mesh, iterations=smooth)
    return mesh


def run(job: dict) -> tuple[dict, str]:
    t0 = time.perf_counter()
    timings: dict[str, float] = {}
    study_id: UUID = job["study_id"]
    study = repo.get_study(study_id)
    original_spacing = load_volume(study_id).spacing
    vol = working_grid(load_volume(study_id))
    sx, sy, sz = vol.spacing
    spacing_zyx = np.array([sz, sy, sx])

    crop = dental_crop(vol) if job["params"].get("crop", True) else (slice(None),) * 3
    sub = vol.voxels[crop]
    offset = tuple(int(s.start or 0) for s in crop)
    timings["crop_s"] = time.perf_counter() - t0

    t = time.perf_counter()
    labels, confidence = predict(sub, vol.spacing)
    timings["model_s"] = time.perf_counter() - t

    out_dir = storage.study_dir(study_id) / "derived" / f"seg-{job['id']}"
    out_dir.mkdir(parents=True, exist_ok=True)
    full = np.zeros(vol.voxels.shape, np.uint8)
    full[crop] = labels
    (out_dir / "labels.u8.gz").write_bytes(gzip.compress(full.tobytes(), 6))

    t = time.perf_counter()
    voxel_mm3 = float(np.prod(spacing_zyx))
    teeth_full = np.zeros(vol.voxels.shape, np.uint8)  # FDI por vóxel
    teeth_out = []
    metal_level = float(np.percentile(vol.voxels[::3, ::3, ::3], 99.95))
    for arch_label, upper in ((UPPER, True), (LOWER, False)):
        inst = split_teeth(labels == arch_label, spacing_zyx, sub > metal_level)
        ids = [i for i in np.unique(inst) if i]
        if not ids:
            continue
        cents = {}
        for i in ids:
            zyx = np.array(ndi.center_of_mass(inst == i)) + offset
            cents[i] = (vol.ijk_to_lps @ [zyx[2], zyx[1], zyx[0], 1])[:3]
        numbering = number_teeth(cents, upper)
        volumes = {i: float((inst == i).sum()) * voxel_mm3 for i in ids}
        used: set[int] = set()
        for i in sorted(ids, key=lambda k: -volumes[k]):
            fdi = numbering[i]
            if fdi in used:
                continue
            used.add(fdi)
            m = inst == i
            teeth_full[crop][m] = fdi
            conf = float((confidence[m] >= 0.9).mean())
            metal = bool((sub[m] > metal_level).mean() > 0.02)
            mesh = to_mesh(m, offset, vol.ijk_to_lps)
            if mesh is None:
                continue
            path = out_dir / f"tooth-{fdi}.stl"
            mesh.export(path)
            teeth_out.append({"fdi": fdi, "path": storage.relative(path), "voxels": int(m.sum()),
                              "volume": volumes[i], "confidence": conf,
                              "details": {"fdiEstimated": True, "numbering": "position",
                                          "metalArtifact": metal,
                                          "possiblyMerged": volumes[i] > TOOTH_MM3[1],
                                          "possiblyPartial": volumes[i] < TOOTH_MM3[0],
                                          "centroidLps": [round(float(c), 2) for c in cents[i]]}})
    (out_dir / "teeth.u8.gz").write_bytes(gzip.compress(teeth_full.tobytes(), 6))
    timings["teeth_s"] = time.perf_counter() - t

    t = time.perf_counter()
    structures_out = []
    for value, name in ((1, "maxilla"), (2, "mandible"), (5, "canal")):
        m = labels == value
        mesh = to_mesh(m, offset, vol.ijk_to_lps, step=1 if name == "canal" else 2, smooth=6)
        if mesh is None:
            continue
        path = out_dir / f"{name}.stl"
        mesh.export(path)
        structures_out.append({"structure": name, "path": storage.relative(path), "voxels": int(m.sum()),
                               "confidence": float((confidence[m] >= 0.9).mean())})
    timings["structures_s"] = time.perf_counter() - t

    for tooth in teeth_out:
        tid = repo.upsert_tooth(study["patient_id"], tooth["fdi"])
        repo.insert_tooth_geometry(tid, study_id, job["id"], "whole", "ai", ENGINE, tooth["path"], tooth["voxels"],
                                   tooth["volume"], tooth["confidence"], tooth["details"])
    for s in structures_out:
        repo.insert_structure(study_id, job["id"], s["structure"], ENGINE, s["path"], s["voxels"], s["confidence"])

    timings["total_s"] = time.perf_counter() - t0
    result = {
        "teeth": sorted(t["fdi"] for t in teeth_out),
        "structures": [s["structure"] for s in structures_out],
        "crop": [[s.start, s.stop] for s in crop],
        "device": get_settings().device,
        "timings": {k: round(v, 1) for k, v in timings.items()},
        "labelsPath": storage.relative(out_dir / "labels.u8.gz"),
        "teethPath": storage.relative(out_dir / "teeth.u8.gz"),
        # Grilla de labels/teeth (puede ser más gruesa que el volumen original)
        "grid": {"shape": list(vol.voxels.shape), "spacing": list(vol.spacing),
                 "ijkToLps": vol.ijk_to_lps.ravel().tolist(), "originalSpacing": list(original_spacing)},
    }
    return result, ENGINE


