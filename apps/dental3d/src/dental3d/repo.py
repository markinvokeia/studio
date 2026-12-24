"""Consultas SQL del módulo. Solo toca tablas dental3d_*."""

import json
from typing import Any
from uuid import UUID

from psycopg.types.json import Jsonb

from dental3d.db import connection
from dental3d.errors import NotFound

STUDY_COLS = (
    "id, patient_id, kind, arch, label, original_name, file_count, size_bytes, sha256, meta, created_by, created_at"
)


def _row(r: dict[str, Any] | None) -> dict[str, Any]:
    if r is None:
        raise NotFound()
    return r


def insert_study(
    study_id: UUID,
    patient_id: UUID,
    kind: str,
    arch: str | None,
    label: str,
    original_name: str | None,
    file_count: int,
    size_bytes: int,
    sha256: str | None,
    meta: dict,
    user_id: str,
) -> dict:
    with connection() as c:
        return _row(
            c.execute(
                f"INSERT INTO dental3d_study (id, patient_id, kind, arch, label, original_name, file_count,"
                f" size_bytes, sha256, meta, created_by) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)"
                f" RETURNING {STUDY_COLS}",
                (
                    study_id,
                    patient_id,
                    kind,
                    arch,
                    label,
                    original_name,
                    file_count,
                    size_bytes,
                    sha256,
                    Jsonb(meta),
                    user_id,
                ),
            ).fetchone()
        )


def list_studies(patient_id: UUID) -> list[dict]:
    with connection() as c:
        return c.execute(
            f"SELECT {STUDY_COLS} FROM dental3d_study WHERE patient_id = %s AND deleted_at IS NULL"
            " ORDER BY created_at DESC",
            (patient_id,),
        ).fetchall()


def get_study(study_id: UUID) -> dict:
    with connection() as c:
        return _row(
            c.execute(
                f"SELECT {STUDY_COLS} FROM dental3d_study WHERE id = %s AND deleted_at IS NULL", (study_id,)
            ).fetchone()
        )


def update_study(study_id: UUID, label: str | None, arch: str | None, clear_arch: bool) -> dict:
    with connection() as c:
        return _row(
            c.execute(
                f"UPDATE dental3d_study SET label = COALESCE(%s, label),"
                f" arch = CASE WHEN %s THEN NULL ELSE COALESCE(%s, arch) END"
                f" WHERE id = %s AND deleted_at IS NULL RETURNING {STUDY_COLS}",
                (label, clear_arch, arch, study_id),
            ).fetchone()
        )


def delete_study(study_id: UUID, user_id: str) -> None:
    with connection() as c:
        if (
            c.execute(
                "UPDATE dental3d_study SET deleted_at = now(), deleted_by = %s WHERE id = %s AND deleted_at IS NULL",
                (user_id, study_id),
            ).rowcount
            == 0
        ):
            raise NotFound()


REG_COLS = (
    "id, study_id, reference_study_id, matrix, method, landmarks, residual_mm, per_tooth, status,"
    " engine, created_by, created_at"
)


def insert_registration(
    study_id: UUID,
    reference_id: UUID,
    matrix: list[float],
    method: str,
    landmarks: Any,
    residual: float | None,
    per_tooth: Any,
    status: str,
    engine: str | None,
    user_id: str | None,
) -> dict:
    with connection() as c:
        return _row(
            c.execute(
                f"INSERT INTO dental3d_registration (study_id, reference_study_id, matrix, method, landmarks,"
                f" residual_mm, per_tooth, status, engine, created_by) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)"
                f" RETURNING {REG_COLS}",
                (
                    study_id,
                    reference_id,
                    matrix,
                    method,
                    None if landmarks is None else Jsonb(landmarks),
                    residual,
                    None if per_tooth is None else Jsonb(per_tooth),
                    status,
                    engine,
                    user_id,
                ),
            ).fetchone()
        )


def list_registrations(study_id: UUID) -> list[dict]:
    with connection() as c:
        return c.execute(
            f"SELECT {REG_COLS} FROM dental3d_registration WHERE study_id = %s ORDER BY created_at DESC", (study_id,)
        ).fetchall()


