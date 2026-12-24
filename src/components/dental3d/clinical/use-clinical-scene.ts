'use client';

import * as React from 'react';

import {
  depthColor, odontogramGlyphs, paintOdontogram, paintPerio, perioGlyphs, selectionRing, toothLabels, type Glyph,
} from '@/lib/dental3d/clinical-paint';
import { maxDepth } from '@/lib/dental3d/clinical';
import { identity, type Mat4 } from '@/lib/dental3d/math';
import { buildPaintMap, buildToothFrames, isUpperFdi, type PaintMap, type ToothFrame } from '@/lib/dental3d/tooth-frames';

import type { Dental3dScene } from '../scene';
import type { SegmentLayer } from '../segmentation-panel';
import type { ClinicalView } from './use-clinical-view';
import type { Dental3dToothGeometry, Vec3 } from '@/lib/dental3d/types';

export interface ScanMesh {
  id: string;
  positions: Float32Array;
  labels: Uint8Array | null;
  matrix: Mat4;
}

/** La misma lista mientras no cambie nada de lo que se compara: evita recalcular marcos al mover una opacidad. */
function useStableList<T>(list: T[], same: (a: T, b: T) => boolean): T[] {
  const [stable, setStable] = React.useState(list);
  const changed = stable.length !== list.length || list.some((v, i) => !same(v, stable[i]));
  if (changed) setStable(list);
  return changed ? list : stable;
}

const vec = (value: unknown): Vec3 | null => (Array.isArray(value) && value.length === 3 ? (value as Vec3) : null);

