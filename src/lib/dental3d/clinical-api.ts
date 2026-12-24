// Lectura de los registros clínicos para el visor. Usa los endpoints que ya existen, sin cambiarlos.

import { API_ROUTES } from '@/constants/routes';
import { api } from '@/services/api';
import { fetchAestheticSessions } from '@/services/aesthetic-record';
import { fetchPerioExams } from '@/services/perio-record';

import type { AestheticSession, OdontogramSnapshot, OdontogramState, PerioExam } from '@/lib/types';

interface RawOdontogram {
  id?: string | number;
  fecha_sesion?: string | null;
  descripcion?: string | null;
  notas?: string | null;
  estado_odontograma?: OdontogramState | string | null;
  doctor_id?: string | null;
  doctor_name?: string | null;
}

function parseState(raw: RawOdontogram['estado_odontograma']): OdontogramState {
  if (!raw) return {};
  if (typeof raw !== 'string') return raw;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as OdontogramState) : {};
  } catch {
    return {};
  }
}

const byDate = <T extends { date: string }>(list: T[]) => [...list].sort((a, b) => a.date.localeCompare(b.date));

/** Como `fetchOdontograms`, pero deja pasar el error: el visor distingue «sin sesiones» de «no se pudo leer». */
async function loadOdontograms(patientId: string): Promise<OdontogramSnapshot[]> {
  const data = await api.get(API_ROUTES.ODONTOGRAM.PATIENT_ODONTOGRAMS, { user_id: patientId });
  const list: RawOdontogram[] = Array.isArray(data) ? data : (data?.data ?? data?.odontogramas ?? []);
  return byDate(list.filter((x) => x.fecha_sesion).map((x) => ({
    id: x.id != null ? String(x.id) : undefined,
    date: String(x.fecha_sesion).slice(0, 10),
    description: x.descripcion ?? '',
    notes: x.notas ?? '',
    state: parseState(x.estado_odontograma),
    doctorId: x.doctor_id ?? undefined,
    doctorName: x.doctor_name ?? undefined,
  })));
}

export const clinicalLoaders = {
  odontogram: loadOdontograms,
  perio: async (patientId: string): Promise<PerioExam[]> => byDate(await fetchPerioExams(patientId)),
  aesthetic: async (patientId: string): Promise<AestheticSession[]> => byDate(await fetchAestheticSessions(patientId)),
};
