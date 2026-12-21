-- dental3d 0002: medidas por diente (etapa 4). Siempre son estimaciones con su margen.

CREATE TABLE IF NOT EXISTS dental3d_measurement (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    study_id          uuid NOT NULL REFERENCES dental3d_study (id),
    job_id            uuid REFERENCES dental3d_job (id),
    patient_tooth_id  uuid NOT NULL REFERENCES dental3d_patient_tooth (id),
    other_tooth_id    uuid REFERENCES dental3d_patient_tooth (id),
    kind              text NOT NULL CHECK (kind IN ('root_length', 'root_root', 'collision', 'cortical_buccal',
                                                    'cortical_lingual', 'canal')),
    level             text,
    value_mm          double precision NOT NULL,
    margin_mm         double precision NOT NULL CHECK (margin_mm >= 0),
    confidence        text NOT NULL CHECK (confidence IN ('high', 'medium', 'low')),
    details           jsonb NOT NULL DEFAULT '{}'::jsonb,
    status            text NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'confirmed', 'rejected')),
    created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dental3d_measurement_study_idx ON dental3d_measurement (study_id, job_id);
COMMENT ON TABLE dental3d_measurement IS 'dental3d: medidas estimadas de raíz y hueso (valor ± margen). La IA propone y el especialista confirma.';