def latest_registration(study_id: UUID, reference_id: UUID) -> dict | None:
    with connection() as c:
        return c.execute(
            f"SELECT {REG_COLS} FROM dental3d_registration WHERE study_id = %s"
            " AND reference_study_id = %s AND status <> 'rejected'"
            " ORDER BY created_at DESC LIMIT 1",
            (study_id, reference_id),
        ).fetchone()


JOB_COLS = (
    "id, study_id, operation, params, status, result, error, engine, attempts, peak_rss_mb,"
    " created_by, queued_at, started_at, finished_at"
)


def enqueue(study_id: UUID, operation: str, params: dict, user_id: str | None) -> dict:
    with connection() as c:
        return _row(
            c.execute(
                f"INSERT INTO dental3d_job (study_id, operation, params, created_by) VALUES (%s,%s,%s,%s)"
                f" RETURNING {JOB_COLS}",
                (study_id, operation, Jsonb(params), user_id),
            ).fetchone()
        )


def get_job(job_id: UUID) -> dict:
    with connection() as c:
        return _row(c.execute(f"SELECT {JOB_COLS} FROM dental3d_job WHERE id = %s", (job_id,)).fetchone())


def list_jobs(study_id: UUID) -> list[dict]:
    with connection() as c:
        return c.execute(
            f"SELECT {JOB_COLS} FROM dental3d_job WHERE study_id = %s ORDER BY queued_at DESC LIMIT 50", (study_id,)
        ).fetchall()


def claim_job() -> dict | None:
    with connection() as c:
        return c.execute(
            f"UPDATE dental3d_job SET status = 'running', started_at = now(), attempts = attempts + 1"
            f" WHERE id = (SELECT id FROM dental3d_job WHERE status = 'queued' ORDER BY queued_at"
            f" FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING {JOB_COLS}"
        ).fetchone()


def finish_job(
    job_id: UUID, status: str, result: dict | None, error: str | None, engine: str | None, peak_rss_mb: float | None
) -> None:
    with connection() as c:
        c.execute(
            "UPDATE dental3d_job SET status = %s, result = %s, error = %s, engine = %s,"
            " peak_rss_mb = %s, finished_at = now() WHERE id = %s",
            (status, None if result is None else Jsonb(result), error, engine, peak_rss_mb, job_id),
        )


def upsert_tooth(patient_id: UUID, fdi: int) -> UUID:
    with connection() as c:
        r = c.execute(
            "INSERT INTO dental3d_patient_tooth (patient_id, fdi) VALUES (%s,%s)"
            " ON CONFLICT (patient_id, fdi) DO UPDATE SET updated_at = now() RETURNING id",
            (patient_id, fdi),
        ).fetchone()
        return _row(r)["id"]


GEO_COLS = (
    "g.id, t.fdi, g.study_id, g.job_id, g.part, g.source, g.engine, g.mesh_path, g.voxel_count,"
    " g.volume_mm3, g.confidence, g.details, g.status, g.created_at"
)


def insert_tooth_geometry(
    patient_tooth_id: UUID,
    study_id: UUID,
    job_id: UUID | None,
    part: str,
    source: str,
    engine: str,
    mesh_path: str,
    voxel_count: int | None,
    volume_mm3: float | None,
    confidence: float | None,
    details: dict,
) -> UUID:
    with connection() as c:
        return _row(
            c.execute(
                "INSERT INTO dental3d_tooth_geometry (patient_tooth_id, study_id, job_id, part, source, engine,"
                " mesh_path, voxel_count, volume_mm3, confidence, details) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)"
                " RETURNING id",
                (
                    patient_tooth_id,
                    study_id,
                    job_id,
                    part,
                    source,
                    engine,
                    mesh_path,
                    voxel_count,
                    volume_mm3,
                    confidence,
                    Jsonb(details),
                ),
            ).fetchone()
        )["id"]


