import gzip
import uuid

import numpy as np
from conftest import box_stl, synthetic_series, zip_bytes

from dental3d.geometry import apply, rotation, translation

PATIENT = str(uuid.uuid4())


def _upload(client, files, patient=PATIENT):
    return client.post(f"/dental3d/v1/patients/{patient}/studies", files=files)


def test_requires_token(client):
    r = client.get(f"/dental3d/v1/patients/{PATIENT}/studies", headers={"Authorization": ""})
    assert r.status_code == 401
    assert r.headers["content-type"].startswith("application/problem+json")


def test_upload_dicom_zip_and_stl_then_register(client):
    series = synthetic_series()
    z = zip_bytes({f"serie/IM{i}.dcm": d for i, d in enumerate(series)} | {"serie/LEEME.txt": b"hola"})
    r = _upload(client, [("files", ("cbct.zip", z, "application/zip")),
                         ("files", ("upper_scan.stl", box_stl(), "model/stl"))])
    assert r.status_code == 201, r.text
    body = r.json()
    kinds = {s["kind"]: s for s in body["studies"]}
    assert set(kinds) == {"cbct", "stl"}
    assert kinds["stl"]["arch"] == "upper"
    cbct = kinds["cbct"]
    assert cbct["meta"]["volume"]["dims"] == [24, 20, 12]
    assert any("sin imagen DICOM" in w for w in body["warnings"])

    vol = client.get(f"/dental3d/v1/patients/{PATIENT}/studies/{cbct['id']}/volume")
    assert vol.status_code == 200
    data = vol.content if len(vol.content) == 24 * 20 * 12 * 2 else gzip.decompress(vol.content)
    arr = np.frombuffer(data, "<i2").reshape(12, 20, 24)
    assert arr.max() == 1500

    stl_id = kinds["stl"]["id"]
    assert client.get(f"/dental3d/v1/patients/{PATIENT}/studies/{stl_id}/stl").status_code == 200

    truth = translation([3, -2, 40]) @ rotation([0, 0, 1], 15)
    moving = np.array([[0, 0, 0], [10, 0, 0], [0, 8, 0], [0, 0, 6.0]])
    fixed = apply(truth, moving)
    r = client.post(f"/dental3d/v1/patients/{PATIENT}/studies/{stl_id}/registrations", json={
        "referenceStudyId": cbct["id"],
        "landmarks": [{"moving": m.tolist(), "fixed": f.tolist()} for m, f in zip(moving, fixed, strict=True)],
    })
    assert r.status_code == 201, r.text
    reg = r.json()
    assert np.allclose(np.array(reg["matrix"]).reshape(4, 4), truth, atol=1e-6)
    assert reg["residualMm"] < 1e-6
    regs = client.get(f"/dental3d/v1/patients/{PATIENT}/studies/{stl_id}/registrations").json()["registrations"]
    assert len(regs) == 1


def test_stl_numbered_in_the_file_returns_its_own_labels(client):
    raw = bytearray(box_stl())
    n = int.from_bytes(raw[80:84], "little")
    fdi = [46 if i % 2 else 0 for i in range(n)]
    for i, f in enumerate(fdi):
        raw[84 + 50 * i + 48:84 + 50 * i + 50] = f.to_bytes(2, "little")
    ids = [_upload(client, [("files", (name, data, "model/stl"))]).json()["studies"][0]["id"]
           for name, data in (("lower_numerado.stl", bytes(raw)), ("lower.stl", box_stl()))]
    url = f"/dental3d/v1/patients/{PATIENT}/studies"
    r = client.get(f"{url}/{ids[0]}/labels")
    assert r.status_code == 200, r.text
    assert list(r.content) == fdi
    assert client.get(f"{url}/{ids[1]}/labels").status_code == 404


def test_other_patient_cannot_read_study(client):
    r = _upload(client, [("files", ("lower.stl", box_stl(), "model/stl"))])
    sid = r.json()["studies"][0]["id"]
    other = str(uuid.uuid4())
    assert client.get(f"/dental3d/v1/patients/{other}/studies/{sid}").status_code == 404
    assert client.get(f"/dental3d/v1/patients/{other}/studies/{sid}/stl").status_code == 404


def test_rejects_non_rigid_matrix_and_garbage(client):
    r = _upload(client, [("files", ("a.stl", box_stl(), "model/stl")), ("files", ("b.stl", box_stl(), "model/stl"))])
    a, b = (s["id"] for s in r.json()["studies"])
    m = np.eye(4)
    m[0, 0] = 2
    r = client.post(f"/dental3d/v1/patients/{PATIENT}/studies/{a}/registrations",
                    json={"referenceStudyId": b, "matrix": m.ravel().tolist()})
    assert r.status_code == 422
    r = _upload(client, [("files", ("nota.txt", b"no soy un estudio", "text/plain"))])
    assert r.status_code == 422


def test_delete_and_unknown_job(client):
    r = _upload(client, [("files", ("x.stl", box_stl(), "model/stl"))])
    sid = r.json()["studies"][0]["id"]
    r = client.post(f"/dental3d/v1/patients/{PATIENT}/studies/{sid}/jobs", json={"operation": "nada"})
    assert r.status_code == 422
    r = client.post(f"/dental3d/v1/patients/{PATIENT}/studies/{sid}/jobs", json={"operation": "segment_cbct"})
    assert r.status_code == 409
    assert client.delete(f"/dental3d/v1/patients/{PATIENT}/studies/{sid}").status_code == 204
    assert client.get(f"/dental3d/v1/patients/{PATIENT}/studies/{sid}").status_code == 404


def test_job_params_with_study_lists_are_validated(client):
    r = _upload(client, [("files", ("cbct.zip", zip_bytes({f"IM{i}.dcm": d for i, d in enumerate(synthetic_series())}),
                                    "application/zip"))])
    cbct = r.json()["studies"][0]["id"]
    url = f"/dental3d/v1/patients/{PATIENT}/studies/{cbct}/jobs"
    assert client.post(url, json={"operation": "measure_roots", "params": {"stlStudyIds": []}}).status_code == 202
    assert client.post(url, json={"operation": "measure_roots", "params": {"stlStudyIds": ["x"]}}).status_code == 422
    other = str(uuid.uuid4())
    assert client.post(url, json={"operation": "measure_roots", "params": {"stlStudyIds": [other]}}).status_code == 404
