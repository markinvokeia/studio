-- =====================================================================
-- Órdenes de estudio — catálogo igual al formulario de Clínica Imagen
--
--   Deja las secciones y los estudios de la orden tal cual el formulario web
--   de la clínica (clinicaimagen.uy/ordenes/orden.html, el mismo que
--   scripts/sql/orden-mapping.json): una casilla = un servicio, con el nombre
--   del formulario, en su sección. Suma lo que sólo trae la orden impresa
--   vigente: resonancias magnéticas, cráneo completo, modelo digital (con o
--   sin informe), biomodelos 3D, placas de 0.40/0.60 mm y borde (recto o
--   festoneado) de las placas de blanqueamiento. Es el mismo catálogo que
--   scripts/db/dev-seed-study-orders.sql, sin precios de demo.
--
--   Con los servicios que la clínica ya tenía en esas secciones:
--     · Los que son la misma casilla con otro nombre se RENOMBRAN al nombre
--       del formulario; siguen siendo el mismo servicio, con sus citas,
--       precio y duración:
--         OPT → Panorámica (OPT) · BITEWINGS → Bitewing · OCLUSAL → Oclusal
--         CARPAL → Mano y puño (Carpal)
--         TELERADIOGRAFIA PERFIL O FRONTAL → Telerradiografía Perfil
--         ECOGRAFIA DE ATM → ATM (Ecografías)
--         GUIA INICIADORA → Guía de fresa iniciadora
--         GUIA PRESICION → Guía de precisión
--         DAM → Dispositivo avance mandibular (DAM) · ENDOGUIA → Endoguide
--         PERIOGUIDE → Perioguide para cirugía gingival
--         PNMR → Placa neuromiorelajante/DOE
--         ORTOGNATICA → Planeamiento cirugía ortognática
--         ESCANEO → Sólo escaneo
--     · Los que no son una casilla (PERIAPICAL HASTA 3, PERIS MEDIA BOCA,
--       PERI BIMAXILAR, TOMOGRAFIA, Tomografía ATM, Tomografía terceros
--       molares, FOTOS, ESCANEO INVISALIGN, PACK1, PACK 2, Ortobom…) pasan a
--       la categoría "Servicios de agenda": siguen en la agenda, pero no
--       salen en el formulario de la orden. Sólo cambia su categoría.
--   El resto de las casillas se crean con precio 0, como el resto del
--   catálogo de la clínica: el precio lo carga la clínica.
--
--   Opciones de la orden (técnica de la telerradiografía, con análisis,
--   mordida constructiva, arcada/espesor/borde de las placas): las de la 071
--   más las del impreso, colgadas de su servicio.
--
-- Requiere: las tres del módulo (185–187).
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- =====================================================================

BEGIN;

-- -----------------------------------------------------------------------
-- 0. Limpieza de la primera versión de esta migración
-- -----------------------------------------------------------------------
-- Una versión anterior (ya corrida en el servidor de desarrollo) llevaba las
-- casillas a los servicios de agenda y las variantes como opciones. Se
-- deshace lo que dejó y que este catálogo no usa; en una base donde no se
-- corrió, este paso no hace nada.

-- 0a. "ESCANEO" duplicado: la primera copia no recortaba espacios y creó un
--     'ESCANEO' (ci-orden:svc:solo-escaneo) al lado del 'ESCANEO ' de la
--     clínica. Se borra sólo si nadie lo usa.
DELETE FROM public.service_catalog d
 WHERE d.external_id = 'ci-orden:svc:solo-escaneo'
   AND upper(btrim(d.name)) = 'ESCANEO'
   AND EXISTS (SELECT 1 FROM public.service_catalog c
                WHERE c.id <> d.id AND upper(btrim(c.name)) = 'ESCANEO')
   AND NOT EXISTS (SELECT 1 FROM public.appointment_service_catalog a WHERE a.service_id = d.id)
   AND NOT EXISTS (SELECT 1 FROM public.study_order_items i WHERE i.service_id = d.id)
   AND NOT EXISTS (SELECT 1 FROM public.invoice_items i WHERE i.service_id = d.id)
   AND NOT EXISTS (SELECT 1 FROM public.quote_items i WHERE i.service_id = d.id);

