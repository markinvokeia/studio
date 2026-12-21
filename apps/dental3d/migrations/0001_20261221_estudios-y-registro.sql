-- dental3d 0001: estudios (CBCT y STL), registro entre estudios, cola de trabajos y geometría por diente.
-- Regla del módulo: solo objetos nuevos con prefijo dental3d_ y sin claves foráneas a tablas existentes.

CREATE TABLE IF NOT EXISTS dental3d_study (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id     uuid NOT NULL,
    kind           text NOT NULL CHECK (kind IN ('cbct', 'stl')),
    arch           text CHECK (arch IN ('upper', 'lower', 'both')),
    label          text NOT NULL CHECK (length(btrim(label)) > 0),
    original_name  text,
    file_count     integer NOT NULL DEFAULT 1,
    size_bytes     bigint NOT NULL DEFAULT 0,
    sha256         text,
    meta           jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_by     uuid,
    created_at     timestamptz NOT NULL DEFAULT now(),
    deleted_at     timestamptz,
    deleted_by     uuid
);
CREATE INDEX IF NOT EXISTS dental3d_study_patient_idx ON dental3d_study (patient_id) WHERE deleted_at IS NULL;
COMMENT ON TABLE dental3d_study IS 'dental3d: un estudio del paciente (serie CBCT anonimizada o un STL). El archivo original es inmutable y vive en STORAGE_DIR.';

-- Solo crece: cada cambio de la matriz es una fila nueva. La vigente es la última por (study_id, reference_study_id).
CREATE TABLE IF NOT EXISTS dental3d_registration (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    study_id            uuid NOT NULL REFERENCES dental3d_study (id),
    reference_study_id  uuid NOT NULL REFERENCES dental3d_study (id),
    matrix              double precision[] NOT NULL CHECK (array_length(matrix, 1) = 16),
    method              text NOT NULL CHECK (method IN ('manual', 'auto', 'identity')),
    landmarks           jsonb,
    residual_mm         double precision,
    per_tooth           jsonb,
    status              text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'confirmed', 'rejected')),
    engine              text,
    created_by          uuid,
    created_at          timestamptz NOT NULL DEFAULT now(),
    CHECK (study_id <> reference_study_id)
);
CREATE INDEX IF NOT EXISTS dental3d_registration_pair_idx ON dental3d_registration (study_id, reference_study_id, created_at DESC);
COMMENT ON COLUMN dental3d_registration.matrix IS 'Matriz 4x4 por filas: coordenadas del estudio (escáner) -> espacio del paciente del estudio de referencia (LPS, mm).';

CREATE TABLE IF NOT EXISTS dental3d_job (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    study_id      uuid NOT NULL REFERENCES dental3d_study (id),
    operation     text NOT NULL,
    params        jsonb NOT NULL DEFAULT '{}'::jsonb,
    status        text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'done', 'failed')),
    result        jsonb,
    error         text,
    engine        text,
    attempts      integer NOT NULL DEFAULT 0,
    peak_rss_mb   double precision,
    created_by    uuid,
    queued_at     timestamptz NOT NULL DEFAULT now(),
    started_at    timestamptz,
    finished_at   timestamptz
);
CREATE INDEX IF NOT EXISTS dental3d_job_queue_idx ON dental3d_job (queued_at) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS dental3d_job_study_idx ON dental3d_job (study_id, queued_at DESC);

-- El eje del modelo: un registro por diente del paciente (FDI de dos dígitos).
CREATE TABLE IF NOT EXISTS dental3d_patient_tooth (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id  uuid NOT NULL,
    fdi         smallint NOT NULL CHECK ((fdi / 10) BETWEEN 1 AND 4 AND (fdi % 10) BETWEEN 1 AND 8),
    status      text NOT NULL DEFAULT 'present' CHECK (status IN ('present', 'absent', 'implant', 'unknown')),
    created_at  timestamptz NOT NULL DEFAULT now(),
    updated_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (patient_id, fdi)
);

CREATE TABLE IF NOT EXISTS dental3d_tooth_geometry (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_tooth_id  uuid NOT NULL REFERENCES dental3d_patient_tooth (id),
    study_id          uuid NOT NULL REFERENCES dental3d_study (id),
    job_id            uuid REFERENCES dental3d_job (id),
    part              text NOT NULL CHECK (part IN ('whole', 'crown', 'root')),
    source            text NOT NULL CHECK (source IN ('ai', 'manual', 'estimate')),
    engine            text,
    mesh_path         text NOT NULL,
    voxel_count       integer,
    volume_mm3        double precision,
    confidence        double precision CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
    details           jsonb NOT NULL DEFAULT '{}'::jsonb,
    status            text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'confirmed', 'rejected')),
    reviewed_by       uuid,
    reviewed_at       timestamptz,
    created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dental3d_tooth_geometry_study_idx ON dental3d_tooth_geometry (study_id);
COMMENT ON COLUMN dental3d_tooth_geometry.details IS 'Para la IA: numeración FDI estimada, fracción de vóxeles dudosos, artefacto metálico.';

CREATE TABLE IF NOT EXISTS dental3d_structure_geometry (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    study_id     uuid NOT NULL REFERENCES dental3d_study (id),
    job_id       uuid REFERENCES dental3d_job (id),
    structure    text NOT NULL,
    engine       text,
    mesh_path    text NOT NULL,
    voxel_count  integer,
    confidence   double precision,
    created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dental3d_structure_geometry_study_idx ON dental3d_structure_geometry (study_id);
