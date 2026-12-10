-- =====================================================================
-- Imagen Lab — BORRADOR del diccionario de productos (datos)
--
--   Requiere la 194. Diseño: docs/imagenlab-solicitud-pedido-diseno.md §4.
--   Para validar con el Lab: docs/imagenlab-diccionario-borrador.xlsx
--
--   Fuentes: L01.1 (GAP-00/01), v4 §2.3 (plazos), planilla SEGUIMIENTO LAB
--   2026 y artículos de FacturApp del ramo Imagen Labs (13).
--
--   · Sólo agrega lo que falta: re-ejecutarla no pisa lo que el Lab haya
--     corregido (pero sí repone lo que se haya borrado: para sacar algo del
--     catálogo, desactivarlo).
--   · Los artículos se buscan por código dentro del ramo 13. Los que no
--     estén importados se avisan con WARNING: importar artículos y
--     re-ejecutar (p. ej. DAP "DOE con aleta palatina", creado el 02/12).
--   · Repeticiones: sólo DOE y DAM tienen artículo propio ($ 0). En el resto
--     no se propone ninguno, para no cobrar una repetición por error.
--   · default_quantity 2 en una regla main = el artículo se cobra por
--     maxilar y el trabajo es bimaxilar.
--
--   Idempotente: se puede re-ejecutar.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Convenios
-- ---------------------------------------------------------------------
INSERT INTO public.lab_agreements (code, name) VALUES
    ('setif',                  'SETIF'),
    ('seguro-americano',       'Seguro Americano'),
    ('reddentis',              'RedDentis'),
    ('clinica-sofia',          'Clínica Sofía'),
    ('fondo-soc-construccion', 'Fondo Social de la Construcción')
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------
-- 2. Especificaciones y opciones
-- ---------------------------------------------------------------------
INSERT INTO public.lab_attributes (code, label, input_type, unit, min_value, max_value) VALUES
    ('maxilar',               'Maxilar',                  'select', NULL, NULL, NULL),
    ('tipo-oclusion',         'Tipo de oclusión',         'text',   NULL, NULL, NULL),
    ('tipo-doe',              'Tipo de DOE',              'select', NULL, NULL, NULL),
    ('alcance',               'Qué se hace',              'select', NULL, NULL, NULL),
    ('grosor',                'Grosor',                   'select', 'mm', NULL, NULL),
    ('corte',                 'Corte',                    'select', NULL, NULL, NULL),
    ('recorte',               'Recorte',                  'select', NULL, NULL, NULL),
    ('color',                 'Color',                    'text',   NULL, NULL, NULL),
    ('tipo-planificacion',    'Tipo de planificación',    'select', NULL, NULL, NULL),
    ('numeros-alineadores',   'Números de alineadores',   'text',   NULL, NULL, NULL),
    ('etapa-dam',             'Etapa del DAM',            'select', NULL, NULL, NULL),
    ('avance-mm',             'Avance mandibular',        'number', 'mm', 0, 20),
    ('descenso-mm',           'Descenso mandibular',      'number', 'mm', 0, 20),
    ('sistema-implante',      'Sistema de implante',      'select', NULL, NULL, NULL),
    ('fecha-cirugia',         'Fecha de cirugía',         'date',   NULL, NULL, NULL),
    ('tipo-modelo',           'Tipo de modelo',           'select', NULL, NULL, NULL),
    ('escaneo-para',          'Escaneo para',             'select', NULL, NULL, NULL),
    ('presentacion',          'Presentación',             'select', NULL, NULL, NULL),
    ('material',              'Material',                 'select', NULL, NULL, NULL),
    ('soporte',               'Soporte',                  'select', NULL, NULL, NULL),
    ('tipo-encerado',         'Tipo de encerado',         'select', NULL, NULL, NULL),
    ('refuerzo-metalico',     'Refuerzo metálico',        'select', NULL, NULL, NULL),
    ('tipo-protesis-parcial', 'Tipo de prótesis parcial', 'select', NULL, NULL, NULL),
    ('estructura',            'Estructura a imprimir',    'select', NULL, NULL, NULL)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.lab_attribute_options (attribute_id, code, label, sort_order)