-- 0b. Servicios que esa versión creó con otra clave: pasan a la de este
--     catálogo y así se reusan (después se renombran y mueven de sección).
UPDATE public.service_catalog sc
   SET external_id = 'ci-orden:svc:' || v.new_key
  FROM (VALUES
    ('biomodelo-maxilar',      'bio-maxilar'),
    ('biomodelo-mandibula',    'bio-mandibula'),
    ('biomodelo-region',       'bio-region'),
    ('biomodelo-craneo',       'bio-craneo'),
    ('planeamiento-implantes', 'servicio-planeamiento')
  ) AS v (old_key, new_key)
 WHERE sc.external_id = 'ci-orden:svc:' || v.old_key
   AND NOT EXISTS (SELECT 1 FROM public.service_catalog x
                    WHERE x.external_id = 'ci-orden:svc:' || v.new_key);

-- 0c. Opciones de esa versión que este catálogo no tiene (las variantes
--     ahora son servicios).
DELETE FROM public.study_order_options
 WHERE external_id IN (SELECT 'ci-orden:opt:' || c FROM unnest(ARRAY[
       'con-conductometria', 'tele-perfil', 'tele-frontal',
       'cefalo-ricketts', 'cefalo-ricketts-resumido', 'cefalo-mcnamara', 'cefalo-gnathos',
       'cefalo-roth-jarabak', 'cefalo-bjork-jarabak', 'cefalo-trevisi', 'cefalo-steiner-tweed',
       'cefalo-vto', 'cefalo-otros',
       'foto-todas', 'foto-rostro-frente', 'foto-perfil', 'foto-rostro-sonrisa', 'foto-tres-cuartos',
       'foto-2-oclusales', 'foto-2-llaves-oclusion', 'foto-oclusion-frente', 'foto-overjet-overbite',
       'foto-anterior-inoclusion', 'foto-contactos-oclusales', 'foto-dinamica',
       'modelo-ortodoncia', 'modelo-ortopedia',
       'modelo-informe-bolton', 'modelo-informe-moyers', 'modelo-informe-medidas',
       'alineadores-bimaxilar', 'alineadores-maxilar', 'alineadores-mandibula',
       'tomo-maxilar-completo', 'tomo-mandibula-completa', 'tomo-craneo-completo',
       'tomo-hemiarco', 'tomo-1-3-piezas']) c);

-- 0d. Esa versión pasó "Otro estudio cefalométrico" a Radiografías
--     extraorales: vuelve a su sección.
UPDATE public.study_order_options
   SET section_code = 'CEFALO'
 WHERE external_id = 'ci-orden:opt:estudio-cefalo-compu-otros'
   AND section_code IS DISTINCT FROM 'CEFALO';

-- -----------------------------------------------------------------------
-- 1. Secciones: las 12 del formulario web, las 2 del impreso y la de agenda
-- -----------------------------------------------------------------------
INSERT INTO public.miscellaneous_categories (code, name, description, category_type, is_active, external_id)
SELECT c.code, c.name, c.description, 'income', true, c.external_id
  FROM (VALUES
    (1,  'RX-INTRA',  'Radiografías intrabucales',                      'ci-orden:cat:RX-INTRA'),
    (2,  'EST-EXTRA', 'Otros estudios extraorales',                     'ci-orden:cat:EST-EXTRA'),
    (3,  'RX-EXTRA',  'Radiografías extraorales',                       'ci-orden:cat:RX-EXTRA'),
    (4,  'CEFALO',    'Estudios cefalométricos computarizados',         'ci-orden:cat:CEFALO'),
    (5,  'FOTO',      'Fotografías',                                    'ci-orden:cat:FOTO'),
    (6,  'MOD-DIG',   'Modelos digitales',                              'ci-orden:cat:MOD-DIG'),
    (7,  'ALINEA',    'Ortodoncia invisible (alineadores)',             'ci-orden:cat:ALINEA'),
    (8,  'CONEBEAM',  'Tomografía computarizada volumétrica Cone Beam', 'ci-orden:cat:CONEBEAM'),
    (9,  'CIR-GUIA',  'Cirugía guiada para implantes',                  'ci-orden:cat:CIR-GUIA'),
    (10, 'M3DMIX',    'Realidad virtual M3DMIX',                        'ci-orden:cat:M3DMIX'),
    (11, 'ECO',       'Ecografías',                                     'ci-orden:cat:ECO'),
    (12, 'OTROS-SRV', 'Otros servicios',                                'ci-orden:cat:OTROS-SRV'),
    (13, 'RESO-MAG',  'Resonancias magnéticas',                         'ci-orden:cat:RESO-MAG'),
    (14, 'IMP-3D',    'Impresión 3D (biomodelos)',                      'ci-orden:cat:IMP-3D'),
    (15, 'AGENDA',    'Servicios de agenda',                            'ci-agenda:cat:AGENDA')
  ) AS v (n, code, name, external_id)
  CROSS JOIN LATERAL (SELECT v.code, v.name, v.external_id,
         CASE WHEN v.code = 'AGENDA'
              THEN 'Servicios de la agenda de la clínica que no son una casilla de la orden de estudio.'
              ELSE 'Sección "' || v.name || '" de la orden de estudio.' END AS description) c
 WHERE NOT EXISTS (
   SELECT 1 FROM public.miscellaneous_categories m
    WHERE m.external_id = c.external_id
       OR (lower(m.name) = lower(c.name) AND m.external_id IS NULL)
 )
 ORDER BY v.n;

