// Marco de cada diente en el espacio del paciente (LPS, mm): eje, vestibular y mesial. Con él se sabe qué
// triángulos son de cada cara y dónde cae cada sitio de sondaje. Es una estimación para dibujar, no una medida.

import type { OdontogramSurface } from '@/lib/types';

import { applyPoint, type Mat4 } from './math';
import type { Vec3 } from './types';

/** Dientes de una arcada de la derecha a la izquierda del paciente. */
const ARCH_ORDER = {
  upper: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
  lower: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
};
const quadrant = (fdi: number) => Math.floor(fdi / 10);
export const isUpperFdi = (fdi: number) => quadrant(fdi) <= 2;
const isRightFdi = (fdi: number) => quadrant(fdi) === 1 || quadrant(fdi) === 4;

/** Distancia habitual de la cresta ósea a la unión cemento-esmalte y al margen de la encía (mm). */
const CREST_TO_CEJ = 2;
const CREST_TO_MARGIN = 3;
/** Alto máximo de una corona: si la cresta quedó más abajo (pérdida ósea), el cuello no se corre con ella. */
const MAX_CROWN_MM = 11;
/** Y mínimo: una cresta mal medida puede caer por encima de la corona. */
const MIN_CROWN_MM = 4;
/** Una raíz medida con más inclinación que esta (coseno) no es creíble: se usa la vertical. */
const MAX_TILT_COS = 0.8;

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const along = (p: Vec3, d: Vec3, k: number): Vec3 => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
export const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const unit = (a: Vec3): Vec3 => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
const reject = (a: Vec3, axis: Vec3): Vec3 => unit(along(a, axis, -dot(a, axis)));

/** Lados y sitios del periodontograma: v (vestibular) o i (palatino/lingual), y 0 distal · 1 centro · 2 mesial. */
export type SiteSide = 'v' | 'i';
export interface ToothSitePoint {
  side: SiteSide;
  index: 0 | 1 | 2;
  /** Margen de la encía sobre la superficie del diente */
  margin: Vec3;
  /** Hacia afuera del diente en ese sitio */
  out: Vec3;
}

export interface ToothFrame {
  fdi: number;
  /** Centro de la corona */
  center: Vec3;
  /** Hacia apical */
  axis: Vec3;
  buccal: Vec3;
  mesial: Vec3;
  halfB: number;
  halfM: number;
  /** Posición sobre el eje, relativa al centro: borde oclusal (negativa) y cuello */
  occlusal: number;
  cervical: number;
  crest: Vec3 | null;
  apex: Vec3 | null;
  /** De dónde salió el margen de la encía: el borde real del escaneo o una estimación desde la cresta */
  marginSource: 'stl' | 'estimate';
  sites: ToothSitePoint[];
}

export interface ToothSource {
  fdi: number;
  /** Malla del diente entero segmentado del CBCT, en LPS (triángulos sueltos) */
  mesh?: Float32Array | null;
  crest?: Vec3 | null;
  apex?: Vec3 | null;
}

export interface LabeledScan {
  /** Triángulos sueltos en las coordenadas del STL */
  positions: Float32Array;
  /** FDI por triángulo (0 = encía) */
  labels: Uint8Array;
  matrix: Mat4;
}

const percentile = (sorted: number[], q: number) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];
const spread = (values: number[], q = 0.03): [number, number] => {
  const s = values.sort((a, b) => a - b);
  return [percentile(s, q), percentile(s, 1 - q)];
};
const mean = (points: Vec3[]): Vec3 => {
  const c: Vec3 = [0, 0, 0];
  for (const p of points) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }
  return [c[0] / points.length, c[1] / points.length, c[2] / points.length];
};

