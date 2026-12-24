import { applyPoint, identity, invertAffine, type Mat4, multiply } from './math';

import type { Dental3dRegistration, Dental3dStudy, Vec3 } from './types';

/** Del escáner a cómo se mira la boca (frente y plano oclusal), si se pudo estimar. */
export const scanOrientation = (study: Dental3dStudy): Mat4 => study.meta.stl?.orientation?.matrix ?? identity();

const vigent = (regs: Dental3dRegistration[], referenceId: string) => regs.find((r) => r.referenceStudyId === referenceId && r.status !== 'rejected');
const statusOf = (...regs: Dental3dRegistration[]) => (regs.some((r) => r.status === 'proposed') ? 'proposed' : 'saved');

/**
 * ¿Las dos arcadas salieron del mismo escaneo? Entonces, en el marco de la base, la otra queda enfrente: casi sin
 * corrimiento horizontal, a la altura que le toca y con la misma orientación. Dos escaneos distintos rara vez cumplen todo.
 */
function sameScan(study: Dental3dStudy, center: Vec3, base: Dental3dStudy, baseCenter: Vec3): boolean {
  if (!study.arch || !base.arch || study.arch === base.arch) return false;
  const world = scanOrientation(base);
  const own = study.meta.stl?.orientation?.matrix;
  if (own && base.meta.stl?.orientation) {
    // Traza de la rotación que separa las dos orientaciones: 1 + 2·cos(ángulo)
    const dot = [0, 1, 2, 4, 5, 6, 8, 9, 10].reduce((sum, i) => sum + own[i] * world[i], 0);
    if ((dot - 1) / 2 < Math.cos((25 * Math.PI) / 180)) return false;
  }
  const a = applyPoint(world, center), b = applyPoint(world, baseCenter);
  const rise = (a[2] - b[2]) * (study.arch === 'upper' ? 1 : -1);
  return Math.hypot(a[0] - b[0], a[1] - b[1]) < 12 && rise > 0 && rise < 40;
}

export interface ScanPlacement {
  matrix: Mat4;
  status: 'identity' | 'saved' | 'proposed' | 'unaligned';
  /** Alineación directa contra la base; `null` si se dedujo por otro camino */
  registration: Dental3dRegistration | null;
  /** Se sabe dónde va respecto de la base; si no, solo queda cerca para poder alinearlo */
  together: boolean;
}

interface PlaceInput {
  study: Dental3dStudy;
  regs: Dental3dRegistration[];
  center: Vec3;
  base: Dental3dStudy;
  baseRegs: Dental3dRegistration[];
  baseCenter: Vec3;
}

/**
 * Dónde va un STL cuando la base es otro STL. Por orden de confianza: alineado contra la base; los dos alineados contra
 * el mismo CBCT; la otra arcada del mismo escaneo (comparten coordenadas); y si no, orientado y en su lugar, sin alinear.
 */
export function placeOnScan({ study, regs, center, base, baseRegs, baseCenter }: PlaceInput): ScanPlacement {
  const world = scanOrientation(base);
  if (study.id === base.id) return { matrix: world, status: 'identity', registration: null, together: true };
  const direct = vigent(regs, base.id);
  if (direct) return { matrix: multiply(world, direct.matrix), status: statusOf(direct), registration: direct, together: true };
  const inverse = vigent(baseRegs, study.id);
  if (inverse) return { matrix: multiply(world, invertAffine(inverse.matrix)), status: statusOf(inverse), registration: null, together: true };
  for (const id of new Set(regs.map((r) => r.referenceStudyId))) {
    const mine = vigent(regs, id), theirs = vigent(baseRegs, id);
    if (mine && theirs) return { matrix: multiply(world, multiply(invertAffine(theirs.matrix), mine.matrix)), status: statusOf(mine, theirs), registration: null, together: true };
  }
  if (sameScan(study, center, base, baseCenter)) return { matrix: world, status: 'unaligned', registration: null, together: true };
  // La orientación deja cada escaneo centrado en sus coronas; sin ella, se lleva su centro al de la base
  if (study.meta.stl?.orientation?.matrix) return { matrix: study.meta.stl.orientation.matrix, status: 'unaligned', registration: null, together: false };
  const to = applyPoint(world, baseCenter);
  return { matrix: [1, 0, 0, to[0] - center[0], 0, 1, 0, to[1] - center[1], 0, 0, 1, to[2] - center[2], 0, 0, 0, 1], status: 'unaligned', registration: null, together: false };
}