SELECT a.id, v.code, v.label, v.ord
  FROM (VALUES
    ('maxilar', 'superior',  'Superior',  10),
    ('maxilar', 'inferior',  'Inferior',  20),
    ('maxilar', 'bimaxilar', 'Bimaxilar', 30),
    ('tipo-doe', 'convencional',   'Convencional',       10),
    ('tipo-doe', 'aleta-palatina', 'Con aleta palatina', 20),
    ('alcance', 'completo',       'Trabajo completo', 10),
    ('alcance', 'solo-diseno',    'Solo diseño',      20),
    ('alcance', 'solo-impresion', 'Solo impresión',   30),
    ('grosor', '0.4',  '0,4 mm',  10),
    ('grosor', '0.6',  '0,6 mm',  20),
    ('grosor', '0.75', '0,75 mm', 30),
    ('grosor', '0.8',  '0,8 mm',  40),
    ('grosor', '1',    '1 mm',    50),
    ('grosor', '1.5',  '1,5 mm',  60),
    ('grosor', '2',    '2 mm',    70),
    ('corte', 'recto',      'Recto',      10),
    ('corte', 'festoneado', 'Festoneado', 20),
    ('recorte', 'con-recorte', 'Con recorte', 10),
    ('recorte', 'sin-recorte', 'Sin recorte', 20),
    ('tipo-planificacion', 'digital',             'Planificación digital',               10),
    ('tipo-planificacion', 'plan-de-tratamiento', 'Planificación y plan de tratamiento', 20),
    ('tipo-planificacion', 'refinamiento',        'Refinamiento',                        30),
    ('etapa-dam', 'primera',   'Primera etapa',   10),
    ('etapa-dam', 'siguiente', 'Etapa siguiente', 20),
    ('etapa-dam', 'rediseno',  'Rediseño',        30),
    ('sistema-implante', 'neodent-gm', 'Neodent GM',       10),
    ('sistema-implante', 'neodent-cm', 'Neodent CM',       20),
    ('sistema-implante', 'alpha-bio',  'Alpha Bio',        30),
    ('sistema-implante', '3i',         '3i / Biomet',      40),
    ('sistema-implante', 'straumann',  'Straumann',        50),
    ('sistema-implante', 'pro3',       'Pro3',             60),
    ('sistema-implante', 'odontit',    'Odontit',          70),
    ('sistema-implante', 'arcsys',     'Arcsys',           80),
    ('sistema-implante', 'otro',       'Otro (indicarlo)', 90),
    ('tipo-modelo', 'comun',        'Común',                      10),
    ('tipo-modelo', 'operatoria',   'Para operatoria',            20),
    ('tipo-modelo', 'con-pines',    'Con pines laterales',        30),
    ('tipo-modelo', 'relacionados', 'Relacionados (laboratorio)', 40),
    ('escaneo-para', 'doe',  'DOE',          10),
    ('escaneo-para', 'dam',  'DAM',          20),
    ('escaneo-para', 'otro', 'Otro trabajo', 30),
    ('presentacion', 'unidad', 'Unidad',           10),
    ('presentacion', 'kit',    'Kit de 4 tamaños', 20),
    ('material', 'disilicato',             'Disilicato de litio',           10),
    ('material', 'zirconio',               'Zirconio monolítico',           20),
    ('material', 'zirconio-estratificado', 'Estratificada sobre zirconio',  30),
    ('material', 'feldespato',             'Feldespato',                    40),
    ('material', 'ceromero',               'Cerómero',                      50),
    ('material', 'resina-vita',            'Resina VITA',                   60),
    ('material', 'resina-permanente',      'Resina permanente',             70),
    ('material', 'impresa',                'Resina impresa',                80),
    ('material', 'pmma',                   'PMMA',                          90),
    ('material', 'acrilico',               'Acrílico',                     100),
    ('soporte', 'diente',   'Sobre diente',   10),
    ('soporte', 'implante', 'Sobre implante', 20),
    ('tipo-encerado', 'digital',   'Digital',                        10),
    ('tipo-encerado', 'impresion', 'Diagnóstico digital + impresión', 20),
    ('refuerzo-metalico', 'no', 'No', 10),
    ('refuerzo-metalico', 'si', 'Sí', 20),
    ('tipo-protesis-parcial', 'acrilico', 'Acrílico con retenedores', 10),
    ('tipo-protesis-parcial', 'flexible', 'Resina flexible',          20),
    ('tipo-protesis-parcial', 'placa',    'A placa',                  30),
    ('estructura', 'maxilar-mandibula', 'Maxilar / mandíbula',     10),
    ('estructura', 'macizo-facial',     'Maxilar y macizo facial', 20),
    ('estructura', 'craneo',            'Cráneo',                  30),
    ('estructura', 'perone-derecho',    'Peroné derecho',          40),
    ('estructura', 'perone-izquierdo',  'Peroné izquierdo',        50)
  ) AS v(attr, code, label, ord)
  JOIN public.lab_attributes a ON a.code = v.attr
ON CONFLICT (attribute_id, code) DO NOTHING;

-- ---------------------------------------------------------------------
-- 3. Familias y productos (files: "*" = obligatorio)
-- ---------------------------------------------------------------------
INSERT INTO public.lab_product_families (code, name, sort_order) VALUES
    ('placas-oclusales',  'Placas oclusales',        10),
    ('ortodoncia',        'Ortodoncia',              20),
    ('guias-quirurgicas', 'Guías quirúrgicas',       30),
    ('modelos',           'Modelos',                 40),
    ('rehabilitacion',    'Rehabilitación y diseño', 50),
    ('protesis',          'Prótesis removible',      60),
    ('biomodelos',        'Biomodelos y cirugía',    70)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.lab_products (family_id, code, name, standard_turnaround_hours, turnaround_business_hours,
                                 file_requirements, allows_teeth, teeth_required, sort_order)
