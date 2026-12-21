"""Lectura de series DICOM: agrupar por serie, anonimizar y armar el volumen en espacio LPS (mm).

Salida por serie:
- `dicom/IMnnnn.dcm`: copia anonimizada de cada instancia (la que se conserva);
- `volume.i16.gz`: vóxeles int16 en orden x más rápido, luego y, luego z (gzip);
- `volume.json`: geometría (dimensiones, espaciado, origen, dirección, matriz ijk -> LPS) y ventana.
"""

import gzip
import hashlib
import io
import json
import zipfile
from collections.abc import Iterable
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import pydicom
from pydicom.dataset import Dataset
from pydicom.uid import generate_uid

MAX_ZIP_ENTRIES = 20_000
MAX_ZIP_BYTES = 4 * 1024**3

# Perfil básico de anonimización (PS3.15 E.1-1), lo que suele aparecer en CBCT dentales.
PHI_TAGS = [
    "PatientName", "PatientID", "PatientBirthDate", "PatientBirthTime", "PatientSex", "PatientAge",
    "PatientAddress", "PatientTelephoneNumbers", "PatientMotherBirthName", "OtherPatientIDs",
    "OtherPatientNames", "OtherPatientIDsSequence", "PatientComments", "EthnicGroup", "Occupation",
    "MedicalRecordLocator", "InstitutionName", "InstitutionAddress", "InstitutionalDepartmentName",
    "ReferringPhysicianName", "ReferringPhysicianAddress", "ReferringPhysicianTelephoneNumbers",
    "PerformingPhysicianName", "NameOfPhysiciansReadingStudy", "OperatorsName", "PhysiciansOfRecord",
    "RequestingPhysician", "AccessionNumber", "StudyID", "StationName", "DeviceSerialNumber",
    "AdmittingDiagnosesDescription", "AdditionalPatientHistory", "RequestAttributesSequence",
    "PatientWeight", "PatientSize", "IssuerOfPatientID", "InstitutionCodeSequence",
]
UID_TAGS = ["StudyInstanceUID", "SeriesInstanceUID", "SOPInstanceUID", "FrameOfReferenceUID"]


class DicomError(ValueError):
    pass


@dataclass
class Instance:
    name: str
    ds: Dataset


@dataclass
class Series:
    uid: str
    instances: list[Instance] = field(default_factory=list)

    @property
    def first(self) -> Dataset:
        return self.instances[0].ds


def iter_inputs(files: Iterable[tuple[str, Path]]) -> Iterable[tuple[str, bytes]]:
    """Devuelve (nombre, bytes) de cada archivo; los .zip se abren sin escribir en disco."""
    for name, path in files:
        if zipfile.is_zipfile(path):
            with zipfile.ZipFile(path) as zf:
                infos = [i for i in zf.infolist() if not i.is_dir()]
                if len(infos) > MAX_ZIP_ENTRIES or sum(i.file_size for i in infos) > MAX_ZIP_BYTES:
                    raise DicomError("El zip es demasiado grande")
                for info in infos:
                    base = info.filename.rsplit("/", 1)[-1]
                    if base.startswith(".") or "__MACOSX" in info.filename:
                        continue
                    yield info.filename, zf.read(info)
        else:
            yield name, path.read_bytes()


def read_series(files: Iterable[tuple[str, Path]]) -> tuple[list[Series], list[str]]:
    series: dict[str, Series] = {}
    skipped: list[str] = []
    for name, data in iter_inputs(files):
        try:
            ds = pydicom.dcmread(io.BytesIO(data), force=False)
        except Exception:  # no es DICOM (DICOMDIR, txt, imágenes sueltas…)
            skipped.append(name)
            continue
        # Enhanced CT (multi-frame) trae la posición dentro de los grupos funcionales de cada corte.
        positioned = getattr(ds, "ImagePositionPatient", None) is not None or "PerFrameFunctionalGroupsSequence" in ds
        if "PixelData" not in ds or not positioned:
            skipped.append(name)
            continue
        uid = str(getattr(ds, "SeriesInstanceUID", "sin-serie"))
        series.setdefault(uid, Series(uid)).instances.append(Instance(name, ds))
    return sorted(series.values(), key=lambda s: -len(s.instances)), skipped


