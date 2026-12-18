import { API_ROUTES } from '@/constants/routes';
import { nameSearchRounds, rankByName } from '@/lib/voice/person-name-match';
import { api, REQUEST_TIMEOUT_MS } from '@/services/api';
import { normalizeDoctorOptions, type DoctorOption } from '@/services/doctors';

import type { DictationPatient, PersonEdit, SpokenPerson } from '@/lib/voice/dictation-core';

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

/** Una persona encontrada, como opción del dictado. */
export interface PersonCandidate {
  edit: PersonEdit;
  label: string;
  detail?: string;
}

/**
 * Busca al paciente o al doctor dictado y lo devuelve como opciones para elegir. `exact` son los que
 * se eligen sin preguntar: la cédula exacta, o un doctor con nombre y apellido que suenan igual y no
 * hay otro así (por nombre, un paciente siempre se pregunta: hay muchos homónimos). Con cédula y
 * nombre, si la cédula no está puede haberse oído mal: se busca por el nombre.
 */
export async function searchSpokenPerson(person: SpokenPerson, signal: AbortSignal): Promise<{ candidates: PersonCandidate[]; exact: PersonCandidate[] }> {
  const said = person.document || person.phone || person.names[0] || '';
  let candidates: PersonCandidate[];
  let exact: PersonCandidate[];
  if (person.role === 'patient') {
    const found = await findSpokenPatient(person, signal);
    const toCandidate = (patient: DictationPatient): PersonCandidate => ({ edit: { kind: 'patient', patient }, label: patient.name, detail: patient.document || patient.phone });
    candidates = found.people.map(toCandidate);
    exact = person.document ? found.exact.map(toCandidate) : [];
  } else {
    const found = await findSpokenDoctor(person, signal);
    const toCandidate = (doctor: DoctorOption): PersonCandidate => ({ edit: { kind: 'doctor', doctor: { id: doctor.id, name: doctor.name } }, label: doctor.name, detail: doctor.detail });
    candidates = found.people.map(toCandidate);
    exact = said.includes(' ') ? found.exact.map(toCandidate) : [];
  }
  if (candidates.length === 0 && person.document && person.names.length > 0 && !signal.aborted) {
    return searchSpokenPerson({ ...person, document: '', phone: '' }, signal);
  }
  return { candidates, exact };
}