SELECT f.id, v.code, v.name, v.hours, v.business,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('kind', rtrim(k, '*'), 'required', right(k, 1) = '*') ORDER BY o)
                   FROM unnest(string_to_array(v.files, ' ')) WITH ORDINALITY AS u(k, o)), '[]'::jsonb),
       v.teeth,
       -- L01.1: guías y rehabilitación piden las piezas
       v.code IN ('guia-iniciadora', 'guia-precision', 'guia-sin-anillos', 'cirugia-guiada', 'endoguia', 'guia-descubierta', 'corona', 'corona-provisoria', 'carilla', 'incrustacion', 'endocrown', 'agregado-piezas'),
       v.ord
  FROM (VALUES
    -- familia, código, nombre, plazo (h), hábiles, archivos, piezas, orden
    ('placas-oclusales', 'doe',                     'DOE (dispositivo ortopédico estabilizador)', 72,   true,  'stl*', false, 10),
    ('placas-oclusales', 'placa-blanqueamiento',    'Placa de blanqueamiento',                    48,   false, 'stl*', false, 20),
    ('placas-oclusales', 'protector-bucal',         'Protector bucal',                            48,   false, 'stl*', false, 30),
    ('placas-oclusales', 'plano-inclinado',         'Plano inclinado',                            NULL, false, 'stl*', false, 40),
    ('placas-oclusales', 'placa-reposicionamiento', 'Placa de reposicionamiento',                 NULL, false, 'stl*', false, 50),
    ('placas-oclusales', 'placa-ortosis',           'Placa de ortosis',                           NULL, false, 'stl*', false, 60),
    ('placas-oclusales', 'placa-estampada',         'Placa estampada individualizada',            NULL, false, 'stl*', false, 70),
    ('placas-oclusales', 'dispositivo-atm',         'Dispositivo de corrección de ATM',           NULL, false, 'stl*', false, 80),

    ('ortodoncia', 'planificacion-alineadores', 'Planificación de alineadores',           72,  false, 'stl* photo pdf', false, 10),
    ('ortodoncia', 'alineadores',               'Alineadores',                            168, false, 'stl',            false, 20),
    ('ortodoncia', 'contencion',                'Contención',                             48,  false, 'stl*',           false, 30),
    ('ortodoncia', 'estampado-recorte',         'Estampado',                              48,  false, 'stl',            false, 40),
    ('ortodoncia', 'dam',                       'DAM (dispositivo de avance mandibular)', 72,  false, 'stl*',           false, 50),

    ('guias-quirurgicas', 'guia-iniciadora',        'Guía iniciadora / piloto',                    72,   false, 'stl* dicom*',      true,  10),
    ('guias-quirurgicas', 'guia-precision',         'Guía de precisión',                           72,   false, 'stl* dicom*',      true,  20),
    ('guias-quirurgicas', 'guia-sin-anillos',       'Guía para implantes sin anillos',             72,   false, 'stl* dicom*',      true,  30),
    ('guias-quirurgicas', 'cirugia-guiada',         'Cirugía virtual, diseño e impresión de guía', NULL, false, 'stl* dicom*',      true,  40),
    ('guias-quirurgicas', 'endoguia',               'Endoguía',                                    72,   false, 'stl* dicom*',      true,  50),
    ('guias-quirurgicas', 'perioguia',              'Perioguía',                                   72,   false, 'stl* dicom photo', true,  60),
    ('guias-quirurgicas', 'guia-ortognatica',       'Guía ortognática',                            NULL, false, 'stl* dicom*',      false, 70),
    ('guias-quirurgicas', 'guia-elevacion-sinusal', 'Guía para elevación sinusal',                 72,   false, 'stl* dicom*',      true,  80),
    ('guias-quirurgicas', 'guia-descubierta',       'Guía para descubierta (punch)',               72,   false, 'stl* dicom*',      true,  90),
    ('guias-quirurgicas', 'guia-remodelado-oseo',   'Guía para remodelado óseo',                   72,   false, 'stl* dicom*',      true,  100),
    ('guias-quirurgicas', 'guia-tallado',           'Guía de tallado / mock-up',                   72,   false, 'stl*',             true,  110),
    ('guias-quirurgicas', 'guia-externa',           'Impresión de guía diseñada externamente',     NULL, false, 'stl*',             false, 120),

    ('modelos', 'modelo-trabajo',       'Modelo de trabajo',             NULL, false, 'stl*', false, 10),
    ('modelos', 'mordida-constructiva', 'Mordida constructiva',          48,   false, 'stl*', false, 20),
    ('modelos', 'modelo-zocalado',      'Modelos zocalados',             NULL, false, 'stl*', false, 30),
    ('modelos', 'modelo-articulado',    'Modelos articulados (bisagra)', NULL, false, 'stl*', false, 40),
    ('modelos', 'impresion-modelos',    'Impresión de modelos',          NULL, false, 'stl*', false, 50),
    ('modelos', 'duplicado-yeso',       'Duplicado en yeso',             NULL, false, '',     false, 60),
    ('modelos', 'cubeta-impresa',       'Cubeta impresa',                NULL, false, 'stl*', false, 70),
    ('modelos', 'cubeta-bebe',          'Cubetas para bebé',             NULL, false, '',     false, 80),
    ('modelos', 'escaneo',              'Escaneo',                       NULL, false, '',     false, 90),

    ('rehabilitacion', 'corona',            'Corona',                      336,  false, 'stl* photo',  true, 10),
    ('rehabilitacion', 'corona-provisoria', 'Corona provisoria',           NULL, false, 'stl* photo',  true, 20),
    ('rehabilitacion', 'carilla',           'Carilla',                     336,  false, 'stl* photo',  true, 30),
    ('rehabilitacion', 'incrustacion',      'Incrustación',                336,  false, 'stl* photo',  true, 40),
    ('rehabilitacion', 'endocrown',         'Endocrown',                   336,  false, 'stl* photo',  true, 50),
    ('rehabilitacion', 'diseno-sonrisa',    'Diseño de sonrisa y mock-up', 48,   false, 'stl* photo*', true, 60),
    ('rehabilitacion', 'encerado',          'Encerado',                    NULL, false, 'stl* photo',  true, 70),

    ('protesis', 'protesis-completa',   'Prótesis completa',             NULL, false, 'stl', false, 10),
    ('protesis', 'protesis-parcial',    'Prótesis parcial removible',    NULL, false, 'stl', true,  20),
    ('protesis', 'agregado-piezas',     'Agregado de piezas a prótesis', NULL, false, '',    true,  30),
    ('protesis', 'reparacion-protesis', 'Reparación de prótesis',        NULL, false, '',    false, 40),
    ('protesis', 'profilaxis-protesis', 'Profilaxis de prótesis',        NULL, false, '',    false, 50),

    ('biomodelos', 'biomodelo',                'Biomodelo',                     NULL, false, 'dicom*', false, 10),
    ('biomodelos', 'plastia-craneo',           'Plastia e impresión de cráneo', NULL, false, 'dicom*', false, 20),
    ('biomodelos', 'reconstruccion-mandibula', 'Reconstrucción de mandíbula',   NULL, false, 'dicom*', false, 30),
    ('biomodelos', 'guia-corte-perone',        'Guía de corte de peroné',       NULL, false, 'dicom*', false, 40),
    ('biomodelos', 'replica',                  'Réplica',                       NULL, false, '',       false, 50)
  ) AS v(family, code, name, hours, business, files, teeth, ord)
  JOIN public.lab_product_families f ON f.code = v.family
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------
-- 4. Matriz producto × especificación (GAP-01)
-- ---------------------------------------------------------------------
CREATE TEMP TABLE tmp_lab_matrix (
    product text, attr text, req boolean, allowed text, vis text, help text, ord int
) ON COMMIT DROP;

