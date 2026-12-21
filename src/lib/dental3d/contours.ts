// Contorno de una malla sobre un corte: intersección de cada triángulo con el plano del corte.

import { multiply, type Mat4 } from './math';
import { AXIS_INDEX, type SliceAxis, type VolumeData } from './volume';

/**
 * Vértices de la malla (triángulos sueltos, como los da el STL) llevados a índices de vóxel.
 * `toLps` lleva la malla de sus coordenadas al espacio del paciente.
 */
export function meshToIjk(positions: Float32Array, toLps: Mat4, volume: VolumeData): Float32Array {
  const m = multiply(volume.lpsToIjk, toLps);
  const out = new Float32Array(positions.length);
  for (let p = 0; p < positions.length; p += 3) {
    const x = positions[p], y = positions[p + 1], z = positions[p + 2];
    out[p] = m[0] * x + m[1] * y + m[2] * z + m[3];
    out[p + 1] = m[4] * x + m[5] * y + m[6] * z + m[7];
    out[p + 2] = m[8] * x + m[9] * y + m[10] * z + m[11];
  }
  return out;
}

/**
 * Segmentos (u1, v1, u2, v2 en píxeles del corte) donde la malla corta el plano `index` del eje.
 * Se calcula en espacio de vóxel, así que vale para cualquier orientación del DICOM.
 */
export function sliceContour(ijk: Float32Array, axis: SliceAxis, index: number, volume: VolumeData): Float32Array {
  const a = AXIS_INDEX[axis];
  const segs: number[] = [];
  const nz = volume.dims[2];
  const toPixel = (i: number, j: number, k: number): [number, number] =>
    axis === 'axial' ? [i, j] : axis === 'coronal' ? [i, nz - 1 - k] : [j, nz - 1 - k];
  const c = index;
  for (let t = 0; t < ijk.length; t += 9) {
    const d0 = ijk[t + a] - c, d1 = ijk[t + 3 + a] - c, d2 = ijk[t + 6 + a] - c;
    if ((d0 > 0 && d1 > 0 && d2 > 0) || (d0 < 0 && d1 < 0 && d2 < 0)) continue;
    const pts: number[] = [];
    const ds = [d0, d1, d2];
    for (let e = 0; e < 3; e++) {
      const s = e, f = (e + 1) % 3;
      const da = ds[s], db = ds[f];
      if ((da <= 0 && db > 0) || (da > 0 && db <= 0)) {
        const w = da / (da - db);
        const o1 = t + s * 3, o2 = t + f * 3;
        const [u, v] = toPixel(
          ijk[o1] + w * (ijk[o2] - ijk[o1]),
          ijk[o1 + 1] + w * (ijk[o2 + 1] - ijk[o1 + 1]),
          ijk[o1 + 2] + w * (ijk[o2 + 2] - ijk[o1 + 2]),
        );
        pts.push(u, v);
      }
    }
    if (pts.length >= 4) segs.push(pts[0], pts[1], pts[2], pts[3]);
  }
  return new Float32Array(segs);
}
