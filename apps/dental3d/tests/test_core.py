import time

import numpy as np
import pytest
from conftest import SECRET, make_token, synthetic_series

from dental3d.auth import parse_duration, verify_token
from dental3d.errors import AuthError
from dental3d.geometry import apply, is_rigid, kabsch, rotation, translation
from dental3d.settings import Settings


def _settings(**extra) -> Settings:
    return Settings(JWT_SECRET=SECRET, **{"jwt_ignore_expiry": False, **extra})


def test_token_ok_and_expired():
    user = verify_token(make_token(), _settings())
    assert user.id == "6f1c1f6e-6d3a-4a43-9a43-2b1a1c0d0e01"
    old = make_token(iat=int(time.time()) - 25 * 3600)
    with pytest.raises(AuthError, match="venció"):
        verify_token(old, _settings())
    # Solo desarrollo: con el interruptor, el token viejo pasa (la firma se sigue verificando).
    assert verify_token(old, _settings(jwt_ignore_expiry=True)).id == "6f1c1f6e-6d3a-4a43-9a43-2b1a1c0d0e01"


def test_token_rejects_other_secret_and_non_uuid():
    import jwt
    bad = jwt.encode({"userId": "6f1c1f6e-6d3a-4a43-9a43-2b1a1c0d0e01", "iat": int(time.time())}, "x" * 40,
                     algorithm="HS256")
    with pytest.raises(AuthError):
        verify_token(bad, _settings())
    with pytest.raises(AuthError):
        verify_token(make_token(user_id="admin"), _settings())


def test_parse_duration():
    assert parse_duration("24h") == 86400
    assert parse_duration("7d") == 604800
    assert parse_duration(True) is None


def test_kabsch_recovers_known_transform():
    rng = np.random.default_rng(1)
    pts = rng.uniform(-30, 30, (4, 3))
    truth = translation([12.5, -4.0, 30.2]) @ rotation([0.2, 1, 0.3], 23.0)
    fit = kabsch(pts, apply(truth, pts))
    assert np.allclose(fit.matrix, truth, atol=1e-9)
    assert fit.rms < 1e-9
    assert is_rigid(fit.matrix)


def test_kabsch_rejects_collinear_points():
    with pytest.raises(ValueError):
        kabsch(np.array([[0, 0, 0], [1, 1, 1], [2, 2, 2.0]]), np.array([[0, 0, 0], [1, 1, 1], [2, 2, 2.0]]))


def test_volume_geometry_and_anonymization(tmp_path):
    import json

    import pydicom

    from dental3d.dicom_ingest import build_volume, read_series, save_series
    files = []
    for i, data in enumerate(synthetic_series()):
        p = tmp_path / f"f{i}"
        p.write_bytes(data)
        files.append((f"f{i}.dcm", p))
    series, skipped = read_series(files)
    assert len(series) == 1 and not skipped
    vol = build_volume(series[0])
    assert vol.voxels.shape == (12, 20, 24)
    assert vol.voxels.max() == 1500 and vol.voxels.min() == 0  # se aplicó el rescale
    assert vol.spacing == pytest.approx((0.4, 0.5, 0.6))
    # El vóxel (i=6, j=5, k=3) cae en origen + (6*0.4, 5*0.5, 3*0.6)
    assert np.allclose(vol.ijk_to_lps @ [6, 5, 3, 1], [-10 + 2.4, 5 + 2.5, 30 + 1.8, 1])
    meta = save_series(vol, tmp_path / "out", "DENTAL3D^x")
    assert meta["volume"]["dims"] == [24, 20, 12]
    assert json.loads((tmp_path / "out" / "volume.json").read_text())["units"] == "HU"
    ds = pydicom.dcmread(tmp_path / "out" / "dicom" / "IM0001.dcm")
    assert str(ds.PatientName) == "DENTAL3D^x" and "PatientBirthDate" not in ds and "InstitutionName" not in ds
    assert not any(el.tag.is_private for el in ds)
    assert ds.PatientIdentityRemoved == "YES"