INSERT INTO tmp_lab_matrix VALUES
    -- producto, especificación, obligatoria, opciones (NULL = todas), visible_when, ayuda, orden
    ('doe', 'maxilar',       true,  NULL, NULL, NULL, 10),
    ('doe', 'tipo-oclusion', false, NULL, NULL, NULL, 20),
    ('doe', 'tipo-doe',      false, NULL, NULL, 'Vacío = convencional', 30),
    ('doe', 'alcance',       false, NULL, NULL, 'Vacío = trabajo completo', 40),
    ('placa-blanqueamiento', 'maxilar',    true,  NULL, NULL, NULL, 10),
    ('protector-bucal', 'color',           true,  NULL, NULL, NULL, 10),
    ('protector-bucal', 'maxilar',         false, 'superior inferior', NULL, NULL, 20),
    ('plano-inclinado', 'maxilar',         true,  NULL, NULL, NULL, 10),
    ('placa-reposicionamiento', 'maxilar', true,  NULL, NULL, NULL, 10),
    ('placa-ortosis', 'maxilar',           true,  NULL, NULL, NULL, 10),
    ('placa-estampada', 'maxilar',         true,  NULL, NULL, NULL, 10),
    ('placa-estampada', 'grosor',          false, NULL, NULL, NULL, 20),

    ('planificacion-alineadores', 'maxilar',            true, NULL, NULL, NULL, 10),
    ('planificacion-alineadores', 'tipo-planificacion', true, NULL, NULL, NULL, 20),
    ('alineadores', 'maxilar',             true,  NULL, NULL, NULL, 10),
    ('alineadores', 'numeros-alineadores', true,  NULL, NULL, 'Ej.: 4 y 5 sup e inf. La cantidad de la línea es el total de placas.', 20),
    ('alineadores', 'recorte',             false, NULL, NULL, 'Vacío = con recorte', 30),
    ('alineadores', 'corte',               false, NULL, '{"attr":"recorte","eq":"con-recorte"}', NULL, 40),
    ('contencion', 'maxilar', true, NULL, NULL, NULL, 10),
    ('contencion', 'grosor',  true, NULL, NULL, NULL, 20),
    ('contencion', 'corte',   true, NULL, NULL, NULL, 30),
    ('estampado-recorte', 'maxilar', true,  NULL, NULL, NULL, 10),
    ('estampado-recorte', 'recorte', true,  NULL, NULL, NULL, 20),
    ('estampado-recorte', 'grosor',  false, NULL, NULL, NULL, 30),
    ('estampado-recorte', 'corte',   false, NULL, '{"attr":"recorte","eq":"con-recorte"}', NULL, 40),
    ('dam', 'etapa-dam',   true,  NULL, NULL, NULL, 10),
    ('dam', 'maxilar',     false, NULL, NULL, 'Solo si se hace o se repite un maxilar', 20),
    ('dam', 'avance-mm',   false, NULL, NULL, NULL, 30),
    ('dam', 'descenso-mm', false, NULL, NULL, NULL, 40),

    ('guia-iniciadora',  'sistema-implante',    true,  NULL, NULL, NULL, 10),
    ('guia-iniciadora',  'fecha-cirugia',       true,  NULL, NULL, NULL, 20),
    ('guia-precision',   'sistema-implante',    true,  NULL, NULL, NULL, 10),
    ('guia-precision',   'fecha-cirugia',       true,  NULL, NULL, NULL, 20),
    ('guia-sin-anillos', 'sistema-implante',    true,  NULL, NULL, NULL, 10),
    ('guia-sin-anillos', 'fecha-cirugia',       true,  NULL, NULL, NULL, 20),
    ('cirugia-guiada',   'sistema-implante',    true,  NULL, NULL, NULL, 10),
    ('cirugia-guiada',   'fecha-cirugia',       true,  NULL, NULL, NULL, 20),
    ('guia-descubierta', 'sistema-implante',    false, NULL, NULL, NULL, 10),
    ('guia-descubierta', 'fecha-cirugia',       true,  NULL, NULL, NULL, 20),
    ('guia-elevacion-sinusal', 'fecha-cirugia', true,  NULL, NULL, NULL, 10),
    ('guia-remodelado-oseo',   'fecha-cirugia', true,  NULL, NULL, NULL, 10),
    ('guia-ortognatica',       'fecha-cirugia', true,  NULL, NULL, NULL, 10),
    ('perioguia',              'fecha-cirugia', false, NULL, NULL, NULL, 10),

    ('modelo-trabajo', 'maxilar',     true,  NULL, NULL, NULL, 10),
    ('modelo-trabajo', 'tipo-modelo', false, NULL, NULL, 'Vacío = común', 20),
    ('mordida-constructiva', 'avance-mm',   false, NULL, NULL, NULL, 10),
    ('mordida-constructiva', 'descenso-mm', false, NULL, NULL, NULL, 20),
    ('impresion-modelos', 'maxilar',             true,  NULL, NULL, NULL, 10),
    ('impresion-modelos', 'numeros-alineadores', false, NULL, NULL, 'Si son modelos de alineadores. La cantidad de la línea es el total de modelos.', 20),
    ('duplicado-yeso', 'maxilar',   false, NULL, NULL, NULL, 10),
    ('cubeta-impresa', 'maxilar',   true,  NULL, NULL, NULL, 10),
    ('cubeta-bebe', 'presentacion', true,  NULL, NULL, NULL, 10),
    ('escaneo', 'escaneo-para',     true,  NULL, NULL, NULL, 10),

    ('corona', 'material', true, 'disilicato zirconio zirconio-estratificado feldespato ceromero resina-vita resina-permanente impresa', NULL, NULL, 10),
    ('corona', 'color',            true, NULL, NULL, 'Ej.: A3', 20),
    ('corona', 'soporte',          true, NULL, NULL, NULL, 30),
    ('corona', 'sistema-implante', true, NULL, '{"attr":"soporte","eq":"implante"}', NULL, 40),
    ('corona-provisoria', 'material', true, 'impresa acrilico pmma', NULL, NULL, 10),
    ('corona-provisoria', 'color',    true, NULL, NULL, 'Ej.: A3', 20),
    ('carilla', 'material',      true, 'disilicato feldespato ceromero', NULL, NULL, 10),
    ('carilla', 'color',         true, NULL, NULL, 'Ej.: A3', 20),
    ('incrustacion', 'material', true, 'disilicato feldespato ceromero', NULL, NULL, 10),
    ('incrustacion', 'color',    true, NULL, NULL, 'Ej.: A3', 20),
    ('endocrown', 'material',    true, 'disilicato zirconio', NULL, NULL, 10),
    ('endocrown', 'color',       true, NULL, NULL, 'Ej.: A3', 20),
    ('diseno-sonrisa', 'maxilar', true, NULL, NULL, NULL, 10),
    ('encerado', 'tipo-encerado', true, NULL, NULL, NULL, 10),

    ('protesis-completa', 'maxilar',              true,  NULL, NULL, NULL, 10),
    ('protesis-completa', 'refuerzo-metalico',    false, NULL, NULL, NULL, 20),
    ('protesis-completa', 'color',                false, NULL, NULL, NULL, 30),
    ('protesis-parcial', 'maxilar',               true,  NULL, NULL, NULL, 10),
    ('protesis-parcial', 'tipo-protesis-parcial', true,  NULL, NULL, NULL, 20),
    ('protesis-parcial', 'color',                 false, NULL, NULL, NULL, 30),
    ('agregado-piezas', 'maxilar',                true,  NULL, NULL, NULL, 10),
    ('agregado-piezas', 'color',                  false, NULL, NULL, NULL, 20),

    ('biomodelo', 'estructura',            true,  NULL, NULL, NULL, 10),
    ('guia-corte-perone', 'fecha-cirugia', false, NULL, NULL, NULL, 10);