/** Centroides de los triángulos de cada diente del escaneo, en LPS. */
function crownPoints(scans: LabeledScan[]): Map<number, Vec3[]> {
  const out = new Map<number, Vec3[]>();
  for (const { positions: p, labels, matrix } of scans) {
    for (let t = 0; t < labels.length; t++) {
      if (!labels[t]) continue;
      const o = t * 9;
      const c = applyPoint(matrix, [(p[o] + p[o + 3] + p[o + 6]) / 3, (p[o + 1] + p[o + 4] + p[o + 7]) / 3, (p[o + 2] + p[o + 5] + p[o + 8]) / 3]);
      const list = out.get(labels[t]);
      if (list) list.push(c); else out.set(labels[t], [c]);
    }
  }
  return out;
}

function meshPoints(mesh: Float32Array): Vec3[] {
  const out: Vec3[] = [];
  // Un vértice por triángulo alcanza para medir la forma
  for (let i = 0; i < mesh.length; i += 9) out.push([mesh[i], mesh[i + 1], mesh[i + 2]]);
  return out;
}

export function buildToothFrames(teeth: ToothSource[], scans: LabeledScan[]): Map<number, ToothFrame> {
  const scanned = crownPoints(scans);
  const sources = new Map(teeth.map((s) => [s.fdi, s]));
  interface Draft { fdi: number; axis: Vec3; crown: Vec3[]; center: Vec3; crest: Vec3 | null; apex: Vec3 | null; fromScan: boolean }
  const drafts = new Map<number, Draft>();

  for (const fdi of new Set([...sources.keys(), ...scanned.keys()])) {
    const source = sources.get(fdi);
    const vertical: Vec3 = [0, 0, isUpperFdi(fdi) ? 1 : -1];
    const crest = source?.crest ?? null;
    const apex = source?.apex ?? null;
    const measured = crest && apex ? unit(sub(apex, crest)) : null;
    const axis = measured && dot(measured, vertical) > MAX_TILT_COS ? measured : vertical;
    const scan = scanned.get(fdi);
    let crown = scan && scan.length > 60 ? scan : [];
    const fromScan = crown.length > 0;
    if (!fromScan && source?.mesh?.length) {
      const all = meshPoints(source.mesh);
      const [top, bottom] = spread(all.map((p) => dot(p, axis)), 0.005);
      const neck = Math.min(crest ? dot(crest, axis) - CREST_TO_CEJ : top + (bottom - top) * 0.4, top + MAX_CROWN_MM);
      crown = all.filter((p) => dot(p, axis) <= Math.max(neck, top + MIN_CROWN_MM));
    }
    if (crown.length) drafts.set(fdi, { fdi, axis, crown, center: mean(crown), crest, apex, fromScan });
  }

  const frames = new Map<number, ToothFrame>();
  for (const order of Object.values(ARCH_ORDER)) {
    const row = order.map((fdi) => drafts.get(fdi)).filter((d): d is Draft => !!d);
    if (row.length < 3) continue;
    const middle = mean(row.map((d) => d.center));
    row.forEach((d, i) => {
      // Tangente de la arcada, de derecha a izquierda del paciente; vestibular es su normal hacia afuera
      const tangent = unit(sub(row[Math.min(i + 1, row.length - 1)].center, row[Math.max(i - 1, 0)].center));
      let out: Vec3 = [tangent[1], -tangent[0], 0];
      const outward = sub(d.center, middle);
      if (out[0] * outward[0] + out[1] * outward[1] < 0) out = [-out[0], -out[1], 0];
      const buccal = reject(out, d.axis);
      const toMesial = isRightFdi(d.fdi) ? tangent : along([0, 0, 0], tangent, -1);
      const mesial = reject(along(toMesial, buccal, -dot(toMesial, buccal)), d.axis);

      const rel = d.crown.map((p) => sub(p, d.center));
      const [b0, b1] = spread(rel.map((p) => dot(p, buccal)));
      const [m0, m1] = spread(rel.map((p) => dot(p, mesial)));
      const [t0, t1] = spread(rel.map((p) => dot(p, d.axis)), 0.01);
      const center = along(along(d.center, buccal, (b0 + b1) / 2), mesial, (m0 + m1) / 2);
      const halfB = Math.max(1.5, (b1 - b0) / 2);
      const halfM = Math.max(1.5, (m1 - m0) / 2);

      const crestT = d.crest ? dot(sub(d.crest, center), d.axis) : null;
      const estimated = Math.max(t0 + MIN_CROWN_MM, Math.min(crestT != null ? crestT - CREST_TO_MARGIN : t1, t0 + MAX_CROWN_MM));
      const points = d.crown.map((p) => {
        const r = sub(p, center);
        return { p, b: dot(r, buccal) / halfB, m: dot(r, mesial) / halfM, t: dot(r, d.axis) };
      });
      const sites = (['v', 'i'] as const).flatMap((side) => ([0, 1, 2] as const).map((index): ToothSitePoint => {
        const sb = side === 'v' ? 1 : -1;
        const sm = index - 1;
        // Puntos de la corona de ese sector: los proximales, hacia la esquina; el central, en el tercio del medio
        const sector = points.filter((q) => q.b * sb > 0.15 && (sm === 0 ? Math.abs(q.m) < 0.35 : q.m * sm > 0.4));
        const border = sector.length > 5 ? percentile(sector.map((q) => q.t).sort((x, y) => x - y), 0.95) : null;
        const t = d.fromScan && border != null ? border : estimated;
        const near = sector.filter((q) => Math.abs(q.t - t) < 1.2);
        const ideal = along(along(along(center, buccal, sb * halfB * (sm === 0 ? 0.95 : 0.7)), mesial, sm * halfM * 0.75), d.axis, t);
        const onSurface = near.length > 3 ? mean(near.map((q) => q.p)) : ideal;
        const outDir = unit(along(along([0, 0, 0], buccal, sb), mesial, sm * 0.55));
        return { side, index, margin: along(onSurface, outDir, 0.25), out: outDir };
      }));

      frames.set(d.fdi, {
        fdi: d.fdi, center, axis: d.axis, buccal, mesial, halfB, halfM, occlusal: t0,
        cervical: d.fromScan ? t1 : estimated, crest: d.crest, apex: d.apex, marginSource: d.fromScan ? 'stl' : 'estimate', sites,
      });
    });
  }
  return frames;
}

