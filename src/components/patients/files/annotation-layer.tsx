'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

import type { PatientFileAnnotation, PatientFileAnnotationGeometry, PatientFileAnnotationKind } from '@/lib/types';
import { annotationAnchor, moveGeometry, UNITS, type Point } from './file-utils';
import type { StageBox } from './zoom-stage';

export interface AnnotationDraft {
  kind: PatientFileAnnotationKind;
  geometry: PatientFileAnnotationGeometry;
  color: string;
}

interface AnnotationLayerProps {
  annotations: PatientFileAnnotation[];
  /** Alto / ancho de la imagen */
  aspect: number;
  box: StageBox;
  /** Herramienta elegida para dibujar (null: seleccionar y mover) */
  tool?: PatientFileAnnotationKind | null;
  editable?: boolean;
  selectedId?: string | null;
  highlightedId?: string | null;
  /** Marca recién dibujada que espera su texto */
  draft?: AnnotationDraft | null;
  drawColor?: string;
  onDraft?: (draft: AnnotationDraft) => void;
  onSelect?: (id: string | null) => void;
  onChange?: (id: string, geometry: PatientFileAnnotationGeometry) => void;
  className?: string;
}

type Drawing =
  | { kind: 'point' | 'line' | 'circle'; start: Point; current: Point; pointerId: number }
  | { kind: 'area'; points: Point[]; hover: Point | null };

type Drag = { id: string; pointerId: number; start: Point; handle: number | 'move' | 'radius'; original: PatientFileAnnotationGeometry; geometry: PatientFileAnnotationGeometry; moved: boolean };