INSERT INTO public.lab_product_attributes (product_id, attribute_id, is_required, allowed_option_codes,
                                           visible_when, help_text, sort_order)
SELECT p.id, a.id, m.req, string_to_array(m.allowed, ' '), COALESCE(m.vis::jsonb, '{}'::jsonb), m.help, m.ord
  FROM tmp_lab_matrix m
  JOIN public.lab_products   p ON p.code = m.product
  JOIN public.lab_attributes a ON a.code = m.attr
ON CONFLICT (product_id, attribute_id) DO NOTHING;

-- ---------------------------------------------------------------------
-- 5. Producto → artículo de FacturApp (ramo Imagen Labs)
-- ---------------------------------------------------------------------
CREATE TEMP TABLE tmp_lab_rules (
    product text, article text, role text, cond jsonb, priority int,
    extra_mode text, choice_group text, qty numeric, notes text
) ON COMMIT DROP;

-- 5.1 Trabajo principal
INSERT INTO tmp_lab_rules (product, article, role, cond, priority, qty, notes)
SELECT v.product, v.article, 'main', COALESCE(v.cond::jsonb, '{}'::jsonb), v.prio, v.qty, v.notes
  FROM (VALUES
    ('doe', 'PNMR1',    NULL, 0, 1, NULL),
    ('doe', 'PNMR2',    '{"field":"origin","eq":"reprint"}', 0, 1, NULL),
    ('doe', 'PNMR3',    '{"field":"origin","eq":"repeat"}', 10, 1, 'Una repetición no se cobra, con cualquier convenio'),
    ('doe', 'DD',       '{"attr":"alcance","eq":"solo-diseno"}', 0, 1, NULL),
    ('doe', 'DD1',      '{"attr":"alcance","eq":"solo-impresion"}', 0, 1, NULL),
    ('doe', 'DAP',      '{"attr":"tipo-doe","eq":"aleta-palatina"}', 0, 1, NULL),
    ('doe', '31324153', '{"field":"agreement","eq":"setif"}', 0, 1, NULL),
    ('doe', '1DSA',     '{"field":"agreement","eq":"seguro-americano"}', 0, 1, 'DOESEG es un duplicado con el mismo precio: confirmar cuál se usa'),
    ('doe', 'DRBPS',    '{"field":"agreement","eq":"reddentis"}', 0, 1, 'Con escaneo'),
    ('doe', 'DEERed',   '{"field":"agreement","eq":"reddentis"}', 0, 1, 'Con escaneo y estuche'),
    ('doe', 'PNMR4',    '{"field":"agreement","eq":"clinica-sofia"}', 0, 1, 'Con escaneo'),

    ('placa-blanqueamiento', 'PB', '{"attr":"maxilar","in":["superior","inferior"]}', 0, 1, NULL),
    ('placa-blanqueamiento', 'PB', '{"attr":"maxilar","eq":"bimaxilar"}', 0, 2, 'Se cobra por maxilar'),
    ('protector-bucal', '1061', NULL, 0, 1, NULL),
    ('placa-reposicionamiento', 'PDR', NULL, 0, 1, NULL),
    ('placa-ortosis', '31324145', NULL, 0, 1, NULL),
    ('placa-estampada', 'PEI', NULL, 0, 1, NULL),
    ('dispositivo-atm', '101022037', NULL, 0, 1, NULL),

    ('planificacion-alineadores', '31324144', '{"all":[{"attr":"tipo-planificacion","eq":"digital"},{"attr":"maxilar","in":["superior","inferior"]}]}', 0, 1, NULL),
    ('planificacion-alineadores', 'A3',  '{"all":[{"attr":"tipo-planificacion","eq":"digital"},{"attr":"maxilar","eq":"bimaxilar"}]}', 0, 1, NULL),
    ('planificacion-alineadores', 'AL2', '{"all":[{"attr":"tipo-planificacion","eq":"plan-de-tratamiento"},{"attr":"maxilar","in":["superior","inferior"]}]}', 0, 1, NULL),
    ('planificacion-alineadores', 'A1',  '{"all":[{"attr":"tipo-planificacion","eq":"plan-de-tratamiento"},{"attr":"maxilar","eq":"bimaxilar"}]}', 0, 1, NULL),
    ('planificacion-alineadores', 'A5',  '{"all":[{"attr":"tipo-planificacion","eq":"refinamiento"},{"attr":"maxilar","in":["superior","inferior"]}]}', 0, 1, NULL),
    ('planificacion-alineadores', 'A4',  '{"all":[{"attr":"tipo-planificacion","eq":"refinamiento"},{"attr":"maxilar","eq":"bimaxilar"}]}', 0, 1, NULL),
    ('alineadores', 'A2',   NULL, 0, 1, 'Por placa'),
    ('alineadores', 'Ali3', '{"attr":"recorte","eq":"sin-recorte"}', 0, 1, 'Por placa'),
    ('estampado-recorte', 'A2',   '{"attr":"recorte","eq":"con-recorte"}', 0, 1, 'Por placa'),
    ('estampado-recorte', 'Ali3', '{"attr":"recorte","eq":"sin-recorte"}', 0, 1, 'Por placa'),
    ('contencion', 'PC', '{"attr":"maxilar","in":["superior","inferior"]}', 0, 1, NULL),
    ('contencion', 'PC', '{"attr":"maxilar","eq":"bimaxilar"}', 0, 2, 'Se supone que se cobra por maxilar: confirmar'),
    ('dam', 'DAM3',      '{"attr":"etapa-dam","eq":"primera"}', 0, 1, NULL),
    ('dam', 'DAM4',      '{"attr":"etapa-dam","eq":"siguiente"}', 0, 1, NULL),
    ('dam', '101022044', '{"attr":"etapa-dam","eq":"rediseno"}', 0, 1, NULL),
    ('dam', 'DAM5',      '{"field":"origin","eq":"reprint"}', 10, 1, NULL),
    ('dam', 'DAM6',      '{"field":"origin","eq":"repeat"}', 10, 1, 'Una repetición no se cobra'),

    ('guia-sin-anillos', 'GQSA', NULL, 0, 1, NULL),
    ('cirugia-guiada', 'DL1', NULL, 0, 1, NULL),
    ('endoguia', 'EG', NULL, 0, 1, NULL),
    ('perioguia', 'PG1', NULL, 0, 1, NULL),
    ('guia-descubierta', 'G5', NULL, 0, 1, NULL),
    ('guia-remodelado-oseo', 'G7', NULL, 0, 1, NULL),
    ('guia-tallado', 'GTM1', NULL, 0, 1, NULL),
    ('guia-externa', 'G6', NULL, 0, 1, NULL),

    ('modelo-trabajo', 'M4', '{"attr":"maxilar","in":["superior","inferior"]}', 0, 1, NULL),
    ('modelo-trabajo', 'M2', '{"attr":"maxilar","eq":"bimaxilar"}', 0, 1, NULL),
    ('modelo-trabajo', 'M5', '{"attr":"tipo-modelo","eq":"operatoria"}', 10, 1, NULL),
    ('modelo-trabajo', '101022021', '{"attr":"tipo-modelo","eq":"con-pines"}', 10, 1, NULL),
    ('modelo-trabajo', '343', '{"attr":"tipo-modelo","eq":"relacionados"}', 10, 1, NULL),
    ('mordida-constructiva', 'MCT', NULL, 0, 1, NULL),
    ('modelo-zocalado', 'M3', NULL, 0, 1, NULL),
    ('modelo-zocalado', '1732', '{"field":"agreement","eq":"setif"}', 0, 1, NULL),
    ('modelo-articulado', 'modart', NULL, 0, 1, NULL),
    ('duplicado-yeso', 'DYA', NULL, 0, 1, NULL),
    ('cubeta-impresa', '101022004', NULL, 0, 1, NULL),
    ('cubeta-bebe', 'CB',  '{"attr":"presentacion","eq":"unidad"}', 0, 1, NULL),
    ('cubeta-bebe', 'KCB', '{"attr":"presentacion","eq":"kit"}', 0, 1, NULL),
    ('escaneo', 'ES8',  '{"attr":"escaneo-para","eq":"dam"}', 0, 1, NULL),
    ('escaneo', '2ESA', '{"all":[{"attr":"escaneo-para","eq":"doe"},{"field":"agreement","eq":"seguro-americano"}]}', 0, 1, NULL),

    ('corona', 'L10',      '{"attr":"material","eq":"disilicato"}', 0, 1, NULL),
    ('corona', 'Cor4',     '{"all":[{"attr":"material","eq":"disilicato"},{"attr":"soporte","eq":"implante"}]}', 0, 1, NULL),
    ('corona', 'L11',      '{"attr":"material","eq":"zirconio"}', 0, 1, NULL),
    ('corona', 'L13',      '{"all":[{"attr":"material","eq":"zirconio"},{"attr":"soporte","eq":"implante"}]}', 0, 1, NULL),
    ('corona', 'L21',      '{"attr":"material","eq":"zirconio-estratificado"}', 0, 1, NULL),
    ('corona', 'L27',      '{"attr":"material","eq":"feldespato"}', 0, 1, NULL),
    ('corona', 'CEROMERO', '{"attr":"material","eq":"ceromero"}', 0, 1, NULL),
    ('corona', 'LI1',      '{"attr":"material","eq":"resina-vita"}', 0, 1, NULL),
    ('corona', 'L36',      '{"attr":"material","eq":"resina-permanente"}', 0, 1, NULL),
    ('corona', 'CORIMPR',  '{"attr":"material","eq":"impresa"}', 0, 1, NULL),
    ('corona-provisoria', '1729',      '{"attr":"material","eq":"impresa"}', 0, 1, NULL),
    ('corona-provisoria', 'PROVIACRI', '{"attr":"material","eq":"acrilico"}', 0, 1, NULL),
    ('corona-provisoria', 'L30',       '{"attr":"material","eq":"pmma"}', 0, 1, NULL),
    ('carilla', 'L23',      '{"attr":"material","eq":"disilicato"}', 0, 1, NULL),
    ('carilla', 'L27',      '{"attr":"material","eq":"feldespato"}', 0, 1, NULL),
    ('carilla', 'CEROMERO', '{"attr":"material","eq":"ceromero"}', 0, 1, NULL),
    ('incrustacion', 'L25',      '{"attr":"material","eq":"disilicato"}', 0, 1, NULL),
    ('incrustacion', 'L27',      '{"attr":"material","eq":"feldespato"}', 0, 1, NULL),
    ('incrustacion', 'CEROMERO', '{"attr":"material","eq":"ceromero"}', 0, 1, NULL),
    ('endocrown', 'L26', NULL, 0, 1, NULL),
    ('diseno-sonrisa', 'MR2', '{"attr":"maxilar","in":["superior","inferior"]}', 0, 1, NULL),
    ('diseno-sonrisa', 'MR1', '{"attr":"maxilar","eq":"bimaxilar"}', 0, 1, NULL),
    ('encerado', '31324149', '{"attr":"tipo-encerado","eq":"digital"}', 0, 1, NULL),
    ('encerado', 'L31',      '{"attr":"tipo-encerado","eq":"impresion"}', 0, 1, NULL),

    ('protesis-completa', 'PCI',    '{"attr":"maxilar","in":["superior","inferior"]}', 0, 1, NULL),
    ('protesis-completa', 'PCI',    '{"attr":"maxilar","eq":"bimaxilar"}', 0, 2, 'Se supone que se cobra por maxilar: confirmar'),
    ('protesis-completa', 'COMSUP', '{"all":[{"attr":"maxilar","eq":"superior"},{"attr":"refuerzo-metalico","eq":"si"}]}', 0, 1, NULL),
    ('protesis-parcial', 'PPR',       '{"attr":"tipo-protesis-parcial","eq":"acrilico"}', 0, 1, NULL),
    ('protesis-parcial', 'PPRFLEX',   '{"attr":"tipo-protesis-parcial","eq":"flexible"}', 0, 1, NULL),
    ('protesis-parcial', '101022040', '{"attr":"tipo-protesis-parcial","eq":"placa"}', 0, 1, NULL),
    ('agregado-piezas', 'Agr1',     '{"field":"teeth_count","between":[1,3]}', 0, 1, NULL),
    ('agregado-piezas', 'AGRE4A6',  '{"field":"teeth_count","between":[4,6]}', 0, 1, NULL),
    ('agregado-piezas', 'AGER7A10', '{"field":"teeth_count","between":[7,10]}', 0, 1, NULL),
    ('reparacion-protesis', 'REPA01', NULL, 0, 1, NULL),
    ('profilaxis-protesis', 'PROFI',  NULL, 0, 1, NULL),

    ('biomodelo', 'I1',  '{"attr":"estructura","eq":"maxilar-mandibula"}', 0, 1, 'I3 tiene el mismo precio: confirmar la diferencia'),
    ('biomodelo', 'I2',  '{"attr":"estructura","eq":"macizo-facial"}', 0, 1, 'DL6 tiene el mismo precio: confirmar la diferencia'),
    ('biomodelo', 'DL2', '{"attr":"estructura","eq":"craneo"}', 0, 1, 'Hay tres artículos de cráneo (DL2, DL3, Craneo1): confirmar'),
    ('biomodelo', 'DL3', '{"attr":"estructura","eq":"craneo"}', 0, 1, 'Hay tres artículos de cráneo (DL2, DL3, Craneo1): confirmar'),
    ('biomodelo', 'DL4', '{"attr":"estructura","eq":"perone-derecho"}', 0, 1, NULL),
    ('biomodelo', 'DL5', '{"attr":"estructura","eq":"perone-izquierdo"}', 0, 1, NULL),
    ('plastia-craneo', '2',   NULL, 0, 1, 'También existe DL7 (neurocirugía): confirmar'),
    ('plastia-craneo', 'DL7', NULL, 0, 1, 'También existe el artículo 2: confirmar'),
    ('reconstruccion-mandibula', 'DL9', NULL, 0, 1, NULL),
    ('guia-corte-perone', 'DL8', NULL, 0, 1, NULL),
    ('replica', 'DL10', NULL, 0, 1, NULL)
  ) AS v(product, article, cond, prio, qty, notes);