def insert_structure(
    study_id: UUID,
    job_id: UUID | None,
    structure: str,
    engine: str,
    mesh_path: str,
    voxel_count: int | None,
    confidence: float | None,
) -> UUID:
    with connection() as c:
        return _row(
            c.execute(
                "INSERT INTO dental3d_structure_geometry (study_id, job_id, structure, engine, mesh_path,"
                " voxel_count, confidence) VALUES (%s,%s,%s,%s,%s,%s,%s) RETURNING id",
                (study_id, job_id, structure, engine, mesh_path, voxel_count, confidence),
            ).fetchone()
        )["id"]


def latest_segmentation(study_id: UUID) -> tuple[list[dict], list[dict]]:
    """Geometrías del último trabajo de segmentación terminado del estudio."""
    with connection() as c:
        job = c.execute(
            "SELECT id FROM dental3d_job WHERE study_id = %s AND operation = 'segment_cbct'"
            " AND status = 'done' ORDER BY finished_at DESC LIMIT 1",
            (study_id,),
        ).fetchone()
        if job is None:
            return [], []
        teeth = c.execute(
            f"SELECT {GEO_COLS} FROM dental3d_tooth_geometry g JOIN dental3d_patient_tooth t"
            " ON t.id = g.patient_tooth_id WHERE g.job_id = %s ORDER BY t.fdi, g.part",
            (job["id"],),
        ).fetchall()
        structures = c.execute(
            "SELECT id, structure, engine, mesh_path, voxel_count, confidence, created_at"
            " FROM dental3d_structure_geometry WHERE job_id = %s ORDER BY structure",
            (job["id"],),
        ).fetchall()
        return teeth, structures


def latest_roots(study_id: UUID) -> list[dict]:
    """Mallas de raíz (estimadas) del último cálculo de raíces terminado del estudio."""
    with connection() as c:
        job = c.execute("SELECT id FROM dental3d_job WHERE study_id = %s AND operation = 'measure_roots'"
                        " AND status = 'done' ORDER BY finished_at DESC LIMIT 1", (study_id,)).fetchone()
        if job is None:
            return []
        return c.execute(f"SELECT {GEO_COLS} FROM dental3d_tooth_geometry g JOIN dental3d_patient_tooth t"
                         " ON t.id = g.patient_tooth_id WHERE g.job_id = %s AND g.part = 'root' ORDER BY t.fdi",
                         (job["id"],)).fetchall()


def latest_stl_labels(study_id: UUID) -> str | None:
    """Etiquetas FDI por triángulo del último trabajo que las generó (registro automático o label_stl)."""
    with connection() as c:
        r = c.execute(
            "SELECT COALESCE(result->>'labelsPath', result->'labels'->>'labelsPath') AS path FROM dental3d_job"
            " WHERE study_id = %s AND status = 'done' AND operation IN ('label_stl', 'register_auto')"
            " AND COALESCE(result->>'labelsPath', result->'labels'->>'labelsPath') IS NOT NULL"
            " ORDER BY finished_at DESC LIMIT 1", (study_id,)).fetchone()
        return r["path"] if r else None


def geometry_path(geometry_id: UUID) -> tuple[str, UUID]:
    with connection() as c:
        r = c.execute(
            "SELECT mesh_path, study_id FROM dental3d_tooth_geometry WHERE id = %s UNION ALL"
            " SELECT mesh_path, study_id FROM dental3d_structure_geometry WHERE id = %s",
            (geometry_id, geometry_id),
        ).fetchone()
        r = _row(r)
        return r["mesh_path"], r["study_id"]


def set_geometry_status(geometry_id: UUID, status: str, user_id: str) -> None:
    with connection() as c:
        if (
            c.execute(
                "UPDATE dental3d_tooth_geometry SET status = %s, reviewed_by = %s, reviewed_at = now() WHERE id = %s",
                (status, user_id, geometry_id),
            ).rowcount
            == 0
        ):
            raise NotFound()


def insert_measurement(
    study_id: UUID,
    job_id: UUID | None,
    tooth_id: UUID,
    other_id: UUID | None,
    kind: str,
    level: str | None,
    value: float,
    margin: float,
    confidence: str,
    details: dict,
) -> None:
    with connection() as c:
        c.execute(
            "INSERT INTO dental3d_measurement (study_id, job_id, patient_tooth_id, other_tooth_id, kind, level,"
            " value_mm, margin_mm, confidence, details) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            (study_id, job_id, tooth_id, other_id, kind, level, value, margin, confidence, Jsonb(details)),
        )


