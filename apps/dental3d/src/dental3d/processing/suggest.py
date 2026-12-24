"""Sugerencias de hallazgos a partir de las medidas del CBCT (etapa 5). No usa ningún modelo de IA.

Son reglas sobre la segmentación y las medidas de la etapa 4, con umbrales a favor de proponer poco:
- **Cercanía al canal:** el ápice queda a menos de 2 mm del canal mandibular, contando el margen de la medida.
- **Pérdida ósea:** la cresta está más lejos del borde oclusal de lo que explican la corona habitual de ese diente y
  los 2 mm normales hasta el hueso. El margen de la medida se descuenta antes de comparar.
- **Diente retenido:** un tercer molar o un canino rodeado de hueso en toda su altura.

Nada de esto es un diagnóstico: cada sugerencia queda pendiente hasta que la confirma o la rechaza el especialista.
"""

from uuid import UUID

import numpy as np
import trimesh

from dental3d import repo, storage

ENGINE = "dental3d.suggest v1 (reglas sobre medidas)"
NERVE_MM = 2.0
CREST_TO_CEJ_MM = 2.0
BONE_LOSS_MM = 1.5
IMPACTED_EXPOSED_MM = 2.0
IMPACTED_TEETH = (3, 8)
# Alto medio de la corona anatómica por posición (1 a 8), en mm. La variación entre personas ronda 1 mm.
CROWN_MM = {
    True: (10.5, 9.0, 10.0, 8.5, 8.5, 7.5, 7.0, 6.5),
    False: (9.0, 9.5, 11.0, 8.5, 8.0, 7.5, 7.0, 7.0),
}


def sphere(center: np.ndarray | list[float], radius: float) -> dict:
    return {"center": [round(float(v), 2) for v in center], "radiusMm": radius}


def exposed_height(vertices: np.ndarray, crest: np.ndarray, apex: np.ndarray) -> float:
    """Cuánto diente hay por encima de la cresta, a lo largo de su eje (mm)."""
    axis = (apex - crest) / np.linalg.norm(apex - crest)
    return float(-((vertices - crest) @ axis).min())


def nerve(fdi: int, distance: float, margin: float, confidence: str, apex: np.ndarray) -> dict | None:
    if distance - margin >= NERVE_MM:
        return None
    return {"fdi": fdi, "kind": "nerve_proximity", "value_mm": round(distance, 2), "margin_mm": margin,
            "confidence": confidence, "location": sphere(apex, 2.0)}


def bone(fdi: int, exposed: float, margin: float, confidence: str, crest: np.ndarray) -> dict | None:
    position = fdi % 10
    # El alto de corona es un promedio: la confianza nunca pasa de media
    capped = "medium" if confidence == "high" else confidence
    if position in IMPACTED_TEETH and exposed < IMPACTED_EXPOSED_MM:
        return {"fdi": fdi, "kind": "impacted_tooth", "value_mm": round(max(exposed, 0), 2), "margin_mm": margin,
                "confidence": capped, "location": sphere(crest, 4.0)}
    lost = exposed - CROWN_MM[fdi // 10 <= 2][position - 1] - CREST_TO_CEJ_MM
    if lost - margin < BONE_LOSS_MM:
        return None
    return {"fdi": fdi, "kind": "bone_loss", "value_mm": round(lost, 2), "margin_mm": margin,
            "confidence": capped, "location": sphere(crest, 3.0)}


def run(job: dict) -> tuple[dict, str]:
    study_id: UUID = job["study_id"]
    study = repo.get_study(study_id)
    teeth, _ = repo.latest_segmentation(study_id)
    measures = repo.latest_measurements(study_id)
    if not measures:
        raise RuntimeError("Primero hay que calcular las raíces y medidas")
    meshes = {t["fdi"]: t for t in teeth if t["part"] == "whole" and t["status"] != "rejected"}
    canal = {m["fdi"]: m for m in measures if m["kind"] == "canal"}
    items = []
    for m in measures:
        fdi = m["fdi"]
        if m["kind"] != "root_length" or fdi not in meshes:
            continue
        crest, apex = (np.array(m["details"][k], float) for k in ("crestLps", "apexLps"))
        vertices = trimesh.load(storage.resolve(meshes[fdi]["mesh_path"])).vertices
        items.append(bone(fdi, exposed_height(vertices, crest, apex), m["margin_mm"], m["confidence"], crest))
        if fdi in canal:
            c = canal[fdi]
            items.append(nerve(fdi, c["value_mm"], c["margin_mm"], c["confidence"], apex))
    found = [x for x in items if x]
    added, skipped = repo.replace_suggestions(study["patient_id"], study_id, job["id"], ENGINE, found)
    return {"suggested": added, "alreadyReviewed": skipped}, ENGINE