-- Repetición: fuera de DOE y DAM no se propone artículo (no hay uno en $ 0)
UPDATE tmp_lab_rules
   SET cond = CASE
           WHEN cond = '{}'::jsonb THEN '{"field":"origin","in":["new","reprint"]}'::jsonb
           WHEN cond ? 'all'       THEN jsonb_build_object('all', (cond -> 'all') || '[{"field":"origin","in":["new","reprint"]}]'::jsonb)
           ELSE jsonb_build_object('all', jsonb_build_array(cond) || '[{"field":"origin","in":["new","reprint"]}]'::jsonb)
       END
 WHERE role = 'main' AND product NOT IN ('doe', 'dam');

-- 5.2 Accesorios: sin estuche en repeticiones ni en "solo diseño" (en la prótesis superior con refuerzo, COMSUP ya lo incluye)
INSERT INTO tmp_lab_rules (product, article, role, cond, priority, extra_mode, choice_group, qty, notes)
SELECT v.product, v.article, 'extra', COALESCE(v.cond::jsonb, '{}'::jsonb), v.prio, v.mode, v.grp, 1, v.notes
  FROM (VALUES
    ('doe', 'E2', '{"all":[{"field":"origin","in":["new","reprint"]},{"any":[{"attr":"alcance","present":false},{"attr":"alcance","in":["completo","solo-impresion"]}]}]}', 10, 'suggested', 'estuche', 'Es el que más movimiento tiene; E1 cuesta $ 150'),
    ('doe', 'E1', '{"all":[{"field":"origin","in":["new","reprint"]},{"any":[{"attr":"alcance","present":false},{"attr":"alcance","in":["completo","solo-impresion"]}]}]}', 0,  'optional',  'estuche', NULL),
    ('alineadores', 'E3', '{"field":"origin","in":["new","reprint"]}', 0, 'suggested', NULL, NULL),
    ('endoguia', 'FEG', NULL, 0, 'optional', NULL, NULL),
    ('endoguia', 'AEG', NULL, 0, 'optional', NULL, NULL),
    ('corona', 'MYG', NULL, 0, 'optional', NULL, NULL),
    ('corona', 'DC',  NULL, 0, 'optional', NULL, NULL),
    ('protesis-completa', 'REFMET', '{"all":[{"attr":"refuerzo-metalico","eq":"si"},{"attr":"maxilar","in":["inferior","bimaxilar"]}]}', 0, 'suggested', NULL, NULL),
    ('protesis-parcial', 'REFMET', NULL, 0, 'optional', NULL, NULL)
  ) AS v(product, article, cond, prio, mode, grp, notes);