-- -----------------------------------------------------------------------
-- 2. Una casilla = un servicio
-- -----------------------------------------------------------------------
--   key        external_id del servicio: ci-orden:svc:<key>
--   name       nombre del formulario
--   old_names  nombres con los que la clínica tiene ese mismo servicio
CREATE TEMP TABLE so_form_services (
    key         text PRIMARY KEY,
    name        text NOT NULL,
    section     text NOT NULL,
    duration    int  NOT NULL,
    description text,
    color       text,
    old_names   text[] NOT NULL DEFAULT '{}',
    sort        int  NOT NULL,
    service_id  int
) ON COMMIT DROP;

INSERT INTO so_form_services (key, name, section, duration, description, color, old_names, sort) VALUES
    -- Radiografías intrabucales
    ('conductimetria',        'Con conductimetría',                          'RX-INTRA',  15, NULL, '#3B82F6', '{}', 1),
    ('periapical',            'Periapical',                                  'RX-INTRA',  10, NULL, '#3B82F6', '{}', 2),
    ('periapical-completo',   'Relevamiento periapical completo',            'RX-INTRA',  30, NULL, '#3B82F6', '{}', 3),
    ('bitewing',              'Bitewing',                                    'RX-INTRA',  10, NULL, '#3B82F6', '{BITEWINGS}', 4),
    ('oclusal',               'Oclusal',                                     'RX-INTRA',  10, NULL, '#3B82F6', '{OCLUSAL}', 5),
    -- Otros estudios extraorales
    ('ATM',                   'ATM (Boca abierta y cerrada) (LAMINOGRAFÍA)', 'EST-EXTRA', 20, NULL, '#6366F1', '{}', 10),
    ('sub-m-vertex',          'Sub mentón Vertex',                           'EST-EXTRA', 15, NULL, '#6366F1', '{}', 11),
    ('mano-puno',             'Mano y puño (Carpal)',                        'EST-EXTRA', 15, NULL, '#6366F1', '{CARPAL}', 12),
    -- Documentación para ortodoncia: radiografías extraorales
    ('opt',                   'Panorámica (OPT)',                            'RX-EXTRA',  10, NULL, '#0EA5E9', '{OPT}', 20),
    ('telerradio-perfil',     'Telerradiografía Perfil',                     'RX-EXTRA',  10, NULL, '#0EA5E9', '{"TELERADIOGRAFIA PERFIL O FRONTAL"}', 21),
    ('telerradio-frontal',    'Telerradiografía Frontal',                    'RX-EXTRA',  10, NULL, '#0EA5E9', '{}', 22),
    -- Estudios cefalométricos computarizados
    ('ricketts',              'Ricketts',                                    'CEFALO',    15, NULL, '#8B5CF6', '{}', 30),
    ('ricketts-resumido',     'Ricketts Resumido',                           'CEFALO',    15, NULL, '#8B5CF6', '{}', 31),
    ('mcnamara',              'Mcnamara',                                    'CEFALO',    15, NULL, '#8B5CF6', '{}', 32),
    ('funcacion-gnathos',     'Fundación Gnathos',                           'CEFALO',    15, NULL, '#8B5CF6', '{}', 33),
    ('roth-jarabak',          'Roth Jarabak',                                'CEFALO',    15, NULL, '#8B5CF6', '{}', 34),
    ('bjork',                 'Bjork Jarabak',                               'CEFALO',    15, NULL, '#8B5CF6', '{}', 35),
    ('trevis',                'Trevis',                                      'CEFALO',    15, NULL, '#8B5CF6', '{}', 36),
    ('steiner',               'Steiner Tweed',                               'CEFALO',    15, NULL, '#8B5CF6', '{}', 37),
    ('vto',                   'VTO',                                         'CEFALO',    20, NULL, '#8B5CF6', '{}', 38),
    -- Fotografías
    ('fotografias-todas',     'Todas las fotografías',                       'FOTO',      30, NULL, '#EC4899', '{}', 40),
    ('ft-rostro-frente',      'Rostro frente',                               'FOTO',      10, NULL, '#EC4899', '{}', 41),
    ('ft-perfil',             'Perfil',                                      'FOTO',      10, NULL, '#EC4899', '{}', 42),
    ('ft-rostro-sonrisa',     'Rostro sonrisa',                              'FOTO',      10, NULL, '#EC4899', '{}', 43),
    ('ft-tres-cuartos',       '3/4 perfil',                                  'FOTO',      10, NULL, '#EC4899', '{}', 44),
    ('ft-oclusal-2',          '2 oclusales',                                 'FOTO',      10, NULL, '#EC4899', '{}', 45),
    ('ft-llave-oclusion',     '2 llaves de oclusión',                        'FOTO',      10, NULL, '#EC4899', '{}', 46),
    ('ft-overjet',            '2 overjet/overbite',                          'FOTO',      10, NULL, '#EC4899', '{}', 47),
    ('ft-oclusion',           '1 anterior en inoclusión',                    'FOTO',      10, NULL, '#EC4899', '{}', 48),
    ('ft-oclusion-frente',    '1 oclusión frente',                           'FOTO',      10, NULL, '#EC4899', '{}', 49),
    ('contacto-oclusal',      'con contacto oclusales',                      'FOTO',      10, NULL, '#EC4899', '{}', 50),
    ('ft-dinamica',           'foto en dinámica',                            'FOTO',      15, NULL, '#EC4899', '{}', 51),
    -- Modelos digitales (con visualizador 3D)
    ('Ortodoncia',            'Ortodoncia',                                  'MOD-DIG',   30, NULL, '#14B8A6', '{}', 60),
    ('Ortopedia',             'Ortopedia',                                   'MOD-DIG',   30, NULL, '#14B8A6', '{}', 61),
    ('modelo-digital',        'Modelo digital',                              'MOD-DIG',   30, 'Del formulario impreso vigente.', '#14B8A6', '{}', 62),
    ('modelo-digital-informe','Modelo digital con informe',                  'MOD-DIG',   30, 'Del formulario impreso vigente: informe Bolton, Moyers y medidas dentarias.', '#14B8A6', '{}', 63),
    ('diagnosticobolton',     'Diagnóstico bolton',                          'MOD-DIG',   15, NULL, '#14B8A6', '{}', 64),
    ('diagnosticomoyers',     'Diagnóstico Moyers',                          'MOD-DIG',   15, NULL, '#14B8A6', '{}', 65),
    ('diagnosticodentarias',  'Diagnóstico Medidas dentarias',               'MOD-DIG',   15, NULL, '#14B8A6', '{}', 66),
    ('modelo-zocalados',      'Impresión de modelos zocalados',              'MOD-DIG',   30, NULL, '#14B8A6', '{}', 67),
    ('modelos-trabajo',       'Impresión de modelos de trabajo',             'MOD-DIG',   30, NULL, '#14B8A6', '{}', 68),
    ('duplicado-yeso',        'Duplicado en yeso',                           'MOD-DIG',   30, NULL, '#14B8A6', '{}', 69),
    ('modelo-articulado',     'Modelos articulados con bisagra posterior',   'MOD-DIG',   40, NULL, '#14B8A6', '{}', 70),
    -- Ortodoncia invisible (alineadores)
    ('ortodoncia-bimaxilar',  'Bimaxilar',                                   'ALINEA',    45, NULL, '#10B981', '{}', 80),
    ('ortodoncia-maxilar',    'Maxilar',                                     'ALINEA',    40, NULL, '#10B981', '{}', 81),
    ('ortodoncia-mandibula',  'Mandíbula',                                   'ALINEA',    40, NULL, '#10B981', '{}', 82),
    -- Tomografía computarizada volumétrica Cone Beam
    ('maxilar-completo',      'Maxilar completo',                            'CONEBEAM',  20, NULL, '#F59E0B', '{}', 90),
    ('mandibula-completa',    'Mandíbula completa',                          'CONEBEAM',  20, NULL, '#F59E0B', '{}', 91),
    ('craneo-completo',       'Cráneo completo',                             'CONEBEAM',  25, 'Del formulario impreso vigente.', '#F59E0B', '{}', 92),
    ('hemiarco',              'Hemiarco',                                    'CONEBEAM',  20, NULL, '#F59E0B', '{}', 93),
    ('tomo-piezas',           '1 a 3 piezas',                                'CONEBEAM',  15, NULL, '#F59E0B', '{}', 94),
    -- Cirugía guiada para implantes
    ('servicio-tomografia',   'Tomografía',                                  'CIR-GUIA',  20, NULL, '#EF4444', '{}', 100),
    ('servicio-escaneo',      'Escaneo',                                     'CIR-GUIA',  30, NULL, '#EF4444', '{}', 101),
    ('servicio-planeamiento', 'Planeamiento',                                'CIR-GUIA',  60, 'Trabajo de laboratorio: no ocupa sillón.', '#EF4444', '{}', 102),
    ('guia-precision',        'Guía de precisión',                           'CIR-GUIA',  60, NULL, '#EF4444', '{"GUIA PRESICION"}', 103),
    ('guia-fresa',            'Guía de fresa iniciadora',                    'CIR-GUIA',  45, NULL, '#EF4444', '{"GUIA INICIADORA"}', 104),
    -- Realidad virtual M3DMIX
    ('m3dmix-tercer-molar',   'Tercer molar',                                'M3DMIX',    30, NULL, '#A855F7', '{}', 110),
    ('m3dmix-patologia',      'Patología',                                   'M3DMIX',    30, NULL, '#A855F7', '{}', 111),
    ('m3dmix-mandibular',     'Nervio mandibular',                           'M3DMIX',    30, NULL, '#A855F7', '{}', 112),
    ('m3dmix-maxilares-implantes','Maxilares e implantes',                   'M3DMIX',    30, NULL, '#A855F7', '{}', 113),
    -- Ecografías
    ('eco-atm',               'ATM',                                         'ECO',       20, NULL, '#06B6D4', '{"ECOGRAFIA DE ATM"}', 120),
    ('eco-partes-blandas',    'Partes blandas',                              'ECO',       20, NULL, '#06B6D4', '{}', 121),
    -- Resonancias magnéticas (orden impresa)
    ('rm-atm',                'Resonancia magnética ATM',                    'RESO-MAG',  30, 'Del formulario impreso vigente.', '#0891B2', '{}', 130),
    ('rm-partes-blandas',     'Resonancia magnética partes blandas',         'RESO-MAG',  30, 'Del formulario impreso vigente.', '#0891B2', '{}', 131),
    -- Impresión 3D (biomodelos) (orden impresa)
    ('bio-maxilar',           'Biomodelo maxilar superior',                  'IMP-3D',    30, 'Del formulario impreso vigente.', '#84CC16', '{}', 140),
    ('bio-mandibula',         'Biomodelo mandíbula',                         'IMP-3D',    30, 'Del formulario impreso vigente.', '#84CC16', '{}', 141),
    ('bio-region',            'Biomodelo región de interés',                 'IMP-3D',    30, 'Del formulario impreso vigente.', '#84CC16', '{}', 142),
    ('bio-craneo',            'Biomodelo cráneo completo',                   'IMP-3D',    30, 'Del formulario impreso vigente.', '#84CC16', '{}', 143),
    -- Otros servicios
    ('solo-escaneo',          'Sólo escaneo',                                'OTROS-SRV', 30, NULL, '#64748B', '{ESCANEO}', 150),
    ('DOE',                   'Placa neuromiorelajante/DOE',                 'OTROS-SRV', 45, 'Escaneado bucal + Planeamiento + Placa impresa', '#64748B', '{PNMR}', 151),
    ('DAM',                   'Dispositivo avance mandibular (DAM)',         'OTROS-SRV', 45, NULL, '#64748B', '{DAM}', 152),
    ('diseno-sonrisa',        'Diseño sonrisa e impresión en resina mockup', 'OTROS-SRV', 60, 'Fotografías + Escaneo bucal + Diseño + Impresión modelo', '#64748B', '{}', 153),
    ('escaneo-ortodoncia-placas','Escaneo final de ortodoncia + placas de contención','OTROS-SRV', 45, NULL, '#64748B', '{}', 154),
    ('placas-blanqueamiento', 'Placas de blanqueamiento',                    'OTROS-SRV', 40, 'Escaneo bucal + Impresión de modelo + placas', '#64748B', '{}', 155),
    ('perioguide',            'Perioguide para cirugía gingival',            'OTROS-SRV', 60, 'Escaneo bucal + Impresión de modelo + guías', '#64748B', '{PERIOGUIDE}', 156),
    ('cirugia-ortognatica',   'Planeamiento cirugía ortognática',            'OTROS-SRV', 90, 'Escaneo bucal + tomografía + planeamiento + Splits', '#64748B', '{ORTOGNATICA}', 157),
    ('endoguide',             'Endoguide',                                   'OTROS-SRV', 60, 'Tomografía + escaneo + planeamiento + guía impresa', '#64748B', '{ENDOGUIA}', 158),
    ('protector-bucal',       'Protector bucal',                             'OTROS-SRV', 40, 'Escaneo + modelo + protector bucal', '#64748B', '{}', 159);