@dataclass
class Volume:
    voxels: np.ndarray  # (z, y, x) int16
    spacing: tuple[float, float, float]  # x, y, z en mm
    origin: tuple[float, float, float]
    direction: np.ndarray  # 3x3, columnas = ejes i, j, k en LPS
    instances: list[Dataset]

    @property
    def ijk_to_lps(self) -> np.ndarray:
        m = np.eye(4)
        m[:3, :3] = self.direction * np.array(self.spacing)
        m[:3, 3] = self.origin
        return m


def _functional(ds: Dataset, frame: Dataset | None, sequence: str, attr: str) -> object | None:
    """Valor de un atributo de los grupos funcionales: primero el del corte, después el compartido."""
    for group in (frame, (ds.SharedFunctionalGroupsSequence[0] if "SharedFunctionalGroupsSequence" in ds else None)):
        if group is not None and sequence in group and len(group.data_element(sequence).value):
            item = group.data_element(sequence).value[0]
            if attr in item:
                return item.data_element(attr).value
    return None


def _check_steps(pos: np.ndarray) -> float:
    if len(pos) < 2:
        raise DicomError("La serie tiene un solo corte: no es un volumen")
    steps = np.diff(pos)
    if np.any(steps < 1e-4):
        raise DicomError("La serie tiene cortes repetidos")
    dz = float(np.median(steps))
    if np.ptp(steps) > max(0.01, 0.05 * dz):
        raise DicomError(f"El paso entre cortes no es uniforme ({steps.min():.3f} a {steps.max():.3f} mm)")
    return dz


def build_multiframe(ds: Dataset) -> Volume:
    """Enhanced CT y similares: un solo archivo con todos los cortes."""
    frames = ds.PerFrameFunctionalGroupsSequence
    n = int(ds.NumberOfFrames)
    if len(frames) != n:
        raise DicomError("El multi-frame no trae la posición de cada corte")
    iop = _functional(ds, frames[0], "PlaneOrientationSequence", "ImageOrientationPatient")
    spacing = _functional(ds, frames[0], "PixelMeasuresSequence", "PixelSpacing")
    if iop is None or spacing is None:
        raise DicomError("El multi-frame no trae orientación o espaciado")
    iop = np.array(iop, float)
    row, col = iop[:3], iop[3:]
    normal = np.cross(row, col)
    positions = []
    for f in frames:
        p = _functional(ds, f, "PlanePositionSequence", "ImagePositionPatient")
        if p is None:
            raise DicomError("Falta la posición de un corte del multi-frame")
        positions.append(np.array(p, float))
    order = np.argsort([float(np.dot(normal, p)) for p in positions])
    dz = _check_steps(np.array([float(np.dot(normal, positions[i])) for i in order]))
    pixels = ds.pixel_array  # (cortes, filas, columnas)
    vox = np.empty(pixels.shape, np.int16)
    for k, i in enumerate(order):
        slope = float(_functional(ds, frames[i], "PixelValueTransformationSequence", "RescaleSlope")
                      or getattr(ds, "RescaleSlope", 1) or 1)
        intercept = float(_functional(ds, frames[i], "PixelValueTransformationSequence", "RescaleIntercept")
                          or getattr(ds, "RescaleIntercept", 0) or 0)
        vox[k] = np.clip(np.rint(pixels[i].astype(np.float32) * slope + intercept), -32768, 32767).astype(np.int16)
    sy, sx = (float(v) for v in spacing)  # type: ignore[union-attr]
    origin = tuple(float(v) for v in positions[order[0]])
    return Volume(vox, (sx, sy, dz), origin, np.stack([row, col, normal], axis=1), [ds])  # type: ignore[arg-type]


def build_volume(s: Series) -> Volume:
    ds0 = s.first
    if int(getattr(ds0, "NumberOfFrames", 1) or 1) > 1:
        if len(s.instances) != 1:
            raise DicomError("La serie tiene varios archivos multi-frame: todavía no se admite")
        return build_multiframe(ds0)
    iop = np.array(ds0.ImageOrientationPatient, float)
    row, col = iop[:3], iop[3:]
    normal = np.cross(row, col)
    items = sorted(s.instances, key=lambda it: float(np.dot(normal, np.array(it.ds.ImagePositionPatient, float))))
    dz = _check_steps(np.array([np.dot(normal, np.array(it.ds.ImagePositionPatient, float)) for it in items]))
    rows, cols = int(ds0.Rows), int(ds0.Columns)
    vox = np.empty((len(items), rows, cols), np.int16)
    for k, it in enumerate(items):
        ds = it.ds
        if int(ds.Rows) != rows or int(ds.Columns) != cols:
            raise DicomError("Los cortes no tienen todos el mismo tamaño")
        px = ds.pixel_array.astype(np.float32)
        slope, intercept = float(getattr(ds, "RescaleSlope", 1) or 1), float(getattr(ds, "RescaleIntercept", 0) or 0)
        vox[k] = np.clip(np.rint(px * slope + intercept), -32768, 32767).astype(np.int16)
    sy, sx = (float(v) for v in ds0.PixelSpacing)  # filas, columnas
    direction = np.stack([row, col, normal], axis=1)
    origin = tuple(float(v) for v in items[0].ds.ImagePositionPatient)
    return Volume(vox, (sx, sy, dz), origin, direction, [it.ds for it in items])  # type: ignore[arg-type]


