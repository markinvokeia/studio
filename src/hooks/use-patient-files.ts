'use client';

import * as React from 'react';

import { usePatientFilesStore } from '@/stores/patient-files-store';

import type { PatientFile } from '@/lib/types';

const EMPTY: PatientFile[] = [];

/**
 * Fotos y archivos del paciente (perfil + adjuntos de sesiones), ordenados por fecha de subida.
 * La galería, el visor y la línea de tiempo comparten los datos: montar varios no duplica la carga.
 */
export function usePatientFiles(patientId: string | undefined, enabled = true) {
  const entry = usePatientFilesStore((s) => (patientId ? s.byPatient[patientId] : undefined));
  const load = usePatientFilesStore((s) => s.load);

  React.useEffect(() => {
    if (!enabled || !patientId) return;
    const current = usePatientFilesStore.getState().byPatient[patientId];
    if (!current) void load(patientId);
    else if (current.status !== 'loading') void load(patientId, { silent: true });
  }, [enabled, patientId, load]);

  const reload = React.useCallback((silent = true) => (patientId ? load(patientId, { silent }) : Promise.resolve()), [patientId, load]);

  return {
    files: entry?.files ?? EMPTY,
    isLoading: enabled && !!patientId && (!entry || (entry.status === 'loading' && entry.files.length === 0)),
    isError: entry?.status === 'error',
    /** El flujo "Patient Files" no está publicado: sin fechas, nombres propios, etiquetas ni anotaciones */
    legacy: entry?.legacy ?? false,
    reload,
  };
}
