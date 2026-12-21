// Matrices 4x4 por filas (como las guarda el servicio) y alineación rígida por pares de puntos.

import type { Vec3 } from './types';

export type Mat4 = number[]; // 16 valores por filas

export const identity = (): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

export function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[r * 4 + k] * b[k * 4 + c];
    out[r * 4 + c] = s;
  }
  return out;
}

export function applyPoint(m: Mat4, p: Vec3): Vec3 {
  return [
    m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
    m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
    m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
  ];
}

/** Inversa de una matriz afín (rotación o escala + traslación). */
export function invertAffine(m: Mat4): Mat4 {
  const [a, b, c, , d, e, f, , g, h, i] = m;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-12) throw new Error('Matriz no invertible');
  const inv = [
    (e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det,
    (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det,
    (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det,
  ];
  const t = [m[3], m[7], m[11]];
  const tx = -(inv[0] * t[0] + inv[1] * t[1] + inv[2] * t[2]);
  const ty = -(inv[3] * t[0] + inv[4] * t[1] + inv[5] * t[2]);
  const tz = -(inv[6] * t[0] + inv[7] * t[1] + inv[8] * t[2]);
  return [inv[0], inv[1], inv[2], tx, inv[3], inv[4], inv[5], ty, inv[6], inv[7], inv[8], tz, 0, 0, 0, 1];
}

export const translation = (v: Vec3): Mat4 => [1, 0, 0, v[0], 0, 1, 0, v[1], 0, 0, 1, v[2], 0, 0, 0, 1];

/** Autovalores y autovectores de una matriz simétrica 4x4 (Jacobi). */
function jacobi4(a: number[][]): { values: number[]; vectors: number[][] } {
  const n = 4;
  const m = a.map((r) => [...r]);
  const v = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += m[p][q] ** 2;
    if (off < 1e-22) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(m[p][q]) < 1e-300) continue;
      const theta = (m[q][q] - m[p][p]) / (2 * m[p][q]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      for (let k = 0; k < n; k++) {
        const mkp = m[k][p], mkq = m[k][q];
        m[k][p] = c * mkp - s * mkq;
        m[k][q] = s * mkp + c * mkq;
      }
      for (let k = 0; k < n; k++) {
        const mpk = m[p][k], mqk = m[q][k];
        m[p][k] = c * mpk - s * mqk;
        m[q][k] = s * mpk + c * mqk;
      }
      for (let k = 0; k < n; k++) {
        const vkp = v[k][p], vkq = v[k][q];
        v[k][p] = c * vkp - s * vkq;
        v[k][q] = s * vkp + c * vkq;
      }
    }
  }
  return { values: m.map((r, i) => r[i]), vectors: v };
}

export interface RigidFit {
  matrix: Mat4;
  residuals: number[];
  rms: number;
}

/**
 * Transformación rígida (sin escala) que lleva `moving` sobre `fixed` (método de Horn con cuaterniones).
 * El servidor repite el cálculo al guardar y su resultado es el que vale.
 */
export function fitRigid(moving: Vec3[], fixed: Vec3[]): RigidFit {
  if (moving.length !== fixed.length || moving.length < 3) throw new Error('need-3-pairs');
  const n = moving.length;
  const cm = [0, 1, 2].map((k) => moving.reduce((s, p) => s + p[k], 0) / n);
  const cf = [0, 1, 2].map((k) => fixed.reduce((s, p) => s + p[k], 0) / n);
  const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    S[r][c] += (moving[i][r] - cm[r]) * (fixed[i][c] - cf[c]);
  }
  const [[sxx, sxy, sxz], [syx, syy, syz], [szx, szy, szz]] = S;
  const N = [
    [sxx + syy + szz, syz - szy, szx - sxz, sxy - syx],
    [syz - szy, sxx - syy - szz, sxy + syx, szx + sxz],
    [szx - sxz, sxy + syx, -sxx + syy - szz, syz + szy],
    [sxy - syx, szx + sxz, syz + szy, -sxx - syy + szz],
  ];
  const { values, vectors } = jacobi4(N);
  const sorted = [...values].sort((a, b) => b - a);
  if (sorted[0] - sorted[1] < 1e-9 * Math.max(1, Math.abs(sorted[0]))) throw new Error('degenerate');
  const best = values.indexOf(sorted[0]);
  const [w, x, y, z] = vectors.map((row) => row[best]);
  const R = [
    w * w + x * x - y * y - z * z, 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), w * w - x * x + y * y - z * z, 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), w * w - x * x - y * y + z * z,
  ];
  const t = [0, 1, 2].map((r) => cf[r] - (R[r * 3] * cm[0] + R[r * 3 + 1] * cm[1] + R[r * 3 + 2] * cm[2]));
  const matrix: Mat4 = [R[0], R[1], R[2], t[0], R[3], R[4], R[5], t[1], R[6], R[7], R[8], t[2], 0, 0, 0, 1];
  const residuals = moving.map((p, i) => {
    const q = applyPoint(matrix, p);
    return Math.hypot(q[0] - fixed[i][0], q[1] - fixed[i][1], q[2] - fixed[i][2]);
  });
  return { matrix, residuals, rms: Math.sqrt(residuals.reduce((s, r) => s + r * r, 0) / n) };
}
