# 12 · Modelo de fechas y zonas horarias

Decisión D8 ([11](11-decisiones-y-riesgos.md)): se adopta el modelo del documento de Raidel Martínez. Acá está el modelo, cómo se convive con lo que hay mientras se migra en DEV y cómo se convierten los datos en el corte.

## 1. Lo que hay hoy

- La mayoría de las columnas de fecha son `timestamp without time zone`; una minoría es `timestamptz`.
- Una misma columna sin zona puede tener **hora de Montevideo** (cuando escribe la app) y **hora UTC** (cuando la llena `now()`, porque la sesión de la base está en UTC).
- El front lo compensa con dos helpers (`formatDateTime`, que ignora la `Z`, y `formatUtcDateTime`, que la respeta), y cada pantalla tiene que saber cuál usar (skill `date-formatting`).
- n8n corre con `GENERIC_TIMEZONE=America/Montevideo` y el SQL de los workflows lleva cientos de `AT TIME ZONE 'America/Montevideo'` escritos a mano.
- `now()` y `current_date` se evalúan en UTC: entre las 21:00 y las 24:00 de Montevideo, «hoy» ya es mañana.
- Existe el idioma `es-ES`: una clínica en España vería horas de Montevideo.

## 2. Modelo objetivo

**Regla:** todo instante se guarda en UTC como `timestamptz`. La zona horaria es un dato de la clínica o de la sede, nunca del servidor.

| Tipo de dato | Columna | En la API | Ejemplos |
| --- | --- | --- | --- |
| Instante | `timestamptz` (UTC) | ISO 8601 con `Z` | creado, pagado, enviado, leído |
| Evento agendado | `timestamptz` + zona IANA de la sede | ISO 8601 con offset + campo `tz` | inicio y fin de cita, orden de laboratorio |
| Fecha civil | `date` | `YYYY-MM-DD` | nacimiento, vencimiento, fecha de factura |
| Horario recurrente | `time` + zona IANA de la sede | `HH:MM` + `tz` | disponibilidad, horario de atención, feriados |

### Reglas

1. Servidor, base, API y worker en **UTC**. La zona (`America/Montevideo`, `Europe/Madrid`…) vive en el tenant, en la clínica y en cada sede.
2. «Hoy», «esta semana» y los cortes de caja se calculan **en la zona de la clínica**, nunca con `current_date`. Hay una sola fuente: `core/dates` (`today`, `day_range`, `week_range`, `month_range`). El SQL no calcula «hoy»: recibe la fecha o el rango ya calculado como parámetro (no hace falta una función `local_today` en la base).
3. Los crons por tenant se programan **en la zona del tenant** (recordatorios a las 9:00 locales, no a las 12:00 UTC).
4. En Python solo `datetime` con zona (`zoneinfo`). La regla Ruff `DTZ` falla la CI si aparece un `datetime` sin zona.
5. El front muestra todo en la zona de la clínica, no en la del navegador, con **un único helper**. `formatDateTime` y `formatUtcDateTime` se unifican cuando la API ya entrega offsets.
6. La fecha de factura y el cierre de caja se cuentan en la zona de la clínica.

## 3. Convivencia en DEV mientras se migra

Mientras se migra en DEV, **n8n sigue escribiendo las mismas columnas** (lo que todavía no está migrado). Por eso **no se convierte ninguna columna antes del corte**: n8n seguiría escribiendo hora local sin zona en una columna `timestamptz` y todo quedaría corrido.

Mientras tanto, el backend aplica el modelo **en el borde**:

- `core/dates/legacy_columns.py` registra, columna por columna, qué guarda hoy cada `timestamp without time zone`: `local` (hora de la clínica, la escribe la app), `utc` (la llena `now()`) o `mixta` (las dos cosas, según quién escribió). La clasificación sale de las fichas de los workflows (quién escribe cada columna y cómo) y de muestras de datos.
- **Al leer**, el repositorio convierte el valor a un `datetime` con zona según el registro. **Al escribir**, lo devuelve al formato que la columna guarda hoy, para que n8n y Python sigan leyendo lo mismo.
- La API REST nueva ya entrega instantes con offset (`2026-12-14T09:00:00-03:00`) y fechas civiles como `YYYY-MM-DD`. El adaptador del front, si la página espera el formato viejo, lo traduce.
- Las columnas `mixta` son un error de datos de hoy: se documentan y se corrigen en el corte, con la regla de cada caso.

## 4. Conversión en el corte

El corte de cada cliente (D11) incluye la conversión, en una revisión de Alembic **con su inversa**:

```sql
-- por cada columna clasificada como local
ALTER TABLE appointments
  ALTER COLUMN start_datetime TYPE timestamptz
  USING start_datetime AT TIME ZONE 'America/Montevideo';   -- zona del tenant

-- por cada columna clasificada como utc
ALTER TABLE notifications
  ALTER COLUMN created_at TYPE timestamptz
  USING created_at AT TIME ZONE 'UTC';
```

- La zona de cada `AT TIME ZONE` es la del tenant que se está migrando (hoy, todos `America/Montevideo`).
- Los `AT TIME ZONE 'America/Montevideo'` escritos a mano en el SQL heredado se reemplazan por la zona del tenant que pasa el contexto.
- Se ensaya sobre la copia anonimizada de cada cliente, comparando muestras antes y después (citas del día, cierres de caja, facturas del mes) con la misma lógica que la paridad.
- La revisión inversa vuelve las columnas a `timestamp without time zone` con los valores originales, por si hay que volver al silo.
- Al terminar, se borra `legacy_columns.py` y la conversión en el borde deja de existir.

## 5. Primera clasificación (14/12/2026)

De las 168 columnas sin zona: 78 `utc`, 18 `local`, 46 `mixed` y 26 sin dato suficiente (`revisar`). Ninguna es una fecha civil guardada como timestamp. Las `mixed` son sobre todo `created_at`/`updated_at` con `DEFAULT now()` (UTC) que además escriben workflows con `AT TIME ZONE 'America/Montevideo'` (local): el mismo campo tiene filas en las dos convenciones. Las fechas de negocio (inicio y fin de cita, cierre de caja) salen `local`. La muestra de DEV incluye datos sembrados a mano, así que la propuesta se confirma al migrar cada módulo.

## 6. Tareas

| Cuándo | Qué |
| --- | --- |
| Fase 0 ✅ (`f0-feat0.7`) | `core/dates` (zona del contexto, `today`, rangos de día, semana y mes, ISO con offset, parseo que exige zona); `core/dates/zones.py` (zona de clínica/sede con caché); regla `DTZ` en Ruff; `clinic.timezone` y `sedes.timezone` (revisión `0005`, en `dev-migration`). La zona en `tenants` llega con la tabla, en la fase 2 |
| Fase 0 ✅ (`f0-feat0.7`) | `pnpm migration:dates` (`scripts/migration/classify-date-columns.py`): cada columna `timestamp without time zone` con quién la escribe (DEFAULT, triggers, funciones, workflows) y la distribución por hora de una muestra (sin leer valores), más una propuesta y su confianza → [`inventario/columnas-fecha.md`](inventario/columnas-fecha.md). `legacy_columns.py` tiene el mecanismo (`read`, `write`, `read_civil`) y empieza vacío: lo confirmado entra módulo por módulo |
| Cada módulo | Las columnas de sus tablas quedan clasificadas antes de migrarlo; tests de lectura y escritura en el borde |
| Corte | Revisión de Alembic de conversión + inversa, ensayada por cliente |
| Después del corte | Unificar los helpers de fecha del front en uno |
