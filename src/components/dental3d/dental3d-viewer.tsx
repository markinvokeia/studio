'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import {
  ArrowLeft, Crosshair, Eye, EyeOff, Focus, LayoutGrid, Loader2, Maximize2, Minimize2, PanelLeftClose, PanelLeftOpen,
  PanelsLeftBottom, RotateCcw, Save, Shrink, Expand, Square, Trash2, Wand2,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';

import { useHelpScope } from '@/components/help/help-scope';
import { AutoRegistration } from './auto-registration';
import { AestheticPane, AestheticPanel } from './clinical/aesthetic-view';
import { FindingForm, ImageFindingsPanel, ToothFindings, type FindingActions } from './clinical/image-findings';
import { ModuleSwitch, ToothSearch, visibleModules } from './clinical/module-switch';
import { OdontogramPane, OdontogramPanel } from './clinical/odontogram-view';
import { PerioPane, PerioPanel } from './clinical/perio-view';
import { ToothCard } from './clinical/tooth-card';
import { ToothStrip } from './clinical/tooth-strip';
import { lookAtTooth, lookFrom, useClinicalScene, type ViewPreset } from './clinical/use-clinical-scene';
import { useClinicalView } from './clinical/use-clinical-view';
import { usePatientInfo } from './clinical/use-patient-info';
import { ViewBar } from './clinical/view-bar';
import type { OpenSession } from './clinical/clinical-sheets';
import { SegmentationPanel, type SegmentationDetails, type SegmentLayer } from './segmentation-panel';
import { SliceView, type SliceMesh } from './slice-view';
import { Dental3dScene, type FindingSphere, type VolumeStyle } from './scene';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { composeHelpId } from '@/lib/help/help-id';
import { dental3dApi } from '@/lib/dental3d/api';
import { meshToIjk } from '@/lib/dental3d/contours';
import { GINGIVA_COLOR, toothColor } from '@/lib/dental3d/colors';
import { FINDING_HEX, findingOpacity, nearestTooth, toMarcacion } from '@/lib/dental3d/findings';
import { applyPoint, fitRigid, identity, invertAffine, multiply, translation, type Mat4 } from '@/lib/dental3d/math';
import { placeOnScan, scanOrientation } from '@/lib/dental3d/scan-base';
import { distance, insideMesh } from '@/lib/dental3d/tooth-frames';
import { VolumeData, type SliceAxis } from '@/lib/dental3d/volume';
import { getErrorMessage } from '@/lib/error-utils';
import { PERIO_LOWER, PERIO_UPPER } from '@/lib/perio/teeth';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { Dental3dFinding, Dental3dRegistration, Dental3dStudy, Vec3 } from '@/lib/dental3d/types';
import type { AestheticBodyFigure } from '@/lib/types';

const STL_COLORS = ['#f2d6b3', '#93c5fd', '#fca5a5', '#86efac', '#c4b5fd', '#fde68a'];
type PaneId = 'chart' | '3d' | SliceAxis;
type LayoutMode = 'grid' | 'focus' | 'single';
const PANES: PaneId[] = ['3d', 'axial', 'coronal', 'sagittal'];
/** Con un módulo clínico se suma el gráfico 2D; el orden es el de lectura. */
const ALL_PANES: PaneId[] = ['chart', ...PANES];
const PRESETS: ViewPreset[] = ['right', 'front', 'left', 'upper', 'lower'];
const SELECTED_COLOR = '#A78BFA';

// Las pantallas de registro son pesadas: se bajan recién al abrir una sesión
const ClinicalSheets = dynamic(() => import('./clinical/clinical-sheets'), { ssr: false });

interface StlLayer {
  id: string;
  study: Dental3dStudy;
  color: string;
  opacity: number;
  visible: boolean;
  /** Matriz vigente (guardada o en vista previa) del STL al espacio del CBCT. */
  matrix: Mat4;
  status: 'saved' | 'proposed' | 'unaligned' | 'preview' | 'identity';
  registration: Dental3dRegistration | null;
  /** Motivo por el que «Alinear capas» no pudo con este STL. */
  alignMessage?: string | null;
  /** FDI por triángulo transferido desde el CBCT (0 = encía), si el STL ya está numerado. */
  labels: Uint8Array | null;
  colorByTooth: boolean;
  labeling?: boolean;
  residualMm: number | null;
  /** Triángulos del STL en sus coordenadas (para los contornos en los cortes). */
  positions: Float32Array;
}

interface PairDraft {
  moving?: Vec3; // en coordenadas del STL
  fixed?: Vec3; // en LPS del CBCT
}

/** Pone un punto en el par incompleto (lo corrige si ya tenía uno) o abre un par nuevo si el último está completo. */
function setPoint(pairs: PairDraft[], side: 'moving' | 'fixed', point: Vec3): PairDraft[] {
  const last = pairs.at(-1);
  if (last && !(last.moving && last.fixed)) return [...pairs.slice(0, -1), { ...last, [side]: point }];
  return [...pairs, { [side]: point }];
}

interface Dental3dViewerProps {
  patientId: string;
  studyIds: string[];
  onBack?: () => void;
  /** Pedir la pantalla completa del monitor al abrir (necesita el clic que abrió el visor). */
  autoFullscreen?: boolean;
  patientName?: string;
  /** Para el modelo de cara y cuerpo de estética */
  patientSex?: AestheticBodyFigure | null;
  /** Sin registrar: el visor muestra todo pero no ofrece crear ni editar sesiones */
  readOnly?: boolean;
}

