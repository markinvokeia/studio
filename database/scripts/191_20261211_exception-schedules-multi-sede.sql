-- =====================================================================
-- Horarios de Excepción — varias sedes por regla
-- Run on: dev / staging / prod
-- Idempotente.
-- Depende de: 139_20261022_doctor-availability-multi-day.sql
-- =====================================================================
--
-- Contexto:
--   Una excepción aplicaba a UNA sede (sede_id) o a todas (NULL). Para cerrar
--   2 de 3 sedes había que cargar la misma regla dos veces.
--
-- Cambios:
--   1. clinic_exceptions.sede_ids integer[]: sedes a las que aplica.
--        · NULL (con sede_id NULL) = todas, incluidas las que se creen después.
--        · sede_id se mantiene: lleva la sede cuando es una sola y NULL en el
--          resto. Si sede_ids es NULL (fila anterior o escrita por el flujo
--          viejo), manda sede_id: por eso no hace falta backfill.
--   2. Trigger BEFORE DELETE en sedes: saca la sede de las listas y borra las
--      reglas que eran sólo de ella (una lista vacía significaría "todas").
--   3. get_available_users(): la excepción aplica si la sede está en la lista.
--      Firma sin cambios; parte del cuerpo del script 139.
--
-- Orden de despliegue: ESTE script → "All Appointment Workflows"
-- (feriados/upsert y clinicschedules/upsert) → frontend. El flujo y el
-- frontend viejos siguen funcionando después de aplicar el script.
-- =====================================================================

BEGIN;

-- 1. Columna
ALTER TABLE public.clinic_exceptions ADD COLUMN IF NOT EXISTS sede_ids integer[];

COMMENT ON COLUMN public.clinic_exceptions.sede_ids IS
    'Sedes a las que aplica la excepción. NULL con sede_id NULL = todas las sedes.';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'clinic_exceptions_sede_ids_check') THEN
        ALTER TABLE public.clinic_exceptions
            ADD CONSTRAINT clinic_exceptions_sede_ids_check
            CHECK (sede_ids IS NULL OR cardinality(sede_ids) >= 1);
    END IF;
END $$;

-- 2. Borrado de una sede
CREATE OR REPLACE FUNCTION public.fn_clinic_exceptions_sede_deleted()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    DELETE FROM public.clinic_exceptions
     WHERE COALESCE(sede_ids, ARRAY[sede_id]) <@ ARRAY[OLD.id]::integer[];

    UPDATE public.clinic_exceptions
       SET sede_ids = array_remove(sede_ids, OLD.id),
           sede_id  = CASE WHEN cardinality(array_remove(sede_ids, OLD.id)) = 1
                           THEN (array_remove(sede_ids, OLD.id))[1] END
     WHERE OLD.id = ANY(sede_ids);

    RETURN OLD;
END;
$function$;

DROP TRIGGER IF EXISTS trg_clinic_exceptions_sede_deleted ON public.sedes;
CREATE TRIGGER trg_clinic_exceptions_sede_deleted
    BEFORE DELETE ON public.sedes
    FOR EACH ROW EXECUTE FUNCTION public.fn_clinic_exceptions_sede_deleted();

-- 3. get_available_users()
CREATE OR REPLACE FUNCTION public.get_available_users(
    utc_timestamp timestamp with time zone,
    clinic_timezone text,
    p_sede_id integer DEFAULT NULL,
    p_exclude_appointment_id integer DEFAULT NULL
)
 RETURNS TABLE(user_id uuid, user_name text, user_email text)
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
    -- 1. Convertimos el instante UTC de n8n a la hora de la clínica (ej. 13:00Z -> 10:00)
    local_timestamp TIMESTAMP := utc_timestamp AT TIME ZONE clinic_timezone;
    local_date DATE := local_timestamp::date;
    local_time TIME := local_timestamp::time;
    local_day_of_week SMALLINT := EXTRACT(ISODOW FROM local_timestamp);
    -- clinic_schedules usa 0=domingo..6=sábado (CHECK 0-6), no ISODOW.
    local_schedule_dow SMALLINT := EXTRACT(DOW FROM local_timestamp);
    local_day_of_month SMALLINT := EXTRACT(DAY FROM local_timestamp);
    -- Lunes de la semana de local_date: base de la paridad quincenal.
    local_week_monday DATE := date_trunc('week', local_timestamp)::date;

    -- 2. Las citas guardan la hora local (timestamp sin zona): se comparan contra ella
    comparison_timestamp TIMESTAMP := local_timestamp;