-- 2a. El servicio que ya existe, en tres pasadas y sin tomar nunca uno que
--     ya tenga otra casilla:
--       1. por external_id, o con el nombre del formulario en su sección;
--       2. por uno de los nombres con que lo tiene la clínica;
--       3. con el nombre del formulario en otra sección de la orden.
--     Los nombres se comparan sin mayúsculas ni espacios de más (la clínica
--     tiene 'ESCANEO ', que es "Sólo escaneo" y no el "Escaneo" de cirugía
--     guiada).
UPDATE so_form_services f
   SET service_id = (
       SELECT sc.id
         FROM public.service_catalog sc
         LEFT JOIN public.miscellaneous_categories mc ON mc.id = sc.category_id
        WHERE sc.external_id = 'ci-orden:svc:' || f.key
           OR (lower(btrim(sc.name)) = lower(f.name) AND mc.external_id = 'ci-orden:cat:' || f.section)
        ORDER BY (sc.external_id = 'ci-orden:svc:' || f.key) DESC NULLS LAST, sc.id
        LIMIT 1);

UPDATE so_form_services f
   SET service_id = (
       SELECT sc.id
         FROM public.service_catalog sc
        WHERE lower(btrim(sc.name)) = ANY (SELECT lower(n) FROM unnest(f.old_names) n)
          AND sc.id NOT IN (SELECT service_id FROM so_form_services WHERE service_id IS NOT NULL)
        ORDER BY sc.id
        LIMIT 1)
 WHERE f.service_id IS NULL;

