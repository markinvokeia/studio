'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { usePatientFilesStore } from '@/stores/patient-files-store';
import {
  deletePatientFile,
  deletePatientFileAnnotation,
  replacePatientFile,
  savePatientFileAnnotation,
  updatePatientFile,
} from '@/services/patient-files';

import type { PatientFile, PatientFileAnnotation, PatientFileAnnotationGeometry } from '@/lib/types';
import { rememberTags } from './tag-input';

/** Cambios de un archivo contra el backend; cada uno deja la galería, el visor y la historia al día */
export function useFileActions(patientId: string) {
  const applyMeta = usePatientFilesStore((s) => s.applyMeta);
  const removeFile = usePatientFilesStore((s) => s.removeFile);
  const load = usePatientFilesStore((s) => s.load);

  return React.useMemo(() => {
    const targetOf = (file: PatientFile) => ({ patientId, source: file.source, fileRef: file.fileRef });
    return {
      rename: async (file: PatientFile, displayName: string) => {
        applyMeta(patientId, await updatePatientFile(targetOf(file), { displayName }));
      },
      update: async (file: PatientFile, changes: { displayName?: string; tags?: string[] }) => {
        applyMeta(patientId, await updatePatientFile(targetOf(file), changes));
        if (changes.tags) rememberTags(changes.tags);
      },
      saveAnnotation: async (file: PatientFile, annotation: Omit<PatientFileAnnotation, 'id' | 'createdAt' | 'createdByName'> & { id?: string }) => {
        const meta = await savePatientFileAnnotation(targetOf(file), annotation);
        applyMeta(patientId, meta);
        return meta;
      },
      deleteAnnotation: async (annotationId: string) => {
        applyMeta(patientId, await deletePatientFileAnnotation(annotationId));
      },
      replace: async (file: PatientFile, image: Blob, annotations: Array<{ id: string; geometry: PatientFileAnnotationGeometry }>) => {
        const result = await replacePatientFile(file, patientId, image, annotations);
        applyMeta(patientId, result.meta, result.drive);
        // La miniatura de Drive tarda unos segundos en generarse
        setTimeout(() => { void load(patientId, { silent: true }); }, 6000);
        return result;
      },
      remove: async (file: PatientFile) => {
        await deletePatientFile(targetOf(file));
        removeFile(patientId, file.key);
      },
    };
  }, [patientId, applyMeta, removeFile, load]);
}

/** Mensaje legible de un error 'FILES:<CODIGO>' del flujo */
export function useFileErrorMessage() {
  const t = useTranslations('PatientFiles.errors');
  return React.useCallback((error: unknown) => {
    const raw = error as { code?: string; data?: { code?: string }; message?: string } | null;
    const code = raw?.data?.code ?? raw?.code ?? raw?.message?.match(/FILES:([A-Z_]+)/)?.[1];
    const known = ['NAME_REQUIRED', 'NAME_TOO_LONG', 'FILE_NOT_FOUND', 'FILE_DELETED', 'INVALID_FILE_TYPE', 'ANNOTATION_LABEL_REQUIRED', 'ANNOTATION_NOT_FOUND', 'TOO_MANY_TAGS', 'SESSION_ATTACHMENT'];
    return code && known.includes(code) ? t(code) : t('generic');
  }, [t]);
}
