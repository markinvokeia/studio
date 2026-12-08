import type { Calendar, User } from '@/lib/types';

/**
 * El único doctor activo, o `null` si hay ninguno o más de uno.
 *
 * Sirve para el consultorio de un doctor independiente: al crear una cita el doctor
 * sale elegido solo. Se mira la lista completa de doctores activos, nunca la filtrada
 * por servicio; si no, una clínica con varios doctores tendría la selección automática
 * cada vez que un servicio deja a uno solo. Si mañana se suma un segundo doctor, la
 * selección automática se apaga sola.
 */
export function getSoleDoctor(doctors: readonly User[] | null | undefined): User | null {
  const active = (doctors ?? []).filter((d) => d.is_active !== false);
  return active.length === 1 ? active[0] : null;
}

/** La agenda propia del doctor, si está entre las disponibles (lo mismo que al elegirlo a mano). */
export function findDoctorCalendar(doctor: User | null | undefined, calendars: readonly Calendar[]): Calendar | null {
  if (!doctor?.calendar_source_id) return null;
  return calendars.find((c) => String(c.id) === String(doctor.calendar_source_id)) ?? null;
}