-- 5.3 Pilares y bases según el sistema de implante (se elige uno)
INSERT INTO tmp_lab_rules (product, article, role, cond, priority, extra_mode, choice_group, qty)
SELECT 'corona', v.article, 'extra',
       jsonb_build_object('all', jsonb_build_array(
           '{"attr":"soporte","eq":"implante"}'::jsonb,
           jsonb_build_object('attr', 'sistema-implante', 'eq', v.system))),
       0, 'optional', 'pilar', 1
  FROM (VALUES
    ('neodent-gm', 'PILGM'), ('neodent-gm', 'PINEOGM'), ('neodent-gm', 'MINPILA'), ('neodent-gm', 'MINIANGULADO'),
    ('neodent-gm', 'PILARROTACIONAL'), ('neodent-gm', 'PILARROTACIONAL2'), ('neodent-gm', 'PILARGMROT4.5X0.8'),
    ('neodent-gm', 'PILARROTGM4.5X3.5'), ('neodent-gm', 'PILAARROT5.5X2.5'), ('neodent-gm', 'PILARROTGM5.5X3.5'),
    ('neodent-gm', 'PILARGM4.5X6'), ('neodent-gm', 'PILARBASE5.5'), ('neodent-gm', 'PILARBASE'),
    ('neodent-gm', 'BASETIGMTORNILLOREMO'), ('neodent-gm', 'BTGM'), ('neodent-gm', 'TIBASEASGM'),
    ('neodent-gm', 'BASTEROTACIONAL'), ('neodent-gm', 'CILINDROMINIPILAR'),
    ('neodent-cm', 'BTI0.8'), ('neodent-cm', 'BDT1,5'),
    ('alpha-bio', 'PILALPH'), ('alpha-bio', 'PILARALPHABIO'), ('alpha-bio', 'PILARALPHA'),
    ('alpha-bio', 'ALPHABIO2.5'), ('alpha-bio', 'PILINT'), ('alpha-bio', 'COPING'),
    ('3i', 'PILOTT'), ('3i', 'PILAROTTO3.25'),
    ('straumann', 'PILSTRAUMANN'), ('pro3', 'PILARTIBASEPRO3'), ('odontit', 'PILARODONTIT'),
    ('otro', 'Pilar1'), ('otro', 'TIBA1'), ('otro', 'PILOTT1'), ('otro', 'PILARHE'), ('otro', 'pilarinterfaceunit')
  ) AS v(system, article);

