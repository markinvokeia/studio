// Cliente del servicio dental3d. Usa el mismo token de sesión que el resto de la app.

import { getDental3dApiUrl } from '@/lib/runtime-config';
import { API_ROUTES } from '@/constants/routes';

import type {
  Dental3dFinding, Dental3dFindingChanges, Dental3dFindingStatus, Dental3dJob, Dental3dLandmarkPair, Dental3dMeasurement, Dental3dRegistration, Dental3dStructureGeometry,
  Dental3dStudy, Dental3dToothGeometry,
} from './types';

const R = API_ROUTES.DENTAL3D;
const DEFAULT_TIMEOUT_MS = 30_000;

export class Dental3dApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
    this.name = 'Dental3dApiError';
  }
}

function token(): string | null {
  return typeof window === 'undefined' ? null : localStorage.getItem('token');
}

async function request(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), init.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  const signal = init.signal;
  signal?.addEventListener('abort', () => controller.abort(), { once: true });
  const headers = new Headers(init.headers);
  const t = token();
  if (t) headers.set('Authorization', `Bearer ${t}`);
  try {
    const res = await fetch(`${getDental3dApiUrl()}${path}`, { ...init, headers, signal: controller.signal });
    if (!res.ok) {
      let detail = res.statusText;
      let code: string | undefined;
      try {
        const body = await res.json();
        detail = body.detail ?? detail;
        code = body.code;
      } catch {
        /* sin cuerpo JSON */
      }
      throw new Dental3dApiError(detail, res.status, code);
    }
    return res;
  } catch (error) {
    if (error instanceof Dental3dApiError) throw error;
    if (controller.signal.aborted && !signal?.aborted) throw new Dental3dApiError('timeout', 408, 'timeout');
    throw new Dental3dApiError(error instanceof Error ? error.message : 'network', 0, 'network');
  } finally {
    clearTimeout(timeout);
  }
}

const json = async <T,>(path: string, init?: RequestInit & { timeoutMs?: number }): Promise<T> =>
  (await request(path, init)).json() as Promise<T>;

const send = (method: string, body: unknown): RequestInit => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const dental3dApi = {
  listStudies: (patientId: string, signal?: AbortSignal) =>
    json<{ studies: Dental3dStudy[] }>(R.STUDIES(patientId), { signal }).then((r) => r.studies),

  uploadStudies: (patientId: string, files: File[], signal?: AbortSignal) => {
    const form = new FormData();
    for (const f of files) form.append('files', f, f.webkitRelativePath || f.name);
    // Una serie DICOM pesa cientos de MB: la subida tiene su propio plazo.
    return json<{ studies: Dental3dStudy[]; warnings: string[] }>(R.STUDIES(patientId), {
      method: 'POST', body: form, signal, timeoutMs: 15 * 60_000,
    });
  },

  updateStudy: (patientId: string, studyId: string, changes: { label?: string; arch?: string }) =>
    json<Dental3dStudy>(R.STUDY(patientId, studyId), send('PATCH', changes)),

  deleteStudy: (patientId: string, studyId: string) =>
    request(R.STUDY(patientId, studyId), { method: 'DELETE' }).then(() => undefined),

  getVolume: async (patientId: string, studyId: string, signal?: AbortSignal): Promise<Int16Array> => {
    const res = await request(R.VOLUME(patientId, studyId), { signal, timeoutMs: 5 * 60_000 });
    return new Int16Array(await res.arrayBuffer());
  },

  getStl: async (patientId: string, studyId: string, signal?: AbortSignal): Promise<ArrayBuffer> =>
    (await request(R.STL(patientId, studyId), { signal, timeoutMs: 5 * 60_000 })).arrayBuffer(),

  listRegistrations: (patientId: string, studyId: string) =>
    json<{ registrations: Dental3dRegistration[] }>(R.REGISTRATIONS(patientId, studyId)).then((r) => r.registrations),

  saveRegistration: (patientId: string, studyId: string, referenceStudyId: string,
    body: { landmarks?: Dental3dLandmarkPair[]; matrix?: number[]; method?: 'manual' | 'identity' }) =>
    json<Dental3dRegistration>(R.REGISTRATIONS(patientId, studyId), send('POST', { referenceStudyId, ...body })),

  reviewRegistration: (patientId: string, studyId: string, registrationId: string, status: 'confirmed' | 'rejected') =>
    json<Dental3dRegistration>(`${R.REGISTRATIONS(patientId, studyId)}/${registrationId}/review`, send('POST', { status })),

  createJob: (patientId: string, studyId: string, operation: string, params: Record<string, unknown> = {}) =>
    json<Dental3dJob>(R.JOBS(patientId, studyId), send('POST', { operation, params })),

  listJobs: (patientId: string, studyId: string) =>
    json<{ jobs: Dental3dJob[] }>(R.JOBS(patientId, studyId)).then((r) => r.jobs),

  getJob: (patientId: string, jobId: string) => json<Dental3dJob>(R.JOB(patientId, jobId)),

  getSegmentation: (patientId: string, studyId: string) =>
    json<{ teeth: Dental3dToothGeometry[]; structures: Dental3dStructureGeometry[]; roots: Dental3dToothGeometry[] }>(
      R.SEGMENTATION(patientId, studyId)),

  getMeasurements: (patientId: string, studyId: string) =>
    json<{ measurements: Dental3dMeasurement[] }>(R.MEASUREMENTS(patientId, studyId)).then((r) => r.measurements),

  /** FDI por triángulo del STL (0 = encía), o null si todavía no está numerado. */
  getStlLabels: async (patientId: string, studyId: string, signal?: AbortSignal): Promise<Uint8Array | null> => {
    try {
      return new Uint8Array(await (await request(R.LABELS(patientId, studyId), { signal })).arrayBuffer());
    } catch (e) {
      if (e instanceof Dental3dApiError && e.status === 404) return null;
      throw e;
    }
  },

  getMesh: async (patientId: string, geometryId: string, signal?: AbortSignal): Promise<ArrayBuffer> =>
    (await request(R.MESH(patientId, geometryId), { signal, timeoutMs: 2 * 60_000 })).arrayBuffer(),

  reviewGeometry: (patientId: string, geometryId: string, status: 'confirmed' | 'rejected' | 'proposed') =>
    json<{ id: string; status: string }>(R.REVIEW(patientId, geometryId), send('POST', { status })),

  listFindings: async (patientId: string, signal?: AbortSignal): Promise<Dental3dFinding[]> =>
    (await json<{ findings: Dental3dFinding[] }>(R.FINDINGS(patientId), { signal })).findings,

  createFinding: (patientId: string, studyId: string, body: Required<Dental3dFindingChanges> & { status: 'pending' | 'confirmed' }) =>
    json<Dental3dFinding>(R.STUDY_FINDINGS(patientId, studyId), send('POST', body)),

  updateFinding: (patientId: string, findingId: string, body: Dental3dFindingChanges) =>
    json<Dental3dFinding>(R.FINDING(patientId, findingId), send('PATCH', body)),

  reviewFinding: (patientId: string, findingId: string, status: Dental3dFindingStatus) =>
    json<Dental3dFinding>(R.FINDING_REVIEW(patientId, findingId), send('POST', { status })),

  deleteFinding: async (patientId: string, findingId: string): Promise<void> => {
    await request(R.FINDING(patientId, findingId), { method: 'DELETE' });
  },
};
