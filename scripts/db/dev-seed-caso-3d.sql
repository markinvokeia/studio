-- =============================================================================
-- Caso clínico completo para el visor 3D. Lo carga scripts/db/clone-dev-local.py en la copia local de DEV
--
-- Una paciente ficticia, «Elena Vidal Prieto (caso 3D)», con todo mezclado durante 2026:
--   * 4 odontogramas (tabla sesiones): del relevamiento inicial al control de diciembre.
--   * 4 exámenes periodontales: cribado, inicial, reevaluación y mantenimiento.
--   * 3 sesiones de estética: puntos, áreas y líneas, la última sin cerrar.
--
-- La pieza 46 reúne todo: conducto, perno, corona, lesión periapical, bolsa de 9 mm con
-- supuración, recesión, furca, movilidad y sospecha de fractura radicular.
-- La 37 pasa de extracción indicada a implante; 24–26 es un puente con la 25 como póntico.
--
-- El uuid de la paciente es fijo: es el mismo con el que están guardados el CBCT y el STL de
-- prueba en el servicio dental3d local, así el visor encuentra los estudios. El CBCT es el del
-- comienzo del tratamiento: por eso todavía se ven en él la 25 y la 37.
--
-- Solo inserta (o rehace) filas de esta paciente: no toca ninguna otra. Se puede correr de nuevo.
-- Nunca contra la base de un cliente. Para borrarla: dev-cleanup.sql, o el bloque del final.
-- =============================================================================

BEGIN;
SET LOCAL lock_timeout = '15s';

CREATE TEMP TABLE _caso ON COMMIT DROP AS
SELECT '00000000-0000-4000-8000-00000000d3d0'::uuid AS patient_id,
       (SELECT id FROM roles WHERE name = 'paciente') AS role_patient,
       (SELECT id FROM sedes WHERE is_active ORDER BY id LIMIT 1) AS sede_id,
       (SELECT u.id FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
         WHERE r.name = 'medico' AND u.is_active
         ORDER BY (u.internal_id LIKE 'seed:%') DESC NULLS LAST, u.created_at LIMIT 1) AS doctor_id;

DO $$
DECLARE c record;
BEGIN
  SELECT * INTO c FROM _caso;
  IF c.role_patient IS NULL OR c.doctor_id IS NULL THEN
    RAISE EXCEPTION 'Falta el rol paciente o un doctor activo';
  END IF;
  -- El uuid solo puede ser el de esta paciente: nunca se rehacen datos de otra persona.
  IF EXISTS (SELECT 1 FROM users WHERE id = c.patient_id AND internal_id IS DISTINCT FROM 'seed:caso-3d') THEN
    RAISE EXCEPTION 'El uuid % ya es de otro usuario', c.patient_id;
  END IF;
END $$;

INSERT INTO users (id, name, email, internal_id, is_active, sex, birthday, created_at, created_by, notes, doctor_id, active_sede_id)
SELECT patient_id, 'Elena Vidal Prieto (caso 3D)', 'elena.vidal.caso3d@example.com', 'seed:caso-3d', true, 'female',
       DATE '1974-05-09', TIMESTAMP '2026-02-02 10:00', doctor_id,
       'Paciente ficticia para probar el visor 3D. Fumadora (10/día), diabetes tipo 2 controlada, bruxismo.', doctor_id, sede_id
FROM _caso
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_roles (user_id, role_id, is_active) SELECT patient_id, role_patient, true FROM _caso
ON CONFLICT DO NOTHING;

DELETE FROM sesiones           WHERE paciente_id = (SELECT patient_id FROM _caso);
DELETE FROM perio_exams        WHERE patient_id  = (SELECT patient_id FROM _caso);
DELETE FROM aesthetic_sessions WHERE patient_id  = (SELECT patient_id FROM _caso);