/** Cara del diente a la que pertenece un triángulo (centro y normal en LPS), o `null` si es raíz. */
export function surfaceAt(frame: ToothFrame, center: Vec3, normal: Vec3): OdontogramSurface | null {
  const r = sub(center, frame.center);
  const t = dot(r, frame.axis);
  if (t > frame.cervical + 0.6) return null;
  const b = dot(r, frame.buccal) / frame.halfB;
  const m = dot(r, frame.mesial) / frame.halfM;
  const height = frame.cervical - frame.occlusal;
  const facing = -dot(normal, frame.axis);
  const anterior = frame.fdi % 10 <= 3;
  // Oclusal: mira hacia afuera de la arcada; en los anteriores es solo el borde incisal
  if (anterior ? t < frame.occlusal + height * 0.16 : facing > 0.45 && t < frame.occlusal + height * 0.6) return 'center';
  // Los anteriores son planos: sus caras proximales son una franja angosta
  if (Math.abs(b) * (anterior ? 1.5 : 1.05) >= Math.abs(m)) return b >= 0 ? 'top' : 'bottom';
  return m >= 0 ? 'left' : 'right';
}

export const SURFACES: OdontogramSurface[] = ['top', 'bottom', 'left', 'right', 'center'];

/** Qué es cada triángulo de una malla. Se calcula una vez; pintar después es solo elegir colores. */
export interface PaintMap {
  fdi: Uint8Array;
  /** Índice en SURFACES; 255 = no es corona */
  surface: Uint8Array;
  /** Sitio de sondaje más cercano (0–2 vestibular D·C·M, 3–5 lingual) para la encía; 255 = ninguno */
  site: Uint8Array;
  siteFdi: Uint8Array;
  /** Cuánto pesa el color del sitio (0–255): se apaga al alejarse del margen */
  weight: Uint8Array;
}

