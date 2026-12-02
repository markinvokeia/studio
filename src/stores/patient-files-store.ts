import { create } from 'zustand';

import { API_ROUTES } from '@/constants/routes';
import type { PatientFile, PatientFileMeta } from '@/lib/types';
import { api, REQUEST_TIMEOUT_MS } from '@/services/api';
import {
  buildPatientFiles,
  fetchPatientFiles,
  fileKey,
  forgetPatientFileUrl,
  type PatientFilesPayload,
  type SessionAttachmentInput,
} from '@/services/patient-files';

/**
 * Fotos y archivos de cada paciente, compartidos por la galería, el visor y la línea de tiempo
 * de la historia clínica (que se muestran a la vez en la ficha del paciente).
 *
 * Si el flujo "Patient Files" todavía no está publicado, se usa la lista de Drive de siempre
 * (`legacy`): se ven y se suben los archivos, pero sin fecha, nombre propio, etiquetas ni
 * anotaciones.
 */
export interface PatientFilesEntry {
  status: 'loading' | 'ready' | 'error';
  files: PatientFile[];
  legacy: boolean;
  payload: PatientFilesPayload | null;
  attachments: SessionAttachmentInput[];
  /** Cambia en cada recarga: una respuesta vieja no pisa a una nueva */
  requestId: number;
}

interface PatientFilesStore {
  byPatient: Record<string, PatientFilesEntry>;
  load: (patientId: string, options?: { silent?: boolean }) => Promise<void>;
  /** Aplica lo que devolvió el backend tras un cambio (nombre, etiquetas, anotaciones…) */
  applyMeta: (patientId: string, meta: PatientFileMeta, drive?: { id: string; name: string; mimeType: string }) => void;
  removeFile: (patientId: string, key: string) => void;
}

let nextRequestId = 1;
const inFlight = new Map<string, Promise<void>>();

async function fetchAttachments(patientId: string): Promise<SessionAttachmentInput[]> {
  const data = await api.get(API_ROUTES.CLINIC_HISTORY.SESSIONS_ATTACHMENTS_BY_PATIENT, { user_id: patientId }, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
  const rows: any[] = Array.isArray(data) ? data : (data?.data || data?.result || []);
  return rows.map((row) => ({
    id: String(row.id),
    nombre: row.file_name || '',
    mimeType: row.mime_type || '',
    thumbnail_url: row.thumbnail_link || '',
    fecha_subida: row.created_at || row.fecha_subida || '',
    sesion_id: String(row.sesion_id),
    fecha_sesion: row.fecha_sesion || '',
  }));
}

/** La lista de Drive del flujo "Documents CRUD" (sin fechas ni datos propios) */
async function fetchLegacy(patientId: string): Promise<PatientFilesPayload> {
  const data = await api.get(API_ROUTES.CLINIC_HISTORY.USERS_DOCUMENTS, { user_id: patientId }, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
  const docsArray = Array.isArray(data) ? data : (data?.documents || data?.data || []);
  const docs: any[] = docsArray[0]?.items || docsArray[0] || [];
  return {
    drive: (Array.isArray(docs) ? docs : []).map((d) => ({
      id: String(d.id),
      name: d.name || d.nombre || '',
      mimeType: d.mimeType || '',
      thumbnailLink: d.thumbnailLink || '',
      hasThumbnail: !!d.hasThumbnail,
      createdTime: d.createdTime || d.created_at || null,
      size: d.size != null ? Number(d.size) : null,
    })),
    files: [],
    hidden: [],
  };
}

const rebuild = (entry: PatientFilesEntry): PatientFilesEntry => ({
  ...entry,
  files: entry.payload ? buildPatientFiles(entry.payload, entry.attachments) : [],
});

export const usePatientFilesStore = create<PatientFilesStore>((set, get) => {
  const loadPatient = async (patientId: string, silent: boolean) => {
    const requestId = nextRequestId++;
    const current = get().byPatient[patientId];
    set((state) => ({
      byPatient: {
        ...state.byPatient,
        [patientId]: {
          status: silent && current ? current.status : 'loading',
          files: current?.files ?? [],
          legacy: current?.legacy ?? false,
          payload: current?.payload ?? null,
          attachments: current?.attachments ?? [],
          requestId,
        },
      },
    }));

    const attachmentsPromise = fetchAttachments(patientId).catch(() => [] as SessionAttachmentInput[]);
    let payload: PatientFilesPayload | null = null;
    let legacy = false;
    try {
      payload = await fetchPatientFiles(patientId);
    } catch {
      try {
        payload = await fetchLegacy(patientId);
        legacy = true;
      } catch {
        payload = null;
      }
    }
    const attachments = await attachmentsPromise;

    if (get().byPatient[patientId]?.requestId !== requestId) return;
    set((state) => ({
      byPatient: {
        ...state.byPatient,
        [patientId]: rebuild({
          status: payload ? 'ready' : 'error',
          files: [],
          legacy,
          payload,
          attachments,
          requestId,
        }),
      },
    }));
  };

  return {
    byPatient: {},

    load: (patientId, { silent = false } = {}) => {
      if (!patientId) return Promise.resolve();
      // Varios componentes del mismo paciente montan a la vez: una sola carga en vuelo
      const pending = inFlight.get(patientId);
      if (pending) return pending;
      const promise = loadPatient(patientId, silent).finally(() => inFlight.delete(patientId));
      inFlight.set(patientId, promise);
      return promise;
    },

    applyMeta: (patientId, meta, drive) => {
      const entry = get().byPatient[patientId];
      if (!entry?.payload) return;
      const payload = { ...entry.payload };
      payload.files = [...payload.files.filter((m) => m.id !== meta.id), meta];
      if (drive && meta.source === 'profile') {
        const previous = payload.drive.find((d) => d.id === drive.id);
        if (!previous) {
          payload.drive = [
            ...payload.drive,
            {
              id: drive.id,
              name: drive.name,
              mimeType: drive.mimeType,
              thumbnailLink: '',
              hasThumbnail: false,
              createdTime: meta.uploadedAt,
              size: meta.sizeBytes,
            },
          ];
        }
        payload.hidden = Array.from(new Set([...payload.hidden, ...meta.previousRefs]));
        meta.previousRefs.forEach((ref) => forgetPatientFileUrl(fileKey('profile', ref)));
      }
      set((state) => ({ byPatient: { ...state.byPatient, [patientId]: rebuild({ ...entry, payload }) } }));
    },

    removeFile: (patientId, key) => {
      const entry = get().byPatient[patientId];
      if (!entry?.payload) return;
      const [source, ref] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
      const payload = { ...entry.payload };
      if (source === 'profile') {
        payload.drive = payload.drive.filter((d) => d.id !== ref);
        payload.hidden = [...payload.hidden, ref];
      }
      forgetPatientFileUrl(key);
      set((state) => ({ byPatient: { ...state.byPatient, [patientId]: rebuild({ ...entry, payload }) } }));
    },
  };
});
