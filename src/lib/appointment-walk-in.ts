/**
 * Marca "Sin turno (atendido en el momento)" de una cita (`appointments.is_walk_in`,
 * script 182).
 *
 * Se devuelve `undefined` cuando la respuesta no trae el campo (flujo sin
 * reimportar, endpoint que no lo selecciona): así el formulario no lo manda al
 * guardar y el backend conserva el valor real en vez de pisarlo con `false`.
 */
export function readAppointmentWalkIn(raw: unknown): boolean | undefined {
  const value = (raw as { is_walk_in?: unknown } | null)?.is_walk_in;
  if (typeof value === 'boolean') return value;
  if (value === 'true' || value === 't') return true;
  if (value === 'false' || value === 'f') return false;
  return undefined;
}
