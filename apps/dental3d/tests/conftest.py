import io
import os
import time
import zipfile
from pathlib import Path

import jwt
import numpy as np
import pydicom
import pytest
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import CTImageStorage, ExplicitVRLittleEndian, generate_uid

SECRET = "secreto-de-prueba-largo-para-hs256-0123456789"
TEST_DB = os.environ.get("DENTAL3D_TEST_DATABASE_URL")


def make_token(user_id: str = "6f1c1f6e-6d3a-4a43-9a43-2b1a1c0d0e01", **extra) -> str:
    claims = {"userId": user_id, "email": "doc@example.com", "iat": int(time.time()), "expiresIn": "24h", **extra}
    return jwt.encode(claims, SECRET, algorithm="HS256")


def synthetic_series(
    nx=24, ny=20, nz=12, spacing=(0.4, 0.5, 0.6), origin=(-10.0, 5.0, 30.0), shuffle=True
) -> list[bytes]:
    """Serie CT sintética: un cubo brillante en un fondo; devuelve los .dcm como bytes."""
    vol = np.zeros((nz, ny, nx), np.int16)
    vol[3:9, 5:15, 6:18] = 1500
    study, series, frame = generate_uid(), generate_uid(), generate_uid()
    out = []
    for k in range(nz):
        meta = FileMetaDataset()
        meta.MediaStorageSOPClassUID = CTImageStorage
        meta.MediaStorageSOPInstanceUID = generate_uid()
        meta.TransferSyntaxUID = ExplicitVRLittleEndian
        ds = FileDataset(None, {}, file_meta=meta, preamble=b"\0" * 128)
        ds.SOPClassUID, ds.SOPInstanceUID = CTImageStorage, meta.MediaStorageSOPInstanceUID
        ds.StudyInstanceUID, ds.SeriesInstanceUID, ds.FrameOfReferenceUID = study, series, frame
        ds.Modality, ds.PatientName, ds.PatientID = "CT", "Perez^Juan", "CI-1234567"
        ds.PatientBirthDate, ds.InstitutionName = "19800101", "Clinica Ejemplo"
        ds.ImageOrientationPatient = [1, 0, 0, 0, 1, 0]
        ds.ImagePositionPatient = [origin[0], origin[1], origin[2] + k * spacing[2]]
        ds.PixelSpacing = [spacing[1], spacing[0]]
        ds.Rows, ds.Columns = ny, nx
        ds.SamplesPerPixel, ds.PhotometricInterpretation = 1, "MONOCHROME2"
        ds.BitsAllocated, ds.BitsStored, ds.HighBit, ds.PixelRepresentation = 16, 16, 15, 1
        ds.RescaleSlope, ds.RescaleIntercept = 1, -1000
        ds.PixelData = (vol[k] + 1000).astype(np.int16).tobytes()
        ds.add_new(0x00091010, "LO", "privado")
        buf = io.BytesIO()
        ds.save_as(buf, enforce_file_format=True)
        out.append(buf.getvalue())
    if shuffle:
        out = out[::2] + out[1::2]
    return out


def zip_bytes(files: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        for name, data in files.items():
            zf.writestr(name, data)
    return buf.getvalue()


def box_stl(size=(10.0, 8.0, 6.0)) -> bytes:
    import trimesh

    return trimesh.creation.box(extents=size).export(file_type="stl")


@pytest.fixture
def settings_env(tmp_path: Path, monkeypatch):
    monkeypatch.setenv("JWT_SECRET", SECRET)
    monkeypatch.setenv("DENTAL3D_JWT_IGNORE_EXPIRY", "false")
    monkeypatch.setenv("DENTAL3D_STORAGE_DIR", str(tmp_path / "storage"))
    if TEST_DB:
        monkeypatch.setenv("DENTAL3D_DATABASE_URL", TEST_DB)
    from dental3d.settings import get_settings

    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def client(settings_env):
    if not TEST_DB:
        pytest.skip("Falta DENTAL3D_TEST_DATABASE_URL")
    import psycopg

    with psycopg.connect(TEST_DB, autocommit=True) as c:
        c.execute(
            "DROP TABLE IF EXISTS dental3d_finding_event, dental3d_finding, dental3d_measurement,"
            " dental3d_tooth_geometry, dental3d_structure_geometry,"
            " dental3d_patient_tooth, dental3d_job, dental3d_registration, dental3d_study,"
            " dental3d_schema_version CASCADE"
        )
        for name in ("dental3d_measurement",):
            c.execute(f"DROP TABLE IF EXISTS {name} CASCADE")
    from fastapi.testclient import TestClient

    from dental3d import db

    db.close_pool()
    from dental3d.main import app

    with TestClient(app) as tc:
        tc.headers["Authorization"] = f"Bearer {make_token()}"
        yield tc
    db.close_pool()


_ = pydicom
