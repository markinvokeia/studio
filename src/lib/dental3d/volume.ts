// Volumen del CBCT en memoria: cortes ortogonales con ventana y conversión índice <-> paciente (LPS).

import { applyPoint, invertAffine, type Mat4 } from './math';
import type { Dental3dVolumeGeometry, Vec3 } from './types';

export type SliceAxis = 'axial' | 'coronal' | 'sagittal';

/** Eje de índice que queda fijo en cada orientación (k, j, i). */
export const AXIS_INDEX: Record<SliceAxis, 0 | 1 | 2> = { sagittal: 0, coronal: 1, axial: 2 };

export class VolumeData {
  readonly dims: [number, number, number];
  readonly ijkToLps: Mat4;
  readonly lpsToIjk: Mat4;

  constructor(readonly geometry: Dental3dVolumeGeometry, readonly data: Int16Array) {
    this.dims = geometry.dims;
    if (data.length !== this.dims[0] * this.dims[1] * this.dims[2]) throw new Error('volume-size-mismatch');
    this.ijkToLps = geometry.ijkToLps;
    this.lpsToIjk = invertAffine(geometry.ijkToLps);
  }

  at(i: number, j: number, k: number): number {
    const [nx, ny] = this.dims;
    return this.data[i + nx * (j + ny * k)];
  }

  toLps(ijk: Vec3): Vec3 {
    return applyPoint(this.ijkToLps, ijk);
  }

  toIjk(lps: Vec3): Vec3 {
    return applyPoint(this.lpsToIjk, lps);
  }

  /** Tamaño en píxeles del corte y espaciado (mm) de sus ejes horizontal y vertical. */
  sliceShape(axis: SliceAxis): { width: number; height: number; du: number; dv: number; count: number } {
    const [nx, ny, nz] = this.dims;
    const [sx, sy, sz] = this.geometry.spacing;
    if (axis === 'axial') return { width: nx, height: ny, du: sx, dv: sy, count: nz };
    if (axis === 'coronal') return { width: nx, height: nz, du: sx, dv: sz, count: ny };
    return { width: ny, height: nz, du: sy, dv: sz, count: nx };
  }

  /**
   * Píxel (u, v) del corte -> índice (i, j, k). En coronal y sagital la fila 0 es la de mayor k
   * (arriba = craneal), como se lee una tomografía.
   */
  pixelToIjk(axis: SliceAxis, index: number, u: number, v: number): Vec3 {
    const nz = this.dims[2];
    if (axis === 'axial') return [u, v, index];
    if (axis === 'coronal') return [u, index, nz - 1 - v];
    return [index, u, nz - 1 - v];
  }

  ijkToPixel(axis: SliceAxis, ijk: Vec3): { u: number; v: number; index: number } {
    const nz = this.dims[2];
    if (axis === 'axial') return { u: ijk[0], v: ijk[1], index: ijk[2] };
    if (axis === 'coronal') return { u: ijk[0], v: nz - 1 - ijk[2], index: ijk[1] };
    return { u: ijk[1], v: nz - 1 - ijk[2], index: ijk[0] };
  }

  /** Corte en escala de grises con la ventana dada, listo para un canvas. */
  slice(axis: SliceAxis, index: number, center: number, width: number, out?: ImageData): ImageData {
    const { width: w, height: h } = this.sliceShape(axis);
    const img = out && out.width === w && out.height === h ? out : new ImageData(w, h);
    const px = img.data;
    const lo = center - width / 2;
    const scale = 255 / Math.max(width, 1);
    const [nx, ny, nz] = this.dims;
    const d = this.data;
    const idx = Math.max(0, Math.min(index, this.sliceShape(axis).count - 1));
    for (let v = 0; v < h; v++) {
      for (let u = 0; u < w; u++) {
        let value: number;
        if (axis === 'axial') value = d[u + nx * (v + ny * idx)];
        else if (axis === 'coronal') value = d[u + nx * (idx + ny * (nz - 1 - v))];
        else value = d[idx + nx * (u + ny * (nz - 1 - v))];
        const g = Math.max(0, Math.min(255, (value - lo) * scale));
        const o = (v * w + u) * 4;
        px[o] = g; px[o + 1] = g; px[o + 2] = g; px[o + 3] = 255;
      }
    }
    return img;
  }

  /** Copia reducida y normalizada (0..1) para el render 3D: cada eje como mucho `maxDim` vóxeles. */
  downsampled(maxDim = 192): { data: Float32Array<ArrayBuffer>; dims: Vec3; factor: number; lo: number; hi: number } {
    const factor = Math.max(1, Math.ceil(Math.max(...this.dims) / maxDim));
    const [nx, ny, nz] = this.dims;
    const dims: Vec3 = [Math.floor(nx / factor), Math.floor(ny / factor), Math.floor(nz / factor)];
    const { center, width } = this.geometry.window;
    const lo = center - width / 2;
    const hi = Math.max(this.geometry.valueRange[1], center + width / 2);
    const out = new Float32Array(dims[0] * dims[1] * dims[2]);
    let o = 0;
    for (let k = 0; k < dims[2]; k++) for (let j = 0; j < dims[1]; j++) for (let i = 0; i < dims[0]; i++) {
      // Máximo del bloque: conserva estructuras finas (corticales, canal) al reducir.
      let m = -32768;
      for (let dk = 0; dk < factor; dk++) for (let dj = 0; dj < factor; dj++) for (let di = 0; di < factor; di++) {
        const value = this.data[(i * factor + di) + nx * ((j * factor + dj) + ny * (k * factor + dk))];
        if (value > m) m = value;
      }
      out[o++] = Math.max(0, Math.min(1, (m - lo) / (hi - lo)));
    }
    return { data: out, dims, factor, lo, hi };
  }
}