def anonymize(ds: Dataset, uid_map: dict[str, str], patient_label: str) -> Dataset:
    for tag in PHI_TAGS:
        if tag in ds:
            delattr(ds, tag)
    ds.PatientName = patient_label
    ds.PatientID = patient_label
    ds.PatientIdentityRemoved = "YES"
    ds.DeidentificationMethod = "InvokeIA dental3d: PS3.15 perfil básico, UIDs nuevos"
    for tag in UID_TAGS:
        if tag in ds:
            old = str(ds.data_element(tag).value)
            setattr(ds, tag, uid_map.setdefault(old, generate_uid()))
    if "SOPInstanceUID" in ds:
        ds.file_meta.MediaStorageSOPInstanceUID = ds.SOPInstanceUID
    ds.remove_private_tags()
    return ds


def window(vox: np.ndarray) -> tuple[float, float]:
    sample = vox[::2, ::4, ::4].ravel()
    lo, hi = np.percentile(sample, [50, 99.9])
    return float((lo + hi) / 2), float(max(hi - lo, 1))


def save_series(vol: Volume, out_dir: Path, patient_label: str) -> dict:
    """Guarda la copia anonimizada, el volumen y su geometría. Devuelve el `meta` del estudio."""
    (out_dir / "dicom").mkdir(parents=True, exist_ok=True)
    uid_map: dict[str, str] = {}
    digest = hashlib.sha256()
    ds0 = vol.instances[0]
    info = {
        "modality": str(getattr(ds0, "Modality", "")),
        "manufacturer": str(getattr(ds0, "Manufacturer", "")),
        "model": str(getattr(ds0, "ManufacturerModelName", "")),
        "seriesDescription": str(getattr(ds0, "SeriesDescription", "")),
        "studyDate": str(getattr(ds0, "StudyDate", "")),
        "rescaleType": str(getattr(ds0, "RescaleType", "")),
    }
    for k, ds in enumerate(vol.instances):
        anonymize(ds, uid_map, patient_label)
        buf = io.BytesIO()
        ds.save_as(buf, enforce_file_format=True)
        data = buf.getvalue()
        digest.update(data)
        (out_dir / "dicom" / f"IM{k + 1:04d}.dcm").write_bytes(data)
    raw = np.ascontiguousarray(vol.voxels).astype("<i2").tobytes()
    (out_dir / "volume.i16.gz").write_bytes(gzip.compress(raw, compresslevel=6))
    center, width = window(vol.voxels)
    nz, ny, nx = vol.voxels.shape
    geometry = {
        "dims": [nx, ny, nz],
        "spacing": list(vol.spacing),
        "origin": list(vol.origin),
        "direction": vol.direction.T.ravel().tolist(),  # filas = ejes i, j, k
        "ijkToLps": vol.ijk_to_lps.ravel().tolist(),  # 4x4 por filas
        "dtype": "int16",
        "valueRange": [int(vol.voxels.min()), int(vol.voxels.max())],
        "window": {"center": center, "width": width},
        "units": "HU" if info["rescaleType"] in ("", "HU") and info["modality"] == "CT" else "gris",
    }
    (out_dir / "volume.json").write_text(json.dumps(geometry), encoding="utf-8")
    extent = [round(d * s, 2) for d, s in zip(geometry["dims"], vol.spacing, strict=True)]
    return {"volume": geometry, "dicom": info, "extentMm": extent, "anonymized": True,
            "sha256": digest.hexdigest(), "instances": int(vol.voxels.shape[0]), "files": len(vol.instances)}