UPDATE so_form_services f
   SET service_id = (
       SELECT sc.id
         FROM public.service_catalog sc
         JOIN public.miscellaneous_categories mc ON mc.id = sc.category_id
        WHERE lower(btrim(sc.name)) = lower(f.name)
          AND mc.external_id LIKE 'ci-orden:cat:%'
          AND sc.id NOT IN (SELECT service_id FROM so_form_services WHERE service_id IS NOT NULL)
        ORDER BY sc.id
        LIMIT 1)
 WHERE f.service_id IS NULL;

-- 2b. Renombrar al nombre del formulario y llevarlo a su sección. Si el
--     nombre ya lo usa otro servicio (el nombre es único), se le suma la
--     sección entre paréntesis y el ajeno no se toca.
UPDATE public.service_catalog sc
   SET name        = CASE WHEN EXISTS (SELECT 1 FROM public.service_catalog x
                                        WHERE x.id <> sc.id AND lower(btrim(x.name)) = lower(f.name))
                          THEN f.name || ' (' || mc.name || ')' ELSE f.name END,
       category_id = mc.id,
       category    = mc.name
  FROM so_form_services f
  JOIN public.miscellaneous_categories mc ON mc.external_id = 'ci-orden:cat:' || f.section
 WHERE sc.id = f.service_id
   AND (sc.name NOT IN (f.name, f.name || ' (' || mc.name || ')')
        OR sc.category_id IS DISTINCT FROM mc.id
        OR sc.category IS DISTINCT FROM mc.name);

