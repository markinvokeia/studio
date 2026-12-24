// Cómo se ve lo clínico sobre los modelos 3D: color de cada triángulo y piezas simples generadas por código
// (conducto, perno, implante, puente, lesión, sonda…). Usa los mismos colores de estado que las pantallas 2D.

import { conceptOf, getRender, isAbsenceCondition } from '@/components/users/dental-record/odontogram-catalog';
import { listToothMarks, type OdontogramMark } from '@/components/users/dental-record/odontogram-state';
import { isProbeable } from '@/lib/perio/teeth';

import type { OdontogramMarkStatus, OdontogramState, PerioTooth } from '@/lib/types';

import { GINGIVA_COLOR } from './colors';
import { isReplaced } from './clinical';
import { along, distance, type PaintMap, SURFACES, type ToothFrame } from './tooth-frames';
import type { Vec3 } from './types';

type Rgb = [number, number, number];

/** Mismos valores que --odo-ind, --odo-ex, --odo-hoy y --perio-* (globals.css, tema claro): la escena no lee CSS. */
export const STATUS_HEX: Record<OdontogramMarkStatus, string> = { indicated: '#DC2626', existing: '#2563EB', done: '#16A34A' };
export const DEPTH_HEX = { ok: '#94A3B8', s4: '#F59E0B', s5: '#EA580C', s6: '#DC2626' };
const TOOTH_HEX = '#EFE6D2';
const ROOT_HEX = '#DCCFB9';
const ABSENT_HEX = '#64748B';
const BLEEDING_HEX = '#EF4444';
const SUPPURATION_HEX = '#FACC15';
const BETTER_HEX = '#16A34A';

export const depthColor = (pd: number) => (pd >= 6 ? DEPTH_HEX.s6 : pd >= 5 ? DEPTH_HEX.s5 : pd >= 4 ? DEPTH_HEX.s4 : DEPTH_HEX.ok);

export type Glyph =
  | { kind: 'tube'; points: Vec3[]; radius: number; color: string; through?: boolean; facing?: Vec3; /** Va dentro de la raíz */ root?: boolean }
  | { kind: 'ball'; at: Vec3; radius: number; color: string; opacity?: number; through?: boolean; facing?: Vec3; root?: boolean }
  | { kind: 'implant'; from: Vec3; to: Vec3; radius: number; color: string; facing?: Vec3 }
  | { kind: 'label'; at: Vec3; text: string; color: string; fdi: number; strong?: boolean; /** Fondo del color en vez de letras del color */ filled?: boolean; /** Cuál queda si dos se enciman */ priority?: number; facing?: Vec3 };