/** Pinta lo clínico sobre los modelos 3D y dice qué mallas se ven. No toca la geometría. */
export function useClinicalScene(
  sceneRef: React.RefObject<Dental3dScene | null>, view: ClinicalView, scanMeshes: ScanMesh[], segments: SegmentLayer[], roots: Dental3dToothGeometry[],
) {
  const scans = useStableList(scanMeshes, (a, b) => a.positions === b.positions && a.labels === b.labels && a.matrix.every((v, i) => v === b.matrix[i]));
  // Las mallas del CBCT bajan de a una: se espera a tenerlas todas para calcular una sola vez
  const teethReady = segments.every((s) => s.positions);
  const teeth = useStableList(
    React.useMemo(() => (teethReady ? segments.filter((s) => s.group === 'tooth') : []), [segments, teethReady]),
    (a, b) => a.id === b.id && a.positions === b.positions,
  );

  const frames = React.useMemo(() => {
    const detail = new Map(roots.map((r) => [r.fdi, r.details]));
    return buildToothFrames(
      teeth.map((s) => ({ fdi: s.fdi ?? 0, mesh: s.positions, crest: vec(detail.get(s.fdi ?? 0)?.crestLps), apex: vec(detail.get(s.fdi ?? 0)?.apexLps) })).filter((s) => s.fdi),
      scans.flatMap((s) => (s.labels ? [{ positions: s.positions, labels: s.labels, matrix: s.matrix }] : [])),
    );
  }, [teeth, scans, roots]);

  const active = view.module === 'odontogram' || view.module === 'perio' ? view.module : null;
  const enabled = active !== null && frames.size > 0;

  const maps = React.useMemo(() => {
    const out = new Map<string, PaintMap>();
    if (!enabled) return out;
    for (const s of scans) if (s.labels) out.set(s.id, buildPaintMap(s.positions, s.matrix, s.labels, frames));
    for (const s of teeth) if (s.positions && s.fdi) out.set(`seg:${s.id}`, buildPaintMap(s.positions, identity(), s.fdi, frames));
    return out;
  }, [enabled, scans, teeth, frames]);

  // ── Qué se ve ──
  const scanned = React.useMemo(() => new Set(scans.flatMap((s) => (s.labels ? [...new Set(s.labels)] : []))), [scans]);
  const { layers, isolate, tooth, arch } = view;
  const inArch = React.useCallback((fdi: number) => arch === 'both' || isUpperFdi(fdi) === (arch === 'upper'), [arch]);
  const scanVisible = React.useCallback((scan: Pick<ScanMesh, 'labels'>) =>
    layers.scan && !!scan.labels && !(isolate && tooth) && inArch(scan.labels.find((f) => f > 0) ?? 0), [layers.scan, isolate, tooth, inArch]);
  const segmentVisible = React.useCallback((s: SegmentLayer) => {
    if (s.group === 'structure') return layers.bone && !isolate && !s.structure?.endsWith('_teeth');
    if (!s.fdi || !inArch(s.fdi)) return false;
    if (isolate && tooth) return s.group === 'tooth' && s.fdi === tooth;
    // Donde hay escaneo, la corona es la del escaneo y del CBCT solo se muestra la raíz
    const covered = layers.scan && scanned.has(s.fdi);
    return s.group === 'tooth' ? !covered : covered && layers.roots;
  }, [layers, isolate, tooth, inArch, scanned]);

  // ── Colores ──
  const { state, statuses, perio, compared, perioLayers } = view;
  React.useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !active || !maps.size) return;
    const exam = perio.current?.teeth ?? [];
    for (const [id, map] of maps) {
      scene.paintTriangles(id, active === 'odontogram' ? paintOdontogram(map, state, statuses) : paintPerio(map, exam, compared?.teeth ?? null, state), map.fdi, layers.gum);
      scene.setRenderOrder(id, id.startsWith('seg:') ? 0 : 3);
    }
  }, [sceneRef, active, maps, state, statuses, perio, compared, layers.gum]);

  // Al salir del módulo, cada malla vuelve a su color
  React.useEffect(() => {
    if (!maps.size) return;
    const scene = sceneRef.current;
    return () => {
      for (const id of maps.keys()) {
        scene?.setTriangleLabels(id, null, () => '#ffffff');
        scene?.setRenderOrder(id, 0);
      }
    };
  }, [sceneRef, maps]);

  // ── Piezas, números y diente elegido ──
  React.useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const shown = new Map([...frames].filter(([fdi]) => inArch(fdi) && (!isolate || !tooth || fdi === tooth)));
    const glyphs: Glyph[] = [];
    const exam = perio.current?.teeth ?? [];
    if (active === 'odontogram') glyphs.push(...odontogramGlyphs(state, shown, statuses));
    if (active === 'perio') glyphs.push(...perioGlyphs(exam, compared?.teeth ?? null, shown, perioLayers));
    if (active && layers.labels) {
      const depth = new Map(exam.map((x) => [x.tooth, maxDepth(x)]));
      glyphs.push(...toothLabels(shown, tooth, arch !== 'both', (fdi) => {
        const mm = active === 'perio' ? depth.get(fdi) : null;
        return mm != null && mm >= 4 ? { text: `· ${mm}`, color: depthColor(mm) } : {};
      }));
    }
    const selected = tooth ? shown.get(tooth) : undefined;
    if (selected) glyphs.push(selectionRing(selected));
    scene.setGlyphs(glyphs);
  }, [sceneRef, active, frames, state, statuses, perio, compared, perioLayers, layers.labels, tooth, isolate, arch, inArch]);

  return { frames, maps, enabled, preparing: !teethReady, scanVisible, segmentVisible };
}

export type ClinicalScene = ReturnType<typeof useClinicalScene>;

export type ViewPreset = 'front' | 'right' | 'left' | 'upper' | 'lower';
/** Desde dónde se mira, en LPS (x hacia la izquierda del paciente, y hacia atrás, z hacia arriba). */
const PRESET_FROM: Record<ViewPreset, Vec3> = {
  front: [0, -1, 0.12], right: [-1, -0.25, 0.12], left: [1, -0.25, 0.12], upper: [0, -0.12, -1], lower: [0, -0.12, 1],
};

export function lookFrom(scene: Dental3dScene, frames: Map<number, ToothFrame>, preset: ViewPreset): void {
  const list = [...frames.values()].filter((f) => (preset === 'upper' ? isUpperFdi(f.fdi) : preset === 'lower' ? !isUpperFdi(f.fdi) : true));
  if (!list.length) return scene.frameAll();
  const center = [0, 1, 2].map((k) => (Math.min(...list.map((f) => f.center[k])) + Math.max(...list.map((f) => f.center[k]))) / 2) as Vec3;
  scene.focusOn(center, PRESET_FROM[preset], preset === 'upper' || preset === 'lower' ? 135 : 150);
}

/** Mira un diente de frente a su cara vestibular, un poco desde oclusal. */
export function lookAtTooth(scene: Dental3dScene, f: ToothFrame): void {
  scene.focusOn(f.center, [0, 1, 2].map((k) => f.buccal[k] - f.axis[k] * 0.35) as Vec3, 78);
}
