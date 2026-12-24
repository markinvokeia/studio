"""API del visor dental 3D: /dental3d/v1."""

import shutil
import tempfile
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Any, Literal
from uuid import UUID, uuid4

import numpy as np
from fastapi import APIRouter, FastAPI, File, Form, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from dental3d import __version__, repo, storage
from dental3d.auth import CurrentUser
from dental3d.db import close_pool, migrate
from dental3d.dicom_ingest import DicomError, build_volume, read_series, save_series
from dental3d.errors import AppError, NotFound, app_error_handler
from dental3d.geometry import is_rigid, kabsch
from dental3d.processing import OPERATIONS
from dental3d.processing.registration import read_stl_labels
from dental3d.settings import get_settings
from dental3d.stl_ingest import StlError, guess_arch, inspect


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    migrate()
    yield
    close_pool()


app = FastAPI(title="InvokeIA dental3d", version=__version__, lifespan=lifespan,
              docs_url="/dental3d/docs", openapi_url="/dental3d/openapi.json")
app.add_exception_handler(AppError, app_error_handler)
app.add_middleware(CORSMiddleware, allow_origins=get_settings().cors_origins, allow_credentials=False,
                   allow_methods=["*"], allow_headers=["Authorization", "Content-Type"])
api = APIRouter(prefix="/dental3d/v1")


def camel(row: dict[str, Any]) -> dict[str, Any]:
    out = {}
    for k, v in row.items():
        head, *rest = k.split("_")
        out[head + "".join(p.title() for p in rest)] = v
    return out


def study_out(row: dict) -> dict:
    s = camel(row)
    s.pop("sha256", None)
    return s


def own_study(patient_id: UUID | None, study_id: UUID) -> dict:
    s = repo.get_study(study_id)
    if patient_id is not None and s["patient_id"] != patient_id:
        raise NotFound()
    return s


@app.get("/dental3d/health")
def health() -> dict:
    return {"status": "ok", "version": __version__}


# ---------------------------------------------------------------- estudios

@api.get("/patients/{patient_id}/studies")
def list_studies(patient_id: UUID, _: CurrentUser) -> dict:
    return {"studies": [study_out(s) for s in repo.list_studies(patient_id)]}


@api.post("/patients/{patient_id}/studies", status_code=201)
async def upload_studies(
    patient_id: UUID,
    user: CurrentUser,
    files: Annotated[list[UploadFile], File(description="STL, archivos DICOM o un .zip con la serie")],
    label: Annotated[str | None, Form()] = None,
) -> dict:
    settings = get_settings()
    limit = settings.max_upload_mb * 1024 * 1024
    tmp = Path(tempfile.mkdtemp(prefix="dental3d-"))
    created: list[dict] = []
    warnings: list[str] = []
    try:
        stls: list[tuple[str, Path]] = []
        others: list[tuple[str, Path]] = []
        total = 0
        for i, f in enumerate(files):
            name = Path(f.filename or f"archivo-{i}").name
            dest = tmp / f"{i:05d}"
            with dest.open("wb") as out:
                while chunk := await f.read(1024 * 1024):
                    total += len(chunk)
                    if total > limit:
                        raise AppError(f"La subida supera {settings.max_upload_mb} MB", "upload.too_large", 413)
                    out.write(chunk)
            (stls if name.lower().endswith(".stl") else others).append((name, dest))

        for name, path in stls:
            data = path.read_bytes()
            try:
                meta = inspect(data, name)
            except StlError as exc:
                warnings.append(str(exc))
                continue
            sid = uuid4()
            stored = storage.study_dir(sid) / "original.stl"
            stored.write_bytes(data)
            arch = guess_arch(name)
            created.append(repo.insert_study(sid, patient_id, "stl", arch, (label or Path(name).stem)[:120], name,
                                             1, len(data), meta.pop("sha256"), {"stl": meta}, user.id))

        if others:
            series, skipped = read_series(others)
            if skipped:
                warnings.append(f"{len(skipped)} archivo(s) sin imagen DICOM se ignoraron")
            if not series and not stls:
                raise AppError("No se encontró ninguna serie DICOM ni STL en lo subido", "upload.empty", 422)
            for s in series:
                sid = uuid4()
                try:
                    vol = build_volume(s)
                    meta = save_series(vol, storage.study_dir(sid), f"DENTAL3D^{str(sid)[:8]}")
                except DicomError as exc:
                    storage.remove_study_dir(sid)
                    warnings.append(f"Serie con {len(s.instances)} corte(s): {exc}")
                    continue
                desc = meta["dicom"]["seriesDescription"] or "CBCT"
                created.append(repo.insert_study(
                    sid, patient_id, "cbct", None, (label or desc)[:120], others[0][0] if len(others) == 1 else None,
                    meta["files"], sum(p.stat().st_size for _, p in others), meta.pop("sha256"), meta, user.id))
        if not created:
            raise AppError("Nada de lo subido se pudo leer: " + "; ".join(warnings), "upload.invalid", 422)
        return {"studies": [study_out(s) for s in created], "warnings": warnings}
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


