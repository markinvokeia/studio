// Hallazgos sobre la imagen: cómo se ven, dónde caen y cómo pasan al odontograma. Funciones puras.

import type { OdontogramCondition, OdontogramMarcacion } from '@/lib/types';

import { along, distance, dot, sub, surfaceAt, type ToothFrame } from './tooth-frames';
import type { Dental3dFinding, Dental3dFindingKind, Vec3 } from './types';

/** El color dice el tipo; el orden es el del formulario. */
export const FINDING_HEX: Record<Dental3dFindingKind, string> = {
  caries: '#F97316', deep_caries: '#DC2626', periapical_lesion: '#C026D3', impacted_tooth: '#0EA5E9',
  bone_loss: '#CA8A04', nerve_proximity: '#14B8A6', other: '#94A3B8',
};
export const FINDING_KINDS = Object.keys(FINDING_HEX) as Dental3dFindingKind[];

/** Tamaño inicial de la marca según lo que se busca (mm de radio) */
export const DEFAULT_RADIUS: Record<Dental3dFindingKind, number> = {
  caries: 1.5, deep_caries: 2, periapical_lesion: 3, impacted_tooth: 4, bone_loss: 3, nerve_proximity: 2, other: 2,
};

const LEVEL = { high: 1, medium: 0.6, low: 0.3 };

/** Opacidad en la imagen: plena si está confirmado; si no, según la confianza de quien lo propuso. */
export function findingOpacity(f: Dental3dFinding): number {
  if (f.status === 'confirmed') return 0.75;
  const trust = f.score ?? (f.confidence ? LEVEL[f.confidence] : 1);
  return 0.2 + 0.35 * trust;
}

/** Distancia de un punto al eje del diente, de la corona al ápice. */
function toAxis(f: ToothFrame, p: Vec3): number {
  const end = f.apex ?? along(f.center, f.axis, 15);
  const d = sub(end, f.center);
  const k = Math.max(0, Math.min(1, dot(sub(p, f.center), d) / (dot(d, d) || 1)));
  return distance(p, along(f.center, d, k));
}

/** El diente más cercano a un punto, si hay alguno a mano: propone el número al marcar fuera de una malla. */
export function nearestTooth(frames: Map<number, ToothFrame>, p: Vec3, maxMm = 9): number | null {
  let best: number | null = null;
  let min = maxMm;
  for (const f of frames.values()) {
    const d = toAxis(f, p);
    if (d < min) { min = d; best = f.fdi; }
  }
  return best;
}

const CONDITIONS: Partial<Record<Dental3dFindingKind, OdontogramCondition[]>> = {
  caries: ['caries', 'caries-incipient'], deep_caries: ['caries'], periapical_lesion: ['periapical-lesion'], impacted_tooth: ['impacted', 'impacted-semi'],
};

/** Condiciones del odontograma que dicen lo mismo que el hallazgo; vacío si el odontograma no tiene cómo decirlo. */
export const conditionsOf = (kind: Dental3dFindingKind): OdontogramCondition[] => CONDITIONS[kind] ?? [];

/** La marca que se propone en el odontograma. La cara es una estimación: la confirma quien registra la sesión. */
export function toMarcacion(f: Dental3dFinding, at: Vec3 | null, frame: ToothFrame | undefined): OdontogramMarcacion | null {
  const [condicion] = conditionsOf(f.kind);
  if (!condicion) return null;
  const surface = condicion === 'caries' && at && frame ? surfaceAt(frame, at, sub(at, frame.center).map((v) => v / (distance(at, frame.center) || 1)) as Vec3) : null;
  return { diente: String(f.fdi), condicion, ...(surface ? { superficie: surface } : {}) };
}
