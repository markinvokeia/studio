"""Orientación oclusal de un escaneo abierto de una arcada, girado de cualquier forma."""

import numpy as np
import trimesh
from test_registration import synthetic_arch

from dental3d.geometry import apply, rotation, translation
from dental3d.orientation import orient_arch


def open_scan() -> trimesh.Trimesh:
    """Coronas superiores como superficie abierta (lo que ve el escáner), en LPS: coronas hacia -z, frente -y."""
    parts = []
    for mesh in synthetic_arch().values():
        crown = mesh.split(only_watertight=False)[0]
        keep = crown.triangles_center[:, 2] < crown.triangles_center[:, 2].mean()
        parts.append(crown.submesh([np.nonzero(keep)[0]], append=True))
    return trimesh.util.concatenate(parts)


def test_recovers_front_and_occlusal_plane_from_any_pose():
    base = open_scan()
    for k, (axis, deg) in enumerate((([0, 0, 1], 180), ([1, 0, 0], 180), ([0.3, 1, 0.2], 70), ([1, 1, 1], 200))):
        m = translation([20.0 * k, -15.0, 40.0]) @ rotation(axis, deg)
        scan = base.copy()
        scan.apply_transform(m)
        o = orient_arch(scan, "upper")
        # Escáner -> marco del paciente: debe deshacer m (salvo la traslación al centro de las coronas).
        r = o.matrix[:3, :3] @ m[:3, :3]
        angle = np.degrees(np.arccos(np.clip((np.trace(r) - 1) / 2, -1, 1)))
        assert angle < 12, (axis, deg, angle)
        front = apply(o.matrix, apply(m, np.array([[0.0, -15.0, 0.0]])))  # punto de los incisivos
        assert front[0, 1] < 0  # queda hacia anterior (-y)


def test_detects_lower_arch_without_palate():
    scan = open_scan()
    scan.apply_transform(np.diag([1.0, 1.0, -1.0, 1.0]))  # reflejo: coronas hacia +z como una inferior
    scan.invert()
    assert orient_arch(scan).arch == "lower"
