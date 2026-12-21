"""Geometría común: transformaciones rígidas 4x4 y alineación por pares de puntos."""

from dataclasses import dataclass

import numpy as np


@dataclass(frozen=True)
class RigidFit:
    matrix: np.ndarray  # 4x4: moving -> fixed
    residuals: np.ndarray  # distancia de cada par tras aplicar la matriz (mm)

    @property
    def rms(self) -> float:
        return float(np.sqrt(np.mean(self.residuals**2))) if len(self.residuals) else 0.0


def kabsch(moving: np.ndarray, fixed: np.ndarray, weights: np.ndarray | None = None) -> RigidFit:
    """Rotación y traslación (sin escala) que lleva `moving` sobre `fixed` por mínimos cuadrados."""
    p = np.asarray(moving, float)
    q = np.asarray(fixed, float)
    if p.shape != q.shape or p.ndim != 2 or p.shape[1] != 3 or len(p) < 3:
        raise ValueError("Hacen falta al menos 3 pares de puntos 3D")
    w = np.ones(len(p)) if weights is None else np.asarray(weights, float)
    w = w / w.sum()
    pc, qc = (w[:, None] * p).sum(0), (w[:, None] * q).sum(0)
    h = ((p - pc) * w[:, None]).T @ (q - qc)
    u, s, vt = np.linalg.svd(h)
    if s[1] < 1e-9 * max(s[0], 1e-12):
        raise ValueError("Los puntos están alineados: no definen una rotación")
    d = np.sign(np.linalg.det(vt.T @ u.T)) or 1.0
    r = vt.T @ np.diag([1.0, 1.0, d]) @ u.T
    m = np.eye(4)
    m[:3, :3], m[:3, 3] = r, qc - r @ pc
    return RigidFit(m, np.linalg.norm(apply(m, p) - q, axis=1))


def apply(matrix: np.ndarray, points: np.ndarray) -> np.ndarray:
    pts = np.asarray(points, float)
    return pts @ matrix[:3, :3].T + matrix[:3, 3]


def is_rigid(matrix: np.ndarray, tol: float = 1e-4) -> bool:
    m = np.asarray(matrix, float)
    if m.shape != (4, 4) or not np.allclose(m[3], [0, 0, 0, 1], atol=tol):
        return False
    r = m[:3, :3]
    return bool(np.allclose(r.T @ r, np.eye(3), atol=tol) and abs(np.linalg.det(r) - 1) < tol)


def rotation(axis: np.ndarray, degrees: float) -> np.ndarray:
    a = np.asarray(axis, float)
    a = a / np.linalg.norm(a)
    t = np.radians(degrees)
    k = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]])
    m = np.eye(4)
    m[:3, :3] = np.eye(3) + np.sin(t) * k + (1 - np.cos(t)) * k @ k
    return m


def translation(v: np.ndarray) -> np.ndarray:
    m = np.eye(4)
    m[:3, 3] = v
    return m