const SITE_NEAR = 1.6;
const SITE_FAR = 3.8;

export function buildPaintMap(positions: Float32Array, matrix: Mat4, labels: Uint8Array | number, frames: Map<number, ToothFrame>): PaintMap {
  const count = positions.length / 9;
  const map: PaintMap = {
    fdi: new Uint8Array(count), surface: new Uint8Array(count).fill(255), site: new Uint8Array(count).fill(255),
    siteFdi: new Uint8Array(count), weight: new Uint8Array(count),
  };
  const sites = [...frames.values()].flatMap((f) => f.sites.map((s) => ({ fdi: f.fdi, k: (s.side === 'v' ? 0 : 3) + s.index, p: along(s.margin, f.axis, 1) })));
  const triangle = (t: number): { mid: Vec3; normal: Vec3 } => {
    const at = (i: number): Vec3 => applyPoint(matrix, [positions[i], positions[i + 1], positions[i + 2]]);
    const a = at(t * 9), b = at(t * 9 + 3), c = at(t * 9 + 6);
    const u = sub(b, a), v = sub(c, a);
    return {
      mid: [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3],
      normal: unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]),
    };
  };
  // Las mallas de la segmentación traen las normales hacia adentro y los STL hacia afuera: se decide por mayoría
  let outward = 0;
  for (let t = 0; t < count; t += 7) {
    const frame = frames.get(typeof labels === 'number' ? labels : labels[t]);
    if (!frame) continue;
    const { mid, normal } = triangle(t);
    outward += Math.sign(dot(normal, sub(mid, frame.center)));
  }
  const flip = outward < 0 ? -1 : 1;

  for (let t = 0; t < count; t++) {
    const fdi = typeof labels === 'number' ? labels : labels[t];
    const { mid, normal } = triangle(t);
    map.fdi[t] = fdi;
    if (fdi) {
      const frame = frames.get(fdi);
      if (!frame) continue;
      const surface = surfaceAt(frame, mid, [normal[0] * flip, normal[1] * flip, normal[2] * flip]);
      if (surface) map.surface[t] = SURFACES.indexOf(surface);
      continue;
    }
    let best = SITE_FAR * SITE_FAR;
    for (const s of sites) {
      const dx = s.p[0] - mid[0], dy = s.p[1] - mid[1], dz = s.p[2] - mid[2];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < best) { best = d2; map.site[t] = s.k; map.siteFdi[t] = s.fdi; }
    }
    if (map.site[t] !== 255) {
      const d = Math.sqrt(best);
      map.weight[t] = Math.round(255 * Math.min(1, Math.max(0, (SITE_FAR - d) / (SITE_FAR - SITE_NEAR))));
    }
  }
  return map;
}

/** ¿El punto está dentro de la malla cerrada? Cuenta cruces de un rayo hacia +X. */
export function insideMesh(mesh: Float32Array, [px, py, pz]: Vec3): boolean {
  let inside = false;
  for (let i = 0; i < mesh.length; i += 9) {
    const ay = mesh[i + 1] - py, az = mesh[i + 2] - pz;
    const by = mesh[i + 4] - py, bz = mesh[i + 5] - pz;
    const cy = mesh[i + 7] - py, cz = mesh[i + 8] - pz;
    const w0 = by * cz - bz * cy, w1 = cy * az - cz * ay, w2 = ay * bz - az * by;
    if (!((w0 > 0 && w1 > 0 && w2 > 0) || (w0 < 0 && w1 < 0 && w2 < 0))) continue;
    const s = w0 + w1 + w2;
    if ((w0 * mesh[i] + w1 * mesh[i + 3] + w2 * mesh[i + 6]) / s > px) inside = !inside;
  }
  return inside;
}
