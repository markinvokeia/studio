"""STL sintético de prueba a partir de la segmentación del CBCT, con una transformación conocida.

Sirve para medir el registro (etapa 3) cuando el STL y el CBCT del caso de ejemplo son de pacientes
distintos. Toma la parte oclusal de cada diente de una arcada, la lleva a «coordenadas del escáner»
con la inversa de una matriz conocida, le suma ruido y la escribe como STL binario con el FDI en los
bytes de atributo de cada triángulo. La matriz verdadera queda en un JSON al lado.

uso: python -m dental3d.processing.synthetic <cbct_study_id> <salida.stl> [--arch upper|lower] [--seed N]
"""

import argparse
import json
from pathlib import Path
from uuid import UUID

import numpy as np
import trimesh

from dental3d import repo, storage
from dental3d.geometry import rotation, translation
from dental3d.processing.registration import CROWN_HEIGHT_MM


def build(cbct_study_id: UUID, arch: str = "upper", seed: int = 7, noise_mm: float = 0.04) -> tuple[bytes, np.ndarray]:
    rng = np.random.default_rng(seed)
    teeth, _ = repo.latest_segmentation(cbct_study_id)
    quadrants = (1, 2) if arch == "upper" else (3, 4)
    teeth = [t for t in teeth if t["fdi"] // 10 in quadrants]
    if len(teeth) < 3:
        raise SystemExit("La segmentación no tiene dientes suficientes de esa arcada")
    axis = rng.normal(size=3)
    truth = translation(rng.uniform(-40, 40, 3)) @ rotation(axis, float(rng.uniform(15, 60)))
    inv = np.linalg.inv(truth)
    records = []
    for t in teeth:
        mesh = trimesh.load(storage.resolve(t["mesh_path"]), file_type="stl", process=True)
        z = mesh.triangles_center[:, 2]
        crown = z <= z.min() + CROWN_HEIGHT_MM * 0.6 if arch == "upper" else z >= z.max() - CROWN_HEIGHT_MM * 0.6
        tris = mesh.triangles[crown]
        tris = tris @ inv[:3, :3].T + inv[:3, 3]
        tris = tris + rng.normal(0, noise_mm, tris.shape)
        rec = np.zeros(len(tris), dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
        n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
        rec["n"] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
        rec["v"] = tris
        rec["a"] = t["fdi"]
        records.append(rec)
    allrec = np.concatenate(records)
    header = b"dental3d sintetico: coronas del CBCT con FDI en el atributo".ljust(80, b" ")
    return header + len(allrec).to_bytes(4, "little") + allrec.tobytes(), truth


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("study_id", type=UUID)
    ap.add_argument("out", type=Path)
    ap.add_argument("--arch", choices=["upper", "lower"], default="upper")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()
    data, truth = build(a.study_id, a.arch, a.seed)
    a.out.write_bytes(data)
    a.out.with_suffix(".truth.json").write_text(json.dumps({"matrix": truth.ravel().tolist(), "arch": a.arch,
                                                            "seed": a.seed}, indent=2))
    print(f"{a.out} ({len(data) // 50:,} triángulos) y {a.out.with_suffix('.truth.json')}")


if __name__ == "__main__":
    main()