def latest_measurements(study_id: UUID) -> list[dict]:
    with connection() as c:
        job = c.execute(
            "SELECT id FROM dental3d_job WHERE study_id = %s AND operation = 'measure_roots'"
            " AND status = 'done' ORDER BY finished_at DESC LIMIT 1",
            (study_id,),
        ).fetchone()
        if job is None:
            return []
        return c.execute(
            "SELECT m.id, t.fdi, o.fdi AS other_fdi, m.kind, m.level, m.value_mm, m.margin_mm, m.confidence,"
            " m.details, m.status FROM dental3d_measurement m"
            " JOIN dental3d_patient_tooth t ON t.id = m.patient_tooth_id"
            " LEFT JOIN dental3d_patient_tooth o ON o.id = m.other_tooth_id WHERE m.job_id = %s"
            " ORDER BY t.fdi, m.kind, m.level",
            (job["id"],),
        ).fetchall()


# ---------------------------------------------------------------- hallazgos

FINDING_COLS = (
    "f.id, t.patient_id, t.fdi, f.study_id, f.job_id, f.kind, f.origin, f.engine, f.score, f.confidence, f.value_mm,"
    " f.margin_mm, f.location, f.note, f.status, f.created_by, f.created_at, f.reviewed_by, f.reviewed_at"
)
FINDING_FROM = (
    " FROM dental3d_finding f JOIN dental3d_patient_tooth t ON t.id = f.patient_tooth_id"
    " JOIN dental3d_study s ON s.id = f.study_id"
    " WHERE f.deleted_at IS NULL AND s.deleted_at IS NULL"
)
REVIEW_ACTION = {"confirmed": "confirmed", "rejected": "rejected", "pending": "reopened"}


def _event(c: Any, finding_id: UUID, action: str, data: dict, user_id: str | None) -> None:
    c.execute(
        "INSERT INTO dental3d_finding_event (finding_id, action, data, created_by) VALUES (%s,%s,%s,%s)",
        (finding_id, action, Jsonb(data), user_id),
    )


def _finding(c: Any, finding_id: UUID) -> dict:
    return _row(c.execute(f"SELECT {FINDING_COLS}{FINDING_FROM} AND f.id = %s", (finding_id,)).fetchone())


def list_findings(patient_id: UUID) -> list[dict]:
    with connection() as c:
        return c.execute(
            f"SELECT {FINDING_COLS}{FINDING_FROM} AND t.patient_id = %s ORDER BY t.fdi, f.created_at", (patient_id,)
        ).fetchall()


def get_finding(finding_id: UUID) -> dict:
    with connection() as c:
        return _finding(c, finding_id)


def insert_finding(tooth_id: UUID, study_id: UUID, kind: str, location: dict, status: str, note: str | None,
                   user_id: str) -> dict:
    """Hallazgo marcado a mano. Si queda confirmado, quien lo marca es también quien lo revisa."""
    reviewed = status == "confirmed"
    with connection() as c:
        fid = _row(c.execute(
            "INSERT INTO dental3d_finding (patient_tooth_id, study_id, kind, origin, location, note, status,"
            " created_by, reviewed_by, reviewed_at)"
            " VALUES (%s,%s,%s,'manual',%s,%s,%s,%s,%s, CASE WHEN %s THEN now() END) RETURNING id",
            (tooth_id, study_id, kind, Jsonb(location), note, status, user_id, user_id if reviewed else None, reviewed),
        ).fetchone())["id"]
        _event(c, fid, "created", {"kind": kind, "status": status, "location": location, "note": note}, user_id)
        return _finding(c, fid)