/** Marcas sobre la imagen. Coordenadas 0..1; en el SVG el ancho mide UNITS. */
export function AnnotationLayer({
  annotations, aspect, box, tool = null, editable = false, selectedId = null, highlightedId = null,
  draft = null, drawColor = '#ef4444', onDraft, onSelect, onChange, className,
}: AnnotationLayerProps) {
  const [drawing, setDrawing] = React.useState<Drawing | null>(null);
  const [drag, setDrag] = React.useState<Drag | null>(null);
  const H = UNITS * aspect;
  /** Unidades del SVG por píxel de pantalla: tamaños fijos en pantalla con cualquier zoom */
  const perPx = box.width ? UNITS / (box.width * box.zoom) : 1;

  /** El SVG de la capa, desde el elemento que recibió el evento */
  const svgOf = (el: EventTarget): SVGSVGElement => (el instanceof SVGSVGElement ? el : (el as SVGElement).ownerSVGElement!);
  const toPoint = (e: { clientX: number; clientY: number; currentTarget: EventTarget }): Point => {
    const rect = svgOf(e.currentTarget).getBoundingClientRect();
    return [Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)), Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))];
  };
  const px = ([x, y]: Point) => [x * UNITS, y * H] as const;
  /** Distancia en píxeles de pantalla entre dos puntos 0..1 */
  const screenDistance = (a: Point, b: Point) => Math.hypot((a[0] - b[0]) * box.width * box.zoom, (a[1] - b[1]) * box.height * box.zoom);

  React.useEffect(() => { setDrawing(null); }, [tool]);

  const finishArea = React.useCallback((points: Point[]) => {
    if (points.length >= 3) onDraft?.({ kind: 'area', geometry: { points }, color: drawColor });
    setDrawing(null);
  }, [onDraft, drawColor]);

  React.useEffect(() => {
    if (!drawing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setDrawing(null);
      } else if (e.key === 'Enter' && drawing.kind === 'area') {
        e.preventDefault();
        finishArea(drawing.points);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [drawing, finishArea]);

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!tool || !editable || draft) return;
    e.stopPropagation();
    const p = toPoint(e);
    if (tool === 'area') {
      setDrawing((d) => {
        if (d?.kind === 'area') {
          if (d.points.length >= 3 && screenDistance(p, d.points[0]) < 14) {
            queueMicrotask(() => finishArea(d.points));
            return d;
          }
          return { ...d, points: [...d.points, p] };
        }
        return { kind: 'area', points: [p], hover: p };
      });
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrawing({ kind: tool, start: p, current: p, pointerId: e.pointerId });
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drawing) {
      const p = toPoint(e);
      if (drawing.kind === 'area') setDrawing({ ...drawing, hover: p });
      else if (drawing.pointerId === e.pointerId) setDrawing({ ...drawing, current: p });
      return;
    }
    if (drag && drag.pointerId === e.pointerId) {
      const p = toPoint(e);
      const dx = p[0] - drag.start[0];
      const dy = p[1] - drag.start[1];
      let geometry: PatientFileAnnotationGeometry;
      if (drag.handle === 'move') geometry = moveGeometry(drag.original, dx, dy);
      else if (drag.handle === 'radius') {
        const cx = drag.original.x ?? 0;
        const cy = drag.original.y ?? 0;
        geometry = { ...drag.original, r: Math.max(0.005, Math.hypot(p[0] - cx, (p[1] - cy) * aspect)) };
      } else {
        const index = drag.handle;
        geometry = { ...drag.original, points: (drag.original.points ?? []).map((q, i) => (i === index ? p : q)) };
      }
      setDrag({ ...drag, geometry, moved: drag.moved || screenDistance(p, drag.start) > 2 });
    }
  };

  const onPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drawing && drawing.kind !== 'area' && drawing.pointerId === e.pointerId) {
      const { kind, start, current } = drawing;
      setDrawing(null);
      if (kind === 'point') onDraft?.({ kind, geometry: { x: start[0], y: start[1] }, color: drawColor });
      else if (screenDistance(start, current) >= 8) {
        if (kind === 'line') onDraft?.({ kind, geometry: { points: [start, current] }, color: drawColor });
        else onDraft?.({ kind, geometry: { x: start[0], y: start[1], r: Math.hypot(current[0] - start[0], (current[1] - start[1]) * aspect) }, color: drawColor });
      }
      return;
    }
    if (drag && drag.pointerId === e.pointerId) {
      if (drag.moved) onChange?.(drag.id, drag.geometry);
      setDrag(null);
    }
  };

  const startDrag = (e: React.PointerEvent, annotation: PatientFileAnnotation, handle: Drag['handle']) => {
    if (tool) return;
    e.stopPropagation();
    onSelect?.(annotation.id);
    if (!editable) return;
    svgOf(e.currentTarget).setPointerCapture(e.pointerId);
    setDrag({ id: annotation.id, pointerId: e.pointerId, start: toPoint(e), handle, original: annotation.geometry, geometry: annotation.geometry, moved: false });
  };

  const strokeFor = (id: string) => (id === selectedId || id === highlightedId ? 3.5 : 2.25);
  const badgeR = 10 * perPx;

  const renderShape = (kind: PatientFileAnnotationKind, g: PatientFileAnnotationGeometry, color: string, opts: { id?: string; dashed?: boolean; active?: boolean } = {}) => {
    const strokeWidth = opts.id ? strokeFor(opts.id) : 2.25;
    const common = {
      stroke: color,
      strokeWidth,
      vectorEffect: 'non-scaling-stroke' as const,
      strokeDasharray: opts.dashed ? '6 4' : undefined,
      strokeLinejoin: 'round' as const,
      strokeLinecap: 'round' as const,
    };
    if (kind === 'point') {
      const [x, y] = px([g.x ?? 0, g.y ?? 0]);
      return (
        <>
          <circle cx={x} cy={y} r={7 * perPx} fill={color} fillOpacity={0.35} {...common} />
          <circle cx={x} cy={y} r={2.5 * perPx} fill={color} stroke="none" />
        </>
      );
    }
    if (kind === 'circle') {
      const [x, y] = px([g.x ?? 0, g.y ?? 0]);
      return <circle cx={x} cy={y} r={(g.r ?? 0) * UNITS} fill={color} fillOpacity={opts.active ? 0.18 : 0.1} {...common} />;
    }
    const points = (g.points ?? []).map((p) => px(p).join(',')).join(' ');
    if (kind === 'line') return <polyline points={points} fill="none" {...common} />;
    return <polygon points={points} fill={color} fillOpacity={opts.active ? 0.18 : 0.1} {...common} />;
  };

  const handles = (annotation: PatientFileAnnotation, g: PatientFileAnnotationGeometry) => {
    if (!editable || tool) return null;
    const r = 6 * perPx;
    const handle = (key: string, [x, y]: readonly [number, number], h: Drag['handle'], cursor: string) => (
      <circle
        key={key}
        cx={x}
        cy={y}
        r={r}
        fill="white"
        stroke={annotation.color}
        strokeWidth={2}
        vectorEffect="non-scaling-stroke"
        style={{ cursor }}
        onPointerDown={(e) => startDrag(e, annotation, h)}
      />
    );
    if (annotation.kind === 'circle') return handle('r', px([(g.x ?? 0) + (g.r ?? 0), g.y ?? 0]), 'radius', 'ew-resize');
    if (annotation.kind === 'point') return null;
    return (g.points ?? []).map((p, i) => handle(String(i), px(p), i, 'move'));
  };

  const drawingShape = () => {
    if (!drawing) return null;
    if (drawing.kind === 'area') {
      const pts = drawing.hover ? [...drawing.points, drawing.hover] : drawing.points;
      return (
        <g pointerEvents="none">
          <polyline points={pts.map((p) => px(p).join(',')).join(' ')} fill={drawColor} fillOpacity={0.08} stroke={drawColor} strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
          {drawing.points.map((p, i) => {
            const [x, y] = px(p);
            return <circle key={i} cx={x} cy={y} r={(i === 0 ? 6 : 4) * perPx} fill={i === 0 ? 'white' : drawColor} stroke={drawColor} strokeWidth={2} vectorEffect="non-scaling-stroke" />;
          })}
        </g>
      );
    }
    const { kind, start, current } = drawing;
    const g: PatientFileAnnotationGeometry = kind === 'line'
      ? { points: [start, current] }
      : kind === 'circle'
        ? { x: start[0], y: start[1], r: Math.hypot(current[0] - start[0], (current[1] - start[1]) * aspect) }
        : { x: start[0], y: start[1] };
    return <g pointerEvents="none">{renderShape(kind, g, drawColor, { dashed: true })}</g>;
  };

  return (
    <svg
      viewBox={`0 0 ${UNITS} ${H}`}
      preserveAspectRatio="none"
      className={cn('absolute inset-0 h-full w-full overflow-visible', tool && editable && !draft && 'cursor-crosshair', className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { setDrag(null); if (drawing?.kind !== 'area') setDrawing(null); }}
      onDoubleClick={(e) => {
        if (drawing?.kind === 'area') {
          e.stopPropagation();
          finishArea(drawing.points.slice(0, -1).length >= 3 ? drawing.points.slice(0, -1) : drawing.points);
        }
      }}
      onClick={(e) => { if (!tool && e.target === e.currentTarget) onSelect?.(null); }}
    >
      {annotations.map((annotation, index) => {
        const g = drag?.id === annotation.id ? drag.geometry : annotation.geometry;
        const active = annotation.id === selectedId || annotation.id === highlightedId;
        const [ax, ay] = px(annotationAnchor(g, annotation.kind, aspect));
        return (
          <g key={annotation.id} className={cn(!tool && 'cursor-pointer')} onPointerDown={(e) => startDrag(e, annotation, 'move')}>
            {/* Contorno oscuro: se ve sobre fondos claros y oscuros */}
            <g opacity={0.35} pointerEvents="none" style={{ filter: 'blur(1.5px)' }}>{renderShape(annotation.kind, g, '#000')}</g>
            {renderShape(annotation.kind, g, annotation.color, { id: annotation.id, active })}
            {/* Zona de toque más ancha para rectas finas */}
            {annotation.kind === 'line' && (
              <polyline points={(g.points ?? []).map((p) => px(p).join(',')).join(' ')} fill="none" stroke="transparent" strokeWidth={16} vectorEffect="non-scaling-stroke" />
            )}
            <g transform={`translate(${ax} ${ay - (annotation.kind === 'point' ? 18 * perPx : annotation.kind === 'circle' ? 12 * perPx : 0)})`}>
              <circle r={badgeR} fill={annotation.color} stroke="white" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              <text textAnchor="middle" dominantBaseline="central" fontSize={11 * perPx} fontWeight={700} fill={annotation.color === '#ffffff' ? '#111' : 'white'} pointerEvents="none">
                {index + 1}
              </text>
            </g>
            {annotation.id === selectedId && handles(annotation, g)}
          </g>
        );
      })}
      {draft && <g pointerEvents="none">{renderShape(draft.kind, draft.geometry, draft.color, { dashed: true, active: true })}</g>}
      {drawingShape()}
    </svg>
  );
}