-- 2c. Crear las casillas que faltan.
INSERT INTO public.service_catalog
       (name, description, category, category_id, duration_minutes, price,
        currency, is_active, is_sales, color, service_type, external_id)
SELECT CASE WHEN EXISTS (SELECT 1 FROM public.service_catalog x WHERE lower(btrim(x.name)) = lower(f.name))
            THEN f.name || ' (' || mc.name || ')' ELSE f.name END,
       f.description, mc.name, mc.id, f.duration, 0,
       'UYU', true, true, f.color::color_hex, 'single', 'ci-orden:svc:' || f.key
  FROM so_form_services f
  JOIN public.miscellaneous_categories mc ON mc.external_id = 'ci-orden:cat:' || f.section
 WHERE f.service_id IS NULL
 ORDER BY f.sort;

UPDATE so_form_services f
   SET service_id = sc.id
  FROM public.service_catalog sc
 WHERE f.service_id IS NULL
   AND sc.external_id = 'ci-orden:svc:' || f.key;

-- 2d. Lo que queda en las secciones de la orden y no es una casilla pasa a
--     "Servicios de agenda": sigue en la agenda, fuera del formulario.
UPDATE public.service_catalog sc
   SET category_id = ag.id,
       category    = ag.name
  FROM public.miscellaneous_categories mc,
       public.miscellaneous_categories ag
 WHERE mc.id = sc.category_id
   AND mc.external_id LIKE 'ci-orden:cat:%'
   AND ag.external_id = 'ci-agenda:cat:AGENDA'
   AND sc.id NOT IN (SELECT service_id FROM so_form_services WHERE service_id IS NOT NULL);

