-- =====================================================================
-- Agente de WhatsApp → seguimiento con plantilla pasadas 24 h
-- Run on: dev / staging / prod
-- Idempotente.
-- =====================================================================
--
-- El seguimiento del agente (rama programada del workflow "Whats App") solo
-- podía mandar texto libre, que WhatsApp rechaza pasadas 24 h del último
-- mensaje del paciente; por eso la espera estaba topada en 23 h. Ahora, si
-- pasaron más de 24 h, manda la plantilla elegida en /system/whatsapp-agent:
--
--   system_configurations.whatsapp_followup_templates
--       {"registered": id | null, "unregistered": id | null}
--       (ids de communication_templates). La escribe la pantalla al guardar;
--       sin la clave el flujo hace exactamente lo de antes.
--
-- Esta migración solo amplía dos CHECK (si existen en la base):
--   communication_templates.entity_type  + 'whatsapp_followup'
--       Tipo «Seguimiento del agente»: datos patient.first_name,
--       patient.name, clinic.name, followup.topic, followup.last_contact_date.
--       Lo completa solo el seguimiento (el envío de alertas y el de la ficha
--       no lo conocen: la pantalla de reglas de alerta no lo ofrece).
--   notifications.type                   + 'whatsapp_followup_failed'
--       Aviso a administración cuando el seguimiento no pudo salir con la
--       plantilla (como mucho uno por motivo y plantilla cada 24 h).
--
-- No toca datos. Despliegue: correr ANTES de importar "Whats App"; si no,
-- el aviso de fallo no se puede insertar (el seguimiento igual sigue).
-- =====================================================================

BEGIN;

DO $$
DECLARE
    v_target record;
    con_name text;
    valores  text[];
BEGIN
    FOR v_target IN
        SELECT * FROM (VALUES
            -- nullable: la columna admite NULL (las plantillas que no son de WhatsApp no tienen tipo).
            ('public.communication_templates', 'entity_type', 'whatsapp_followup', true),
            ('public.notifications',           'type',        'whatsapp_followup_failed', false)
        ) AS t(tbl, col, val, nullable)
    LOOP
        IF to_regclass(v_target.tbl) IS NULL THEN
            RAISE NOTICE '[followup] No existe %, se omite.', v_target.tbl;
            CONTINUE;
        END IF;

        SELECT conname INTO con_name
          FROM pg_constraint
         WHERE conrelid = v_target.tbl::regclass
           AND contype  = 'c'
           AND pg_get_constraintdef(oid) LIKE '%' || v_target.col || '%'
         ORDER BY conname
         LIMIT 1;
        IF con_name IS NULL THEN
            RAISE NOTICE '[followup] %.% no tiene CHECK; no hay nada que ampliar.', v_target.tbl, v_target.col;
            CONTINUE;
        END IF;

        -- Valores que la constraint ya acepta (se conservan los propios de cada entorno).
        SELECT array_agg(DISTINCT m[1]) INTO valores
          FROM pg_constraint c
          CROSS JOIN LATERAL regexp_matches(pg_get_constraintdef(c.oid), '''([^'']+)''', 'g') AS m
         WHERE c.conrelid = v_target.tbl::regclass
           AND c.conname  = con_name;

        IF v_target.val = ANY (COALESCE(valores, ARRAY[]::text[])) THEN
            RAISE NOTICE '[followup] El CHECK de %.% ya admite %.', v_target.tbl, v_target.col, v_target.val;
            CONTINUE;
        END IF;

        EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', v_target.tbl, con_name);
        IF v_target.nullable THEN
            EXECUTE format(
                'ALTER TABLE %s ADD CONSTRAINT %I CHECK (%I IS NULL OR %I::text = ANY (ARRAY[%s]))',
                v_target.tbl, con_name, v_target.col, v_target.col,
                (SELECT string_agg(quote_literal(v), ', ') FROM unnest(COALESCE(valores, ARRAY[]::text[]) || v_target.val) AS v)
            );
        ELSE
            EXECUTE format(
                'ALTER TABLE %s ADD CONSTRAINT %I CHECK (%I::text = ANY (ARRAY[%s]))',
                v_target.tbl, con_name, v_target.col,
                (SELECT string_agg(quote_literal(v), ', ') FROM unnest(COALESCE(valores, ARRAY[]::text[]) || v_target.val) AS v)
            );
        END IF;
        RAISE NOTICE '[followup] CHECK de %.% ampliado con %', v_target.tbl, v_target.col, v_target.val;
    END LOOP;
END $$;

-- -----------------------------------------------------------------------
-- Registro de migración
-- -----------------------------------------------------------------------
INSERT INTO db_migrations (script_name, version_tag, notes)
VALUES (
    '194_20261214_whatsapp-followup-templates.sql',
    'v1',
    'Seguimiento del agente de WhatsApp con plantilla pasadas 24 h: communication_templates.entity_type admite whatsapp_followup y notifications.type admite whatsapp_followup_failed'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- ROLLBACK (manual)
-- =====================================================================
-- Con filas de estos tipos ya guardadas, volver atrás el CHECK falla: hay
-- que borrarlas (o cambiarles el tipo) primero.
-- BEGIN;
-- DELETE FROM public.notifications WHERE type = 'whatsapp_followup_failed';
-- UPDATE public.communication_templates SET entity_type = 'patient' WHERE entity_type = 'whatsapp_followup';
-- DELETE FROM public.system_configurations WHERE key = 'whatsapp_followup_templates';
-- -- Reconstruir cada CHECK sin el valor nuevo (ver pg_get_constraintdef).
-- DELETE FROM public.db_migrations WHERE script_name = '194_20261214_whatsapp-followup-templates.sql';
-- COMMIT;
