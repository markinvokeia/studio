-- dental3d 0003: hallazgos sobre la imagen (etapa 5). Cada uno es de un diente y de un estudio.

CREATE TABLE IF NOT EXISTS dental3d_finding (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_tooth_id  uuid NOT NULL REFERENCES dental3d_patient_tooth (id),
    study_id          uuid NOT NULL REFERENCES dental3d_study (id),
    job_id            uuid REFERENCES dental3d_job (id),
    kind              text NOT NULL CHECK (kind IN ('caries', 'deep_caries', 'periapical_lesion', 'impacted_tooth',
                                                    'bone_loss', 'nerve_proximity', 'other')),
    origin            text NOT NULL CHECK (origin IN ('manual', 'measure', 'ai')),
    engine            text,
    score             double precision CHECK (score IS NULL OR score BETWEEN 0 AND 1),
    confidence        text CHECK (confidence IN ('high', 'medium', 'low')),
    value_mm          double precision,
    margin_mm         double precision CHECK (margin_mm IS NULL OR margin_mm >= 0),
    location          jsonb NOT NULL,
    note              text CHECK (length(note) <= 1000),
    status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
    created_by        uuid,
    created_at        timestamptz NOT NULL DEFAULT now(),
    reviewed_by       uuid,
    reviewed_at       timestamptz,
    deleted_at        timestamptz,
    CHECK (origin = 'manual' OR engine IS NOT NULL),
    CHECK (status = 'pending' OR (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS dental3d_finding_study_idx ON dental3d_finding (study_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS dental3d_finding_tooth_idx ON dental3d_finding (patient_tooth_id) WHERE deleted_at IS NULL;
COMMENT ON TABLE dental3d_finding IS 'dental3d: hallazgos por diente. Lo que propone un motor queda pendiente hasta que lo revisa el especialista.';
COMMENT ON COLUMN dental3d_finding.location IS 'Esfera {center: [x, y, z], radiusMm} en las coordenadas propias del estudio (LPS en un CBCT).';
COMMENT ON COLUMN dental3d_finding.score IS 'Puntaje del modelo de IA. No es una probabilidad calibrada.';
COMMENT ON COLUMN dental3d_finding.confidence IS 'Para origin = measure: confianza de la medida de la que sale.';

-- Auditoría: una fila por cambio, nunca se edita.
CREATE TABLE IF NOT EXISTS dental3d_finding_event (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    finding_id  uuid NOT NULL REFERENCES dental3d_finding (id),
    action      text NOT NULL CHECK (action IN ('created', 'edited', 'confirmed', 'rejected', 'reopened', 'deleted',
                                                'superseded')),
    data        jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_by  uuid,
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dental3d_finding_event_finding_idx ON dental3d_finding_event (finding_id, created_at);
