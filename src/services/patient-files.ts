import { API_ROUTES } from '@/constants/routes';
import { toLocalISOString } from '@/lib/utils';
import type {
  PatientDriveFile,
  PatientFile,
  PatientFileAnnotation,
  PatientFileAnnotationGeometry,
  PatientFileKind,
  PatientFileMeta,
  PatientFileSource,
} from '@/lib/types';
import { api, REQUEST_TIMEOUT_MS } from '@/services/api';

// Flujo n8n "Patient Files" (docs/n8n-flows/flow-patient-files.json) sobre las tablas de
// database/scripts/179. Los binarios siguen en la carpeta de Drive del paciente y se leen con
// CLINIC_HISTORY.USERS_DOCUMENT (perfil) o SESSIONS_ATTACHMENT (adjuntos de sesión).

/** n8n a veces envuelve la respuesta en un array */
const unwrap = <T>(data: unknown): T => (Array.isArray(data) ? data[0] : data) as T;

const UPLOAD_TIMEOUT_MS = REQUEST_TIMEOUT_MS.longRunning;

/** Archivo adjunto de una sesión clínica, como lo da SESSIONS_ATTACHMENTS_BY_PATIENT */
export interface SessionAttachmentInput {
  id: string;
  nombre: string;
  mimeType?: string;
  thumbnail_url?: string;
  fecha_subida: string;
  sesion_id: string;
  fecha_sesion: string;
}

export interface PatientFilesPayload {
  drive: PatientDriveFile[];
  files: PatientFileMeta[];
  hidden: string[];
}

export const fileKey = (source: PatientFileSource, ref: string) => `${source}:${ref}`;

/**
 * Fecha y hora en hora local, sin zona (yyyy-MM-ddTHH:mm:ss). Las que traen zona (Drive y las
 * columnas timestamptz) son un instante real y se pasan a la hora del navegador; las que no la
 * traen ya están en hora local.
 */