class StudyPatch(BaseModel):
    label: str | None = Field(default=None, min_length=1, max_length=120)
    arch: Literal["upper", "lower", "both", "none"] | None = None


@api.get("/patients/{patient_id}/studies/{study_id}")
def get_study(patient_id: UUID, study_id: UUID, _: CurrentUser) -> dict:
    return study_out(own_study(patient_id, study_id))


@api.patch("/patients/{patient_id}/studies/{study_id}")
def patch_study(patient_id: UUID, study_id: UUID, body: StudyPatch, _: CurrentUser) -> dict:
    own_study(patient_id, study_id)
    arch = None if body.arch in (None, "none") else body.arch
    return study_out(repo.update_study(study_id, body.label, arch, body.arch == "none"))


@api.delete("/patients/{patient_id}/studies/{study_id}", status_code=204)
def delete_study(patient_id: UUID, study_id: UUID, user: CurrentUser) -> Response:
    own_study(patient_id, study_id)
    repo.delete_study(study_id, user.id)
    return Response(status_code=204)


@api.get("/patients/{patient_id}/studies/{study_id}/volume")
def get_volume(patient_id: UUID, study_id: UUID, _: CurrentUser) -> Response:
    s = own_study(patient_id, study_id)
    if s["kind"] != "cbct":
        raise AppError("El estudio no es un volumen", "study.not_volume", 409)
    path = storage.study_dir(study_id) / "volume.i16.gz"
    return FileResponse(path, media_type="application/octet-stream",
                        headers={"Content-Encoding": "gzip", "Cache-Control": "private, max-age=86400"})


@api.get("/patients/{patient_id}/studies/{study_id}/stl")
def get_stl(patient_id: UUID, study_id: UUID, _: CurrentUser) -> Response:
    s = own_study(patient_id, study_id)
    if s["kind"] != "stl":
        raise AppError("El estudio no es un STL", "study.not_stl", 409)
    return FileResponse(storage.study_dir(study_id) / "original.stl", media_type="model/stl",
                        headers={"Cache-Control": "private, max-age=86400"})


# ---------------------------------------------------------------- registro

class Landmark(BaseModel):
    moving: list[float] = Field(min_length=3, max_length=3)
    fixed: list[float] = Field(min_length=3, max_length=3)


class RegistrationIn(BaseModel):
    reference_study_id: UUID = Field(alias="referenceStudyId")
    method: Literal["manual", "identity"] = "manual"
    matrix: list[float] | None = Field(default=None, min_length=16, max_length=16)
    landmarks: list[Landmark] | None = None
    status: Literal["proposed", "confirmed"] = "confirmed"


@api.get("/patients/{patient_id}/studies/{study_id}/registrations")
def list_registrations(patient_id: UUID, study_id: UUID, _: CurrentUser) -> dict:
    own_study(patient_id, study_id)
    return {"registrations": [camel(r) for r in repo.list_registrations(study_id)]}


@api.post("/patients/{patient_id}/studies/{study_id}/registrations", status_code=201)
def save_registration(patient_id: UUID, study_id: UUID, body: RegistrationIn, user: CurrentUser) -> dict:
    own_study(patient_id, study_id)
    own_study(patient_id, body.reference_study_id)
    if body.reference_study_id == study_id:
        raise AppError("Un estudio no se registra contra sí mismo", "registration.same_study", 422)
    residual = None
    landmarks = None
    if body.method == "identity":
        matrix = np.eye(4)
    elif body.landmarks and len(body.landmarks) >= 3:
        # La matriz la calcula el servidor a partir de los puntos: es la fuente de verdad.
        try:
            fit = kabsch(np.array([lm.moving for lm in body.landmarks]), np.array([lm.fixed for lm in body.landmarks]))
        except ValueError as exc:
            raise AppError(str(exc), "registration.degenerate", 422) from exc
        matrix, residual = fit.matrix, fit.rms
        landmarks = [{"moving": lm.moving, "fixed": lm.fixed, "residualMm": float(r)}
                     for lm, r in zip(body.landmarks, fit.residuals, strict=True)]
    elif body.matrix is not None:
        matrix = np.array(body.matrix, float).reshape(4, 4)
    else:
        raise AppError("Hacen falta 3 o más pares de puntos o una matriz", "registration.missing", 422)
    if not is_rigid(matrix):
        raise AppError("La matriz no es una transformación rígida", "registration.not_rigid", 422)
    row = repo.insert_registration(study_id, body.reference_study_id, matrix.ravel().tolist(), body.method,
                                   landmarks, residual, None, body.status, "dental3d.kabsch", user.id)
    return camel(row)