-- =============================================================================
-- Odontogramas
-- =============================================================================
CREATE TEMP TABLE _odo_ses (n int PRIMARY KEY, ts timestamptz, title text, notes text, next_desc text, next_at timestamptz) ON COMMIT DROP;
INSERT INTO _odo_ses VALUES
 (1, '2026-02-10 10:00-03', 'Primera consulta: relevamiento completo',
     'Motivo: dolor en 46 y movilidad en 37. Se pide CBCT y escaneo inferior.', 'Conductos en 22 y 46, extracciones de 25 y 37', '2026-03-24 09:00-03'),
 (2, '2026-03-24 09:00-03', 'Endodoncias 22 y 46 con perno; extracciones 25 y 37',
     'Sin complicaciones. 25 con fractura vertical, 37 sin soporte óseo.', 'Coronas, puente 24–26 e implante en 37', '2026-06-18 11:00-03'),
 (3, '2026-06-18 11:00-03', 'Coronas 22 y 46, puente 24–26 e implante en 37',
     'Implante 4,1 × 10 mm con buen torque. Se sella 17 y se restaura 44.', 'Control y corona sobre el implante', '2026-12-10 09:30-03'),
 (4, '2026-12-10 09:30-03', 'Control semestral: complicación en 46',
     'Bolsa aislada profunda, supuración y lesión periapical en 46. Se restauran 11 y 36. Caries nueva en 14.',
     'Definir 46: cirugía exploratoria o extracción. Corona sobre implante 37.', '2027-01-14 09:30-03');

-- Cada fila vale desde la sesión `a` hasta la `b`. slot: superficie (top V · bottom P/L · left M ·
-- right D · center O/I) o «t» para la pieza entera. Un «done» pasa a «existing» en la sesión siguiente.
CREATE TEMP TABLE _odo (a int, b int, tooth int, slot text, cond text, st text, rng text) ON COMMIT DROP;
INSERT INTO _odo (a, b, tooth, slot, cond, st, rng) VALUES
 -- 46: el diente con todo
 (1,1,46,'center','amalgam','existing',NULL), (1,1,46,'right','caries','indicated',NULL), (1,1,46,'t','endo-indicated','indicated',NULL),
 (2,4,46,'t','endo-done','done',NULL), (2,4,46,'t','post-fiber','done',NULL), (3,4,46,'t','crown','done',NULL),
 (4,4,46,'t','periapical-lesion','indicated',NULL), (4,4,46,'t','root-fracture','indicated',NULL), (4,4,46,'t','perio-pocket','indicated',NULL),
 (4,4,46,'t','furcation','existing',NULL), (4,4,46,'t','gingival-recession','existing',NULL), (4,4,46,'t','mobility-2','existing',NULL),
 -- 36 y 11: indicado y después hecho
 (1,3,36,'center','caries','indicated',NULL), (1,3,36,'right','caries','indicated',NULL),
 (4,4,36,'center','resin','done',NULL), (4,4,36,'right','resin','done',NULL),
 (1,3,11,'center','fracture','indicated',NULL), (4,4,11,'center','resin','done',NULL), (1,4,11,'right','resin','existing',NULL),
 -- 37: extracción → ausente → implante, con corona pendiente
 (1,1,37,'t','extraction-indicated','indicated',NULL), (2,2,37,'t','missing','done',NULL),
 (3,4,37,'t','implant-osseo','done',NULL), (4,4,37,'t','crown-indicated','indicated',NULL),
 -- Puente 24–26 (la 25 se extrajo)
 (1,2,24,'center','amalgam','existing',NULL), (1,1,25,'t','extraction-indicated','indicated',NULL), (2,2,25,'t','missing','done',NULL),
 (1,2,26,'center','amalgam','existing',NULL),
 (3,4,24,'t','fixed-prosth','done','caso-puente'), (3,4,25,'t','fixed-prosth','done','caso-puente'), (3,4,26,'t','fixed-prosth','done','caso-puente'),
 -- 22: endodoncia completa
 (1,1,22,'t','endo-indicated','indicated',NULL), (1,1,22,'t','crown-fracture','indicated',NULL), (1,1,22,'t','periapical-lesion','indicated',NULL),
 (2,4,22,'t','endo-done','done',NULL), (2,4,22,'t','post-fiber','done',NULL), (3,4,22,'t','crown','done',NULL),
 -- Molares superiores
 (1,4,16,'center','amalgam','existing',NULL), (1,4,16,'right','amalgam','existing',NULL), (1,4,16,'t','furcation','existing',NULL),
 (1,2,16,'t','perio-pocket','indicated',NULL),
 (1,2,17,'center','caries-incipient','indicated',NULL), (3,4,17,'center','sealant','done',NULL),
 (1,4,18,'t','extraction-indicated','indicated',NULL),
 (1,4,27,'t','endo-done','existing',NULL), (4,4,27,'t','crown-tmp','done',NULL),
 (1,4,28,'t','semi-erupted','existing',NULL), (1,4,28,'t','malposition','existing',NULL),
 -- Sector anterior y premolares
 (4,4,14,'left','caries','indicated',NULL), (1,4,15,'center','resin','existing',NULL),
 (1,4,12,'t','rotation','existing',NULL), (1,4,13,'t','gingival-recession','existing',NULL), (1,4,13,'t','abfraction','existing',NULL),
 (1,4,21,'left','resin','existing',NULL), (1,4,23,'t','gingival-recession','existing',NULL),
 (1,4,31,'t','mobility-1','existing',NULL), (1,4,41,'t','mobility-1','existing',NULL),
 (1,4,33,'t','fixed-retainer','existing',NULL), (1,4,32,'t','fixed-retainer','existing',NULL), (1,4,31,'t','fixed-retainer','existing',NULL),
 (1,4,41,'t','fixed-retainer','existing',NULL), (1,4,42,'t','fixed-retainer','existing',NULL), (1,4,43,'t','fixed-retainer','existing',NULL),
 (1,4,43,'center','worn','existing',NULL),
 (1,4,34,'t','abfraction','existing',NULL), (1,4,35,'center','sealant','existing',NULL),
 (1,2,44,'top','caries','indicated',NULL), (3,4,44,'top','resin','done',NULL),
 (1,4,45,'right','filling','existing',NULL), (4,4,45,'center','restoration-required','indicated',NULL),
 (1,4,47,'center','amalgam','existing',NULL), (1,4,47,'bottom','amalgam','existing',NULL),
 (1,4,38,'t','missing','existing',NULL), (1,4,48,'t','missing','existing',NULL);

