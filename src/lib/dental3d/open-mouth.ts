// «Boca abierta»: cada arcada girada hacia quien mira, la superior arriba y la inferior abajo, como en un odontograma.
// Así se ven todos los dientes a la vez. Es solo una forma de mirar: la geometría y las medidas no cambian.

import { applyPoint, type Mat4 } from './math';
import { isUpperFdi, type ToothFrame } from './tooth-frames';
import type { Vec3 } from './types';

export interface MouthPose { upper: Mat4; lower: Mat4 }

/** Espacio entre las dos arcadas (mm), contando el fondo de los modelos detrás del último molar */
const GAP = 13;

export function openMouth(frames: Map<number, ToothFrame>): MouthPose | null {
  const pose = (upper: boolean): Mat4 | null => {
    const list = [...frames.values()].filter((f) => isUpperFdi(f.fdi) === upper);
    if (!list.length) return null;
    const span = (k: 0 | 1 | 2) => { const v = list.map((f) => f.center[k]); return [Math.min(...v), Math.max(...v)]; };
    const [x0, x1] = span(0), [, back] = span(1), [z0, z1] = span(2);
    const x = -(x0 + x1) / 2, z = (z0 + z1) / 2;
    // Superior: (x, y, z) → (x, z, −y). Inferior: (x, y, z) → (x, −z, y). El fondo de cada arcada queda hacia el centro.
    return upper ? [1, 0, 0, x, 0, 0, 1, -z, 0, -1, 0, back + GAP, 0, 0, 0, 1] : [1, 0, 0, x, 0, 0, -1, z, 0, 1, 0, -back - GAP, 0, 0, 0, 1];
  };
  const upper = pose(true), lower = pose(false);
  const any = upper ?? lower;
  return any && { upper: upper ?? any, lower: lower ?? any };
}

export const poseFor = (pose: MouthPose | null, fdi: number): Mat4 | null => (pose ? (isUpperFdi(fdi) ? pose.upper : pose.lower) : null);

export function poseFrame(f: ToothFrame, m: Mat4): ToothFrame {
  const point = (p: Vec3) => applyPoint(m, p);
  const turn = (d: Vec3): Vec3 => [m[0] * d[0] + m[1] * d[1] + m[2] * d[2], m[4] * d[0] + m[5] * d[1] + m[6] * d[2], m[8] * d[0] + m[9] * d[1] + m[10] * d[2]];
  return {
    ...f, center: point(f.center), axis: turn(f.axis), buccal: turn(f.buccal), mesial: turn(f.mesial), crest: f.crest && point(f.crest), apex: f.apex && point(f.apex),
    sites: f.sites.map((s) => ({ ...s, margin: point(s.margin), out: turn(s.out) })),
  };
}