export function Dental3dViewer({ patientId, studyIds, onBack, autoFullscreen = false, patientName: knownName, patientSex: knownSex, readOnly = false }: Dental3dViewerProps) {
  const { name: patientName, sex: patientSex } = usePatientInfo(patientId, knownName, knownSex);
  const t = useTranslations('Dental3d.viewer');
  const { toast } = useToast();
  const helpScope = useHelpScope();
  const sceneHost = React.useRef<HTMLDivElement>(null);
  const sceneRef = React.useRef<Dental3dScene | null>(null);

  const [studies, setStudies] = React.useState<Dental3dStudy[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [progress, setProgress] = React.useState<string | null>(null);
  /** Estudio que fija el espacio de la escena: un CBCT o, sin tomografía, un STL */
  const [baseId, setBaseId] = React.useState<string | null>(null);
  const [volume, setVolume] = React.useState<VolumeData | null>(null);
  const [layers, setLayers] = React.useState<StlLayer[]>([]);
  const [segments, setSegments] = React.useState<SegmentLayer[]>([]);
  const [details, setDetails] = React.useState<SegmentationDetails>({ roots: [], measurements: [] });
  const view = useClinicalView(patientId, readOnly);
  const { clinical, tooth, selectTooth, image, imageFindings } = view;
  const { user } = useAuth();
  const [session, setSession] = React.useState<OpenSession | null>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const [win, setWin] = React.useState({ center: 0, width: 1 });
  const [volumeStyle, setVolumeStyle] = React.useState<VolumeStyle>('mip');
  const [threshold, setThreshold] = React.useState(0.45);
  const [showVolume, setShowVolume] = React.useState(true);
  const [indices, setIndices] = React.useState<Record<SliceAxis, number>>({ axial: 0, coronal: 0, sagittal: 0 });
  const [crosshair, setCrosshair] = React.useState<Vec3 | null>(null);
  const [alignId, setAlignId] = React.useState<string | null>(null);
  const [pairs, setPairs] = React.useState<PairDraft[]>([]);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [frameKey, setFrameKey] = React.useState(0);

  const [layout, setLayout] = React.useState<{ mode: LayoutMode; main: PaneId }>({ mode: 'focus', main: '3d' });
  const [panelOpen, setPanelOpen] = React.useState(true);
  const gridRef = React.useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = React.useState(false);
  React.useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setNarrow(el.clientWidth < 820));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const selected = React.useMemo(() => {
    if (!studies) return [];
    return studyIds.length ? studies.filter((s) => studyIds.includes(s.id)) : studies;
  }, [studies, studyIds]);
  const cbcts = selected.filter((s) => s.kind === 'cbct');
  const stls = selected.filter((s) => s.kind === 'stl');
  const reference = cbcts.find((s) => s.id === baseId) ?? null;
  const baseScan = stls.find((s) => s.id === baseId) ?? null;
  const base = reference ?? baseScan;
  const cbctsShown = reference !== null;
  const main = layout.main;
  const others = PANES.filter((p) => p !== main);
  const showChart = clinical !== null && (view.chartMode !== '3d' || clinical === 'aesthetic');
  const show3d = clinical !== 'aesthetic' && view.chartMode !== '2d';
  const showCuts = view.cuts && clinical !== 'aesthetic' && cbctsShown;
  const clinicalGrid = (): React.CSSProperties => {
    const both = showChart && show3d;
    const main = both && narrow ? ['minmax(0, 1fr)', 'minmax(0, 1fr)'] : ['minmax(0, 1fr)'];
    return { gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gridTemplateRows: [...main, ...(showCuts ? [narrow ? '150px' : 'minmax(0, 34%)'] : [])].join(' ') };
  };
  const clinicalPane = (pane: PaneId): React.CSSProperties => {
    const both = showChart && show3d;
    if (pane === 'chart') return showChart ? { gridRow: 1, gridColumn: both && !narrow ? '1 / 4' : '1 / 7' } : { display: 'none' };
    if (pane === '3d') return show3d ? { gridRow: both && narrow ? 2 : 1, gridColumn: both && !narrow ? '4 / 7' : '1 / 7' } : { display: 'none' };
    if (!showCuts) return { display: 'none' };
    const k = PANES.indexOf(pane) - 1;
    return { gridRow: both && narrow ? 3 : 2, gridColumn: `${k * 2 + 1} / ${k * 2 + 3}` };
  };
  // Con un STL de base no hay cortes: el 3D ocupa todo
  const only3d = !clinical && !!studies && !cbctsShown;
  const gridStyle: React.CSSProperties = clinical ? clinicalGrid() : only3d ? { gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1fr)' } : layout.mode === 'grid'
    ? { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gridTemplateRows: 'repeat(2, minmax(0, 1fr))' }
    : layout.mode === 'single'
      ? { gridTemplateColumns: 'minmax(0, 1fr)', gridTemplateRows: 'minmax(0, 1fr)' }
      : narrow
        ? { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gridTemplateRows: 'minmax(0, 1fr) 150px' }
        : { gridTemplateColumns: 'minmax(0, 1fr) clamp(200px, 24%, 320px)', gridTemplateRows: 'repeat(3, minmax(0, 1fr))' };
  // Cada vista conserva su elemento: solo cambia su lugar en la grilla (la escena 3D no se recrea).
  const paneStyle = (pane: PaneId): React.CSSProperties => {
    if (clinical) return clinicalPane(pane);
    if (pane === 'chart') return { display: 'none' };
    if (only3d) return pane === '3d' ? { gridRow: 1, gridColumn: 1 } : { display: 'none' };
    if (layout.mode === 'grid') {
      const i = PANES.indexOf(pane);
      return { gridRow: Math.floor(i / 2) + 1, gridColumn: (i % 2) + 1 };
    }
    if (layout.mode === 'single') return pane === main ? { gridRow: 1, gridColumn: 1 } : { display: 'none' };
    if (pane === main) return narrow ? { gridRow: 1, gridColumn: '1 / 4' } : { gridRow: '1 / 4', gridColumn: 1 };
    const k = others.indexOf(pane);
    return narrow ? { gridRow: 2, gridColumn: k + 1 } : { gridRow: k + 1, gridColumn: 2 };
  };

  // Pantalla completa del monitor (API del navegador). Se pide sobre todo el documento y no sobre el visor:
  // los desplegables y avisos se dibujan en portales fuera del visor y en pantalla completa no se verían.
  // El visor ya cubre la ventana entera (fixed inset-0), así que ocupa todo el monitor.
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  React.useEffect(() => {
    const sync = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', sync);
    if (autoFullscreen && !document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    }
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      // Al cerrar el visor se sale de pantalla completa (la vista de origen no la pidió).
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, [autoFullscreen]);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  };

  // ------------------------------------------------------------ carga de la lista
  React.useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    dental3dApi.listStudies(patientId, controller.signal)
      .then((list) => {
        setStudies(list);
        const shown = list.filter((s) => !studyIds.length || studyIds.includes(s.id));
        setBaseId((prev) => prev ?? (shown.find((s) => s.kind === 'cbct') ?? shown[0])?.id ?? null);
      })
      .catch((e) => { if (!controller.signal.aborted) setLoadError(getErrorMessage(e)); });
    return () => controller.abort();
  }, [patientId, studyIds, reloadKey]);

  // ------------------------------------------------------------ escena
  React.useEffect(() => {
    if (!sceneHost.current) return;
    const scene = new Dental3dScene(sceneHost.current);
    sceneRef.current = scene;
    return () => { scene.dispose(); sceneRef.current = null; };
  }, []);

  // ------------------------------------------------------------ volumen de referencia
  React.useEffect(() => {
    if (!reference?.meta.volume) { setVolume(null); setCrosshair(null); return; }
    const geometry = reference.meta.volume;
    const controller = new AbortController();
    setProgress(t('loadingVolume'));
    dental3dApi.getVolume(patientId, reference.id, controller.signal)
      .then((data) => {
        const v = new VolumeData(geometry, data);
        setVolume(v);
        setWin({ center: geometry.window.center, width: geometry.window.width });
        const [nx, ny, nz] = geometry.dims;
        setIndices({ axial: Math.floor(nz / 2), coronal: Math.floor(ny / 2), sagittal: Math.floor(nx / 2) });
        setCrosshair(v.toLps([nx / 2, ny / 2, nz / 2]));
      })
      .catch((e) => { if (!controller.signal.aborted) setLoadError(getErrorMessage(e)); })
      .finally(() => { if (!controller.signal.aborted) setProgress(null); });
    return () => controller.abort();
  }, [patientId, reference, t]);

  React.useEffect(() => {
    sceneRef.current?.setVolume(volume, volumeStyle, threshold);
    sceneRef.current?.frameAll();
    // estilo y umbral se actualizan aparte, sin rehacer la textura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volume]);

  React.useEffect(() => {
    sceneRef.current?.setVolumeStyle(volumeStyle, threshold, showVolume && !clinical);
  }, [volumeStyle, threshold, showVolume, clinical, volume]);

  // Los dientes, raíces y medidas salen del CBCT: con un STL de base no hay de dónde
  React.useEffect(() => {
    if (cbctsShown) return;
    setSegments([]);
    setDetails({ roots: [], measurements: [] });
  }, [cbctsShown]);

  // ------------------------------------------------------------ STL y su matriz vigente
  const stlKey = stls.map((s) => s.id).join(',');
  React.useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !studies) return;
    const controller = new AbortController();
    let cancelled = false;
    (async () => {
      const next: StlLayer[] = [];
      // Las alineaciones se piden juntas: ubicar un STL sobre otro necesita las de los dos
      const regsOf = new Map(reference || baseScan
        ? await Promise.all(stls.map(async (s) => [s.id, await dental3dApi.listRegistrations(patientId, s.id)] as const)) : []);
      if (cancelled) return;
      for (const [n, study] of stls.entries()) {
        setProgress(t('loadingStl', { name: study.label }));
        const buffer = await dental3dApi.getStl(patientId, study.id, controller.signal);
        if (cancelled) return;
        const positions = scene.addStl(study.id, buffer);
        let matrix = identity();
        let status: StlLayer['status'] = reference ? 'unaligned' : 'identity';
        let residualMm: number | null = null;
        let registration: Dental3dRegistration | null = null;
        if (reference) {
          const regs = regsOf.get(study.id) ?? [];
          const current = regs.find((r) => r.referenceStudyId === reference.id && r.status !== 'rejected');
          if (current) {
            matrix = current.matrix;
            status = current.status === 'proposed' ? 'proposed' : 'saved';
            residualMm = current.residualMm;
            registration = current;
          } else if (reference.meta.volume) {
            // Sin alinear: orientado (frente y arriba como el CBCT, si se pudo estimar) y en el centro del volumen.
            const g = reference.meta.volume;
            const c = applyPoint(g.ijkToLps, [g.dims[0] / 2, g.dims[1] / 2, g.dims[2] / 2]);
            const orientation = study.meta.stl?.orientation?.matrix;
            if (orientation) {
              matrix = multiply(translation(c), orientation);
            } else {
              const m = scene.meshCenter(study.id) ?? [0, 0, 0];
              matrix = translation([c[0] - m[0], c[1] - m[1], c[2] - m[2]]);
            }
          }
        }
        // Un STL de base se ubica con su propia orientación; los demás, cuando ya están todos en la escena
        next.push({ id: study.id, study, color: STL_COLORS[n % STL_COLORS.length], opacity: 1, visible: true,
          matrix, status, residualMm, positions, registration, colorByTooth: true,
          labels: registration || baseScan ? await dental3dApi.getStlLabels(patientId, study.id, controller.signal) : null });
      }
      if (baseScan) {
        const center = (id: string): Vec3 => scene.meshCenter(id) ?? [0, 0, 0];
        for (const layer of next) {
          const placed = placeOnScan({ study: layer.study, regs: regsOf.get(layer.id) ?? [], center: center(layer.id),
            base: baseScan, baseRegs: regsOf.get(baseScan.id) ?? [], baseCenter: center(baseScan.id) });
          Object.assign(layer, placed, { residualMm: placed.registration?.residualMm ?? null });
        }
      }
      if (!cancelled) {
        setLayers(next);
        setProgress(null);
        setFrameKey((k) => k + 1);
      }
    })().catch((e) => {
      if (!controller.signal.aborted) { setLoadError(getErrorMessage(e)); setProgress(null); }
    });
    return () => {
      cancelled = true;
      controller.abort();
      for (const s of stls) scene.removeMesh(s.id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId, stlKey, reference?.id, baseScan?.id, studies === null]);

  // Vista previa de la alineación por puntos
  // Qué falta en el par en curso: si el último está completo (o no hay), el próximo empieza por el modelo.
  const lastPair = pairs.at(-1);
  const nextPick: 'moving' | 'fixed' = lastPair && lastPair.moving && !lastPair.fixed ? 'fixed' : 'moving';
  const complete = pairs.filter((p): p is Required<PairDraft> => !!p.moving && !!p.fixed);
  const fit = React.useMemo(() => {
    if (complete.length < 3) return null;
    try { return fitRigid(complete.map((p) => p.moving), complete.map((p) => p.fixed)); } catch { return null; }
  }, [complete]);

  const effective = React.useMemo(() => layers.map((l) => (
    l.id === alignId && fit ? { ...l, matrix: fit.matrix, status: 'preview' as const, residualMm: fit.rms } : l
  )), [layers, alignId, fit]);

  const scans = React.useMemo(() => effective.map((l) => ({ id: l.id, positions: l.positions, labels: l.labels, matrix: l.matrix })), [effective]);

  // Contornos en los cortes: vértices de cada STL visible en índices de vóxel
  const sliceMeshes: SliceMesh[] = React.useMemo(() => {
    if (!volume) return [];
    const out: SliceMesh[] = [];
    if (clinical) {
      // En los módulos clínicos los cortes marcan la encía del escaneo y el diente elegido, sin el resto
      if (!showCuts) return out;
      for (const l of effective) out.push({ id: l.id, color: GINGIVA_COLOR, ijk: meshToIjk(l.positions, l.matrix, volume) });
      for (const s of segments) if (tooth && s.fdi === tooth && s.group === 'tooth' && s.positions) out.push({ id: s.id, color: SELECTED_COLOR, ijk: meshToIjk(s.positions, identity(), volume) });
      return out;
    }
    for (const l of effective) {
      if (l.visible) out.push({ id: l.id, color: l.color, ijk: meshToIjk(l.positions, l.matrix, volume) });
    }
    for (const s of segments) {
      if (s.visible && s.positions) out.push({ id: s.id, color: s.color, ijk: meshToIjk(s.positions, identity(), volume) });
    }
    return out;
  }, [effective, segments, volume, clinical, showCuts, tooth]);

  // Marcas: puntos de la alineación (en LPS)
  const alignLayer = effective.find((l) => l.id === alignId);
  const markers = React.useMemo(() => {
    const out: { position: Vec3; color: string }[] = [];
    pairs.forEach((p) => {
      if (p.fixed) out.push({ position: p.fixed, color: '#facc15' });
      if (p.moving && alignLayer) out.push({ position: applyPoint(alignLayer.matrix, p.moving), color: '#f472b6' });
    });
    return out;
  }, [pairs, alignLayer]);

  // Color por diente del STL numerado (misma paleta que la segmentación del CBCT).
  React.useEffect(() => {
    if (clinical) return; // ahí pinta useClinicalScene
    for (const l of layers) {
      sceneRef.current?.setTriangleLabels(l.id, l.colorByTooth ? l.labels : null, (f) => (f ? toothColor(f) : GINGIVA_COLOR));
    }
  }, [layers, clinical]);

  // Mallas de la segmentación del CBCT: ya están en LPS (matriz identidad).
  const segmentIdsRef = React.useRef(new Set<string>());
  React.useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const wanted = new Set<string>();
    for (const s of segments) {
      if (!s.buffer) continue;
      const key = `seg:${s.id}`;
      wanted.add(key);
      if (!segmentIdsRef.current.has(key)) {
        scene.addStl(key, s.buffer);
        segmentIdsRef.current.add(key);
      }
    }
    for (const key of [...segmentIdsRef.current]) {
      if (!wanted.has(key)) { scene.removeMesh(key); segmentIdsRef.current.delete(key); }
    }
  }, [segments]);

  const clinicalScene = useClinicalScene(sceneRef, view, scans, segments, details.roots);
  const { frames, scanVisible, segmentVisible } = clinicalScene;

  // Qué se ve: lo decide la lista de capas en «Modelos» y el módulo en los clínicos
  React.useEffect(() => {
    for (const l of effective) sceneRef.current?.updateMesh(clinical ? { ...l, visible: scanVisible(l), opacity: 1 } : l);
  }, [effective, clinical, scanVisible]);
  // Encuadrar recién cuando las mallas ya tienen su matriz y el 3D su tamaño final (cambia si la base no tiene cortes)
  React.useEffect(() => {
    if (!frameKey || clinical) return;
    let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => sceneRef.current?.frameAll()); });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frameKey]);
  React.useEffect(() => {
    for (const s of segments) {
      if (!s.buffer) continue;
      const bone = s.group === 'structure' && s.structure !== 'canal';
      sceneRef.current?.updateMesh({ id: `seg:${s.id}`, color: s.color, opacity: clinical && bone ? 0.18 : 1, visible: clinical ? segmentVisible(s) : s.visible, matrix: identity() });
    }
  }, [segments, clinical, segmentVisible]);

  // Al entrar a un módulo clínico se encuadra la boca, y otra vez cuando terminan de cargar los dientes del CBCT
  const inClinical = clinical !== null && clinical !== 'aesthetic';
  const { preparing } = clinicalScene;
  const framed = React.useRef<'no' | 'partial' | 'full'>('no');
  const preset = React.useRef<ViewPreset>('front');
  React.useEffect(() => {
    if (!inClinical) { framed.current = 'no'; preset.current = 'front'; return; }
    const next = preparing ? 'partial' : 'full';
    if (framed.current === 'full' || framed.current === next || !frames.size || !sceneRef.current) return;
    framed.current = next;
    lookFrom(sceneRef.current, frames, preset.current);
  }, [inClinical, frames, preparing]);

  // ------------------------------------------------------------ hallazgos sobre la imagen
  /** De las coordenadas del estudio en el que se marcó a las de la escena; `null` si con esta base no se puede ubicar */
  const toScene = React.useCallback((studyId: string, p: Vec3): Vec3 | null => {
    if (studyId === reference?.id) return p;
    const layer = effective.find((l) => l.id === studyId);
    return layer && (layer.id === baseScan?.id || layer.status !== 'unaligned') ? applyPoint(layer.matrix, p) : null;
  }, [reference?.id, baseScan?.id, effective]);
  const { draft } = image;
  const spheres = React.useMemo(() => {
    const out: FindingSphere[] = [];
    if (clinical !== 'aesthetic' && image.show) {
      for (const f of imageFindings) {
        if (f.status === 'rejected' || image.hidden.has(f.kind) || f.id === draft?.editing?.id) continue;
        if (clinical && ((view.arch !== 'both' && (f.fdi < 30) !== (view.arch === 'upper')) || (view.isolate && tooth && f.fdi !== tooth))) continue;
        const position = toScene(f.studyId, f.location.center);
        if (position) out.push({ id: f.id, position, radius: f.location.radiusMm, color: FINDING_HEX[f.kind], opacity: findingOpacity(f), pending: f.status === 'pending', active: f.id === image.activeId });
      }
    }
    const at = draft?.studyId && draft.center ? toScene(draft.studyId, draft.center) : null;
    if (draft && at) out.push({ id: 'draft', position: at, radius: draft.radiusMm, color: draft.kind ? FINDING_HEX[draft.kind] : '#FACC15', opacity: 0.6, pending: true, active: true });
    return out;
  }, [clinical, image.show, image.hidden, image.activeId, imageFindings, draft, toScene, view.arch, view.isolate, tooth]);
  React.useEffect(() => { sceneRef.current?.setFindings(spheres); }, [spheres]);

  React.useEffect(() => { sceneRef.current?.setMarkers(markers); }, [markers]);
  React.useEffect(() => { sceneRef.current?.setCrosshair(clinical && !showCuts ? null : crosshair); }, [crosshair, clinical, showCuts]);

  const moveCrosshair = (lps: Vec3) => {
    setCrosshair(lps);
    if (!volume) return;
    const ijk = volume.toIjk(lps).map(Math.round);
    setIndices({ sagittal: ijk[0], coronal: ijk[1], axial: ijk[2] });
  };

  const centerTooth = (fdi: number) => {
    const frame = frames.get(fdi);
    if (frame && sceneRef.current) lookAtTooth(sceneRef.current, frame);
  };
  /** Elegir un diente desde el gráfico, la barra, la lista o el buscador lleva también el 3D y los cortes a él. */
  const goToTooth = (fdi: number) => {
    selectTooth(fdi);
    const frame = frames.get(fdi);
    if (!frame) return;
    if (view.arch !== 'both') view.setArch('both');
    moveCrosshair(frame.crest ?? frame.center);
    if (clinical) centerTooth(fdi);
  };
  const stepTooth = (delta: 1 | -1) => {
    const order = [...PERIO_UPPER, ...PERIO_LOWER];
    const i = tooth ? order.indexOf(tooth) : -1;
    goToTooth(order[(i + (i < 0 && delta < 0 ? 0 : delta) + order.length) % order.length]);
  };

  /** Pone la marca y propone el diente: el que se tocó o, fuera de una malla, el más cercano. */
  const placeDraft = (studyId: string, center: Vec3, at: Vec3, fdi: number | null) => {
    moveCrosshair(at);
    image.setDraft((d) => d && { ...d, studyId, center, fdi: fdi ?? nearestTooth(frames, at) ?? d.fdi });
  };
  /** Lleva las vistas a un hallazgo; si se marcó sobre otro estudio, primero lo pone de base. */
  const [goal, setGoal] = React.useState<string | null>(null);
  const goToFinding = (f: Dental3dFinding) => {
    image.setShow(true);
    image.setActiveId(f.id);
    selectTooth(f.fdi);
    if (toScene(f.studyId, f.location.center)) setGoal(f.id);
    else if (selected.some((s) => s.id === f.studyId)) { cancelAlign(); setBaseId(f.studyId); setGoal(f.id); }
  };
  React.useEffect(() => {
    const f = goal ? image.items.find((x) => x.id === goal) : null;
    const at = f && toScene(f.studyId, f.location.center);
    if (!f || !at || progress || (reference && volume?.geometry !== reference.meta.volume)) return;
    setGoal(null);
    if (view.arch !== 'both') view.setArch('both');
    moveCrosshair(at);
    const frame = frames.get(f.fdi);
    // Con la numeración corrida, el marco de ese número puede ser de un diente lejano: ahí manda la marca
    if (frame && distance(frame.center, at) < 30) lookAtTooth(sceneRef.current as Dental3dScene, { ...frame, center: at });
    else sceneRef.current?.focusOn(at, [0, -1, 0.15], 78);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal, image.items, toScene, progress, volume, reference]);

  const onSlicePick = (lps: Vec3) => {
    const toothAt = () => segments.find((s) => s.group === 'tooth' && s.fdi && s.positions && insideMesh(s.positions, lps))?.fdi ?? null;
    if (draft && reference) { placeDraft(reference.id, lps, lps, toothAt()); return; }
    moveCrosshair(lps);
    if (!alignId) {
      const marked = spheres.filter((f) => distance(f.position, lps) <= f.radius).sort((a, b) => a.radius - b.radius)[0];
      const finding = marked && image.items.find((f) => f.id === marked.id);
      if (finding) image.setActiveId(finding.id);
      const fdi = finding?.fdi ?? toothAt();
      if (fdi) selectTooth(fdi);
      return;
    }
    setPairs((prev) => setPoint(prev, 'fixed', lps));
  };

  // Girar o desplazar la cámara también dispara «click»: solo cuenta si el puntero casi no se movió.
  const pointerDown = React.useRef<{ x: number; y: number } | null>(null);
  const onScenePick = (e: React.MouseEvent) => {
    const start = pointerDown.current;
    pointerDown.current = null;
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4) return;
    if (!alignId) {
      const marked = draft ? null : sceneRef.current?.pickFinding(e.clientX, e.clientY);
      const finding = marked && image.items.find((f) => f.id === marked);
      if (finding) {
        image.setActiveId(finding.id);
        selectTooth(finding.fdi);
        moveCrosshair(toScene(finding.studyId, finding.location.center) ?? finding.location.center);
        return;
      }
      const hit = sceneRef.current?.pick(e.clientX, e.clientY);
      if (!hit) return;
      const map = clinicalScene.maps.get(hit.id);
      const fdi = hit.fdi ?? segments.find((s) => `seg:${s.id}` === hit.id)?.fdi
        ?? (effective.find((l) => l.id === hit.id)?.labels?.[hit.triangle] || (map && map.weight[hit.triangle] > 0 ? map.siteFdi[hit.triangle] : 0));
      if (draft) {
        // Sobre un escaneo se guarda en sus propias coordenadas; sobre un diente del CBCT, en las de la tomografía
        const scan = effective.find((l) => l.id === hit.id);
        if (scan) placeDraft(scan.id, hit.local, hit.world, fdi || null);
        else if (hit.id.startsWith('seg:') && reference) placeDraft(reference.id, hit.world, hit.world, fdi || null);
        return;
      }
      if (!fdi) return;
      selectTooth(fdi);
      moveCrosshair(hit.fdi ? frames.get(fdi)?.center ?? hit.world : hit.world);
      return;
    }
    // Contra un CBCT el punto fijo se toca en un corte; contra un STL, en la propia base
    const onBase = nextPick === 'fixed' && baseScan;
    if (nextPick === 'fixed' && !onBase) return;
    const hit = sceneRef.current?.pick(e.clientX, e.clientY, onBase ? baseScan.id : alignId);
    if (!hit) return;
    setPairs((prev) => (onBase ? setPoint(prev, 'fixed', hit.world) : setPoint(prev, 'moving', hit.local)));
  };

  const updateLayer = (id: string, patch: Partial<StlLayer>) =>
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const saveAlignment = useAsyncAction(
    async () => {
      if (!alignId || !base) return null;
      // La alineación se guarda en las coordenadas propias de la base, no en cómo se la está mirando
      const toBase = baseScan ? invertAffine(scanOrientation(baseScan)) : identity();
      return dental3dApi.saveRegistration(patientId, alignId, base.id, {
        method: 'manual', landmarks: complete.map((p) => ({ moving: p.moving, fixed: applyPoint(toBase, p.fixed) })),
      });
    },
    {
      onSuccess: (reg) => {
        if (!reg) return;
        updateLayer(reg.studyId, { matrix: baseScan ? multiply(scanOrientation(baseScan), reg.matrix) : reg.matrix, status: 'saved', residualMm: reg.residualMm, registration: reg });
        if (reference) void labelStl(reg.studyId);
        setAlignId(null);
        setPairs([]);
        toast({ title: t('alignment.saved', { residual: (reg.residualMm ?? 0).toFixed(2) }) });
      },
      errorTitle: t('alignment.saveError'),
    },
  );

  const refreshLabels = React.useCallback(async (studyId: string) => {
    const labels = await dental3dApi.getStlLabels(patientId, studyId).catch(() => null);
    setLayers((prev) => prev.map((l) => (l.id === studyId ? { ...l, labels, labeling: false } : l)));
  }, [patientId]);

  /** Numera el STL por transferencia desde el CBCT (después de una alineación manual). */
  const labelStl = React.useCallback(async (studyId: string) => {
    if (!reference) return;
    setLayers((prev) => prev.map((l) => (l.id === studyId ? { ...l, labeling: true } : l)));
    try {
      const job = await dental3dApi.createJob(patientId, studyId, 'label_stl', { referenceStudyId: reference.id });
      for (let i = 0; i < 120; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const current = await dental3dApi.getJob(patientId, job.id);
        if (current.status === 'done') break;
        if (current.status === 'failed') throw new Error(current.error ?? t('labels.failed'));
      }
      await refreshLabels(studyId);
    } catch (e) {
      setLayers((prev) => prev.map((l) => (l.id === studyId ? { ...l, labeling: false, alignMessage: getErrorMessage(e) } : l)));
    }
  }, [patientId, reference, refreshLabels, t]);

  const applyRegistration = React.useCallback((reg: Dental3dRegistration) => {
    setLayers((prev) => prev.map((l) => (l.id !== reg.studyId ? l : reg.status === 'rejected'
      ? { ...l, status: 'unaligned', registration: reg }
      : { ...l, matrix: reg.matrix, residualMm: reg.residualMm, registration: reg,
          status: reg.status === 'proposed' ? 'proposed' : 'saved' })));
    if (reg.method === 'auto' && reg.status === 'proposed') void refreshLabels(reg.studyId);
  }, [refreshLabels]);

  const alignLayers = useAsyncAction(
    async () => {
      if (!reference) return { ok: 0, failed: 0 };
      const targets = layers.map((l) => l.id);
      setLayers((prev) => prev.map((l) => ({ ...l, alignMessage: null })));
      const jobs = await Promise.all(targets.map((id) =>
        dental3dApi.createJob(patientId, id, 'register_auto', { referenceStudyId: reference.id, mode: 'global' })));
      const pending = new Map(jobs.map((j) => [j.id, j]));
      let ok = 0;
      let failed = 0;
      const started = Date.now();
      while (pending.size && Date.now() - started < 10 * 60_000) {
        await new Promise((r) => setTimeout(r, 2500));
        for (const job of [...pending.values()]) {
          const current = await dental3dApi.getJob(patientId, job.id);
          if (current.status === 'queued' || current.status === 'running') continue;
          pending.delete(job.id);
          if (current.status === 'done') {
            const regs = await dental3dApi.listRegistrations(patientId, job.studyId);
            const latest = regs.find((r) => r.referenceStudyId === reference.id);
            if (latest) applyRegistration(latest);
            ok += 1;
          } else {
            failed += 1;
            setLayers((prev) => prev.map((l) => (l.id === job.studyId ? { ...l, alignMessage: current.error ?? t('alignLayers.failed') } : l)));
          }
        }
      }
      return { ok, failed };
    },
    {
      onSuccess: (r) => {
        toast({
          title: r.failed ? t('alignLayers.partial', { ok: r.ok, failed: r.failed }) : t('alignLayers.done', { ok: r.ok }),
          variant: r.failed && !r.ok ? 'destructive' : undefined,
        });
        sceneRef.current?.frameAll();
      },
      errorTitle: t('alignLayers.failed'),
    },
  );

  const startAlign = (id: string) => { image.setDraft(null); setAlignId(id); setPairs([]); };
  const cancelAlign = () => { setAlignId(null); setPairs([]); };

  // Atajos: no actúan mientras se escribe ni con una hoja o un diálogo abiertos encima (el foco queda dentro de ellos)
  const onKey = React.useRef<(e: KeyboardEvent) => void>(() => undefined);
  React.useEffect(() => {
    onKey.current = (e) => {
      const target = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || session || alignId) return;
      if (target !== document.body && !rootRef.current?.parentElement?.contains(target)) return;
      if (target.closest('input, textarea, select, [contenteditable], [role="slider"], [role="combobox"]')) return;
      if (draft) { if (e.key === 'Escape' && !image.save.isPending) image.setDraft(null); return; }
      const modules = visibleModules(view);
      if (/^[1-4]$/.test(e.key) && modules[Number(e.key) - 1]) view.setModule(modules[Number(e.key) - 1]);
      // En estética no hay dientes a la vista: ahí solo se suelta la marca o la zona elegida
      else if (clinical === 'aesthetic') {
        if (e.key !== 'Escape' || !(view.face.markId || view.face.zone)) return;
        view.setFace((f) => ({ ...f, markId: null, zone: null }));
      }
      else if (e.key === 'ArrowRight') stepTooth(1);
      else if (e.key === 'ArrowLeft') stepTooth(-1);
      else if (e.key === 'Escape' && tooth) selectTooth(null);
      else if (e.key.toLowerCase() === 'f') { if (tooth) centerTooth(tooth); else frameScene(); }
      else if (e.key === '/') searchRef.current?.focus();
      else return;
      e.preventDefault();
    };
  });
  React.useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const frameScene = () => {
    if (!sceneRef.current) return;
    if (clinical) { view.setArch('both'); lookFrom(sceneRef.current, frames, 'front'); } else sceneRef.current.frameAll();
  };
  const applyPreset = (next: ViewPreset) => {
    preset.current = next;
    view.setArch(next === 'upper' || next === 'lower' ? next : 'both');
    if (sceneRef.current) lookFrom(sceneRef.current, frames, next);
  };
  const imageDate = reference?.meta.dicom?.studyDate;
  const imageDay = imageDate && /^\d{8}$/.test(imageDate) ? `${imageDate.slice(0, 4)}-${imageDate.slice(4, 6)}-${imageDate.slice(6)}` : null;
  const canMark = !!volume || (layers.length > 0 && !!base);
  const measuredRef = reference?.id;
  const { awaitSuggestions } = image;
  const onMeasured = React.useCallback(() => { if (measuredRef) void awaitSuggestions(measuredRef); }, [measuredRef, awaitSuggestions]);
  const authors = React.useMemo(() => {
    const names = new Map<string, string>();
    for (const s of [...view.record.odontograms, ...view.record.perio, ...view.record.aesthetic]) if (s.doctorId && s.doctorName) names.set(String(s.doctorId), s.doctorName);
    if (user) names.set(user.id, user.name);
    return names;
  }, [view.record, user]);
  const tImage = useTranslations('Dental3d.image');
  const findingActions: FindingActions = {
    goTo: goToFinding,
    placed: (f) => !!toScene(f.studyId, f.location.center),
    toOdontogram: view.modules.odontogram.canRegister ? (f) => {
      const mark = toMarcacion(f, toScene(f.studyId, f.location.center), frames.get(f.fdi));
      const line = tImage('odontogramNote', { fdi: f.fdi, kind: tImage(`kind.${f.kind}`) });
      setSession({ module: 'odontogram', sessionId: null, prefill: { marks: mark ? [mark] : [], notes: f.note ? `${line} ${f.note}` : mark ? '' : line } });
    } : undefined,
    authorOf: (id) => (id ? authors.get(id) ?? null : null),
  };
  const findingsPanel = <ImageFindingsPanel view={view} actions={findingActions} canMark={canMark && !alignId} suggestFrom={reference && details.measurements.length ? reference.id : null} />;
  const showStrip = clinical ? clinical !== 'aesthetic' : frames.size > 0;

  // ------------------------------------------------------------ render
  // Si fallan los estudios 3D el visor sigue en pie: los registros clínicos vienen de otro lado y no dependen de ellos
  return (
    <div ref={rootRef} className="flex h-full min-h-0 flex-col bg-background" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-viewer')}>
      <header className="flex flex-wrap items-center gap-2 border-b bg-card px-3 py-2">
        {onBack && (
          <Button variant="ghost" size="icon" onClick={onBack} aria-label={t('back')} title={t('back')}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
        )}
        <div className="min-w-0 leading-tight">
          <h1 className="truncate text-sm font-semibold">{patientName || t('title')}</h1>
          {patientName && <p className="truncate text-xs text-muted-foreground">{t('title')}</p>}
        </div>
        <ModuleSwitch view={view} />
        {showStrip && <ToothSearch ref={searchRef} onSelect={goToTooth} />}
        {progress && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />{progress}
          </span>
        )}
        {loadError && (
          <span className="flex min-w-0 items-center gap-2 text-xs text-destructive" role="alert">
            <span className="line-clamp-2">{studies ? loadError : t('studiesError', { error: loadError })}</span>
            <Button variant="outline" size="sm" className="h-7 shrink-0 px-2 text-xs text-foreground" onClick={() => setReloadKey((k) => k + 1)}>{t('retry')}</Button>
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {selected.length > 1 && clinical !== 'aesthetic' && (
            <Select value={baseId ?? undefined} onValueChange={(v) => { setBaseId(v); cancelAlign(); }}>
              <SelectTrigger className="h-8 w-56" aria-label={t('reference')} title={t('reference')}
                data-help-id={composeHelpId(helpScope, 'field', 'dental3d-reference')}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {([['cbct', cbcts], ['stl', stls]] as const).map(([kind, list]) => list.length > 0 && (
                  <SelectGroup key={kind}>
                    <SelectLabel className="text-xs">{t(`baseKind.${kind}`)}</SelectLabel>
                    {list.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                  </SelectGroup>
                ))}
              </SelectContent>
            </Select>
          )}
          {!clinical && reference && layers.length > 0 && (
            <Button size="sm" loading={alignLayers.isPending} disabled={!!alignId} onClick={() => alignLayers.run()}
              title={t('alignLayers.hint')} data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-align-layers')}>
              <Wand2 className="mr-1.5 h-4 w-4" />{alignLayers.isPending ? t('alignLayers.running') : t('alignLayers.start')}
            </Button>
          )}
          {!clinical && !only3d && <div className="flex rounded-md border" role="group" aria-label={t('views.layout')}>
            {([['grid', LayoutGrid], ['focus', PanelsLeftBottom], ['single', Square]] as const).map(([mode, Icon]) => (
              <Button key={mode} variant={layout.mode === mode ? 'secondary' : 'ghost'} size="icon" className="h-8 w-8 rounded-none first:rounded-l-md last:rounded-r-md"
                aria-pressed={layout.mode === mode} title={t(`views.${mode}`)} aria-label={t(`views.${mode}`)}
                onClick={() => setLayout((l) => ({ ...l, mode }))}>
                <Icon className="h-4 w-4" />
              </Button>
            ))}
          </div>}
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setPanelOpen((o) => !o)}
            title={panelOpen ? t('views.hidePanel') : t('views.showPanel')} aria-label={panelOpen ? t('views.hidePanel') : t('views.showPanel')}>
            {panelOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeftOpen className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={toggleFullscreen}
            title={isFullscreen ? t('views.exitFullscreen') : t('views.fullscreen')}
            aria-label={isFullscreen ? t('views.exitFullscreen') : t('views.fullscreen')} aria-pressed={isFullscreen}
            data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-fullscreen')}>
            {isFullscreen ? <Shrink className="h-4 w-4" /> : <Expand className="h-4 w-4" />}
          </Button>
          <Button variant="outline" size="sm" onClick={frameScene} disabled={clinical === 'aesthetic'} title={`${t('frame')} (F)`}
            data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-frame')}>
            <Focus className="mr-1.5 h-4 w-4" />{t('frame')}
          </Button>
        </div>
      </header>
      {clinical && <ViewBar view={view} hasCuts={cbctsShown} />}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* En pantallas angostas la ficha del diente ocupa el lugar del panel: la imagen tiene que seguir a la vista */}
        <aside className={panelOpen ? cn('w-full shrink-0 border-b lg:w-80 lg:border-b-0 lg:border-r', inClinical && (tooth || draft) && 'max-lg:hidden') : 'hidden'}>
          {/* Sin ScrollArea: su contenido usa display:table y no deja ajustar el ancho del panel. */}
          <div className="h-64 overflow-y-auto overflow-x-hidden lg:h-full">
            {clinical === 'odontogram' && (
              <div className="space-y-4 p-3"><OdontogramPanel view={view} imageFindings={findingsPanel} onSelect={goToTooth} onOpen={(sessionId) => setSession({ module: 'odontogram', sessionId })} /></div>
            )}
            {clinical === 'perio' && (
              <div className="space-y-4 p-3"><PerioPanel view={view} imageFindings={findingsPanel} onSelect={goToTooth} onOpen={(sessionId) => setSession({ module: 'perio', sessionId })} /></div>
            )}
            {clinical === 'aesthetic' && (
              <div className="space-y-4 p-3"><AestheticPanel view={view} onOpen={(sessionId) => setSession({ module: 'aesthetic', sessionId })} /></div>
            )}
            {/* Oculto y no desmontado: la segmentación que carga este panel también alimenta los módulos clínicos */}
            <div className={clinical ? 'hidden' : 'space-y-4 p-3'}>
              {studies && selected.length > 0 && !clinical && <>{findingsPanel}<Separator /></>}

              {/* Capas */}
              <section className="space-y-2" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-layers')}>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('layers.title')}</h2>
                {reference && (
                  <div className="space-y-2 rounded-md border p-2">
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowVolume((v) => !v)}
                        aria-label={showVolume ? t('layers.hide') : t('layers.show')}>
                        {showVolume ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </Button>
                      <span className="min-w-0 flex-1 truncate text-sm" title={reference.label}>{t('layers.cbct')}: {reference.label}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Select value={volumeStyle} onValueChange={(v) => setVolumeStyle(v as VolumeStyle)}>
                        <SelectTrigger className="h-8 w-28" aria-label={t('layers.render')}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mip">{t('layers.mip')}</SelectItem>
                          <SelectItem value="iso">{t('layers.iso')}</SelectItem>
                        </SelectContent>
                      </Select>
                      {volumeStyle === 'iso' && (
                        <Slider className="flex-1" min={0.05} max={0.95} step={0.01} value={[threshold]}
                          onValueChange={([v]) => setThreshold(v)} aria-label={t('layers.threshold')} />
                      )}
                    </div>
                    {volume && (
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">{t('layers.window', { center: Math.round(win.center), width: Math.round(win.width) })}</Label>
                        <Slider min={volume.geometry.valueRange[0]} max={volume.geometry.valueRange[1]} step={1}
                          value={[win.center]} onValueChange={([c]) => setWin((w) => ({ ...w, center: c }))} aria-label={t('layers.level')} />
                        <Slider min={1} max={Math.max(2, volume.geometry.valueRange[1] - volume.geometry.valueRange[0])} step={1}
                          value={[win.width]} onValueChange={([w]) => setWin((p) => ({ ...p, width: w }))} aria-label={t('layers.width')} />
                        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs"
                          onClick={() => setWin({ center: volume.geometry.window.center, width: volume.geometry.window.width })}>
                          <RotateCcw className="mr-1 h-3 w-3" />{t('layers.resetWindow')}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
                {effective.map((l) => (
                  <div key={l.id} className="space-y-1.5 rounded-md border p-2">
                    <div className="flex items-center gap-2">
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => updateLayer(l.id, { visible: !l.visible })}
                        aria-label={l.visible ? t('layers.hide') : t('layers.show')}>
                        {l.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </Button>
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: l.color }} />
                      <span className="min-w-0 flex-1 truncate text-sm" title={l.study.label}>{l.study.label}</span>
                      <Badge variant={l.status === 'saved' ? 'secondary' : 'outline'} className="text-[10px]">
                        {l.id === baseScan?.id ? t('layers.base') : t(`layers.status.${l.status}`)}
                      </Badge>
                    </div>
                    <Slider min={0} max={1} step={0.05} value={[l.opacity]} onValueChange={([o]) => updateLayer(l.id, { opacity: o })}
                      aria-label={t('layers.opacity')} />
                    {l.alignMessage && <p className="text-xs text-destructive">{l.alignMessage}</p>}
                    {l.labeling && (
                      <p className="flex items-center gap-1.5 text-xs text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" />{t('labels.running')}</p>
                    )}
                    {l.labels && (
                      <div className="space-y-1">
                        <label className="flex cursor-pointer items-center gap-2 text-xs">
                          <input type="checkbox" className="h-3.5 w-3.5" checked={l.colorByTooth}
                            onChange={(e) => updateLayer(l.id, { colorByTooth: e.target.checked })} />
                          {t('labels.colorByTooth')}
                        </label>
                        <p className="text-[11px] text-muted-foreground">
                          {t('labels.summary', { teeth: [...new Set(l.labels)].filter(Boolean).sort((a, b) => a - b).join(', ') })}
                        </p>
                      </div>
                    )}
                    {reference && !l.labels && !l.labeling && l.registration && l.registration.status !== 'rejected' && (
                      <Button variant="ghost" size="sm" className="h-7 w-full text-xs" onClick={() => void labelStl(l.id)}>
                        {t('labels.run')}
                      </Button>
                    )}
                    {l.residualMm !== null && (
                      <p className="text-xs text-muted-foreground">{t('layers.residual', { value: l.residualMm.toFixed(2) })}</p>
                    )}
                    {reference && alignId !== l.id && (
                      <AutoRegistration patientId={patientId} studyId={l.id} referenceId={reference.id}
                        disabledReason={l.registration || (l.study.meta.stl?.labeledFdi?.length ?? 0) >= 3 ? null : t('auto.needsStart')}
                        registration={l.registration} onRegistration={applyRegistration}
                        helpId={composeHelpId(helpScope, 'btn', 'dental3d-auto-register')} />
                    )}
                    {base && l.id !== base.id && alignId !== l.id && (
                      <Button variant="outline" size="sm" className="h-7 w-full text-xs" disabled={!!alignId}
                        onClick={() => startAlign(l.id)} data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-align')}>
                        <Crosshair className="mr-1.5 h-3.5 w-3.5" />{t('alignment.start')}
                      </Button>
                    )}
                  </div>
                ))}
                {!reference && !stls.length && studies && (
                  <p className="text-sm text-muted-foreground">{t('empty')}</p>
                )}
              </section>

              {/* Alineación por puntos */}
              {alignId && base && (
                <section className="space-y-2 rounded-md border border-primary/40 p-2" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-alignment')}>
                  <h2 className="text-sm font-semibold">{t('alignment.title')}</h2>
                  <p className="text-xs text-muted-foreground">{t(baseScan ? 'alignment.helpScan' : 'alignment.help')}</p>
                  <p className="text-xs font-medium">
                    {nextPick === 'moving' ? t('alignment.nextStl', { n: pairs.length + (pairs.at(-1)?.fixed && !pairs.at(-1)?.moving ? 0 : 1) })
                      : t(baseScan ? 'alignment.nextBase' : 'alignment.nextCbct', { n: pairs.length })}
                  </p>
                  <ol className="space-y-1 text-xs">
                    {pairs.map((p, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="w-5 text-muted-foreground">{i + 1}.</span>
                        <span className={p.moving ? 'text-pink-500' : 'text-muted-foreground'}>{p.moving ? t('alignment.stlOk') : t('alignment.stlPending')}</span>
                        <span className={p.fixed ? 'text-yellow-500' : 'text-muted-foreground'}>{p.fixed ? t(baseScan ? 'alignment.baseOk' : 'alignment.cbctOk') : t(baseScan ? 'alignment.basePending' : 'alignment.cbctPending')}</span>
                        {fit && p.moving && p.fixed && (
                          <span className="ml-auto tabular-nums">{fit.residuals[complete.indexOf(p as Required<PairDraft>)]?.toFixed(2)} mm</span>
                        )}
                        <Button variant="ghost" size="icon" className="h-6 w-6" aria-label={t('alignment.removePair')}
                          onClick={() => setPairs((prev) => prev.filter((_, j) => j !== i))}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </li>
                    ))}
                  </ol>
                  {fit && <p className="text-xs">{t('alignment.rms', { value: fit.rms.toFixed(2) })}</p>}
                  {complete.length >= 3 && !fit && <p className="text-xs text-destructive">{t('alignment.degenerate')}</p>}
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1" onClick={cancelAlign} disabled={saveAlignment.isPending}>
                      {t('alignment.cancel')}
                    </Button>
                    <Button size="sm" className="flex-1" disabled={!fit} loading={saveAlignment.isPending}
                      onClick={() => saveAlignment.run()} data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-align-save')}>
                      <Save className="mr-1.5 h-3.5 w-3.5" />{t('alignment.save')}
                    </Button>
                  </div>
                </section>
              )}

              {reference && (
                <>
                  <Separator />
                  <SegmentationPanel patientId={patientId} study={reference} onLayersChange={setSegments} onDetailsChange={setDetails} onMeasured={onMeasured}
                    stlStudies={layers.filter((l) => l.status === 'saved').map((l) => l.study)} />
                </>
              )}
            </div>
          </div>
        </aside>

        <div ref={gridRef} className="grid min-h-0 flex-1 gap-px bg-border" style={gridStyle}>
          {ALL_PANES.map((pane) => (
            <div key={pane} className={cn('group relative min-h-0 min-w-0 overflow-hidden', pane !== 'chart' && 'bg-black')} style={paneStyle(pane)}
              onDoubleClick={() => { if (!clinical && !only3d && pane !== main) setLayout((l) => ({ mode: l.mode === 'single' ? 'single' : 'focus', main: pane })); }}>
              {pane === 'chart' ? (
                clinical === 'odontogram' ? <OdontogramPane view={view} onSelect={goToTooth} />
                  : clinical === 'perio' ? <PerioPane view={view} onSelect={goToTooth} />
                    : clinical === 'aesthetic' ? <AestheticPane view={view} patientSex={patientSex} /> : null
              ) : pane === '3d' ? (
                <div className="h-full w-full" onClick={onScenePick}
                  onPointerDown={(e) => { pointerDown.current = { x: e.clientX, y: e.clientY }; }}>
                  <div ref={sceneHost} className={alignId || draft ? 'h-full w-full cursor-crosshair' : 'h-full w-full'}
                    data-help-id={composeHelpId(helpScope, 'section', 'dental3d-scene')} />
                  {draft && !draft.center && <span className="pointer-events-none absolute bottom-9 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-black/75 px-2 py-1 text-[11px] text-white">{tImage('pick')}</span>}
                  {alignId && nextPick === 'fixed' && baseScan && (
                    <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-[11px] text-yellow-300">{t('alignment.pickBase')}</span>
                  )}
                  {alignId && nextPick === 'moving' && (
                    <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-2 py-1 text-[11px] text-pink-300">
                      {t('alignment.pickStl')}
                    </span>
                  )}
                  {inClinical && <SceneOverlay loading={preparing || !!progress} ready={frames.size > 0} failed={!!loadError} hasImages={selected.length > 0} imageDay={imageDay} onPreset={applyPreset} />}
                </div>
              ) : volume ? (
                <SliceView volume={volume} axis={pane} index={indices[pane]} windowCenter={win.center} windowWidth={win.width}
                  crosshair={crosshair} meshes={sliceMeshes} markers={markers} spheres={spheres} picking={!!alignId || !!draft}
                  onIndexChange={(i) => setIndices((prev) => ({ ...prev, [pane]: i }))} onPick={onSlicePick}
                  helpId={composeHelpId(helpScope, 'section', `dental3d-slice-${pane}`)} />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                  {reference ? t('loadingVolume') : t('noCbct')}
                </div>
              )}
              {!clinical && !only3d && <div className="absolute right-1.5 top-1.5 flex gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                {pane !== main || layout.mode === 'grid' ? (
                  <Button variant="secondary" size="icon" className="h-7 w-7" title={t('views.enlarge')} aria-label={t('views.enlarge')}
                    onClick={(e) => { e.stopPropagation(); setLayout({ mode: 'focus', main: pane }); }}>
                    <Maximize2 className="h-3.5 w-3.5" />
                  </Button>
                ) : layout.mode === 'focus' ? (
                  <Button variant="secondary" size="icon" className="h-7 w-7" title={t('views.only')} aria-label={t('views.only')}
                    onClick={(e) => { e.stopPropagation(); setLayout({ mode: 'single', main: pane }); }}>
                    <Square className="h-3.5 w-3.5" />
                  </Button>
                ) : (
                  <Button variant="secondary" size="icon" className="h-7 w-7" title={t('views.restore')} aria-label={t('views.restore')}
                    onClick={(e) => { e.stopPropagation(); setLayout({ mode: 'focus', main: pane }); }}>
                    <Minimize2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>}
            </div>
          ))}
        </div>

        {draft && clinical !== 'aesthetic' ? (
          <div className="flex max-h-[45%] shrink-0 flex-col border-t bg-card lg:max-h-none lg:w-72 lg:border-l lg:border-t-0"><FindingForm view={view} draft={draft} /></div>
        ) : tooth && showStrip && (
          <div className="flex max-h-[45%] shrink-0 flex-col border-t bg-card lg:max-h-none lg:w-72 lg:border-l lg:border-t-0">
            <ToothCard view={view} fdi={tooth} measurements={details.measurements} inScene={frames.has(tooth)} onStep={stepTooth} onCenter={() => centerTooth(tooth)} onSelect={goToTooth}
              imageFindings={<ToothFindings view={view} fdi={tooth} actions={findingActions} canMark={canMark && !alignId} />} />
          </div>
        )}
      </div>
      {showStrip && <ToothStrip view={view} onSelect={goToTooth} />}
      {session && <ClinicalSheets view={view} session={session} onClose={() => setSession(null)} patientId={patientId} patientName={patientName} patientSex={patientSex} />}
    </div>
  );
}

/** Sobre el 3D clínico: desde dónde mirar, de cuándo es la imagen y, si no hay modelo, qué falta. */
function SceneOverlay({ loading, ready, failed, hasImages, imageDay, onPreset }: { loading: boolean; ready: boolean; failed: boolean; hasImages: boolean; imageDay: string | null; onPreset: (preset: ViewPreset) => void }) {
  const t = useTranslations('Dental3d.clinical.scene');
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  if (!ready) {
    return (
      <div className="pointer-events-none absolute inset-0 grid place-items-center p-6 text-center text-xs text-slate-300">
        {loading ? <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />{t('preparing')}</span> : <p className="max-w-xs">{t(failed ? 'failed' : hasImages ? 'noNumbers' : 'noImages')}</p>}
      </div>
    );
  }
  return (
    <>
      <div className="absolute left-2 top-2 flex overflow-hidden rounded-md border border-white/15 bg-black/60" role="group" aria-label={t('lookFrom')} onClick={stop} onPointerDown={stop}>
        {PRESETS.map((p) => (
          <button key={p} type="button" onClick={() => onPreset(p)} title={t(`presetHint.${p}`)} aria-label={t(`presetHint.${p}`)}
            className="h-7 px-2 text-[11px] text-slate-200 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white/60">{t(`preset.${p}`)}</button>
        ))}
      </div>
      {loading && <span className="pointer-events-none absolute right-2 top-2 flex items-center gap-1.5 rounded bg-black/60 px-2 py-1 text-[11px] text-slate-200"><Loader2 className="h-3 w-3 animate-spin" />{t('preparing')}</span>}
      {imageDay && <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-slate-300">{t('imageDate', { date: formatDisplayDate(imageDay) })}</span>}
    </>
  );
}