-- 2e. Las secciones que creó la primera versión (RM, BIOMOD) quedaron
--     vacías: sus servicios ahora están en RESO-MAG e IMP-3D.
DELETE FROM public.miscellaneous_categories mc
 WHERE mc.external_id IN ('ci-orden:cat:RM', 'ci-orden:cat:BIOMOD')
   AND NOT EXISTS (SELECT 1 FROM public.service_catalog sc WHERE sc.category_id = mc.id)
   AND NOT EXISTS (SELECT 1 FROM public.miscellaneous_transactions t WHERE t.category_id = mc.id);

-- -----------------------------------------------------------------------
-- 3. Opciones de la orden colgadas de su servicio (071 + orden impresa)
-- -----------------------------------------------------------------------
INSERT INTO public.study_order_options
       (option_kind, code, label, section_code, service_id, group_code, input_type, sort_order, is_active, external_id)
SELECT 'modifier', v.code, v.label, v.section, f.service_id, v.grp, 'checkbox', v.sort, true, 'ci-orden:opt:' || v.code
  FROM (VALUES
    ('telerradio-frontal-analisis', 'Con análisis',         'RX-EXTRA',  'telerradio-frontal',        NULL,      0),
    ('frankfort',                   'Plano de Frankfort',   'RX-EXTRA',  'telerradio-perfil',         'tecnica', 1),
    ('horizontal-verdadero',        'Horizontal verdadero', 'RX-EXTRA',  'telerradio-perfil',         'tecnica', 2),
    ('labios-reposo',               'Labios en reposo',     'RX-EXTRA',  'telerradio-perfil',         'tecnica', 3),
    ('labios-contacto',             'Labios en contacto',   'RX-EXTRA',  'telerradio-perfil',         'tecnica', 4),
    ('mordida-constructiva',        'Mordida constructiva', 'MOD-DIG',   'modelos-trabajo',           NULL,      5),
    ('escaneo-superior',            'SUPERIOR',             'OTROS-SRV', 'escaneo-ortodoncia-placas', 'arcada',  6),
    ('escaneo-inferior',            'INFERIOR',             'OTROS-SRV', 'escaneo-ortodoncia-placas', 'arcada',  7),
    ('escaneo-placa-75',            '0.75mm',               'OTROS-SRV', 'escaneo-ortodoncia-placas', 'espesor', 8),
    ('escaneo-placa-1',             '1mm',                  'OTROS-SRV', 'escaneo-ortodoncia-placas', 'espesor', 9),
    ('escaneo-placa-15',            '1.5mm',                'OTROS-SRV', 'escaneo-ortodoncia-placas', 'espesor', 10),
    ('escaneo-recto',               'RECTO',                'OTROS-SRV', 'escaneo-ortodoncia-placas', 'borde',   11),
    ('escaneo-festoneado',          'FESTONEADO',           'OTROS-SRV', 'escaneo-ortodoncia-placas', 'borde',   12),
    ('placas-superior',             'SUPERIOR',             'OTROS-SRV', 'placas-blanqueamiento',     'arcada',  13),
    ('placas-inferior',             'INFERIOR',             'OTROS-SRV', 'placas-blanqueamiento',     'arcada',  14),
    ('escaneo-placa-040',           '0.40mm',               'OTROS-SRV', 'escaneo-ortodoncia-placas', 'espesor', 42),
    ('escaneo-placa-060',           '0.60mm',               'OTROS-SRV', 'escaneo-ortodoncia-placas', 'espesor', 43),
    ('placas-recto',                'RECTO',                'OTROS-SRV', 'placas-blanqueamiento',     'borde',   44),
    ('placas-festoneado',           'FESTONEADO',           'OTROS-SRV', 'placas-blanqueamiento',     'borde',   45)
  ) AS v (code, label, section, svc, grp, sort)
  JOIN so_form_services f ON f.key = v.svc
