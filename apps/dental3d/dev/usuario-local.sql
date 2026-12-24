-- Doctora de prueba para entrar a la copia local de DEV: demo@example.com / demo.
-- La aplica scripts/db/clone-dev-local.py. Solo para la base local: nunca correrlo en DEV ni en un cliente.
BEGIN;
INSERT INTO users (id, name, email, internal_id, is_active, color, active_sede_id, password)
VALUES ('00000000-0000-4000-8000-00000000d0c0', 'Dra. Paula Roldán (local)', 'demo@example.com', 'local:doctor', true, '#7c3aed',
        (SELECT min(id) FROM sedes WHERE is_active), encode(sha256('demo'), 'base64'))
ON CONFLICT (id) DO NOTHING;
INSERT INTO user_roles (user_id, role_id, is_active)
SELECT '00000000-0000-4000-8000-00000000d0c0', id, true FROM roles WHERE name IN ('medico', 'administrador')
ON CONFLICT DO NOTHING;
COMMIT;