INSERT INTO public.lab_product_articles (product_id, service_id, role, condition, priority,
                                         extra_mode, choice_group, default_quantity, notes)
SELECT p.id, s.id, t.role, t.cond, t.priority, t.extra_mode, t.choice_group, t.qty, t.notes
  FROM tmp_lab_rules t
  JOIN public.lab_products p ON p.code = t.product
 CROSS JOIN LATERAL (
       SELECT sc.id
         FROM public.service_catalog sc
        WHERE sc.code = t.article
          AND sc.external_branch_id = '13'
          AND sc.external_id LIKE 'facturapp:art:%'
        ORDER BY sc.is_active DESC NULLS LAST, sc.id
        LIMIT 1) s
ON CONFLICT DO NOTHING;

-- ---------------------------------------------------------------------
-- 6. Controles: un código mal escrito se perdería en los JOIN
-- ---------------------------------------------------------------------
DO $$
DECLARE
    v_bad text;
BEGIN
    SELECT string_agg(x, ', ') INTO v_bad FROM (
        SELECT DISTINCT m.product AS x FROM tmp_lab_matrix m
         WHERE NOT EXISTS (SELECT 1 FROM public.lab_products p WHERE p.code = m.product)
        UNION
        SELECT DISTINCT m.attr FROM tmp_lab_matrix m
         WHERE NOT EXISTS (SELECT 1 FROM public.lab_attributes a WHERE a.code = m.attr)
        UNION
        SELECT DISTINCT t.product FROM tmp_lab_rules t
         WHERE NOT EXISTS (SELECT 1 FROM public.lab_products p WHERE p.code = t.product)
    ) q;
    IF v_bad IS NOT NULL THEN
        RAISE EXCEPTION 'Códigos inexistentes en el diccionario: %', v_bad;
    END IF;

    SELECT string_agg(DISTINCT t.article || ' (' || t.product || ')', ', ') INTO v_bad
      FROM tmp_lab_rules t
     WHERE NOT EXISTS (SELECT 1 FROM public.service_catalog sc
                        WHERE sc.code = t.article AND sc.external_branch_id = '13'
                          AND sc.external_id LIKE 'facturapp:art:%');
    IF v_bad IS NOT NULL THEN
        RAISE WARNING 'Artículos de FacturApp sin importar (importar y re-ejecutar): %', v_bad;
    END IF;
END $$;

-- ---------------------------------------------------------------------
-- Registro de migración
-- ---------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '195_20261210_lab-product-dictionary-draft.sql',
    'v1',
    'Imagen Lab: borrador del diccionario (familias, productos, especificaciones, matriz, convenios y artículos de FacturApp), a validar por el Lab'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = now(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
