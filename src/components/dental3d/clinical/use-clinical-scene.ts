'use client';

import * as React from 'react';

import {
  depthColor, odontogramGlyphs, paintOdontogram, paintPerio, paintSummary, perioGlyphs, selectionRing, SUMMARY_HEX, toothLabels, type Glyph,
} from '@/lib/dental3d/clinical-paint';
import { isReplaced, maxDepth } from '@/lib/dental3d/clinical';
import { identity, type Mat4 } from '@/lib/dental3d/math';
import { openMouth, poseFor, poseFrame } from '@/lib/dental3d/open-mouth';
import { buildPaintMap, buildToothFrames, isUpperFdi, type PaintMap, type ToothFrame } from '@/lib/dental3d/tooth-frames';

import type { Dental3dScene } from '../scene';
import type { SegmentLayer } from '../segmentation-panel';
import type { ClinicalView, Look } from './use-clinical-view';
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

  const active = view.module === 'odontogram' || view.module === 'perio' || view.module === 'summary' ? view.module : null;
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
  const { layers, isolate, tooth, arch, look, findings } = view;
  const numbered = scanned.size > 0;
  /** Con la boca abierta cada arcada se dibuja girada: el resto de los cálculos sigue en el lugar real */
  const pose = React.useMemo(() => (active && look === 'open' ? openMouth(frames) : null), [active, look, frames]);
  const posed = React.useMemo(() => {
    if (!pose) return frames;
    return new Map([...frames].map(([fdi, f]) => [fdi, poseFrame(f, poseFor(pose, fdi) as Mat4)]));
  }, [frames, pose]);
  const poseOf = React.useCallback((fdi: number) => poseFor(pose, fdi), [pose]);
  // De cerca y de costado, la otra arcada solo taparía el diente elegido
  const only = tooth && look !== 'open' ? (isUpperFdi(tooth) ? 'upper' : 'lower') : arch;
  const inArch = React.useCallback((fdi: number) => only === 'both' || isUpperFdi(fdi) === (only === 'upper'), [only]);
  const occlusal = !!pose || arch !== 'both';
  const scanVisible = React.useCallback((scan: Pick<ScanMesh, 'labels'>) =>
    // Un escaneo sin numerar se muestra igual, pero solo si es lo único que hay
    layers.scan && !(isolate && tooth) && (scan.labels ? inArch(scan.labels.find((f) => f > 0) ?? 0) : !numbered), [layers.scan, isolate, tooth, inArch, numbered]);
  const segmentVisible = React.useCallback((s: SegmentLayer) => {
    if (s.group === 'structure') return layers.bone && !pose && !isolate && !s.structure?.endsWith('_teeth');
    if (!s.fdi || !inArch(s.fdi)) return false;
    if (isolate && tooth) return s.group === 'tooth' && s.fdi === tooth;
    // Donde hay escaneo, la corona es la del escaneo y del CBCT solo se muestra la raíz
    const covered = layers.scan && scanned.has(s.fdi);
    return s.group === 'tooth' ? !covered : covered && layers.roots;
  }, [layers, isolate, tooth, inArch, scanned, pose]);
  // Detrás de la encía solo hay algo para ver si la tomografía trajo las raíces
  const gum = layers.gum ?? (active === 'summary' || !segments.some((s) => s.group === 'root') ? 1 : 0.55);
  const severity = React.useMemo(() => new Map(findings.map((f) => [f.fdi, f.severity])), [findings]);

  // ── Colores ──
  const { state, statuses, perio, compared, perioLayers } = view;
  React.useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !active || !maps.size) return;
    const exam = perio.current?.teeth ?? [];
    for (const [id, map] of maps) {
      const colors = active === 'summary' ? paintSummary(map, severity, (fdi) => isReplaced(state, perio.current, fdi))
        : active === 'odontogram' ? paintOdontogram(map, state, statuses) : paintPerio(map, exam, compared?.teeth ?? null, state);
      scene.paintTriangles(id, colors, map.fdi, gum);
      scene.setRenderOrder(id, id.startsWith('seg:') ? 0 : 3);
    }
  }, [sceneRef, active, maps, state, statuses, perio, compared, gum, severity]);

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
    const shown = new Map([...posed].filter(([fdi]) => inArch(fdi) && (!isolate || !tooth || fdi === tooth)));
    const glyphs: Glyph[] = [];
    const exam = perio.current?.teeth ?? [];
    if (active === 'odontogram') glyphs.push(...odontogramGlyphs(state, shown, statuses, occlusal));
    if (active === 'perio') glyphs.push(...perioGlyphs(exam, compared?.teeth ?? null, shown, perioLayers, occlusal));
    if (active) {
      const depth = new Map(exam.map((x) => [x.tooth, maxDepth(x)]));
      glyphs.push(...toothLabels(shown, tooth, occlusal, (fdi) => {
        const mm = active === 'perio' ? depth.get(fdi) : null;
        if (mm != null && mm >= 4) return { text: `· ${mm} mm`, color: depthColor(mm), filled: true, priority: mm >= 6 ? 2 : 1 };
        const level = active === 'perio' ? undefined : severity.get(fdi);
        if (level) return { color: level === 'high' ? SUMMARY_HEX.high : '#B45309', filled: true, priority: level === 'high' ? 2 : 1 };
        return layers.labels ? {} : null;
      }));
    }
    const selected = tooth ? shown.get(tooth) : undefined;
    if (selected) glyphs.push(selectionRing(selected));
    scene.setGlyphs(glyphs);
  }, [sceneRef, active, posed, occlusal, severity, state, statuses, perio, compared, perioLayers, layers.labels, tooth, isolate, inArch]);

  return { frames, posed, pose, poseOf, maps, gum, enabled, preparing: !teethReady, scanVisible, segmentVisible };
}

export type ClinicalScene = ReturnType<typeof useClinicalScene>;

/** Desde dónde se mira, en LPS (x hacia la izquierda del paciente, y hacia atrás, z hacia arriba). */
const PRESET_FROM: Record<Look, Vec3> = {
  open: [0, -1, 0],
  front: [0, -1, 0.12], right: [-1, -0.25, 0.12], left: [1, -0.25, 0.12], upper: [0, -0.12, -1], lower: [0, -0.12, 1],
};

export function lookFrom(scene: Dental3dScene, frames: Map<number, ToothFrame>, preset: Look): void {
  const list = [...frames.values()].filter((f) => (preset === 'upper' ? isUpperFdi(f.fdi) : preset === 'lower' ? !isUpperFdi(f.fdi) : true));
  if (!list.length) return scene.frameAll();
  // Con raíces medidas hace falta más alto; desde oclusal, lugar para los números de los lados
  const tall = list.some((f) => f.apex) ? 24 : 17;
  scene.fitPoints(list.map((f) => f.center), PRESET_FROM[preset], preset === 'open' || preset === 'upper' || preset === 'lower' ? [18, 14] : [15, tall]);
}

/** Mira un diente de frente a su cara vestibular, un poco desde oclusal; con la boca abierta, más desde oclusal. */
export function lookAtTooth(scene: Dental3dScene, f: ToothFrame, open: boolean): void {
  const [out, top] = open ? [0.45, 1] : [1, 0.35];
  scene.focusOn(f.center, [0, 1, 2].map((k) => f.buccal[k] * out - f.axis[k] * top) as Vec3, open ? 105 : 78);
}
