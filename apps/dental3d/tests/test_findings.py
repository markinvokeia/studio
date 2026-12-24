import uuid

import numpy as np
from conftest import box_stl, make_token

from dental3d.processing.suggest import bone, exposed_height, nerve

PATIENT = str(uuid.uuid4())
BASE = f"/dental3d/v1/patients/{PATIENT}"
WHERE = {"center": [1.0, 2.0, 3.0], "radiusMm": 2.5}
POINT = np.array([1.0, 2.0, 3.0])


def _study(client) -> str:
    r = client.post(f"{BASE}/studies", files=[("files", ("x.stl", box_stl(), "model/stl"))])
    return r.json()["studies"][0]["id"]


def _events(finding_id: str) -> list[dict]:
    from dental3d.db import connection

    with connection() as c:
        return c.execute("SELECT action, data, created_by FROM dental3d_finding_event WHERE finding_id = %s"
                         " ORDER BY created_at", (finding_id,)).fetchall()


def test_manual_finding_life_cycle_keeps_author_and_history(client):
    sid = _study(client)
    r = client.post(f"{BASE}/studies/{sid}/findings",
                    json={"fdi": 46, "kind": "caries", "location": WHERE, "note": "  oclusal  "})
    assert r.status_code == 201, r.text
    f = r.json()
    assert (f["fdi"], f["origin"], f["status"], f["note"]) == (46, "manual", "pending", "oclusal")
    assert f["location"] == WHERE and f["reviewedBy"] is None

    other = "7a2c1f6e-6d3a-4a43-9a43-2b1a1c0d0e02"
    r = client.post(f"{BASE}/findings/{f['id']}/review", json={"status": "confirmed"},
                    headers={"Authorization": f"Bearer {make_token(other)}"})
    assert r.json()["status"] == "confirmed" and r.json()["reviewedBy"] == other
    assert r.json()["createdBy"] == f["createdBy"] != other

    r = client.patch(f"{BASE}/findings/{f['id']}", json={"fdi": 47, "kind": "deep_caries"})
    assert (r.json()["fdi"], r.json()["kind"], r.json()["note"]) == (47, "deep_caries", "oclusal")
    assert [x["fdi"] for x in client.get(f"{BASE}/findings").json()["findings"]] == [47]

    assert client.delete(f"{BASE}/findings/{f['id']}").status_code == 204
    assert client.get(f"{BASE}/findings").json()["findings"] == []
    assert client.post(f"{BASE}/findings/{f['id']}/review", json={"status": "rejected"}).status_code == 404
    events = _events(f["id"])
    assert [e["action"] for e in events] == ["created", "confirmed", "edited", "deleted"]
    assert str(events[1]["created_by"]) == other
    assert events[2]["data"] == {"before": {"fdi": 46, "kind": "caries"}, "after": {"fdi": 47, "kind": "deep_caries"}}


def test_confirmed_on_creation_records_the_reviewer(client):
    sid = _study(client)
    f = client.post(f"{BASE}/studies/{sid}/findings",
                    json={"fdi": 11, "kind": "periapical_lesion", "location": WHERE, "status": "confirmed"}).json()
    assert f["reviewedBy"] == f["createdBy"] and f["reviewedAt"]


def test_finding_validation(client):
    sid = _study(client)
    url = f"{BASE}/studies/{sid}/findings"
    good = {"fdi": 46, "kind": "caries", "location": WHERE}
    for bad in ({"fdi": 49}, {"fdi": 55}, {"kind": "nada"}, {"status": "rejected"}, {"kind": "other"},
                {"location": {"center": [0, 0], "radiusMm": 2}}, {"location": {"center": [0, 0, 0], "radiusMm": 90}}):
        assert client.post(url, json=good | bad).status_code == 422, bad
    f = client.post(url, json=good | {"kind": "other", "note": "resto radicular"}).json()
    assert client.patch(f"{BASE}/findings/{f['id']}", json={"note": " "}).status_code == 422


def test_other_patient_cannot_touch_findings(client):
    sid = _study(client)
    f = client.post(f"{BASE}/studies/{sid}/findings", json={"fdi": 46, "kind": "caries", "location": WHERE}).json()
    alien = f"/dental3d/v1/patients/{uuid.uuid4()}"
    assert client.get(f"{alien}/findings").json()["findings"] == []
    body = {"fdi": 46, "kind": "caries", "location": WHERE}
    assert client.post(f"{alien}/studies/{sid}/findings", json=body).status_code == 404
    assert client.patch(f"{alien}/findings/{f['id']}", json={"fdi": 11}).status_code == 404
    assert client.post(f"{alien}/findings/{f['id']}/review", json={"status": "confirmed"}).status_code == 404
    assert client.delete(f"{alien}/findings/{f['id']}").status_code == 404
    assert client.get(f"{BASE}/findings", headers={"Authorization": ""}).status_code == 401


def test_new_suggestions_replace_pending_ones_but_not_the_reviewed(client):
    from dental3d import repo

    sid = _study(client)
    pid, study = uuid.UUID(PATIENT), uuid.UUID(sid)

    def suggest(*teeth: int) -> tuple[int, int]:
        job = repo.enqueue(study, "suggest_findings", {}, None)
        items = [nerve(fdi, 1.5, 0.5, "high", POINT) for fdi in teeth]
        return repo.replace_suggestions(pid, study, job["id"], "motor de prueba v1", items)

    assert suggest(36, 37, 47) == (3, 0)
    found = {f["fdi"]: f for f in client.get(f"{BASE}/findings").json()["findings"]}
    assert all(f["status"] == "pending" and f["origin"] == "measure" for f in found.values())
    assert client.delete(f"{BASE}/findings/{found[36]['id']}").status_code == 409
    client.post(f"{BASE}/findings/{found[36]['id']}/review", json={"status": "rejected"})
    # La 36 ya la rechazó el especialista: no se vuelve a proponer. La 47 ya no cumple la regla y se va.
    assert suggest(36, 37) == (1, 1)
    after = {f["fdi"]: f["status"] for f in client.get(f"{BASE}/findings").json()["findings"]}
    assert after == {36: "rejected", 37: "pending"}
    assert [e["action"] for e in _events(found[47]["id"])] == ["created", "superseded"]


def test_nerve_rule_counts_the_margin():
    assert nerve(46, 2.4, 0.5, "high", POINT)["kind"] == "nerve_proximity"
    assert nerve(46, 2.6, 0.5, "high", POINT) is None


def test_bone_rules():
    # Corona de 7,5 mm + 2 mm normales: 9,5 mm expuestos en un primer molar es lo esperable
    assert bone(46, 9.5, 0.5, "high", POINT) is None
    assert bone(46, 11.4, 0.5, "high", POINT) is None
    loss = bone(46, 13.0, 0.5, "high", POINT)
    assert (loss["kind"], loss["value_mm"], loss["confidence"]) == ("bone_loss", 3.5, "medium")
    assert bone(18, 0.3, 0.5, "low", POINT)["kind"] == "impacted_tooth"
    # Una cresta mal medida en otra pieza no se propone como retenida
    assert bone(26, 0.3, 0.5, "high", POINT) is None


def test_exposed_height_follows_the_tooth_axis():
    vertices = np.array([[0, 0, 0], [0, 0, 20.0], [3, 0, 14]])
    assert exposed_height(vertices, np.array([0, 0, 12.0]), np.array([0, 0, 0.0])) == 8