BEGIN
    RETURN QUERY
    WITH is_clinic_open AS (
        SELECT EXISTS (
            SELECT 1 FROM public.clinic_exceptions ce
            WHERE ce.is_open = true
              AND (p_sede_id IS NULL
                   OR (ce.sede_ids IS NULL AND (ce.sede_id IS NULL OR ce.sede_id = p_sede_id))
                   OR p_sede_id = ANY(ce.sede_ids))
              AND local_time >= ce.start_time AND local_time < ce.end_time
              AND (
                  (ce.recurrence = 'once' AND local_date = ANY(ce.dates)) OR
                  (ce.recurrence <> 'once' AND local_date >= ce.date AND (ce.end_date IS NULL OR local_date <= ce.end_date) AND (
                      (ce.recurrence = 'monthly' AND local_day_of_month = ANY(ce.days_of_month)) OR
                      (ce.recurrence = 'weekly' AND local_day_of_week = ANY(ce.days_of_week)) OR
                      (ce.recurrence = 'biweekly' AND local_day_of_week = ANY(ce.days_of_week)
                          AND ((local_week_monday - date_trunc('week', ce.biweekly_reference_date)::date) / 7) % 2 = 0)
                  ))
              )
            UNION ALL
            SELECT 1 FROM public.clinic_schedules cs
            WHERE cs.day_of_week = local_schedule_dow
              AND (p_sede_id IS NULL OR cs.sede_id = p_sede_id)
              AND local_time >= cs.start_time AND local_time < cs.end_time
            AND NOT EXISTS (
                SELECT 1 FROM public.clinic_exceptions ce2
                WHERE ce2.is_open = false
                  AND (p_sede_id IS NULL
                       OR (ce2.sede_ids IS NULL AND (ce2.sede_id IS NULL OR ce2.sede_id = p_sede_id))
                       OR p_sede_id = ANY(ce2.sede_ids))
                  AND (ce2.start_time IS NULL OR local_time >= ce2.start_time)
                  AND (ce2.end_time IS NULL OR local_time < ce2.end_time)
                  AND (
                      (ce2.recurrence = 'once' AND local_date = ANY(ce2.dates)) OR
                      (ce2.recurrence <> 'once' AND local_date >= ce2.date AND (ce2.end_date IS NULL OR local_date <= ce2.end_date) AND (
                          (ce2.recurrence = 'monthly' AND local_day_of_month = ANY(ce2.days_of_month)) OR
                          (ce2.recurrence = 'weekly' AND local_day_of_week = ANY(ce2.days_of_week)) OR
                          (ce2.recurrence = 'biweekly' AND local_day_of_week = ANY(ce2.days_of_week)
                              AND ((local_week_monday - date_trunc('week', ce2.biweekly_reference_date)::date) / 7) % 2 = 0)
                      ))
                  )
            )
        ) AS open
    ),
    applicable_rules AS (
        SELECT r.user_id FROM public.availability_rules r
        WHERE local_date >= r.start_date AND (r.end_date IS NULL OR local_date <= r.end_date)
          AND local_time >= r.start_time AND local_time < r.end_time
          AND (
              -- 'daily' (lunes a viernes) ya no se crea: el script 139 lo pasa a weekly {1..5}.
              (r.recurrence = 'daily' AND local_day_of_week BETWEEN 1 AND 5) OR
              (r.recurrence = 'weekly' AND local_day_of_week = ANY(r.days_of_week)) OR
              (r.recurrence = 'biweekly' AND local_day_of_week = ANY(r.days_of_week)
                  AND ((local_week_monday - date_trunc('week', r.biweekly_reference_date)::date) / 7) % 2 = 0) OR
              (r.recurrence = 'monthly' AND local_day_of_month = ANY(r.days_of_month))
          )
    ),
    applicable_exceptions AS (
        SELECT e.user_id, e.is_available FROM public.availability_exceptions e
        WHERE local_date = ANY(e.dates)
          AND ((e.start_time IS NULL AND e.end_time IS NULL) OR (local_time >= e.start_time AND local_time < e.end_time))
    ),
    -- Sólo pueden estar disponibles los usuarios con una regla o una excepción
    -- "disponible" que aplique a este instante: se parte de ellos y no de users.
    candidates AS (
        SELECT ar.user_id FROM applicable_rules ar
        UNION
        SELECT ae.user_id FROM applicable_exceptions ae WHERE ae.is_available = true
    )
    SELECT u.id, u.name, u.email
    FROM candidates c
    JOIN public.users u ON u.id = c.user_id
    CROSS JOIN is_clinic_open
    WHERE u.is_active = true AND is_clinic_open.open = true
      AND (
        EXISTS (
            SELECT 1 FROM applicable_rules ar WHERE ar.user_id = u.id
            AND NOT EXISTS (SELECT 1 FROM applicable_exceptions ae WHERE ae.user_id = u.id AND ae.is_available = false)
        ) OR EXISTS (
            SELECT 1 FROM applicable_exceptions ae2 WHERE ae2.user_id = u.id AND ae2.is_available = true
        )
      )
      AND NOT EXISTS (
          SELECT 1 FROM public.appointments a
          WHERE a.assignee_id = u.id
            AND a.start_datetime <= comparison_timestamp
            AND a.end_datetime > comparison_timestamp
            AND a.status NOT IN ('cancelled', 'canceled', 'declined', 'no_show')
            AND (p_exclude_appointment_id IS NULL OR a.id <> p_exclude_appointment_id)
      );
END;
$function$;

-- ─── Registro de migración ────────────────────────────────────────────────────

INSERT INTO db_migrations (script_name, version_tag, notes)
VALUES (
    '191_20261211_exception-schedules-multi-sede.sql',
    'v1',
    'clinic_exceptions.sede_ids (varias sedes por regla), trigger al borrar una sede y get_available_users con la lista'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;

-- =====================================================================
-- ROLLBACK (manual)
-- ⚠️ Antes, separar las reglas de varias sedes en una por sede: sin sede_ids
-- pasarían a aplicar a todas. Después, volver a aplicar el CREATE FUNCTION
-- del script 139.
-- =====================================================================
-- BEGIN;
-- DROP TRIGGER IF EXISTS trg_clinic_exceptions_sede_deleted ON public.sedes;
-- DROP FUNCTION IF EXISTS public.fn_clinic_exceptions_sede_deleted();
-- ALTER TABLE public.clinic_exceptions DROP COLUMN IF EXISTS sede_ids;
-- COMMIT;
