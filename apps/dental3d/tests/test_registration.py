"""Registro automático con verdad conocida: dientes sintéticos en arcada y un STL de coronas movido."""

import struct

import numpy as np
import trimesh

from dental3d.geometry import apply, rotation, translation
from dental3d.processing.registration import (
    Target,
    crown_part,
    initial_from_labels,
    read_stl_labels,
    register,
    sample_mesh,
)

FDIS = [17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27]


def synthetic_arch() -> dict[int, trimesh.Trimesh]:
    """Dientes superiores en herradura: corona elipsoide abajo, raíz cónica arriba (LPS, +z craneal)."""
    teeth = {}
    for k, fdi in enumerate(FDIS):
        ang = np.radians(-80 + k * (160 / (len(FDIS) - 1)))
        center = np.array([25 * np.sin(ang), -25 * np.cos(ang) + 10, 0.0])
        crown = trimesh.creation.icosphere(subdivisions=3, radius=1.0)
        crown.apply_scale([3.5 + (k % 3), 4.0, 4.5])
        crown.apply_translation(center)
        root = trimesh.creation.cone(radius=2.2, height=13.0)
        root.apply_translation(center + np.array([0, 0, 2.0]))
        teeth[fdi] = trimesh.util.concatenate([crown, root])
    return teeth


def target_from(teeth: dict[int, trimesh.Trimesh]) -> Target:
    pts, nrm, lab = [], [], []
    for fdi, mesh in teeth.items():
        p, n = sample_mesh(mesh, 0.3)
        keep = crown_part(p, fdi)
        pts.append(p[keep])
        nrm.append(n[keep])
        lab.append(np.full(keep.sum(), fdi))
    return Target(np.vstack(pts), np.vstack(nrm), np.concatenate(lab))


def scan_from(teeth: dict[int, trimesh.Trimesh], truth: np.ndarray, noise: float, rng) -> tuple[np.ndarray, np.ndarray]:
    """Coronas del 'escáner': la mitad inferior de cada corona, en coordenadas del escáner (truth⁻¹)."""
    inv = np.linalg.inv(truth)
    pts, lab = [], []
    for fdi, mesh in teeth.items():
        p, _ = sample_mesh(mesh, 0.25)
        p = p[p[:, 2] < p[:, 2].min() + 5.0]
        pts.append(apply(inv, p) + rng.normal(0, noise, p.shape))
        lab.append(np.full(len(p), fdi))
    return np.vstack(pts), np.concatenate(lab)


def _error(m: np.ndarray, truth: np.ndarray) -> tuple[float, float]:
    d = m @ np.linalg.inv(truth)
    angle = np.degrees(np.arccos(np.clip((np.trace(d[:3, :3]) - 1) / 2, -1, 1)))
    probe = np.array([[0, 0, 0], [25, 0, 0], [-25, 0, 0], [0, 25, 0.0]])
    return float(np.abs(apply(m, apply(np.linalg.inv(truth), probe)) - probe).max()), float(angle)


def test_labeled_scan_recovers_known_transform():
    rng = np.random.default_rng(0)
    teeth = synthetic_arch()
    truth = translation([40.0, -12.0, 85.0]) @ rotation([0.3, 0.2, 1.0], 35.0)
    src, labels = scan_from(teeth, truth, 0.05, rng)
    target = target_from(teeth)
    init = initial_from_labels(src, labels, target)
    assert init is not None
    result = register(src, target, init, labels)
    err_mm, err_deg = _error(result.matrix, truth)
    assert err_mm < 0.15 and err_deg < 0.3, (err_mm, err_deg)
    assert result.rms < 0.2
    assert {t["fdi"] for t in result.per_tooth} == set(FDIS)
    assert not any(t["flagged"] for t in result.per_tooth)


