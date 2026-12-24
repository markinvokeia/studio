// Lo clínico del visor (odontograma, periodontograma y estética) visto por diente y por fecha. Funciones puras:
// leen los mismos registros que las pantallas 2D y no guardan nada.

import { conceptOf, isAbsenceCondition } from '@/components/users/dental-record/odontogram-catalog';
import { diffMarks, listToothMarks, type MarkChange, type OdontogramMark } from '@/components/users/dental-record/odontogram-state';
import { attachmentLevel, isProbeable } from '@/lib/perio/teeth';

import { formatDate } from '@/lib/utils';

import { conditionsOf } from './findings';
import type { Dental3dFinding } from './types';
import type { AestheticSession, OdontogramSnapshot, OdontogramState, PerioExam, PerioTooth } from '@/lib/types';

export type ClinicalModule = 'odontogram' | 'perio' | 'aesthetic';
export type ViewerModule = 'summary' | ClinicalModule | 'models';

export interface ClinicalRecord {
  odontograms: OdontogramSnapshot[];
  perio: PerioExam[];
  aesthetic: AestheticSession[];
}

export interface TimelineEntry {
  id: string;
  module: ClinicalModule;
  /** YYYY-MM-DD */
  date: string;
  title: string;
}

/** Los exámenes con sondaje por sitio: ni anulados ni cribados. */
export const probedExams = (exams: PerioExam[]) => exams.filter((e) => e.status !== 'void' && e.examType !== 'screening');

