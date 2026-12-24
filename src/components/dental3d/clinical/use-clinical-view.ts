'use client';

import * as React from 'react';

import {
  buildFindings, buildTimeline, type ClinicalModule, openImageFindings, probedExams, sessionAt, type ViewerModule,
} from '@/lib/dental3d/clinical';
import type { PerioLayers, StatusFilter } from '@/lib/dental3d/clinical-paint';
import { formatDate } from '@/lib/utils';
import type { AestheticMapView, AestheticZoneId } from '@/lib/types';

import { useClinicalData } from './use-clinical-data';
import { useImageFindings } from './use-image-findings';

export type ChartMode = '2d' | '3d' | 'both';
/** Desde dónde se mira el 3D: `open` = boca abierta, con las dos arcadas de frente */
export type Look = 'open' | 'front' | 'right' | 'left' | 'upper' | 'lower';
export type ArchFilter = 'both' | 'upper' | 'lower';

export interface Layers3d {
  scan: boolean;
  roots: boolean;
  bone: boolean;
  /** El número de todas las piezas; si no, solo el de las que tienen algo */
  labels: boolean;
  /** Opacidad de la encía del escaneo (0–1); `null` = la que convenga: entera, o traslúcida si detrás hay raíces */
  gum: number | null;
}

/** Qué se mira en el mapa de estética */
export interface FaceFocus {
  /** `null` = la vista con más marcas */
  map: AestheticMapView | null;
  markId: string | null;
  zone: AestheticZoneId | null;
  hover: AestheticZoneId | null;
  /** Dibujar también las marcas de la sesión anterior */
  ghost: boolean;
}

/** Qué se mira: módulo, fecha, diente y capas. Es uno solo para todas las vistas, así nunca se desincronizan. */
export function useClinicalView(patientId: string, readOnly: boolean) {
  const { record, modules, reload } = useClinicalData(patientId, readOnly);
  // Marcar y revisar hallazgos pide el mismo permiso que registrar un odontograma
  const image = useImageFindings(patientId, modules.odontogram.canRegister);
  const [module, setModule] = React.useState<ViewerModule>('summary');
  const [chartMode, setChartMode] = React.useState<ChartMode>('2d');
  const [cuts, setCuts] = React.useState(false);
  /** Fecha mirada; `null` = hoy (la última sesión de cada módulo) */
  const [asOf, setAsOf] = React.useState<string | null>(null);
  const [tooth, setTooth] = React.useState<number | null>(null);
  const [isolate, setIsolate] = React.useState(false);
  const [look, setLook] = React.useState<Look>('open');
  const arch: ArchFilter = look === 'upper' || look === 'lower' ? look : 'both';
  const [statuses, setStatuses] = React.useState<StatusFilter>({ indicated: true, existing: true, done: true });
  const [layers, setLayers] = React.useState<Layers3d>({ scan: true, roots: true, bone: false, labels: false, gum: null });
  const [perioLayers, setPerioLayers] = React.useState<PerioLayers>({ probes: true, bleeding: true, suppuration: true });
  const [compareId, setCompareId] = React.useState<string | null>(null);

  const [face, setFace] = React.useState<FaceFocus>({ map: null, markId: null, zone: null, hover: null, ghost: false });

  const timeline = React.useMemo(() => buildTimeline(record), [record]);
  const odontogram = React.useMemo(() => sessionAt(record.odontograms, asOf), [record.odontograms, asOf]);
  // El cribado no sondea por sitio: el periodontograma dibujado es el último con sondaje
  const perio = React.useMemo(() => sessionAt(probedExams(record.perio), asOf), [record.perio, asOf]);
  const aesthetic = React.useMemo(() => sessionAt(record.aesthetic.filter((s) => s.status !== 'void'), asOf), [record.aesthetic, asOf]);
  const compared = record.perio.find((e) => e.id === compareId && e.date < (perio.current?.date ?? '')) ?? null;

  const state = odontogram.current?.state ?? null;
  const chart = odontogram.current, exam = perio.current, examBefore = perio.previous;
  /** Los que ya existían en la fecha mirada, por número de diente */
  const imageFindings = React.useMemo(() => image.items.filter((f) => !asOf || formatDate(f.createdAt) <= asOf)
    .sort((a, b) => a.fdi - b.fdi || a.createdAt.localeCompare(b.createdAt)), [image.items, asOf]);
  const findings = React.useMemo(
    () => buildFindings(chart, exam, examBefore, openImageFindings(imageFindings, record, chart?.state ?? null, asOf)),
    [chart, exam, examBefore, imageFindings, record, asOf],
  );

  const selectTooth = React.useCallback((fdi: number | null) => {
    setTooth(fdi);
    if (fdi == null) setIsolate(false);
  }, []);

  return {
    record, modules, reload, module, setModule, chartMode, setChartMode, cuts, setCuts, asOf, setAsOf, tooth, selectTooth,
    isolate, setIsolate, look, setLook, arch, statuses, setStatuses, layers, setLayers, perioLayers, setPerioLayers,
    compareId, setCompareId, face, setFace, compared, timeline, odontogram, perio, aesthetic, state, findings,
    // Lo que se marca es de hoy: mirando una fecha pasada quedaría oculto
    image: { ...image, startDraft: (fdi: number | null) => { setAsOf(null); image.startDraft(fdi); } }, imageFindings,
    /** Registro clínico activo: ni el resumen ni las imágenes lo son */
    clinical: module === 'models' || module === 'summary' ? null : (module as ClinicalModule),
    /** Pestaña de imágenes: capas, cortes, alineación y medidas */
    technical: module === 'models',
  };
}

export type ClinicalView = ReturnType<typeof useClinicalView>;