export function toLocalStamp(value: string | null | undefined): string {
  if (!value) return '';
  if (/(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : toLocalISOString(date);
  }
  return value.replace(' ', 'T').slice(0, 19);
}

export function fileKindOf(mimeType: string, name: string): PatientFileKind {
  if (mimeType.startsWith('image/') || /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(name)) return 'image';
  if (mimeType === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  return 'other';
}

export const stripExtension = (name: string) => name.replace(/\.[^./\\]{1,6}$/, '');

function normalizeGeometry(raw: unknown): PatientFileAnnotationGeometry {
  const g = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' ? v : v == null ? undefined : Number(v));
  return {
    x: num(g.x),
    y: num(g.y),
    r: num(g.r),
    points: Array.isArray(g.points) ? (g.points as unknown[]).map((p) => [Number((p as number[])[0]), Number((p as number[])[1])] as [number, number]) : undefined,
  };
}

function normalizeMeta(raw: PatientFileMeta): PatientFileMeta {
  return {
    ...raw,
    id: String(raw.id),
    source: raw.source === 'session' ? 'session' : 'profile',
    fileRef: String(raw.fileRef),
    sizeBytes: raw.sizeBytes == null ? null : Number(raw.sizeBytes),
    previousRefs: Array.isArray(raw.previousRefs) ? raw.previousRefs.map(String) : [],
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
    annotations: Array.isArray(raw.annotations)
      ? raw.annotations.map((a): PatientFileAnnotation => ({
          id: String(a.id),
          kind: a.kind,
          geometry: normalizeGeometry(a.geometry),
          label: a.label ?? '',
          color: a.color || '#ef4444',
          createdAt: a.createdAt,
          createdByName: a.createdByName ?? null,
        }))
      : [],
  };
}

export async function fetchPatientFiles(patientId: string, signal?: AbortSignal): Promise<PatientFilesPayload> {
  const data = unwrap<{ success?: boolean; drive?: PatientDriveFile[]; files?: PatientFileMeta[]; hidden?: string[] }>(
    await api.get(API_ROUTES.PATIENT_FILES.LIST, { patient_id: patientId }, undefined, { signal, timeoutMs: REQUEST_TIMEOUT_MS.mutation }),
  );
  if (!data || data.success === false || !Array.isArray(data.drive)) throw new Error('PATIENT_FILES_UNAVAILABLE');
  return {
    drive: data.drive.map((d) => ({ ...d, id: String(d.id) })),
    files: (data.files ?? []).map(normalizeMeta),
    hidden: (data.hidden ?? []).map(String),
  };
}

/**
 * Junta los archivos de Drive, los adjuntos de las sesiones y lo que guarda la base, ordenados
 * por fecha de subida (de la más vieja a la más nueva).
 */
export function buildPatientFiles(payload: PatientFilesPayload, attachments: SessionAttachmentInput[]): PatientFile[] {
  const metaByKey = new Map(payload.files.map((m) => [fileKey(m.source, m.fileRef), m]));
  const hidden = new Set(payload.hidden);
  const result: PatientFile[] = [];

  for (const d of payload.drive) {
    if (hidden.has(d.id)) continue;
    const meta = metaByKey.get(fileKey('profile', d.id));
    const original = meta?.originalName || d.name;
    const mimeType = d.mimeType || meta?.mimeType || '';
    const uploadedAt = toLocalStamp(meta?.uploadedAt ?? d.createdTime);
    result.push({
      key: fileKey('profile', d.id),
      source: 'profile',
      fileRef: d.id,
      name: meta?.displayName || stripExtension(d.name),
      originalName: original,
      mimeType,
      kind: fileKindOf(mimeType, original),
      thumbnailUrl: d.thumbnailLink || '',
      uploadedAt,
      day: uploadedAt.slice(0, 10),
      uploadedByName: meta?.uploadedByName ?? null,
      editedAt: meta?.editedAt ? toLocalStamp(meta.editedAt) : null,
      editedByName: meta?.editedByName ?? null,
      sizeBytes: d.size ?? meta?.sizeBytes ?? null,
      tags: meta?.tags ?? [],
      annotations: meta?.annotations ?? [],
      metaId: meta?.id ?? null,
    });
  }

  for (const a of attachments) {
    const meta = metaByKey.get(fileKey('session', a.id));
    const mimeType = a.mimeType || '';
    const uploadedAt = toLocalStamp(a.fecha_subida) || toLocalStamp(a.fecha_sesion);
    result.push({
      key: fileKey('session', a.id),
      source: 'session',
      fileRef: a.id,
      name: meta?.displayName || stripExtension(a.nombre || ''),
      originalName: a.nombre || '',
      mimeType,
      kind: fileKindOf(mimeType, a.nombre || ''),
      thumbnailUrl: a.thumbnail_url || '',
      uploadedAt,
      day: uploadedAt.slice(0, 10),
      uploadedByName: meta?.uploadedByName ?? null,
      editedAt: null,
      editedByName: null,
      sizeBytes: null,
      tags: meta?.tags ?? [],
      annotations: meta?.annotations ?? [],
      metaId: meta?.id ?? null,
      sessionId: a.sesion_id,
      sessionDate: a.fecha_sesion,
    });
  }

  return result.sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt) || a.name.localeCompare(b.name));
}

export interface UploadPatientFileResult {
  meta: PatientFileMeta;
  drive: { id: string; name: string; mimeType: string };
}

export async function uploadPatientFile(patientId: string, file: File, displayName: string, tags: string[]): Promise<UploadPatientFileResult> {
  const form = new FormData();
  form.append('patient_id', patientId);
  form.append('display_name', displayName.trim());
  form.append('tags', JSON.stringify(tags));
  form.append('size', String(file.size));
  form.append('data', file, file.name);
  const data = unwrap<{ file: PatientFileMeta; drive: UploadPatientFileResult['drive'] }>(
    await api.post(API_ROUTES.PATIENT_FILES.UPLOAD, form, undefined, undefined, { timeoutMs: UPLOAD_TIMEOUT_MS }),
  );
  return { meta: normalizeMeta(data.file), drive: data.drive };
}