def test_unlabeled_scan_from_rough_manual_start():
    rng = np.random.default_rng(1)
    teeth = synthetic_arch()
    truth = translation([5.0, 3.0, 60.0]) @ rotation([0, 0, 1], -20.0)
    src, _ = scan_from(teeth, truth, 0.05, rng)
    rough = translation([1.2, -0.8, 0.9]) @ rotation([1, 0.5, 0.2], 3.0) @ truth  # alineación manual imperfecta
    result = register(src, target_from(teeth), rough)
    err_mm, err_deg = _error(result.matrix, truth)
    assert err_mm < 0.25 and err_deg < 0.5, (err_mm, err_deg)


def test_moved_tooth_is_flagged():
    rng = np.random.default_rng(2)
    teeth = synthetic_arch()
    truth = translation([0.0, 0.0, 50.0])
    src, labels = scan_from(teeth, truth, 0.03, rng)
    moved = labels == 13
    src[moved] += [1.5, 0.0, 0.0]  # el 13 se movió entre los estudios
    target = target_from(teeth)
    result = register(src, target, initial_from_labels(src, labels, target), labels)
    by = {t["fdi"]: t for t in result.per_tooth}
    assert by[13]["flagged"]
    assert sum(t["flagged"] for t in result.per_tooth) <= 2


def test_reads_fdi_from_stl_attribute_bytes():
    tris = np.zeros((4, 3, 3), np.float32)
    rec = np.zeros(4, dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    rec["v"] = tris
    rec["a"] = [11, 11, 21, 0]
    data = b"x" * 80 + struct.pack("<I", 4) + rec.tobytes()
    assert read_stl_labels(data).tolist() == [11, 11, 21, 0]
    rec["a"] = 0
    assert read_stl_labels(b"x" * 80 + struct.pack("<I", 4) + rec.tobytes()) is None


def _with_gum_and_base(teeth: dict[int, trimesh.Trimesh], rng) -> np.ndarray:
    """Escaneo con coronas, encía alrededor y una base plana encima (como un modelo superior)."""
    crowns = []
    for mesh in teeth.values():
        p, _ = sample_mesh(mesh, 0.25)
        crowns.append(p[p[:, 2] < p[:, 2].min() + 5.0])
    crowns = np.vstack(crowns)
    gum = crowns[rng.choice(len(crowns), 4000)] + np.array([0, 0, 5.5]) + rng.normal(0, 1.2, (4000, 3))
    base = np.c_[rng.uniform(-30, 30, 6000), rng.uniform(-20, 15, 6000), np.full(6000, 14.0)]
    return np.vstack([crowns, gum, base])


def test_global_search_finds_orientation_even_flipped_backwards():
    from dental3d.processing.registration import global_search

    rng = np.random.default_rng(5)
    teeth = synthetic_arch()
    target = target_from(teeth)
    scan_lps = _with_gum_and_base(teeth, rng)
    # Escaneo «mirando para atrás» y dado vuelta, lejos del CBCT: giro de 180° en z y 180° en x.
    truth = translation([60.0, -40.0, 120.0]) @ rotation([0, 0, 1], 180.0) @ rotation([1, 0, 0], 180.0)
    src = apply(np.linalg.inv(truth), scan_lps)
    lower = Target(target.points * [1, 1, -1], target.normals * [1, 1, -1], target.fdi + 20)
    found = global_search(src, {"upper": target, "lower": lower})
    assert found.arch == "upper"
    assert found.fraction > 0.6
    err_mm, err_deg = _error(found.result.matrix, truth)
    assert err_mm < 0.5 and err_deg < 1.0, (err_mm, err_deg)


def test_global_search_reports_low_match_for_unrelated_shape():
    from dental3d.processing.registration import ACCEPT_FRACTION, global_search

    rng = np.random.default_rng(6)
    blob = rng.normal(0, [15, 10, 4], (8000, 3))
    found = global_search(blob, {"upper": target_from(synthetic_arch())})
    assert found.fraction < ACCEPT_FRACTION
