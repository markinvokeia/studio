import { format } from 'date-fns';

import { getDateFnsLocale } from '@/lib/locale';
import { formatDate, formatDisplayDate } from '@/lib/utils';
import type { Appointment, Calendar, Sede } from '@/lib/types';

/** Partes del texto "miércoles 09/12/2026 17:30 en Lagomar" de una cita. */
export interface AppointmentSlotParts {
  /** Día de la semana tal cual lo da date-fns para el idioma ("miércoles", "Wednesday"). */
  weekday: string;
  /** `dd/MM/yyyy`. */
  date: string;
  /** `HH:mm`. */
  time: string;
}

/**
 * Día, fecha y hora de inicio de una cita, para copiarlos al portapapeles.
 *
 * Se corta el `dateTime` de la API en vez de construir un `Date` con él: la API manda
 * la hora local de la clínica marcada como UTC (ver la skill `date-formatting`).
 * Devuelve `null` si la cita no trae fecha u hora de inicio.
 */
export function getAppointmentSlotParts(appointment: Appointment, locale: string): AppointmentSlotParts | null {
  const startValue: unknown = appointment.start?.dateTime;
  if (typeof startValue !== 'string') return null;

  const datePart = formatDate(startValue);
  const time = (startValue.replace(/Z$/, '').split('T')[1] ?? '').slice(0, 5);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart) || !/^\d{2}:\d{2}$/.test(time)) return null;

  const [year, month, day] = datePart.split('-').map(Number);
  const weekday = format(new Date(year, month - 1, day), 'EEEE', { locale: getDateFnsLocale(locale) });
  return { weekday, date: formatDisplayDate(datePart), time };
}

/**
 * Nombre de la sede de una cita. La cita no la trae: se resuelve por su calendario
 * (cada calendario pertenece a una sede). `undefined` si el calendario no tiene sede.
 */
export function resolveAppointmentSedeName(
  appointment: Pick<Appointment, 'calendar_source_id' | 'calendar_name'> | null | undefined,
  calendars: Calendar[],
  sedes: Sede[],
): string | undefined {
  if (!appointment) return undefined;
  const calendar = (appointment.calendar_source_id
    ? calendars.find((c) => String(c.id) === String(appointment.calendar_source_id))
    : undefined) ?? (appointment.calendar_name
    ? calendars.find((c) => c.name === appointment.calendar_name)
    : undefined);
  if (!calendar?.sede_id) return undefined;
  const name = sedes.find((s) => String(s.id) === String(calendar.sede_id))?.name || calendar.sede_name;
  return name?.trim() || undefined;
}