/** La imagen editada reemplaza a la anterior (que queda guardada, oculta) */
export async function replacePatientFile(
  file: PatientFile,
  patientId: string,
  image: Blob,
  annotations: Array<{ id: string; geometry: PatientFileAnnotationGeometry }>,
): Promise<UploadPatientFileResult> {
  if (!file.metaId) throw new Error('FILES:FILE_NOT_FOUND|');
  const ext = image.type === 'image/png' ? 'png' : image.type === 'image/webp' ? 'webp' : 'jpg';
  const form = new FormData();
  form.append('id', file.metaId);
  form.append('patient_id', patientId);
  form.append('annotations', JSON.stringify(annotations));
  form.append('size', String(image.size));
  form.append('data', image, `${stripExtension(file.originalName || file.name)}_editada.${ext}`);
  const data = unwrap<{ file: PatientFileMeta; drive: UploadPatientFileResult['drive'] }>(
    await api.post(API_ROUTES.PATIENT_FILES.REPLACE, form, undefined, undefined, { timeoutMs: UPLOAD_TIMEOUT_MS }),
  );
  return { meta: normalizeMeta(data.file), drive: data.drive };
}

interface FileTarget {
  patientId: string;
  source: PatientFileSource;
  fileRef: string;
}

const target = ({ patientId, source, fileRef }: FileTarget) => ({ patient_id: patientId, source, file_ref: fileRef });

export async function updatePatientFile(file: FileTarget, changes: { displayName?: string; tags?: string[] }): Promise<PatientFileMeta> {
  const data = unwrap<{ file: PatientFileMeta }>(
    await api.post(
      API_ROUTES.PATIENT_FILES.UPDATE,
      {
        ...target(file),
        ...(changes.displayName !== undefined ? { display_name: changes.displayName.trim() } : {}),
        ...(changes.tags !== undefined ? { tags: changes.tags } : {}),
      },
      undefined,
      undefined,
      { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
    ),
  );
  return normalizeMeta(data.file);
}

export async function savePatientFileAnnotation(
  file: FileTarget,
  annotation: Omit<PatientFileAnnotation, 'id' | 'createdAt' | 'createdByName'> & { id?: string },
): Promise<PatientFileMeta> {
  const data = unwrap<{ file: PatientFileMeta }>(
    await api.post(API_ROUTES.PATIENT_FILES.ANNOTATION_SAVE, { ...target(file), annotation }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation }),
  );
  return normalizeMeta(data.file);
}

export async function deletePatientFileAnnotation(annotationId: string): Promise<PatientFileMeta> {
  const data = unwrap<{ file: PatientFileMeta }>(
    await api.post(API_ROUTES.PATIENT_FILES.ANNOTATION_DELETE, { id: annotationId }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation }),
  );
  return normalizeMeta(data.file);
}

export async function deletePatientFile(file: FileTarget): Promise<void> {
  await api.post(API_ROUTES.PATIENT_FILES.DELETE, target(file), undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
}

export async function fetchPatientFileTags(): Promise<string[]> {
  const data = unwrap<{ tags?: Array<{ tag: string }> }>(await api.get(API_ROUTES.PATIENT_FILES.TAGS));
  return (data?.tags ?? []).map((t) => t.tag);
}

// ─── Contenido ───────────────────────────────────────────────────────────────

const contentCache = new Map<string, Promise<string | null>>();

/** URL local (blob) del contenido del archivo. Se guarda mientras dure la página. */
export function getPatientFileUrl(file: Pick<PatientFile, 'key' | 'source' | 'fileRef' | 'sessionId'>, patientId: string): Promise<string | null> {
  let cached = contentCache.get(file.key);
  if (!cached) {
    const request = file.source === 'session'
      ? api.getBlob(API_ROUTES.CLINIC_HISTORY.SESSIONS_ATTACHMENT, { session_id: file.sessionId ?? '', id: file.fileRef })
      : api.getBlob(API_ROUTES.CLINIC_HISTORY.USERS_DOCUMENT, { user_id: patientId, id: file.fileRef });
    cached = request
      .then((blob: Blob | null) => (blob && blob.size > 0 ? URL.createObjectURL(blob) : null))
      .catch((error: unknown) => {
        contentCache.delete(file.key);
        throw error;
      });
    contentCache.set(file.key, cached);
  }
  return cached;
}

export function forgetPatientFileUrl(key: string) {
  contentCache.get(key)?.then((url) => url && URL.revokeObjectURL(url)).catch(() => undefined);
  contentCache.delete(key);
}
