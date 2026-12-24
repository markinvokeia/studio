'use client';

import * as React from 'react';

import type { AestheticBodyFigure } from '@/lib/types';

interface PatientInfo {
  name?: string;
  sex?: AestheticBodyFigure | null;
}

/** Nombre y sexo del paciente: los de la ficha que abrió el visor o, si se entró por la dirección directa, los que diga la API. */
export function usePatientInfo(patientId: string, name?: string, sex?: AestheticBodyFigure | null): PatientInfo {
  const [fetched, setFetched] = React.useState<(PatientInfo & { id: string }) | null>(null);
  // `null` es «sin dato» en la ficha; `undefined`, que quien abrió el visor no lo sabía
  const known = !!name && sex !== undefined;
  React.useEffect(() => {
    if (known) return;
    let cancelled = false;
    void import('@/components/patients/patient-form-utils').then(({ fetchPatientById }) => fetchPatientById(patientId)).then((p) => {
      // La búsqueda puede devolver otra persona si no encuentra el id: nunca se muestra un nombre que no sea el suyo
      if (!cancelled && p && p.id === patientId) setFetched({ id: p.id, name: p.name || undefined, sex: p.sex });
    }).catch(() => undefined);
    return () => { cancelled = true; };
  }, [patientId, known]);
  const found = fetched?.id === patientId ? fetched : null;
  return { name: name || found?.name, sex: sex !== undefined ? sex : found?.sex };
}
