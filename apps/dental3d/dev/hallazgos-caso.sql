-- Hallazgos de ejemplo sobre la imagen para la paciente ficticia «caso 3D». Solo para la base local.
-- Se ubican con las raíces ya medidas del último CBCT de la paciente. Se puede repetir: rehace solo los suyos.
-- Son inventados: la imagen es de otra persona y no muestra estas lesiones.
BEGIN;
CREATE TEMP TABLE _h (n int, fdi int, kind text, status text, at timestamptz, k numeric, radius numeric, note text) ON COMMIT DROP;
-- k: lugar sobre el eje del diente, en mm desde la cresta (negativo = hacia la corona; 99 = en el ápice)
INSERT INTO _h VALUES
 (1, 46, 'periapical_lesion', 'confirmed', '2026-12-10 10:00-03', 99, 3,   'Imagen radiolúcida en la raíz distal.'),
 (2, 46, 'bone_loss',         'confirmed', '2026-12-10 10:02-03',  1, 3.5, 'Defecto angular por distal, coincide con la bolsa de 9 mm.'),
 (3, 36, 'caries',            'confirmed', '2026-02-10 10:30-03', -6, 1.5, 'Oclusal y distal.'),
 (4, 22, 'periapical_lesion', 'confirmed', '2026-02-10 10:32-03', 99, 2.5, NULL),
 (5, 15, 'caries',            'confirmed', '2026-12-10 10:05-03', -4, 1.5, 'Recidiva bajo la resina.'),
 (6, 14, 'deep_caries',       'pending',   '2026-12-10 10:06-03', -3, 2,   'Cerca de la cámara: comparar con pruebas de vitalidad.'),
 (7, 47, 'other',             'rejected',  '2026-12-10 10:08-03', -5, 2,   'Artefacto por la amalgama');
CREATE TEMP TABLE _ids ON COMMIT DROP AS SELECT n, md5('caso-3d-hallazgo-' || n)::uuid AS id FROM generate_series(1, 50) n;
DELETE FROM dental3d_finding_event WHERE finding_id IN (SELECT id FROM _ids);
DELETE FROM dental3d_finding WHERE id IN (SELECT id FROM _ids);

WITH study AS (
  SELECT s.id, s.patient_id FROM dental3d_study s
  WHERE s.patient_id = '00000000-0000-4000-8000-00000000d3d0' AND s.kind = 'cbct' AND s.deleted_at IS NULL
    AND EXISTS (SELECT 1 FROM dental3d_tooth_geometry g WHERE g.study_id = s.id AND g.part = 'root')
  ORDER BY s.created_at DESC LIMIT 1
), who AS (
  SELECT doctor_id FROM sesiones WHERE paciente_id = '00000000-0000-4000-8000-00000000d3d0' ORDER BY fecha_sesion DESC LIMIT 1
), axis AS (
  SELECT DISTINCT ON (t.fdi) t.fdi, t.id AS tooth_id, g.study_id,
    ARRAY(SELECT v::numeric FROM jsonb_array_elements_text(g.details -> 'crestLps') WITH ORDINALITY x(v, o) ORDER BY o) AS c,
    ARRAY(SELECT v::numeric FROM jsonb_array_elements_text(g.details -> 'apexLps') WITH ORDINALITY x(v, o) ORDER BY o) AS a
  FROM dental3d_tooth_geometry g JOIN dental3d_patient_tooth t ON t.id = g.patient_tooth_id JOIN study ON study.id = g.study_id
  WHERE g.part = 'root' ORDER BY t.fdi, g.created_at DESC
), placed AS (
  SELECT h.*, x.tooth_id, x.study_id, x.c, x.a,
    CASE WHEN h.k = 99 THEN 1 ELSE h.k / sqrt((x.a[1]-x.c[1])^2 + (x.a[2]-x.c[2])^2 + (x.a[3]-x.c[3])^2) END AS f
  FROM _h h JOIN axis x USING (fdi)
), ins AS (
  INSERT INTO dental3d_finding (id, patient_tooth_id, study_id, kind, origin, location, note, status, created_by, created_at, reviewed_by, reviewed_at)
  SELECT i.id, p.tooth_id, p.study_id, p.kind, 'manual',
    jsonb_build_object('center', jsonb_build_array(round(p.c[1] + (p.a[1]-p.c[1])*p.f, 2), round(p.c[2] + (p.a[2]-p.c[2])*p.f, 2), round(p.c[3] + (p.a[3]-p.c[3])*p.f, 2)), 'radiusMm', p.radius),
    p.note, p.status, who.doctor_id, p.at, CASE WHEN p.status <> 'pending' THEN who.doctor_id END, CASE WHEN p.status <> 'pending' THEN p.at END
  FROM placed p JOIN _ids i USING (n) CROSS JOIN who RETURNING id, kind, status, created_by, created_at
)
INSERT INTO dental3d_finding_event (finding_id, action, data, created_by, created_at)
SELECT id, 'created', jsonb_build_object('kind', kind, 'status', status, 'ejemplo', true), created_by, created_at FROM ins;
SELECT t.fdi, f.kind, f.status, f.location FROM dental3d_finding f JOIN dental3d_patient_tooth t ON t.id = f.patient_tooth_id WHERE f.id IN (SELECT id FROM _ids) ORDER BY 1;
COMMIT;