ON CONFLICT (external_id) DO UPDATE
   SET option_kind  = EXCLUDED.option_kind,
       code         = EXCLUDED.code,
       label        = EXCLUDED.label,
       section_code = EXCLUDED.section_code,
       service_id   = EXCLUDED.service_id,
       group_code   = EXCLUDED.group_code,
       input_type   = EXCLUDED.input_type,
       sort_order   = EXCLUDED.sort_order,
       is_active    = true;

-- -----------------------------------------------------------------------
-- 4. Verificación
-- -----------------------------------------------------------------------
DO $$
DECLARE
    faltan text;
BEGIN
    -- Toda casilla tiene un servicio activo, en su sección.
    SELECT string_agg(f.name, ', ' ORDER BY f.sort)
      INTO faltan
      FROM so_form_services f
      LEFT JOIN public.service_catalog sc ON sc.id = f.service_id
      LEFT JOIN public.miscellaneous_categories mc ON mc.id = sc.category_id
     WHERE sc.id IS NULL OR sc.is_active IS NOT TRUE
        OR mc.external_id IS DISTINCT FROM 'ci-orden:cat:' || f.section;
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION '[study-orders] Casillas sin servicio activo en su sección: %', faltan;
    END IF;

    -- En las secciones de la orden no queda nada que no sea una casilla.
    SELECT string_agg(sc.name, ', ' ORDER BY sc.name)
      INTO faltan
      FROM public.service_catalog sc
      JOIN public.miscellaneous_categories mc ON mc.id = sc.category_id
     WHERE mc.external_id LIKE 'ci-orden:cat:%'
       AND sc.id NOT IN (SELECT service_id FROM so_form_services);
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION '[study-orders] Servicios en la orden que no son una casilla: %', faltan;
    END IF;

    -- Todas las opciones con servicio.
    SELECT string_agg(o.code, ', ' ORDER BY o.code)
      INTO faltan
      FROM public.study_order_options o
     WHERE o.option_kind = 'modifier' AND o.is_active
       AND o.service_id IS NULL
       AND o.code NOT IN ('tomo-sin-separacion') AND o.code NOT LIKE 'est-tipo-%';
    IF faltan IS NOT NULL THEN
        RAISE EXCEPTION '[study-orders] Opciones sin su servicio: %', faltan;
    END IF;

    -- Nombres que quedaron con la sección agregada (otro servicio ya los usaba).
    SELECT string_agg(sc.name, ', ' ORDER BY sc.name)
      INTO faltan
      FROM so_form_services f
      JOIN public.service_catalog sc ON sc.id = f.service_id
     WHERE sc.name <> f.name;
    IF faltan IS NOT NULL THEN
        RAISE NOTICE '[study-orders] Casillas con la sección en el nombre (otro servicio usa ese nombre): %', faltan;
    END IF;

    RAISE NOTICE '[study-orders] Orden de estudio: % casillas en % secciones, % opciones; % servicios en "Servicios de agenda".',
        (SELECT count(*) FROM so_form_services),
        (SELECT count(DISTINCT section) FROM so_form_services),
        (SELECT count(*) FROM public.study_order_options WHERE is_active),
        (SELECT count(*) FROM public.service_catalog sc
           JOIN public.miscellaneous_categories mc ON mc.id = sc.category_id
          WHERE mc.external_id = 'ci-agenda:cat:AGENDA');
END $$;

COMMIT;

-- =====================================================================
-- Rollback manual: los nombres viejos de los servicios renombrados están en
-- la cabecera; los servicios de "Servicios de agenda" estaban en la sección
-- de la orden que tenían antes (verlo en el backup). Los creados acá llevan
-- external_id 'ci-orden:svc:<key>' y precio 0; se pueden borrar sólo si no
-- tienen citas ni órdenes.
-- =====================================================================