def update_finding(finding_id: UUID, tooth_id: UUID | None, changes: dict, user_id: str) -> dict:
    """Corrige diente, tipo, lugar o nota. En `changes` solo viene lo que cambia; la auditoría guarda lo anterior."""
    with connection() as c:
        c.execute("SELECT id FROM dental3d_finding WHERE id = %s FOR UPDATE", (finding_id,))
        before = _finding(c, finding_id)
        sets, values = [], []
        for col in ("kind", "note", "location"):
            if col in changes:
                sets.append(f"{col} = %s")
                values.append(Jsonb(changes[col]) if col == "location" else changes[col])
        if tooth_id is not None:
            sets.append("patient_tooth_id = %s")
            values.append(tooth_id)
        if sets:
            c.execute(f"UPDATE dental3d_finding SET {', '.join(sets)} WHERE id = %s", (*values, finding_id))
            _event(c, finding_id, "edited", {"before": {k: before[k] for k in changes}, "after": changes}, user_id)
        return _finding(c, finding_id)


def review_finding(finding_id: UUID, status: str, user_id: str) -> dict:
    with connection() as c:
        c.execute("SELECT id FROM dental3d_finding WHERE id = %s FOR UPDATE", (finding_id,))
        before = _finding(c, finding_id)
        if before["status"] != status:
            c.execute(
                "UPDATE dental3d_finding SET status = %s, reviewed_by = %s, reviewed_at = now() WHERE id = %s",
                (status, user_id, finding_id),
            )
            _event(c, finding_id, REVIEW_ACTION[status], {"from": before["status"]}, user_id)
        return _finding(c, finding_id)


def delete_finding(finding_id: UUID, user_id: str) -> None:
    with connection() as c:
        if c.execute("UPDATE dental3d_finding SET deleted_at = now() WHERE id = %s AND deleted_at IS NULL",
                     (finding_id,)).rowcount == 0:
            raise NotFound()
        _event(c, finding_id, "deleted", {}, user_id)


def replace_suggestions(patient_id: UUID, study_id: UUID, job_id: UUID, engine: str,
                        items: list[dict]) -> tuple[int, int]:
    """Cambia las sugerencias sin revisar de este estudio por las nuevas. Lo ya revisado no se toca ni se vuelve a
    proponer: devuelve (nuevas, salteadas)."""
    added = skipped = 0
    with connection() as c:
        c.execute("SELECT id FROM dental3d_study WHERE id = %s FOR UPDATE", (study_id,))
        old = c.execute(
            "UPDATE dental3d_finding SET deleted_at = now() WHERE study_id = %s AND origin = 'measure'"
            " AND status = 'pending' AND reviewed_at IS NULL AND deleted_at IS NULL RETURNING id", (study_id,)
        ).fetchall()
        for r in old:
            _event(c, r["id"], "superseded", {"jobId": str(job_id)}, None)
        known = {(r["fdi"], r["kind"]) for r in c.execute(
            "SELECT t.fdi, f.kind FROM dental3d_finding f JOIN dental3d_patient_tooth t ON t.id = f.patient_tooth_id"
            " WHERE f.study_id = %s AND f.deleted_at IS NULL", (study_id,)).fetchall()}
        for x in items:
            if (x["fdi"], x["kind"]) in known:
                skipped += 1
                continue
            tooth = _row(c.execute(
                "INSERT INTO dental3d_patient_tooth (patient_id, fdi) VALUES (%s,%s)"
                " ON CONFLICT (patient_id, fdi) DO UPDATE SET updated_at = now() RETURNING id",
                (patient_id, x["fdi"])).fetchone())["id"]
            fid = _row(c.execute(
                "INSERT INTO dental3d_finding (patient_tooth_id, study_id, job_id, kind, origin, engine, confidence,"
                " value_mm, margin_mm, location) VALUES (%s,%s,%s,%s,'measure',%s,%s,%s,%s,%s) RETURNING id",
                (tooth, study_id, job_id, x["kind"], engine, x["confidence"], x["value_mm"], x["margin_mm"],
                 Jsonb(x["location"]))).fetchone())["id"]
            _event(c, fid, "created", {"kind": x["kind"], "engine": engine, "valueMm": x["value_mm"]}, None)
            added += 1
    return added, skipped


def dumps(value: Any) -> str:
    return json.dumps(value, default=str)
