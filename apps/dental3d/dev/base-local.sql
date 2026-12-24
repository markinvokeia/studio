-- Lo mínimo que el seed del caso necesita en la base local «clinica_caso»: clínica, sede, roles, un doctor,
-- las unidades y los servicios de estética. En DEV todo esto ya existe: este archivo es solo para local.
BEGIN;
INSERT INTO clinic (name) SELECT 'Clínica local (caso 3D)' WHERE NOT EXISTS (SELECT 1 FROM clinic);
INSERT INTO sedes (clinic_id, name) SELECT (SELECT min(id) FROM clinic), 'Sede local' WHERE NOT EXISTS (SELECT 1 FROM sedes);
INSERT INTO roles (name) SELECT v FROM unnest(ARRAY['medico', 'paciente']) v WHERE NOT EXISTS (SELECT 1 FROM roles r WHERE r.name = v);
INSERT INTO users (id, name, email, internal_id, is_active, color, active_sede_id)
VALUES ('00000000-0000-4000-8000-00000000d0c0', 'Dra. Paula Roldán (local)', 'paula.roldan@example.com', 'local:doctor', true, '#7c3aed',
        (SELECT min(id) FROM sedes)) ON CONFLICT DO NOTHING;
INSERT INTO user_roles (user_id, role_id, is_active)
SELECT '00000000-0000-4000-8000-00000000d0c0', id, true FROM roles WHERE name = 'medico' ON CONFLICT DO NOTHING;
INSERT INTO measurement_units (code, name, symbol, step, sort_order)
SELECT * FROM (VALUES ('unit', 'Unidad', 'U', 1, 1), ('ml', 'Mililitro', 'ml', 0.05, 2)) v(code, name, symbol, step, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM measurement_units);
INSERT INTO service_catalog (name, category, duration_minutes, price, color, is_active)
SELECT * FROM (VALUES ('Toxina botulínica tercio superior', 'service', 30, 14000, '#e879f9', true),
                      ('Relleno de labios con ácido hialurónico', 'service', 45, 16500, '#d946ef', true),
                      ('Skinbooster', 'service', 45, 11000, '#0d9488', true),
                      ('Hilos tensores PDO', 'service', 60, 22000, '#ea580c', true)) v(name, category, duration_minutes, price, color, is_active)
WHERE NOT EXISTS (SELECT 1 FROM service_catalog);
INSERT INTO service_aesthetic_config (service_id, unit_id, marking_tool)
SELECT s.id, (SELECT id FROM measurement_units WHERE code = CASE WHEN s.name LIKE 'Toxina%' OR s.name LIKE 'Hilos%' THEN 'unit' ELSE 'ml' END),
       CASE WHEN s.name LIKE 'Skin%' THEN 'area' WHEN s.name LIKE 'Hilos%' THEN 'line' ELSE 'point' END
FROM service_catalog s ON CONFLICT DO NOTHING;
COMMIT;
