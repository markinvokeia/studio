"""Informe de un caso: serie DICOM (pydicom) y STL (trimesh). Solo lectura.

uso: python -I inspect_case.py [--dicom DIR] [--stl A.stl ...]
"""

import argparse
import sys
from collections import Counter
from pathlib import Path

import numpy as np


def report_stl(path: Path) -> None:
    import trimesh

    raw = path.read_bytes()
    is_ascii = raw[:5].lower() == b"solid" and b"facet" in raw[:2048]
    mesh = trimesh.load(path, file_type="stl", process=False)
    v, f = mesh.vertices, mesh.faces
    lo, hi = v.min(0), v.max(0)
    ext = hi - lo
    edges = mesh.edges_unique_length if len(f) < 3_000_000 else None
    merged = trimesh.Trimesh(v.copy(), f.copy(), process=True)
    comps = merged.split(only_watertight=False)
    print(f"\n== STL {path.name}")
    print(f"  formato: {'ASCII' if is_ascii else 'binario'}  tamaño: {len(raw) / 1e6:.1f} MB")
    print(f"  triángulos: {len(f):,}  vértices únicos: {len(merged.vertices):,}")
    print(f"  bbox min: {np.round(lo, 2)}  max: {np.round(hi, 2)}")
    print(f"  extensión (x,y,z): {np.round(ext, 2)}  -> diag {np.linalg.norm(ext):.1f}")
    if edges is not None:
        print(f"  arista media: {edges.mean():.3f}  mediana: {np.median(edges):.3f}")
    print(f"  centroide: {np.round(merged.centroid, 2)}")
    print(f"  cerrada (watertight): {merged.is_watertight}  componentes: {len(comps)}")
    print(f"  área: {merged.area:.0f}  volumen (si cerrada): {merged.volume if merged.is_watertight else '—'}")
    # Unidades: una arcada mide ~45-75 mm de ancho; en metros serían ~0,05; en pulgadas ~2-3.
    w = float(max(ext[:2].max(), ext.max()))
    guess = "mm" if 20 < w < 150 else ("m" if w < 0.2 else ("pulgadas?" if w < 6 else "¿?"))
    print(f"  unidades estimadas por tamaño: {guess}")
    # Ejes principales (orientación aproximada de la arcada)
    pts = merged.vertices - merged.vertices.mean(0)
    _, s, vt = np.linalg.svd(pts[:: max(1, len(pts) // 200_000)], full_matrices=False)
    print(f"  ejes principales (filas): \n{np.round(vt, 3)}  sing: {np.round(s / s[0], 3)}")


def report_dicom(root: Path) -> None:
    import pydicom

    files = [p for p in root.rglob("*") if p.is_file()]
    series: dict[str, list] = {}
    for p in files:
        try:
            ds = pydicom.dcmread(p, stop_before_pixels=True)
        except Exception:
            continue
        series.setdefault(getattr(ds, "SeriesInstanceUID", "?"), []).append((p, ds))
    print(f"\n== DICOM {root}  archivos: {len(files)}  series: {len(series)}")
    for uid, items in series.items():
        ds0 = items[0][1]
        print(f"\n  serie …{uid[-12:]}  instancias: {len(items)}")
        for tag in ("Modality", "Manufacturer", "ManufacturerModelName", "SeriesDescription",
                    "PhotometricInterpretation", "BitsAllocated", "BitsStored", "PixelRepresentation",
                    "RescaleSlope", "RescaleIntercept", "Rows", "Columns", "NumberOfFrames",
                    "PixelSpacing", "SliceThickness", "SpacingBetweenSlices",
                    "ImageOrientationPatient", "PatientPosition", "FrameOfReferenceUID"):
            if hasattr(ds0, tag):
                val = getattr(ds0, tag)
                print(f"    {tag}: {val}")
        print(f"    TransferSyntax: {ds0.file_meta.TransferSyntaxUID.name}")
        # Datos personales presentes (no se imprimen valores)
        phi = [t for t in ("PatientName", "PatientID", "PatientBirthDate", "InstitutionName",
                           "ReferringPhysicianName", "StudyDate") if getattr(ds0, t, None)]
        print(f"    campos con datos personales presentes: {phi}")
        ipps = [getattr(ds, "ImagePositionPatient", None) for _, ds in items]
        if all(ipps) and len(items) > 1:
            iop = np.array(ds0.ImageOrientationPatient, float)
            n = np.cross(iop[:3], iop[3:])
            z = sorted(float(np.dot(n, np.array(p, float))) for p in ipps)
            dz = np.diff(z)
            print(f"    normal de corte: {np.round(n, 3)}")
            print(f"    paso entre cortes: min {dz.min():.4f} max {dz.max():.4f} (uniforme: {np.ptp(dz) < 1e-3})")
            ps = [float(x) for x in ds0.PixelSpacing]
            print(f"    voxel (mm): {ps[0]:.4f} x {ps[1]:.4f} x {np.median(dz):.4f}")
            print(f"    volumen: {ds0.Columns} x {ds0.Rows} x {len(items)}  ->"
                  f" {ds0.Columns * ps[1]:.1f} x {ds0.Rows * ps[0]:.1f} x {z[-1] - z[0]:.1f} mm")
            dup = [k for k, c in Counter(map(tuple, ipps)).items() if c > 1]
            print(f"    posiciones repetidas: {len(dup)}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dicom", type=Path)
    ap.add_argument("--stl", type=Path, nargs="*", default=[])
    a = ap.parse_args()
    if a.dicom:
        report_dicom(a.dicom)
    for p in a.stl:
        report_stl(p)
    return 0


if __name__ == "__main__":
    sys.exit(main())