class RegistrationReview(BaseModel):
    status: Literal["confirmed", "rejected"]


@api.post("/patients/{patient_id}/studies/{study_id}/registrations/{registration_id}/review", status_code=201)
def review_registration(patient_id: UUID, study_id: UUID, registration_id: UUID, body: RegistrationReview,
                        user: CurrentUser) -> dict:
    """Confirmar o rechazar agrega una fila nueva con la misma matriz: el historial solo crece."""
    own_study(patient_id, study_id)
    reg = next((r for r in repo.list_registrations(study_id) if r["id"] == registration_id), None)
    if reg is None:
        raise NotFound()
    row = repo.insert_registration(study_id, reg["reference_study_id"], list(reg["matrix"]), reg["method"],
                                   reg["landmarks"], reg["residual_mm"], reg["per_tooth"], body.status,
                                   reg["engine"], user.id)
    return camel(row)


# ---------------------------------------------------------------- trabajos y segmentación

class JobIn(BaseModel):
    operation: str
    params: dict[str, Any] = {}


@api.post("/patients/{patient_id}/studies/{study_id}/jobs", status_code=202)
def create_job(patient_id: UUID, study_id: UUID, body: JobIn, user: CurrentUser) -> dict:
    s = own_study(patient_id, study_id)
    op = OPERATIONS.get(body.operation)
    if op is None:
        raise AppError(f"Operación desconocida: {body.operation}", "job.unknown_operation", 422)
    if s["kind"] not in op.kinds:
        raise AppError(f"{body.operation} no se aplica a un estudio {s['kind']}", "job.wrong_kind", 409)
    for ref in op.study_params:
        value = body.params.get(ref)
        for item in value if isinstance(value, list) else [] if value is None else [value]:
            try:
                other = UUID(str(item))
            except ValueError as exc:
                raise AppError(f"{ref}: id inválido", "job.invalid_param", 422) from exc
            own_study(patient_id, other)
    return camel(repo.enqueue(study_id, body.operation, body.params, user.id))


@api.get("/patients/{patient_id}/studies/{study_id}/jobs")
def list_jobs(patient_id: UUID, study_id: UUID, _: CurrentUser) -> dict:
    own_study(patient_id, study_id)
    return {"jobs": [camel(j) for j in repo.list_jobs(study_id)]}


@api.get("/patients/{patient_id}/jobs/{job_id}")
def get_job(patient_id: UUID, job_id: UUID, _: CurrentUser) -> dict:
    job = repo.get_job(job_id)
    own_study(patient_id, job["study_id"])
    return camel(job)


@api.get("/patients/{patient_id}/studies/{study_id}/segmentation")
def get_segmentation(patient_id: UUID, study_id: UUID, _: CurrentUser) -> dict:
    own_study(patient_id, study_id)
    teeth, structures = repo.latest_segmentation(study_id)
    return {"teeth": [camel(t) for t in teeth], "structures": [camel(s) for s in structures],
            "roots": [camel(r) for r in repo.latest_roots(study_id)]}


@api.get("/patients/{patient_id}/studies/{study_id}/labels")
def get_stl_labels(patient_id: UUID, study_id: UUID, _: CurrentUser) -> Response:
    """FDI por triángulo del STL (uint8, orden del archivo original; 0 = encía). 404 si todavía no hay."""
    s = own_study(patient_id, study_id)
    if s["kind"] != "stl":
        raise AppError("El estudio no es un STL", "study.not_stl", 409)
    path = repo.latest_stl_labels(study_id)
    if path is not None:
        return FileResponse(storage.resolve(path), media_type="application/octet-stream",
                            headers={"Cache-Control": "no-store"})
    # Algunos exportadores ya numeran cada triángulo en el propio archivo: esa numeración vale mientras no haya otra
    own = None
    if (s["meta"].get("stl") or {}).get("labeledFdi"):
        own = read_stl_labels((storage.study_dir(study_id) / "original.stl").read_bytes())
    if own is None:
        raise NotFound("El STL todavía no está numerado", "labels.missing")
    return Response(np.where(own <= 48, own, 0).astype(np.uint8).tobytes(), media_type="application/octet-stream",
                    headers={"Cache-Control": "no-store"})


@api.get("/patients/{patient_id}/studies/{study_id}/measurements")
def get_measurements(patient_id: UUID, study_id: UUID, _: CurrentUser) -> dict:
    own_study(patient_id, study_id)
    return {"measurements": [camel(m) for m in repo.latest_measurements(study_id)]}


@api.get("/patients/{patient_id}/geometries/{geometry_id}/mesh")
def get_mesh(patient_id: UUID, geometry_id: UUID, _: CurrentUser) -> Response:
    path, study_id = repo.geometry_path(geometry_id)
    own_study(patient_id, study_id)
    return FileResponse(storage.resolve(path), media_type="model/stl",
                        headers={"Cache-Control": "private, max-age=86400"})


