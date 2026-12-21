"""Segmentación del STL por transferencia desde el CBCT (sin IA propia).

Con el STL ya alineado, cada triángulo toma el número FDI del diente del CBCT que tiene más cerca si
está a menos de `MAX_DISTANCE_MM`; más lejos es encía (0). Después se suaviza por vecindad (voto de los
triángulos vecinos) y las islas sueltas de un diente pasan a encía.

La salida es un `uint8` por triángulo en el orden del STL original (que no se modifica), igual que el
formato de etiquetas de los escáneres. Es una propuesta: depende de la alineación y de la segmentación
del CBCT, y el especialista la revisa.
"""

import struct
from uuid import UUID

import numpy as np
import trimesh
from scipy.spatial import cKDTree

from dental3d import repo, storage
from dental3d.processing.registration import sample_mesh

ENGINE = "dental3d.stl_labels v1 (transferencia desde la segmentación del CBCT)"
MAX_DISTANCE_MM = 0.8
SMOOTH_PASSES = 3
MIN_ISLAND_FRACTION = 0.05


def raw_triangles(data: bytes) -> np.ndarray:
    """Triángulos del STL tal cual, en su orden (n, 3, 3)."""
    if len(data) >= 84:
        (n,) = struct.unpack("<I", data[80:84])
        if len(data) == 84 + 50 * n:
            rec = np.frombuffer(data[84:], dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")], count=n)
            return rec["v"].astype(np.float64)
    mesh = trimesh.load(trimesh.util.wrap_as_stream(data), file_type="stl", process=False)
    return np.asarray(mesh.triangles, float)


def face_neighbors(tris: np.ndarray) -> np.ndarray:
    """Pares de triángulos que comparten una arista (con los vértices unidos, sin cambiar el orden de las caras)."""
    mesh = trimesh.Trimesh(tris.reshape(-1, 3), np.arange(len(tris) * 3).reshape(-1, 3), process=False)
    mesh.merge_vertices()
    return mesh.face_adjacency


def smooth(labels: np.ndarray, pairs: np.ndarray, passes: int = SMOOTH_PASSES) -> np.ndarray:
    """Voto de mayoría entre cada triángulo y sus vecinos."""
    out = labels.copy()
    n = len(out)
    for _ in range(passes):
        a = np.r_[pairs[:, 0], pairs[:, 1], np.arange(n)]
        b = np.r_[out[pairs[:, 1]], out[pairs[:, 0]], out]
        votes = np.zeros((n, 256), np.int32)
        np.add.at(votes, (a, b), 1)
        out = votes.argmax(1).astype(np.uint8)
    return out


def drop_islands(labels: np.ndarray, pairs: np.ndarray) -> np.ndarray:
    """Cada diente se queda con sus trozos grandes; las islas chicas pasan a encía."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components

    out = labels.copy()
    same = labels[pairs[:, 0]] == labels[pairs[:, 1]]
    p = pairs[same]
    n = len(labels)
    graph = coo_matrix((np.ones(len(p)), (p[:, 0], p[:, 1])), shape=(n, n))
    _, comp = connected_components(graph, directed=False)
    for fdi in np.unique(labels):
        if fdi == 0:
            continue
        members = labels == fdi
        sizes = np.bincount(comp[members])
        keep = sizes >= MIN_ISLAND_FRACTION * sizes.max()
        out[members & ~np.isin(comp, np.nonzero(keep)[0])] = 0
    return out


def transfer(tris_lps: np.ndarray, teeth: list[tuple[int, trimesh.Trimesh]]) -> np.ndarray:
    pts, fdi = [], []
    for f, mesh in teeth:
        p, _ = sample_mesh(mesh, 0.25)
        pts.append(p)
        fdi.append(np.full(len(p), f, np.uint8))
    tree = cKDTree(np.vstack(pts))
    labels_src = np.concatenate(fdi)
    d, idx = tree.query(tris_lps.mean(1))
    labels = np.where(d < MAX_DISTANCE_MM, labels_src[idx], 0).astype(np.uint8)
    pairs = face_neighbors(tris_lps)
    return drop_islands(smooth(labels, pairs), pairs)


def label_study(study_id: UUID, reference_id: UUID, matrix: np.ndarray, job_id: UUID) -> dict:
    data = (storage.study_dir(study_id) / "original.stl").read_bytes()
    tris = raw_triangles(data)
    tris_lps = tris @ matrix[:3, :3].T + matrix[:3, 3]
    rows, _ = repo.latest_segmentation(reference_id)
    teeth = [(int(r["fdi"]), trimesh.load(storage.resolve(r["mesh_path"]), file_type="stl", process=True))
             for r in rows if r["status"] != "rejected"]
    if not teeth:
        raise RuntimeError("El CBCT de referencia no tiene dientes segmentados")
    labels = transfer(tris_lps, teeth)
    path = storage.study_dir(study_id) / "derived" / f"labels-{job_id}.u8"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(labels.tobytes())
    area = np.linalg.norm(np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0]), axis=1) / 2
    per_tooth = {int(f): {"triangles": int((labels == f).sum()), "areaMm2": round(float(area[labels == f].sum()), 1)}
                 for f in np.unique(labels) if f}
    return {"labelsPath": storage.relative(path), "labeledTeeth": sorted(per_tooth), "perTooth": per_tooth,
            "gingivaFraction": round(float((labels == 0).mean()), 3), "referenceStudyId": str(reference_id)}


def run(job: dict) -> tuple[dict, str]:
    study_id: UUID = job["study_id"]
    reference_id = UUID(str(job["params"]["referenceStudyId"]))
    reg = repo.latest_registration(study_id, reference_id)
    if reg is None:
        raise RuntimeError("Primero hay que alinear el STL con el CBCT")
    result = label_study(study_id, reference_id, np.array(reg["matrix"]).reshape(4, 4), job["id"])
    result["registrationId"] = str(reg["id"])
    return result, ENGINE