CREATE TEMP TABLE _odo_note (a int, tooth int, note text) ON COMMIT DROP;
INSERT INTO _odo_note VALUES
 (1, 46, 'Dolor al frío y a la masticación. Caries distal profunda.'),
 (4, 46, 'Bolsa aislada de 9 mm por distovestibular con supuración: descartar fractura vertical antes de decidir.'),
 (3, 37, 'Implante 4,1 × 10 mm. Carga diferida: corona a los 6 meses.'),
 (1, 43, 'Facetas de desgaste por bruxismo. Usa placa de descanso.');

INSERT INTO sesiones (paciente_id, fecha_sesion, descripcion, notas, estado_odontograma, doctor_id, proximo_control_desc,
                      fecha_proximo_control, created_by, external_id)
SELECT c.patient_id, s.ts, s.title, s.notes, st.state, c.doctor_id, s.next_desc, s.next_at, c.doctor_id, 'seed:caso-3d:' || s.n
FROM _odo_ses s CROSS JOIN _caso c CROSS JOIN LATERAL (
  SELECT jsonb_object_agg(x.tooth::text, x.body) AS state FROM (
    SELECT o.tooth,
      coalesce(jsonb_object_agg(o.slot, o.cond) FILTER (WHERE o.slot <> 't'), '{}'::jsonb)
      || jsonb_strip_nulls(jsonb_build_object(
           -- `whole` guarda la primera condición que ocupa la pieza; las demás van apiladas en `overlays`
           'whole', (array_agg(o.cond ORDER BY o.a, o.cond) FILTER (WHERE o.is_whole))[1],
           'notes', (SELECT nt.note FROM _odo_note nt WHERE nt.tooth = o.tooth AND nt.a <= s.n ORDER BY nt.a DESC LIMIT 1)))
      || coalesce((SELECT jsonb_build_object('overlays', jsonb_agg(z.cond ORDER BY z.a, z.cond)) FROM (
             SELECT o2.a, o2.cond, row_number() OVER (PARTITION BY o2.is_whole ORDER BY o2.a, o2.cond) AS k, o2.is_whole
             FROM (SELECT q.*, q.cond IN ('crown','crown-indicated','crown-tmp','fixed-prosth','endo-done','endo-indicated',
                                          'implant-osseo','missing','extraction-indicated') AS is_whole
                   FROM _odo q WHERE q.tooth = o.tooth AND q.slot = 't' AND s.n BETWEEN q.a AND q.b) o2) z
           WHERE NOT (z.is_whole AND z.k = 1) HAVING count(*) > 0), '{}'::jsonb)
      || jsonb_build_object('meta', jsonb_object_agg(CASE WHEN o.slot = 't' THEN 't:' || o.cond ELSE o.slot END,
           jsonb_strip_nulls(jsonb_build_object(
             'st', CASE WHEN o.st = 'done' AND o.a < s.n THEN 'existing' ELSE o.st END,
             'at', to_char((SELECT f.ts FROM _odo_ses f WHERE f.n = o.a) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.000"Z"'),
             'by', c.doctor_id, 'range', o.rng)))) AS body
    FROM (SELECT q.*, q.slot = 't' AND q.cond IN ('crown','crown-indicated','crown-tmp','fixed-prosth','endo-done','endo-indicated',
                                                  'implant-osseo','missing','extraction-indicated') AS is_whole
          FROM _odo q WHERE s.n BETWEEN q.a AND q.b) o
    GROUP BY o.tooth) x) st;

-- =============================================================================
-- Periodontogramas
-- =============================================================================
CREATE TEMP TABLE _perio_ex (n int PRIMARY KEY, d date, kind text, title text, notes text, base numeric) ON COMMIT DROP;
INSERT INTO _perio_ex VALUES
 (1, '2026-02-12', 'initial',      'Evaluación periodontal inicial', 'Periodontitis generalizada. Tabaquismo y diabetes como factores.', 1.45),
 (2, '2026-06-25', 'reevaluation', 'Reevaluación tras raspado',      'Buena respuesta general; persisten sitios en 16 y 46.',              1.00),
 (3, '2026-12-10', 'maintenance',  'Mantenimiento semestral',        'Estable salvo 46, que empeora en un solo sitio.',                    0.95);

-- Sitios que mandan en el caso: seis valores por fila, en el orden V-D V-C V-M · L-D L-C L-M.
-- bop y sup: un carácter por sitio, 1 = sí.
CREATE TEMP TABLE _perio_t (n int, tooth int, pd int[], gm int[], bop text, sup text, mob int, furc jsonb) ON COMMIT DROP;
INSERT INTO _perio_t VALUES
 (1,46,'{6,4,5,6,4,5}','{1,0,0,1,0,0}','111111','000000',1,'{"v":1,"l":1}'),
 (2,46,'{5,3,4,5,3,3}','{1,1,1,1,1,0}','100100','000000',1,'{"v":1,"l":1}'),
 (3,46,'{9,5,4,7,4,3}','{2,2,1,2,1,1}','111110','110000',2,'{"v":2,"l":1}'),
 (1,16,'{7,4,6,6,4,5}','{1,1,1,0,0,0}','111101','100000',1,'{"v":1,"mp":2,"dp":2}'),
 (2,16,'{6,3,4,5,3,4}','{2,1,1,1,1,1}','100101','000000',1,'{"v":1,"mp":1,"dp":2}'),
 (3,16,'{5,3,4,5,3,3}','{2,2,1,1,1,1}','100100','000000',0,'{"v":1,"mp":1,"dp":2}'),
 (1,37,'{9,8,8,8,7,9}','{3,2,2,2,2,3}','111111','101001',3,'{"v":3,"l":3}'),
 (2,37,'{3,2,3,3,2,3}','{0,0,0,0,0,0}','000000','000000',0,'{}'),
 (3,37,'{4,3,4,3,3,3}','{0,1,0,0,0,0}','100000','000000',0,'{}'),
 (1,25,'{8,4,9,7,4,8}','{1,1,2,1,1,1}','101101','001000',2,'{}'),
 (1,26,'{6,4,5,5,4,5}','{0,0,0,0,0,0}','101100','000000',1,'{"v":1,"mp":1,"dp":1}'),
 (2,26,'{4,3,4,4,3,4}','{1,1,1,0,0,0}','100000','000000',0,'{"v":1,"mp":1,"dp":0}'),
 (3,26,'{4,3,4,4,3,3}','{1,1,1,0,0,0}','000100','000000',0,'{"v":1,"mp":1,"dp":0}'),
 (1,13,'{3,2,3,3,2,3}','{2,3,2,0,0,0}','000000','000000',0,'{}'),
 (2,13,'{2,2,2,2,2,2}','{2,3,2,0,0,0}','000000','000000',0,'{}'),
 (3,13,'{2,1,2,2,2,2}','{2,4,2,0,0,0}','000000','000000',0,'{}'),
 (1,23,'{3,2,3,3,2,3}','{1,2,1,0,0,0}','000100','000000',0,'{}'),
 (3,23,'{2,1,2,2,2,2}','{1,3,1,0,0,0}','000000','000000',0,'{}'),
 (1,31,'{5,3,5,5,3,5}','{1,1,1,2,2,2}','101111','000000',2,'{}'),
 (2,31,'{4,2,4,3,2,4}','{1,2,1,2,2,2}','001001','000000',1,'{}'),
 (3,31,'{3,2,4,3,2,4}','{2,2,1,2,2,2}','001000','000000',1,'{}'),
 (1,41,'{5,3,5,5,3,5}','{1,1,1,2,2,2}','111011','000000',2,'{}'),
 (2,41,'{4,2,4,4,2,3}','{1,2,1,2,2,2}','001100','000000',1,'{}'),
 (3,41,'{4,2,3,4,2,3}','{1,2,2,2,2,2}','100000','000000',1,'{}');

DO $$
DECLARE
  c record; e record; o record;
  v_exam bigint; v_prev bigint; v_tooth int; k int; v_status text; v_pd int; v_gm int; h int; v_bop boolean; v_sup boolean; v_stats jsonb;
BEGIN
  SELECT * INTO c FROM _caso;

  -- Cribado: un código por sextante, sin sondaje por sitio
  INSERT INTO perio_exams (patient_id, doctor_id, exam_date, exam_type, title, notes, status, completeness, screening, closed_at, closed_by, created_by)
  VALUES (c.patient_id, c.doctor_id, '2026-02-10', 'screening', 'Cribado PSR', 'Indica periodontograma completo.', 'closed', 100,
          '{"codes":{"1":"4","2":"2","3":"4","4":"4","5":"3","6":"4"},"star":[1,6]}', '2026-02-10 10:40', c.doctor_id, c.doctor_id);

  FOR e IN SELECT * FROM _perio_ex ORDER BY n LOOP
    INSERT INTO perio_exams (patient_id, doctor_id, exam_date, exam_type, guide_exam_id, title, notes, status, created_by)
    VALUES (c.patient_id, c.doctor_id, e.d, e.kind, v_prev, e.title, e.notes, 'probing', c.doctor_id)
    RETURNING id INTO v_exam;

    FOREACH v_tooth IN ARRAY ARRAY[11,12,13,14,15,16,17,18,21,22,23,24,25,26,27,28,31,32,33,34,35,36,37,38,41,42,43,44,45,46,47,48] LOOP
      v_status := CASE WHEN v_tooth IN (38, 48) THEN 'missing'
                       WHEN v_tooth = 25 AND e.n > 1 THEN 'pontic'
                       WHEN v_tooth = 37 AND e.n > 1 THEN 'implant'
                       ELSE 'present' END;
      SELECT p.* INTO o FROM _perio_t p WHERE p.n = e.n AND p.tooth = v_tooth;
      INSERT INTO perio_teeth (exam_id, tooth, status, mobility, furcation, note)
      VALUES (v_exam, v_tooth, v_status, CASE WHEN v_status = 'present' THEN coalesce(o.mob, 0) WHEN v_status = 'implant' THEN 0 END,
              coalesce(o.furc, '{}'::jsonb),
              CASE WHEN v_tooth = 46 AND e.n = 3 THEN 'Bolsa aislada: descartar fractura vertical.' END);
      CONTINUE WHEN v_status IN ('missing', 'pontic');

      FOR k IN 1..6 LOOP
        -- Lo que no está en _perio_t sale de una regla fija (sin azar): el caso es siempre el mismo
        h := (v_tooth * 31 + k * 17 + e.n * 7) % 10;
        v_pd := coalesce(o.pd[k], greatest(1, round(e.base * (CASE WHEN k IN (2, 5) THEN 1.7 ELSE 2.5 END) + (h - 4.5) / 9.0)::int));
        v_gm := coalesce(o.gm[k], CASE WHEN h = 3 THEN 1 ELSE 0 END);
        v_bop := CASE WHEN o.bop IS NOT NULL THEN substr(o.bop, k, 1) = '1' ELSE v_pd >= 4 AND h % 2 = 0 END;
        v_sup := coalesce(substr(o.sup, k, 1) = '1', false);
        INSERT INTO perio_sites (exam_id, tooth, side, site, pd_mm, gm_mm, bop, suppuration, plaque, source)
        VALUES (v_exam, v_tooth, CASE WHEN k <= 3 THEN 'v' ELSE 'i' END, (ARRAY['D','C','M'])[(k - 1) % 3 + 1],
                v_pd, v_gm, v_bop, v_sup, (e.n = 1 AND h < 5) OR (e.n > 1 AND h < 2), 'manual');
      END LOOP;
    END LOOP;

    PERFORM public.perio_exam_recompute(v_exam);   -- índices calculados por la base, como en la app
    SELECT stats INTO v_stats FROM perio_exams WHERE id = v_exam;
    UPDATE perio_exams SET
      diagnosis = jsonb_build_object(
        'age', 51, 'teethLost', CASE WHEN e.n = 1 THEN 0 ELSE 2 END, 'boneLossPct', 45, 'cigarettes', 10, 'diabetes', 'controlled',
        'isCase', true, 'stage', 'III', 'grade', 'C', 'extent', CASE WHEN e.n = 1 THEN 'generalized' ELSE 'localized' END,
        'stability', CASE WHEN e.n = 1 OR e.n = 3 THEN 'unstable' ELSE 'stable' END, 'risk', 'high', 'maintenanceMonths', 3, 'manual', '{}'::jsonb,
        'plan', jsonb_build_array(jsonb_build_object('id', 'maintenance', 'kind', 'maintenance', 'today', e.n = 3, 'include', true)),
        'confirmedAt', to_char(e.d, 'YYYY-MM-DD') || 'T14:00:00.000Z')
    WHERE id = v_exam;
    PERFORM public.perio_exam_recompute(v_exam);
    IF e.n < 3 THEN   -- el último queda diagnosticado y sin cerrar, para poder seguirlo desde el visor
      UPDATE perio_exams SET status = 'closed', completeness = 100, closed_at = e.d + time '12:00', closed_by = c.doctor_id,
        closing = jsonb_build_object('noCharge', true) WHERE id = v_exam;
    END IF;
    v_prev := v_exam;
  END LOOP;
END $$;

-- =============================================================================
-- Estética (coordenadas 0..1 sobre la plantilla de cada vista)
-- =============================================================================
DO $$
DECLARE
  c record; ses jsonb; lay jsonb; mk jsonb; v_sess bigint; v_layer bigint; i int; v_date date; v_service record;
BEGIN
  SELECT * INTO c FROM _caso;
  FOR ses IN SELECT * FROM jsonb_array_elements($caso$[
    {"date":"2026-04-15","title":"Tercio superior y sonrisa gingival","closed":true,
     "notes":"Exposición gingival de 4 mm al sonreír. Control a los 15 días.",
     "layers":[
       {"service":"Toxina botulínica%","name":"Toxina botulínica tercio superior","product":"Toxina botulínica tipo A 100 U","unit":"unit","tool":"point",
        "lot":"TX2604","depth":"intramuscular","technique":"bolus","marks":[
         {"k":"point","v":"front","x":0.40,"y":0.22,"z":"forehead","q":4},{"k":"point","v":"front","x":0.50,"y":0.20,"z":"forehead","q":4},
         {"k":"point","v":"front","x":0.60,"y":0.22,"z":"forehead","q":4},{"k":"point","v":"front","x":0.50,"y":0.41,"z":"glabella","q":8},
         {"k":"point","v":"front","x":0.27,"y":0.46,"z":"crowsFeet.right","q":6},{"k":"point","v":"front","x":0.73,"y":0.46,"z":"crowsFeet.left","q":6},
         {"k":"point","v":"front","x":0.44,"y":0.63,"z":"upperLip","q":2,"n":"Sonrisa gingival"},
         {"k":"point","v":"front","x":0.56,"y":0.63,"z":"upperLip","q":2,"n":"Sonrisa gingival"}]}]},
    {"date":"2026-08-20","title":"Labios, mejillas y línea mandibular","closed":true,
     "notes":"Tres servicios en la misma sesión. Hielo local 24 h.",
     "layers":[
       {"service":"Relleno de labios%","name":"Relleno de labios con ácido hialurónico","product":"Ácido hialurónico 1 ml (labios)","unit":"ml","tool":"point",
        "lot":"HA8812","depth":"subcutaneous","technique":"linearRetrograde","marks":[
         {"k":"point","v":"front","x":0.46,"y":0.65,"z":"upperLip","q":0.15},{"k":"point","v":"front","x":0.54,"y":0.65,"z":"upperLip","q":0.15},
         {"k":"point","v":"front","x":0.47,"y":0.71,"z":"lowerLip","q":0.1},{"k":"point","v":"front","x":0.53,"y":0.71,"z":"lowerLip","q":0.1}]},
       {"service":"Skinbooster%","name":"Skinbooster","product":"Skinbooster con ácido hialurónico","unit":"ml","tool":"area",
        "lot":"SK4410","depth":"intradermal","technique":"microdroplets","marks":[
         {"k":"area","v":"front","x":0.35,"y":0.546,"z":"cheek.right","q":1,"p":[[0.28,0.53],[0.333,0.516],[0.407,0.526],[0.413,0.563],[0.32,0.595]]},
         {"k":"area","v":"front","x":0.65,"y":0.546,"z":"cheek.left","q":1,"p":[[0.72,0.53],[0.667,0.516],[0.593,0.526],[0.587,0.563],[0.68,0.595]]}]},
       {"service":"Hilos tensores%","name":"Hilos tensores PDO","product":"Hilos PDO espiculados 19G","unit":"unit","tool":"line",
        "lot":"PD1907","depth":"subcutaneous","technique":"cannula","marks":[
         {"k":"line","v":"front","x":0.37,"y":0.76,"z":"jawline.right","q":1,"p":[[0.31,0.70],[0.43,0.81]]},
         {"k":"line","v":"front","x":0.63,"y":0.76,"z":"jawline.left","q":1,"p":[[0.69,0.70],[0.57,0.81]]}]}]},
    {"date":"2026-12-17","title":"Maseteros por bruxismo","closed":false,
     "notes":"Relacionado con el desgaste de 43. Falta la segunda aplicación.",
     "layers":[
       {"service":"Toxina botulínica%","name":"Toxina botulínica tercio superior","product":"Toxina botulínica tipo A 100 U","unit":"unit","tool":"point",
        "lot":"TX2611","depth":"intramuscular","technique":"bolus","marks":[
         {"k":"point","v":"front","x":0.29,"y":0.68,"z":"masseter.right","q":12},{"k":"point","v":"front","x":0.71,"y":0.68,"z":"masseter.left","q":12},
         {"k":"point","v":"front","x":0.31,"y":0.64,"z":"masseter.right","q":8},{"k":"point","v":"front","x":0.69,"y":0.64,"z":"masseter.left","q":8}]}]}
  ]$caso$::jsonb) LOOP
    v_date := (ses ->> 'date')::date;
    INSERT INTO aesthetic_sessions (patient_id, doctor_id, session_date, title, notes, body_figure, created_at, created_by, updated_at, updated_by)
    VALUES (c.patient_id, c.doctor_id, v_date, ses ->> 'title', ses ->> 'notes', 'female', v_date + time '15:00', c.doctor_id, v_date + time '15:40', c.doctor_id)
    RETURNING id INTO v_sess;
    INSERT INTO aesthetic_session_events (session_id, type, payload, at, actor) VALUES (v_sess, 'created', '{}', v_date + time '15:00', c.doctor_id);

    i := 0;
    FOR lay IN SELECT * FROM jsonb_array_elements(ses -> 'layers') LOOP
      -- El servicio del catálogo, si existe con ese nombre; si no, queda solo el nombre escrito
      SELECT sc.id, sc.name INTO v_service FROM service_catalog sc JOIN service_aesthetic_config cf ON cf.service_id = sc.id
        WHERE sc.name ILIKE (lay ->> 'service') ORDER BY sc.is_active DESC, sc.id LIMIT 1;
      INSERT INTO aesthetic_layers (session_id, service_id, service_name, product_name, unit_id, marking_tool, lot, lot_expiry, depth, technique, sort_order)
      VALUES (v_sess, v_service.id, coalesce(v_service.name, lay ->> 'name'), lay ->> 'product',
              (SELECT id FROM measurement_units WHERE code = lay ->> 'unit'), lay ->> 'tool', lay ->> 'lot', v_date + 540, lay ->> 'depth', lay ->> 'technique', i)
      RETURNING id INTO v_layer;
      i := i + 1;
      FOR mk IN SELECT * FROM jsonb_array_elements(lay -> 'marks') LOOP
        INSERT INTO aesthetic_marks (layer_id, kind, view, x, y, polygon, zone, quantity, notes, created_at, created_by)
        VALUES (v_layer, mk ->> 'k', mk ->> 'v', (mk ->> 'x')::numeric, (mk ->> 'y')::numeric, mk -> 'p', mk ->> 'z', (mk ->> 'q')::numeric,
                mk ->> 'n', v_date + time '15:10', c.doctor_id);
      END LOOP;
    END LOOP;

    PERFORM public.aesthetic_session_recompute(v_sess);
    IF (ses ->> 'closed')::boolean THEN
      UPDATE aesthetic_sessions SET status = 'closed', completeness = 100, closed_at = v_date + time '15:40', closed_by = c.doctor_id WHERE id = v_sess;
      INSERT INTO aesthetic_session_events (session_id, type, payload, at, actor) VALUES (v_sess, 'closed', '{}', v_date + time '15:40', c.doctor_id);
    END IF;
  END LOOP;
END $$;

COMMIT;

-- Resumen
SELECT 'odontogramas' AS dato, count(*)::text AS valor FROM sesiones WHERE paciente_id = '00000000-0000-4000-8000-00000000d3d0'
UNION ALL SELECT 'exámenes periodontales', string_agg(exam_type || ' ' || status || ' ' || completeness || '%', ', ' ORDER BY exam_date, id)
  FROM perio_exams WHERE patient_id = '00000000-0000-4000-8000-00000000d3d0'
UNION ALL SELECT 'sesiones de estética', string_agg(session_date || ' ' || status, ', ' ORDER BY session_date)
  FROM aesthetic_sessions WHERE patient_id = '00000000-0000-4000-8000-00000000d3d0';

-- Para borrar solo este caso:
--   DELETE FROM sesiones           WHERE paciente_id = '00000000-0000-4000-8000-00000000d3d0';
--   DELETE FROM perio_exams        WHERE patient_id  = '00000000-0000-4000-8000-00000000d3d0';
--   DELETE FROM aesthetic_sessions WHERE patient_id  = '00000000-0000-4000-8000-00000000d3d0';
--   DELETE FROM users              WHERE id = '00000000-0000-4000-8000-00000000d3d0' AND internal_id = 'seed:caso-3d';
