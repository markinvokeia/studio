-- =====================================================================
-- Citas — "Sin turno (atendido en el momento)"
--
--   appointments.is_walk_in → el paciente llegó sin turno y se lo atendió en
--   el momento; la cita se creó sólo para registrar la atención. Lo marca a
--   mano quien crea la cita (formulario completo y tarjeta inline del
--   calendario) y se ve en el detalle de la cita.
--
--   No se deduce de created_at vs start_datetime: una cita pedida por teléfono
--   diez minutos antes se vería igual, y las de WhatsApp / Google no siguen esa
--   lógica. Las citas existentes quedan en FALSE (no hay forma de saberlo).
--
-- ORDEN DE DESPLIEGUE: este script ANTES de importar "All Appointment
-- Workflows": el flujo lee y escribe la columna, y sin ella fallarían el
-- listado de la agenda (GET users_appointments) y el guardado de citas.
--
-- Idempotente: se puede ejecutar varias veces sin efectos secundarios.
-- =====================================================================

BEGIN;

ALTER TABLE public.appointments
    ADD COLUMN IF NOT EXISTS is_walk_in boolean NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN public.appointments.is_walk_in IS 'El paciente llegó sin turno y se lo atendió en el momento (lo marca quien crea la cita).';

-- -----------------------------------------------------------------------
-- Registro de migración
-- -----------------------------------------------------------------------
INSERT INTO public.db_migrations (script_name, version_tag, notes)
VALUES (
    '182_20261201_appointments-walk-in.sql',
    'v1',
    'Citas — marca "Sin turno (atendido en el momento)" (appointments.is_walk_in)'
)
ON CONFLICT (script_name) DO UPDATE
    SET applied_at  = NOW(),
        version_tag = EXCLUDED.version_tag,
        notes       = EXCLUDED.notes;

COMMIT;
