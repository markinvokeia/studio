import { API_ROUTES } from '@/constants/routes';
import { nameSearchRounds, rankByName } from '@/lib/voice/person-name-match';
import { api, REQUEST_TIMEOUT_MS } from '@/services/api';
import { normalizeDoctorOptions, type DoctorOption } from '@/services/doctors';

import type { DictationPatient, SpokenPerson } from '@/lib/voice/study-order-dictation';

/**
 * Buscar al paciente o al doctor dictado, con los mismos endpoints que sus selectores. Los nombres
 * van con comodines (ver `nameSearchRounds`): esos buscadores comparan con ILIKE sin escaparlos.
 */

/** Candidatos por búsqueda: se ordenan acá por cómo suenan. */
const CANDIDATES = '100';

export interface PeopleFound<T> {
  people: T[];
  /** Los iguales a lo dicho: la misma cédula, o todo el nombre suena igual. */
  exact: T[];
}

async function fetchPatients(search: string, signal: AbortSignal): Promise<DictationPatient[]> {
  const data = await api.get(API_ROUTES.USERS, { filter_type: 'PACIENTE', search, limit: CANDIDATES }, undefined, { signal, timeoutMs: REQUEST_TIMEOUT_MS.mutation });
  const first = Array.isArray(data) ? data[0] : null;
  const rows: unknown[] = first ? first.json?.data ?? first.data ?? [] : data?.data ?? [];
  return rows.flatMap((row) => {
    const u = row as { id?: string | number; name?: string; identity_document?: string; phone_number?: string; email?: string };
    return u?.id != null && u.name
      ? [{ id: String(u.id), name: u.name, document: u.identity_document ?? '', phone: u.phone_number ?? '', email: u.email ?? '' }]
      : [];
  });
}

async function byName<T extends { id: string; name: string }>(names: string[], accents: boolean, fetchPeople: (search: string) => Promise<T[]>): Promise<PeopleFound<T>> {
  for (const round of nameSearchRounds(names, { accents })) {
    const ranked = rankByName(names, (await Promise.all(round.map(fetchPeople))).flat());
    if (ranked.length > 0) return { people: ranked.map(({ person }) => person), exact: ranked.filter(({ score }) => score === 1).map(({ person }) => person) };
  }
  return { people: [], exact: [] };
}

export async function findSpokenPatient({ names, document, phone }: SpokenPerson, signal: AbortSignal): Promise<PeopleFound<DictationPatient>> {
  const digits = (value: string) => value.replace(/\D/g, '');
  if (document) {
    const exact = (await fetchPatients(document, signal)).filter((patient) => digits(patient.document) === document);
    return { people: exact, exact };
  }
  // Un teléfono puede ser de varios (los hijos llevan el del responsable): nunca es exacto.
  if (phone) return { people: await fetchPatients(phone, signal), exact: [] };
  return byName(names, false, (search) => fetchPatients(search, signal));
}

export async function findSpokenDoctor({ names }: SpokenPerson, signal: AbortSignal): Promise<PeopleFound<DoctorOption>> {
  return byName(names, true, async (search) => normalizeDoctorOptions(
    await api.get(API_ROUTES.USERS_DOCTORS, { search, include_referrers: 'true' }, undefined, { signal, timeoutMs: REQUEST_TIMEOUT_MS.mutation }),
  ));
}
