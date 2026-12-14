-- 0005: zona horaria de la clínica y de cada sede (modelo de fechas, doc 12).
-- La zona es un dato de la clínica, nunca del servidor. Columnas nuevas con valor por defecto: no cambia
-- ningún dato existente y los INSERT/UPDATE de n8n (todos con columnas explícitas) siguen igual.

ALTER TABLE public.clinic
    ADD COLUMN timezone varchar(64) NOT NULL DEFAULT 'America/Montevideo';

COMMENT ON COLUMN public.clinic.timezone IS
    'Zona IANA de la clínica (America/Montevideo, Europe/Madrid…). «Hoy», cortes de caja y crons se calculan en esta zona.';

-- NULL = usa la zona de la clínica.
ALTER TABLE public.sedes
    ADD COLUMN timezone varchar(64);

COMMENT ON COLUMN public.sedes.timezone IS
    'Zona IANA de la sede; NULL = la de la clínica. Las citas y horarios de la sede se interpretan en esta zona.';