const rgb = (hex: string): Rgb => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const mix = (a: string, b: string, k: number): string => {
  const x = rgb(a), y = rgb(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`;
};

/** Color sRGB (0–255) por triángulo. */
function paint(map: PaintMap, tooth: (fdi: number, surface: number) => string, gum: (fdi: number, site: number) => string | null): Uint8Array {
  const out = new Uint8Array(map.fdi.length * 3);
  const cache = new Map<string, Rgb>();
  const of = (hex: string) => { let c = cache.get(hex); if (!c) { c = rgb(hex); cache.set(hex, c); } return c; };
  const gumBase = of(GINGIVA_COLOR);
  for (let t = 0; t < map.fdi.length; t++) {
    let c: Rgb;
    if (map.fdi[t]) c = of(tooth(map.fdi[t], map.surface[t]));
    else {
      const hex = map.site[t] === 255 ? null : gum(map.siteFdi[t], map.site[t]);
      if (hex) {
        const s = of(hex), k = map.weight[t] / 255;
        c = [gumBase[0] + (s[0] - gumBase[0]) * k, gumBase[1] + (s[1] - gumBase[1]) * k, gumBase[2] + (s[2] - gumBase[2]) * k];
      } else c = gumBase;
    }
    out.set(c, t * 3);
  }
  return out;
}

// ── Resumen ─────────────────────────────────────────────────────────────────

/** Un color por respuesta: urgente, por atender, ya no está; el resto queda del color del diente. */
export const SUMMARY_HEX = { high: '#DC2626', medium: '#F59E0B', absent: '#8A97A6' };

export function paintSummary(map: PaintMap, severity: Map<number, 'high' | 'medium'>, absent: (fdi: number) => boolean): Uint8Array {
  return paint(map, (fdi, surface) => {
    const level = severity.get(fdi);
    const base = surface === 255 ? ROOT_HEX : TOOTH_HEX;
    if (level) return mix(base, SUMMARY_HEX[level], 0.62);
    return absent(fdi) ? mix(base, SUMMARY_HEX.absent, 0.8) : base;
  }, () => null);
}

// ── Odontograma ─────────────────────────────────────────────────────────────

export type StatusFilter = Record<OdontogramMarkStatus, boolean>;

const shownMarks = (state: OdontogramState | null, fdi: number, show: StatusFilter) =>
  listToothMarks(String(fdi), state?.[String(fdi)]).filter((m) => show[m.status]);

/** Color de base de la pieza y de cada cara (en el orden de SURFACES). */
function toothPalette(marks: OdontogramMark[]): string[] {
  let base = TOOTH_HEX;
  for (const m of marks) {
    const render = getRender(m.condition);
    if (m.surface) continue;
    if (isAbsenceCondition(m.condition) || (conceptOf(m.condition) === 'implant' && m.status !== 'indicated')) base = ABSENT_HEX;
    else if (render === 'crown' || render === 'crown-tmp' || render === 'bridge') base = mix(TOOTH_HEX, STATUS_HEX[m.status], 0.55);
    else if (render === 'cross') base = mix(TOOTH_HEX, STATUS_HEX[m.status], 0.3);
  }
  return SURFACES.map((surface) => {
    const mark = marks.find((m) => m.surface === surface);
    return mark ? mix(base, STATUS_HEX[mark.status], getRender(mark.condition) === 'surface' ? 0.92 : 0.6) : base;
  }).concat(base === ABSENT_HEX ? base : ROOT_HEX);
}

export function paintOdontogram(map: PaintMap, state: OdontogramState | null, show: StatusFilter): Uint8Array {
  const palettes = new Map<number, string[]>();
  return paint(map, (fdi, surface) => {
    let p = palettes.get(fdi);
    if (!p) { p = toothPalette(shownMarks(state, fdi, show)); palettes.set(fdi, p); }
    return p[surface === 255 ? 5 : surface];
  }, () => null);
}

/** Sin raíz medida se dibuja un largo corto: es un símbolo de «tiene conducto», no la raíz de esta persona. */
const apexOf = (f: ToothFrame): Vec3 => f.apex ?? along(f.center, f.axis, f.cervical + 3.5);
const isMolar = (fdi: number) => fdi % 10 >= 6;

function zigzag(from: Vec3, to: Vec3, side: Vec3, amplitude: number): Vec3[] {
  return Array.from({ length: 7 }, (_, i) => {
    const p: Vec3 = [0, 1, 2].map((k) => from[k] + ((to[k] - from[k]) * i) / 6) as Vec3;
    return along(p, side, i === 0 || i === 6 ? 0 : i % 2 ? amplitude : -amplitude);
  });
}

/** `occlusal`: se mira desde la corona; ahí lo de la raíz se ve de punta en todos los dientes por igual */
export function odontogramGlyphs(state: OdontogramState | null, frames: Map<number, ToothFrame>, show: StatusFilter, occlusal: boolean): Glyph[] {
  const out: Glyph[] = [];
  const wires = new Map<string, { f: ToothFrame; color: string }[]>();
  const push = (key: string, f: ToothFrame, color: string) => wires.set(key, [...(wires.get(key) ?? []), { f, color }]);

  for (const f of frames.values()) {
    const apex = apexOf(f);
    const neck = along(f.center, f.axis, f.cervical);
    const face = along(f.center, f.buccal, f.halfB + 0.5);
    const inRoot = occlusal ? {} : { facing: f.buccal, root: true };
    for (const m of shownMarks(state, f.fdi, show)) {
      if (m.surface) continue;
      const color = STATUS_HEX[m.status];
      switch (getRender(m.condition)) {
        case 'canals': {
          const roots = isMolar(f.fdi) ? [-0.5, 0.5] : [0];
          for (const k of roots) {
            out.push({ kind: 'tube', radius: 0.42, color, through: true, ...inRoot, points: [
              f.center, along(neck, f.mesial, k * f.halfM), along(apex, f.mesial, k * f.halfM * 1.1),
            ] });
          }
          break;
        }
        case 'post': {
          const depth = distance(neck, apex) * 0.45;
          const x = isMolar(f.fdi) ? -0.5 * f.halfM : 0; // en molares va por el conducto distal
          out.push({ kind: 'tube', radius: 0.85, color, through: true, ...inRoot, points: [along(f.center, f.mesial, x), along(along(neck, f.axis, depth), f.mesial, x)] });
          break;
        }
        case 'implant': {
          const from = f.crest ?? neck;
          out.push({ kind: 'implant', from, to: along(from, f.axis, 10), radius: 2.05, color: m.status === 'indicated' ? color : '#CBD5E1', ...(occlusal ? {} : { facing: f.buccal }) });
          break;
        }
        case 'cross': {
          const a = f.occlusal * 0.9, b = f.cervical * 0.9;
          const at = (x: number, y: number) => along(along(face, f.mesial, x * f.halfM), f.axis, y);
          out.push({ kind: 'tube', radius: 0.4, color, through: true, facing: f.buccal, points: [at(-1, a), at(1, b)] },
            { kind: 'tube', radius: 0.4, color, through: true, facing: f.buccal, points: [at(1, a), at(-1, b)] });
          break;
        }
        case 'apex': out.push({ kind: 'ball', at: along(apex, f.axis, 0.8), radius: 2.4, color, opacity: 0.6, through: true, ...inRoot }); break;
        case 'root-fracture':
          out.push({ kind: 'tube', radius: 0.3, color, through: true, ...inRoot, points: zigzag(neck, along(neck, f.axis, distance(neck, apex) * 0.75), f.mesial, 0.9) });
          break;
        case 'fracture':
          out.push({ kind: 'tube', radius: 0.25, color, through: true, facing: f.buccal,
            points: zigzag(along(face, f.mesial, -f.halfM), along(along(face, f.mesial, f.halfM), f.axis, f.occlusal * 0.6), f.axis, 0.7) });
          break;
        case 'bracket': out.push({ kind: 'ball', at: face, radius: 1.1, color }); break;
        case 'bridge': push(`bridge-${m.meta?.range ?? (f.fdi < 30 ? 'U' : 'L')}`, f, color); break;
        case 'wire': push(`wire-${f.fdi < 30 ? 'U' : 'L'}`, f, color); break;
      }
    }
  }
  // Puente y retenedor: una barra que une las piezas, por vestibular o por lingual
  for (const [key, teeth] of wires) {
    const bridge = key.startsWith('bridge');
    const order = [...teeth].sort((a, b) => archPosition(a.f.fdi) - archPosition(b.f.fdi));
    if (order.length < 2) continue;
    out.push({ kind: 'tube', radius: bridge ? 0.9 : 0.35, color: order[0].color,
      points: order.map(({ f }) => along(f.center, f.buccal, bridge ? f.halfB + 0.3 : -(f.halfB + 0.3))) });
  }
  return out;
}

const archPosition = (fdi: number) => ([1, 4].includes(Math.floor(fdi / 10)) ? -(fdi % 10) : fdi % 10);

// ── Periodontograma ─────────────────────────────────────────────────────────

const siteOf = (tooth: PerioTooth | undefined, k: number) => (tooth && isProbeable(tooth.status) ? tooth.sites[k < 3 ? 'v' : 'i'][k % 3] : null);

/** Color de un sitio: su profundidad o, al comparar, cuánto cambió. */
function siteColor(now: PerioTooth | undefined, before: PerioTooth | undefined | null, k: number): string | null {
  const pd = siteOf(now, k)?.pd;
  if (pd == null) return null;
  if (before === null) return pd >= 4 ? depthColor(pd) : null;
  const old = siteOf(before, k)?.pd;
  if (old == null || Math.abs(pd - old) < 1) return null;
  const strong = Math.abs(pd - old) >= 2;
  return mix(GINGIVA_COLOR, pd > old ? DEPTH_HEX.s6 : BETTER_HEX, strong ? 1 : 0.45);
}

const byNumber = (teeth: PerioTooth[] | null) => new Map((teeth ?? []).map((x) => [x.tooth, x]));

/** `base`: examen con el que se compara; sin él, los colores son de profundidad. */
export function paintPerio(map: PaintMap, teeth: PerioTooth[], base: PerioTooth[] | null, state: OdontogramState | null): Uint8Array {
  const now = byNumber(teeth), old = byNumber(base);
  return paint(map,
    (fdi, surface) => (isReplaced(state, null, fdi) || (now.has(fdi) && !isProbeable(now.get(fdi)!.status)) ? ABSENT_HEX : surface === 255 ? ROOT_HEX : TOOTH_HEX),
    (fdi, site) => siteColor(now.get(fdi), base ? old.get(fdi) : null, site));
}

export interface PerioLayers { probes: boolean; bleeding: boolean; suppuration: boolean }

export function perioGlyphs(teeth: PerioTooth[], base: PerioTooth[] | null, frames: Map<number, ToothFrame>, show: PerioLayers, occlusal: boolean): Glyph[] {
  const out: Glyph[] = [];
  const old = byNumber(base);
  for (const x of teeth) {
    const f = frames.get(x.tooth);
    if (!f || !isProbeable(x.status)) continue;
    if (x.status === 'implant') out.push({ kind: 'implant', from: f.crest ?? along(f.center, f.axis, f.cervical), to: along(f.crest ?? f.center, f.axis, 10), radius: 2.05, color: '#CBD5E1', facing: occlusal ? undefined : f.buccal });
    f.sites.forEach((s) => {
      const site = x.sites[s.side][s.index];
      if (site.pd == null) return;
      const k = (s.side === 'v' ? 0 : 3) + s.index;
      // Sin escaneo, el margen se estima en salud y la recesión lo corre; con escaneo ya es el margen real
      const margin = along(along(s.margin, s.out, 0.5), f.axis, f.marginSource === 'estimate' ? site.gm ?? 0 : 0);
      if (show.probes) {
        const color = base ? siteColor(x, old.get(x.tooth), k) ?? DEPTH_HEX.ok : depthColor(site.pd);
        out.push({ kind: 'tube', radius: site.pd >= 4 ? 0.42 : 0.2, color, through: true, facing: s.out, points: [margin, along(margin, f.axis, site.pd)] });
      }
      if (show.bleeding && site.bop) out.push({ kind: 'ball', at: along(margin, s.out, 0.3), radius: 0.6, color: BLEEDING_HEX, through: true, facing: s.out });
      if (show.suppuration && site.sup) out.push({ kind: 'ball', at: along(along(margin, s.out, 0.3), f.axis, 1.6), radius: 0.6, color: SUPPURATION_HEX, through: true, facing: s.out });
    });
  }
  return out;
}

// ── Comunes ─────────────────────────────────────────────────────────────────

/** Número de cada pieza, sobre la encía de su lado de afuera: no tapa la corona ni se cruza con la otra arcada. */
export function toothLabels(frames: Map<number, ToothFrame>, selected: number | null, occlusal: boolean, extra: (fdi: number) => { text?: string; color?: string; filled?: boolean; priority?: number } | null): Glyph[] {
  return [...frames.values()].flatMap((f): Glyph[] => {
    const own = extra(f.fdi);
    if (!own && f.fdi !== selected) return [];
    const { text, color, filled, priority } = own ?? {};
    const strong = f.fdi === selected;
    // Con raíz medida el número va más allá del ápice; con solo el escaneo, sobre la encía
    const beyond = f.apex ? distance(f.center, f.apex) + 4 : f.cervical + 4.5;
    return [{ kind: 'label', fdi: f.fdi, strong, filled, priority, color: strong ? '#A78BFA' : color ?? '#E2E8F0', facing: occlusal ? undefined : f.buccal,
      at: occlusal ? along(f.center, f.buccal, f.halfB + 4.5) : along(along(f.center, f.axis, beyond), f.buccal, f.apex ? 1.5 : f.halfB + 2), text: text ? `${f.fdi} ${text}` : String(f.fdi) }];
  });
}

/** Aro alrededor del cuello de la pieza elegida. */
export function selectionRing(f: ToothFrame): Glyph {
  const c = along(f.center, f.axis, f.cervical * 0.55);
  const points = Array.from({ length: 37 }, (_, i) => {
    const a = (i / 36) * Math.PI * 2;
    return along(along(c, f.buccal, Math.cos(a) * (f.halfB + 0.9)), f.mesial, Math.sin(a) * (f.halfM + 0.9));
  });
  return { kind: 'tube', points, radius: 0.24, color: '#A78BFA', through: true };
}