/** Todas las sesiones en una sola línea de tiempo, de la más vieja a la más nueva. */
export function buildTimeline(record: ClinicalRecord): TimelineEntry[] {
  return [
    ...record.odontograms.map((s, i): TimelineEntry => ({ id: s.id ?? `odo-${i}`, module: 'odontogram', date: s.date, title: s.description })),
    ...record.perio.filter((e) => e.status !== 'void').map((e): TimelineEntry => ({ id: e.id, module: 'perio', date: e.date, title: e.title })),
    ...record.aesthetic.filter((s) => s.status !== 'void').map((s): TimelineEntry => ({ id: s.id, module: 'aesthetic', date: s.date, title: s.title })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}

/** La última sesión hasta una fecha (`null` = hoy) y la anterior a ella. */
export function sessionAt<T extends { date: string }>(sessions: T[], asOf: string | null): { current: T | null; previous: T | null } {
  const until = asOf ? sessions.filter((s) => s.date.slice(0, 10) <= asOf) : sessions;
  return { current: until.at(-1) ?? null, previous: until.at(-2) ?? null };
}

// ── Resumen por diente ──────────────────────────────────────────────────────

export const maxDepth = (tooth: PerioTooth | undefined): number | null => {
  if (!tooth || !isProbeable(tooth.status)) return null;
  const values = [...tooth.sites.v, ...tooth.sites.i].map((s) => s.pd).filter((v): v is number => v != null);
  return values.length ? Math.max(...values) : null;
};

export type Severity = 'high' | 'medium';

export type FindingReason =
  | { kind: 'mark'; mark: OdontogramMark }
  | { kind: 'pocket'; mm: number; bleeding: boolean }
  | { kind: 'suppuration' }
  | { kind: 'furcation'; grade: number }
  | { kind: 'mobility'; grade: number }
  | { kind: 'worsening'; mm: number }
  | { kind: 'image'; finding: Dental3dFinding };

export interface Finding {
  fdi: number;
  severity: Severity;
  score: number;
  reasons: FindingReason[];
}

const URGENT = new Set(['periapical-lesion', 'root-fracture', 'extraction-indicated', 'root-remnant', 'root-resorption']);
const URGENT_IMAGE = new Set(['periapical_lesion', 'deep_caries']);
/** Lo que ya dice el sondaje no se repite como marca del odontograma. */
const PERIO_MARKS = new Set(['perio-pocket', 'furcation', 'mobility-1', 'mobility-2', 'mobility-3']);

/** El odontograma de esa fecha ya registra lo mismo en esa pieza. */
export function inOdontogram(f: Dental3dFinding, state: OdontogramState | null): boolean {
  const same = conditionsOf(f.kind);
  return listToothMarks(String(f.fdi), state?.[String(f.fdi)]).some((m) => same.includes(m.condition));
}

/**
 * Hallazgos confirmados sobre la imagen que todavía piden algo. Si el odontograma ya dice lo mismo, o si se registró
 * algo en esa pieza después de marcarlo, manda el odontograma. La cercanía al canal es un dato, no algo por atender.
 */
export function openImageFindings(findings: Dental3dFinding[], record: ClinicalRecord, state: OdontogramState | null, asOf: string | null): Dental3dFinding[] {
  return findings.filter((f) => {
    if (f.status !== 'confirmed' || f.kind === 'nerve_proximity') return false;
    if (inOdontogram(f, state)) return false;
    const day = formatDate(f.createdAt);
    return !toothHistory(record, f.fdi).some((e) => e.module === 'odontogram' && e.date > day && (!asOf || e.date <= asOf));
  });
}

/** Cuánto pesa un motivo: de 10 en adelante, el diente es urgente. */
const weight = (r: FindingReason) => {
  switch (r.kind) {
    case 'mark': return URGENT.has(r.mark.condition) ? 10 : 3;
    case 'pocket': return r.mm >= 6 ? 10 + r.mm : 4;
    case 'suppuration': return 10;
    case 'worsening': return 6;
    case 'furcation': return 4;
    case 'mobility': return r.grade >= 3 ? 10 : 4;
    case 'image': return URGENT_IMAGE.has(r.finding.kind) ? 10 : 4;
  }
};

/**
 * Lo que falta atender, juntando odontograma, periodontograma e imagen, de lo más a lo menos importante. Es un orden para
 * mirar primero lo que más pesa, no un diagnóstico: solo usa lo que registró el profesional.
 */
export function buildFindings(odontogram: OdontogramSnapshot | null, exam: PerioExam | null, previous: PerioExam | null, image: Dental3dFinding[] = []): Finding[] {
  const state = odontogram?.state ?? null;
  const byTooth = new Map<number, FindingReason[]>();
  const add = (fdi: number, reason: FindingReason) => byTooth.set(fdi, [...(byTooth.get(fdi) ?? []), reason]);
  // Un sondaje anterior a la extracción ya no cuenta: la pieza no está
  const gone = (fdi: number) => !!odontogram && !!exam && odontogram.date >= exam.date && isToothAbsent(state, fdi);
  const probed = new Map((exam?.teeth ?? []).filter((x) => isProbeable(x.status) && !gone(x.tooth)).map((x) => [x.tooth, x]));

  for (const [id, tooth] of Object.entries(state ?? {})) {
    for (const mark of listToothMarks(id, tooth)) {
      if (mark.status !== 'indicated') continue;
      if (PERIO_MARKS.has(mark.condition) && probed.has(Number(id))) continue;
      add(Number(id), { kind: 'mark', mark });
    }
  }
  const before = new Map((previous?.teeth ?? []).map((x) => [x.tooth, x]));
  for (const x of probed.values()) {
    const sites = [...x.sites.v, ...x.sites.i];
    const depth = maxDepth(x) ?? 0;
    if (depth >= 5) add(x.tooth, { kind: 'pocket', mm: depth, bleeding: sites.some((s) => s.bop && (s.pd ?? 0) >= 5) });
    if (sites.some((s) => s.sup)) add(x.tooth, { kind: 'suppuration' });
    const furcation = Math.max(0, ...Object.values(x.furcation).map((v) => Number(v) || 0));
    if (furcation >= 2) add(x.tooth, { kind: 'furcation', grade: furcation });
    if ((x.mobility ?? 0) >= 2) add(x.tooth, { kind: 'mobility', grade: x.mobility ?? 0 });
    const old = before.get(x.tooth);
    if (old && isProbeable(old.status)) {
      const lost = Math.max(...(['v', 'i'] as const).flatMap((side) => x.sites[side].map((s, i) => (s.pd ?? 0) - (old.sites[side][i].pd ?? s.pd ?? 0))));
      if (lost >= 2) add(x.tooth, { kind: 'worsening', mm: lost });
    }
  }

  for (const finding of image) add(finding.fdi, { kind: 'image', finding });

  return [...byTooth.entries()].map(([fdi, reasons]): Finding => {
    const sorted = [...reasons].sort((a, b) => weight(b) - weight(a));
    return { fdi, reasons: sorted, score: sorted.reduce((s, r) => s + weight(r), 0), severity: sorted.some((r) => weight(r) >= 10) ? 'high' : 'medium' };
  }).sort((a, b) => b.score - a.score || a.fdi - b.fdi);
}

/** Los mismos hallazgos mirados desde un registro: solo sus motivos y sin los dientes que se quedan sin ninguno. */
export function onlyReasons(findings: Finding[], kinds: FindingReason['kind'][]): Finding[] {
  return findings.flatMap((f): Finding[] => {
    const reasons = f.reasons.filter((r) => kinds.includes(r.kind));
    return reasons.length ? [{ ...f, reasons, score: reasons.reduce((s, r) => s + weight(r), 0), severity: reasons.some((r) => weight(r) >= 10) ? 'high' : 'medium' }] : [];
  }).sort((a, b) => b.score - a.score || a.fdi - b.fdi);
}

/** Cambios de marcas que importan: que lo hecho pase a existente en la sesión siguiente no es un cambio. */
export const markChanges = (before: OdontogramState, after: OdontogramState): MarkChange[] =>
  diffMarks(before, after).filter((c) => !(c.kind === 'status' && c.from === 'done' && c.mark.status === 'existing'));

export interface ToothEvent {
  date: string;
  module: 'odontogram' | 'perio';
  changes?: MarkChange[];
  /** Profundidad máxima y su diferencia con el examen anterior */
  depth?: number | null;
  delta?: number | null;
  status?: PerioTooth['status'];
  bleeding?: number;
}

/** Historia de un diente, de lo más nuevo a lo más viejo: solo las sesiones en las que algo le pasó. */
export function toothHistory(record: ClinicalRecord, fdi: number): ToothEvent[] {
  const id = String(fdi);
  const events: ToothEvent[] = [];
  let before: OdontogramState = {};
  for (const session of record.odontograms) {
    const own: OdontogramState = session.state[id] ? { [id]: session.state[id] } : {};
    const changes = markChanges(before, own);
    if (changes.length) events.push({ date: session.date, module: 'odontogram', changes });
    before = own;
  }
  let last: number | null = null;
  for (const exam of probedExams(record.perio)) {
    const tooth = exam.teeth.find((x) => x.tooth === fdi);
    if (!tooth) continue;
    const depth = maxDepth(tooth);
    if (depth == null && tooth.status === 'present') continue;
    events.push({ date: exam.date, module: 'perio', depth, status: tooth.status, delta: depth != null && last != null ? depth - last : null,
      bleeding: [...tooth.sites.v, ...tooth.sites.i].filter((s) => s.bop).length });
    last = depth;
  }
  return events.sort((a, b) => b.date.localeCompare(a.date));
}

export const isToothAbsent = (state: OdontogramState | null, fdi: number) =>
  listToothMarks(String(fdi), state?.[String(fdi)]).some((m) => isAbsenceCondition(m.condition));

/** La pieza que se ve en la imagen ya no está así en la boca: se extrajo, es un implante o un póntico. */
export function isReplaced(state: OdontogramState | null, exam: PerioExam | null, fdi: number): boolean {
  const marks = listToothMarks(String(fdi), state?.[String(fdi)]);
  if (marks.some((m) => isAbsenceCondition(m.condition) || (conceptOf(m.condition) === 'implant' && m.status !== 'indicated'))) return true;
  return exam?.teeth.find((x) => x.tooth === fdi)?.status === 'pontic';
}

export { attachmentLevel };
