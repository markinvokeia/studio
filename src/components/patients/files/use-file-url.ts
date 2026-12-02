'use client';

import * as React from 'react';

import { getPatientFileUrl } from '@/services/patient-files';

import type { PatientFile } from '@/lib/types';

/** URL local del contenido: `undefined` mientras carga, `null` si no se pudo traer */
export function usePatientFileUrl(file: PatientFile | null | undefined, patientId: string): string | null | undefined {
  const [state, setState] = React.useState<{ key: string; url: string | null } | null>(null);
  const key = file?.key ?? null;

  React.useEffect(() => {
    if (!file) return;
    let active = true;
    getPatientFileUrl(file, patientId)
      .then((url) => { if (active) setState({ key: file.key, url }); })
      .catch(() => { if (active) setState({ key: file.key, url: null }); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- la clave identifica el archivo
  }, [key, patientId]);

  if (!file) return null;
  return state?.key === key ? state.url : undefined;
}

/** Natural size of an image URL (null while it loads) */
export function useImageSize(url: string | null | undefined) {
  const [size, setSize] = React.useState<{ url: string; width: number; height: number } | null>(null);
  React.useEffect(() => {
    if (!url) return;
    let active = true;
    const img = new window.Image();
    img.onload = () => { if (active) setSize({ url, width: img.naturalWidth, height: img.naturalHeight }); };
    img.src = url;
    return () => { active = false; };
  }, [url]);
  return size && size.url === url ? { width: size.width, height: size.height } : null;
}
