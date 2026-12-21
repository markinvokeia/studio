"""Numeración del STL por transferencia desde los dientes del CBCT (verdad conocida)."""

import numpy as np
import trimesh
from test_registration import synthetic_arch

from dental3d.processing.stl_labels import face_neighbors, raw_triangles, smooth, transfer


def test_transfer_labels_crowns_and_leaves_gum_at_zero():
    teeth = synthetic_arch()
    crowns, truth = [], []
    for fdi, mesh in teeth.items():
        crown = mesh.split(only_watertight=False)[0]
        keep = crown.triangles_center[:, 2] < crown.triangles_center[:, 2].mean()
        tris = crown.triangles[keep]
        crowns.append(tris)
        truth.append(np.full(len(tris), fdi))
    # Encía: una cinta de triángulos 3 mm por encima de las coronas, lejos de los dientes.
    rng = np.random.default_rng(0)
    gum_centers = np.vstack(crowns).reshape(-1, 3)[rng.choice(sum(len(c) for c in crowns) * 3, 600)] + [0, 0, 9.0]
    gum = gum_centers[:, None, :] + rng.normal(0, 0.2, (600, 3, 3))
    tris = np.vstack([*crowns, gum])
    expected = np.concatenate([*truth, np.zeros(600, int)])
    labels = transfer(tris, [(f, m) for f, m in teeth.items()])
    crown_part = expected > 0
    assert (labels[crown_part] == expected[crown_part]).mean() > 0.95
    assert (labels[~crown_part] == 0).mean() > 0.95


def test_smoothing_fixes_isolated_wrong_triangle():
    box = trimesh.creation.box(extents=[10, 10, 10]).subdivide().subdivide()
    tris = box.triangles
    labels = np.full(len(tris), 11, np.uint8)
    labels[5] = 21
    out = smooth(labels, face_neighbors(tris))
    assert out[5] == 11


def test_raw_triangles_keep_file_order():
    box = trimesh.creation.box(extents=[1, 2, 3])
    data = box.export(file_type="stl")
    assert np.allclose(raw_triangles(data), box.triangles)
