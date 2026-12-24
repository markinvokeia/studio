"""Prepara un caso de Easy Align para el paciente de ejemplo: un STL por arcada con cada diente numerado.

Los modelos salen del zip `*_repaired.zip` del caso (alineador 0 = estado inicial); la numeración y la mordida, de su
versión anonimizada (`casos/caso-NN`). Solo lee esas carpetas. Escribe dos STL nuevos con la misma geometría, las dos
arcadas en la mordida real del caso y el número FDI en los bytes de atributo de cada triángulo: es la convención de los
exportadores dentales y el servicio ya sabe leerla. Son dentaduras de personas: la salida va a `data/`, que git ignora,
y no se comparte.

    uv run python dev/preparar_escaneo.py /ruta/NNN_repaired.zip /ruta/casos/caso-07 ../../data/dental3d/ejemplo
"""

import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

from dental3d.processing.stl_labels import drop_islands, face_neighbors, raw_triangles, smooth

NEAR_MM = 0.37
# El visor de la clínica usa Y hacia arriba y Z hacia el frente; el paciente se guarda en LPS (izquierda, atrás, arriba)
TO_LPS = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)


def write_stl(path: Path, tris: np.ndarray, labels: np.ndarray) -> None:
    rec = np.zeros(len(tris), dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    rec["n"] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    rec["v"], rec["a"] = tris, labels
    path.write_bytes(b"escaneo de ejemplo".ljust(80, b" ") + np.uint32(len(tris)).tobytes() + rec.tobytes())


def main(models: Path, case: Path, out: Path) -> None:
    bite = json.loads((case / "caso.json").read_text())["mordida_real"]
    upper = np.array(bite["superior_a_visor"], float)
    to_view = {"Upper": upper, "Lower": upper @ np.array(bite["inferior_a_superior"], float)}
    teeth = np.load(io.BytesIO((case / "dientes.npz").read_bytes()), allow_pickle=False)
    out.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(models) as zf:
        for arch, quadrants in (("Upper", "12"), ("Lower", "34")):
            m = to_view[arch]
            tris = raw_triangles(zf.read(f"{arch}_Aligner_0.stl")) @ m[:3, :3].T + m[:3, 3]
            points, fdi = [], []
            for key in teeth.files:
                if key.startswith("caras_") and key[6] in quadrants:
                    v = teeth[f"vertices_{key[6:]}"][teeth[key]]
                    # Centros y vértices: el modelo y el diente comparten la superficie, no la triangulación
                    p = np.vstack([v.mean(1), v.reshape(-1, 3)])
                    points.append(p)
                    fdi.append(np.full(len(p), int(key[6:]), np.uint8))
            d, i = cKDTree(np.vstack(points)).query(tris.mean(1))
            raw = np.where(d < NEAR_MM, np.concatenate(fdi)[i], 0).astype(np.uint8)
            pairs = face_neighbors(tris)
            labels = drop_islands(smooth(raw, pairs), pairs)
            target = out / ("escaneo-superior.stl" if arch == "Upper" else "escaneo-inferior.stl")
            lps = tris @ TO_LPS.T
            write_stl(target, lps, labels)
            found = sorted({int(f) for f in np.unique(labels)} - {0})
            print(target.name, len(tris), "triángulos; encía", round(float((labels == 0).mean()), 2), "dientes", found)


if __name__ == "__main__":
    main(*(Path(a) for a in sys.argv[1:4]))