class ReviewIn(BaseModel):
    status: Literal["confirmed", "rejected", "proposed"]


@api.post("/patients/{patient_id}/geometries/{geometry_id}/review")
def review_geometry(patient_id: UUID, geometry_id: UUID, body: ReviewIn, user: CurrentUser) -> dict:
    _, study_id = repo.geometry_path(geometry_id)
    own_study(patient_id, study_id)
    repo.set_geometry_status(geometry_id, body.status, user.id)
    return {"id": str(geometry_id), "status": body.status}


# ---------------------------------------------------------------- hallazgos

FindingKind = Literal["caries", "deep_caries", "periapical_lesion", "impacted_tooth", "bone_loss", "nerve_proximity",
                      "other"]
Mm = Annotated[float, Field(allow_inf_nan=False, ge=-2000, le=2000)]


def valid_fdi(value: int) -> int:
    if not (1 <= value // 10 <= 4 and 1 <= value % 10 <= 8):
        raise ValueError("No es un número FDI de la dentición permanente")
    return value


Fdi = Annotated[int, AfterValidator(valid_fdi)]
Note = Annotated[str, Field(max_length=1000)]


class FindingLocation(BaseModel):
    """Esfera en las coordenadas propias del estudio en el que se marcó."""

    model_config = ConfigDict(populate_by_name=True)
    center: tuple[Mm, Mm, Mm]
    radius_mm: float = Field(alias="radiusMm", ge=0.5, le=15)


class FindingIn(BaseModel):
    fdi: Fdi
    kind: FindingKind
    location: FindingLocation
    note: Note | None = None
    status: Literal["pending", "confirmed"] = "pending"


class FindingPatch(BaseModel):
    fdi: Fdi | None = None
    kind: FindingKind | None = None
    location: FindingLocation | None = None
    note: Note | None = None


class FindingReview(BaseModel):
    status: Literal["pending", "confirmed", "rejected"]


def own_finding(patient_id: UUID, finding_id: UUID) -> dict:
    f = repo.get_finding(finding_id)
    if f["patient_id"] != patient_id:
        raise NotFound()
    return f


def need_note(kind: str, note: str | None) -> None:
    if kind == "other" and not note:
        raise AppError("Un hallazgo de tipo «otro» necesita una nota que lo describa", "finding.note_required", 422)


@api.get("/patients/{patient_id}/findings")
def list_findings(patient_id: UUID, _: CurrentUser) -> dict:
    return {"findings": [camel(f) for f in repo.list_findings(patient_id)]}


@api.post("/patients/{patient_id}/studies/{study_id}/findings", status_code=201)
def create_finding(patient_id: UUID, study_id: UUID, body: FindingIn, user: CurrentUser) -> dict:
    own_study(patient_id, study_id)
    note = (body.note or "").strip() or None
    need_note(body.kind, note)
    tooth = repo.upsert_tooth(patient_id, body.fdi)
    return camel(repo.insert_finding(tooth, study_id, body.kind, body.location.model_dump(by_alias=True), body.status,
                                     note, user.id))


@api.patch("/patients/{patient_id}/findings/{finding_id}")
def patch_finding(patient_id: UUID, finding_id: UUID, body: FindingPatch, user: CurrentUser) -> dict:
    current = own_finding(patient_id, finding_id)
    changes = {k: v for k, v in body.model_dump(by_alias=True, exclude_unset=True).items()
               if v is not None or k == "note"}
    if "note" in changes:
        changes["note"] = (changes["note"] or "").strip() or None
    changes = {k: v for k, v in changes.items() if v != current[k]}
    need_note(changes.get("kind", current["kind"]), changes.get("note", current["note"]))
    tooth = repo.upsert_tooth(patient_id, changes["fdi"]) if "fdi" in changes else None
    return camel(repo.update_finding(finding_id, tooth, changes, user.id))


@api.post("/patients/{patient_id}/findings/{finding_id}/review")
def review_finding(patient_id: UUID, finding_id: UUID, body: FindingReview, user: CurrentUser) -> dict:
    own_finding(patient_id, finding_id)
    return camel(repo.review_finding(finding_id, body.status, user.id))


@api.delete("/patients/{patient_id}/findings/{finding_id}", status_code=204)
def delete_finding(patient_id: UUID, finding_id: UUID, user: CurrentUser) -> Response:
    """Solo se borra lo marcado a mano; una sugerencia se rechaza, y así queda registrada la decisión."""
    if own_finding(patient_id, finding_id)["origin"] != "manual":
        raise AppError("Una sugerencia no se borra: se rechaza", "finding.not_manual", 409)
    repo.delete_finding(finding_id, user.id)
    return Response(status_code=204)


app.include_router(api)
