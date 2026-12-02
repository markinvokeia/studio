import type { PatientFile, PatientFileAnnotation, PatientFileAnnotationGeometry, PatientFileAnnotationKind, PatientFileKind, PatientFileSource } from '@/lib/types';

export const ANNOTATION_COLORS = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#ffffff'] as const;
export const DEFAULT_ANNOTATION_COLOR = ANNOTATION_COLORS[0];
export const ANNOTATION_KINDS: PatientFileAnnotationKind[] = ['point', 'line', 'circle', 'area'];

/** Unidades del SVG de anotaciones: el ancho de la imagen mide 1000 */
export const UNITS = 1000;

export type Point = [number, number];

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Dónde va el número de la anotación (y la ventanita del texto), relativo a la imagen */
export function annotationAnchor(geometry: PatientFileAnnotationGeometry, kind: PatientFileAnnotationKind, aspect: number): Point {
  if (kind === 'point') return [geometry.x ?? 0, geometry.y ?? 0];
  if (kind === 'circle') return [geometry.x ?? 0, (geometry.y ?? 0) - ((geometry.r ?? 0) / aspect)];
  const points = geometry.points ?? [];
  if (!points.length) return [0, 0];
  if (kind === 'line') return [(points[0][0] + points[1][0]) / 2, (points[0][1] + points[1][1]) / 2];
  const sx = points.reduce((s, p) => s + p[0], 0);
  const sy = points.reduce((s, p) => s + p[1], 0);
  return [sx / points.length, sy / points.length];
}

export function moveGeometry(geometry: PatientFileAnnotationGeometry, dx: number, dy: number): PatientFileAnnotationGeometry {
  if (geometry.points) return { ...geometry, points: geometry.points.map(([x, y]) => [clamp01(x + dx), clamp01(y + dy)] as Point) };
  return { ...geometry, x: clamp01((geometry.x ?? 0) + dx), y: clamp01((geometry.y ?? 0) + dy) };
}

// ─── Edición de la imagen (rotar, voltear, recortar) ─────────────────────────

export type Rotation = 0 | 90 | 180 | 270;

export interface ImageEdit {
  /** Giro horario, aplicado primero */
  rotation: Rotation;
  /** Volteos, sobre la imagen ya girada (como se ve en pantalla) */
  flipH: boolean;
  flipV: boolean;
  /** Recorte relativo a la imagen girada y volteada (0..1) */
  crop: { x: number; y: number; w: number; h: number };
}

export const NO_EDIT: ImageEdit = { rotation: 0, flipH: false, flipV: false, crop: { x: 0, y: 0, w: 1, h: 1 } };

export function rotatedSize(width: number, height: number, rotation: Rotation) {
  return rotation === 90 || rotation === 270 ? { width: height, height: width } : { width, height };
}

/** Un punto de la imagen original a la imagen editada (0..1, puede quedar fuera) */
export function editPoint([x, y]: Point, edit: ImageEdit): Point {
  let px = x;
  let py = y;
  if (edit.rotation === 90) [px, py] = [1 - y, x];
  else if (edit.rotation === 180) [px, py] = [1 - x, 1 - y];
  else if (edit.rotation === 270) [px, py] = [y, 1 - x];
  if (edit.flipH) px = 1 - px;
  if (edit.flipV) py = 1 - py;
  return [(px - edit.crop.x) / edit.crop.w, (py - edit.crop.y) / edit.crop.h];
}

const inside = ([x, y]: Point) => x >= 0 && x <= 1 && y >= 0 && y <= 1;

/**
 * La anotación sobre la imagen editada; `null` si queda fuera del recorte. Las rectas y áreas
 * que quedan en parte afuera se recortan al borde.
 */
export function editAnnotation(annotation: PatientFileAnnotation, edit: ImageEdit, natural: { width: number; height: number }): PatientFileAnnotationGeometry | null {
  const g = annotation.geometry;
  if (annotation.kind === 'point' || annotation.kind === 'circle') {
    const center = editPoint([g.x ?? 0, g.y ?? 0], edit);
    if (!inside(center)) return null;
    if (annotation.kind === 'point') return { x: center[0], y: center[1] };
    const radiusPx = (g.r ?? 0) * natural.width;
    const newWidthPx = rotatedSize(natural.width, natural.height, edit.rotation).width * edit.crop.w;
    return { x: center[0], y: center[1], r: radiusPx / newWidthPx };
  }
  const points = (g.points ?? []).map((p) => editPoint(p, edit));
  if (!points.some(inside)) return null;
  return { points: points.map(([x, y]) => [clamp01(x), clamp01(y)] as Point) };
}

// ─── Lista ───────────────────────────────────────────────────────────────────

export type TypeFilter = 'all' | PatientFileKind;
export type OriginFilter = 'all' | PatientFileSource;

export interface FileFilters {
  type: TypeFilter;
  origin: OriginFilter;
  tag: string | null;
  search: string;
}

export const NO_FILTERS: FileFilters = { type: 'all', origin: 'all', tag: null, search: '' };

const normalize = (value: string) => value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function filterFiles(files: PatientFile[], filters: FileFilters): PatientFile[] {
  const search = normalize(filters.search.trim());
  const tag = filters.tag?.toLowerCase() ?? null;
  return files.filter((f) =>
    (filters.type === 'all' || f.kind === filters.type)
    && (filters.origin === 'all' || f.source === filters.origin)
    && (!tag || f.tags.some((t) => t.toLowerCase() === tag))
    && (!search || normalize(`${f.name} ${f.originalName} ${f.tags.join(' ')}`).includes(search)));
}

/** Días con archivos, del más viejo al más nuevo, con sus archivos en orden */
export function groupByDay(files: PatientFile[]): Array<{ day: string; files: PatientFile[] }> {
  const map = new Map<string, PatientFile[]>();
  for (const f of files) {
    const list = map.get(f.day) ?? [];
    list.push(f);
    map.set(f.day, list);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, list]) => ({ day, files: list }));
}

export function allTags(files: PatientFile[]): string[] {
  const byLower = new Map<string, string>();
  for (const f of files) for (const t of f.tags) if (!byLower.has(t.toLowerCase())) byLower.set(t.toLowerCase(), t);
  return Array.from(byLower.values()).sort((a, b) => a.localeCompare(b));
}

export function formatBytes(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Nombres con numeración: «Frente» → «Frente 1», «Frente 2»… */
export const numberedNames = (base: string, count: number) =>
  Array.from({ length: count }, (_, i) => (count > 1 ? `${base.trim()} ${i + 1}` : base.trim()));
