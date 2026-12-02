'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

export interface ZoomView {
  zoom: number;
  x: number;
  y: number;
}

export const FIT_VIEW: ZoomView = { zoom: 1, x: 0, y: 0 };
const MAX_ZOOM = 8;

/** Para manejar el zoom desde botones (fuera del lienzo) */
export interface ZoomControls {
  zoomIn: () => void;
  zoomOut: () => void;
  /** Volver a ver la imagen entera */
  fit: () => void;
  /** Mover la vista: dx, dy en -1..1 (un cuarto del lienzo por paso) */
  pan: (dx: number, dy: number) => void;
}

export interface StageBox {
  /** Tamaño de la imagen ajustada al contenedor, sin zoom (px) */
  width: number;
  height: number;
  zoom: number;
}

interface ZoomStageProps {
  /** Alto / ancho de la imagen; null mientras no se sabe */
  aspect: number | null;
  /** Vista controlada (la comparación lado a lado comparte una) */
  view?: ZoomView;
  onViewChange?: (view: ZoomView) => void;
  /** Arrastrar mueve la imagen con zoom (se apaga mientras se dibuja una anotación) */
  panEnabled?: boolean;
  /** Deslizar a los lados sin zoom pasa al archivo anterior (-1) o al siguiente (1) */
  onSwipe?: (direction: -1 | 1) => void;
  className?: string;
  children: (box: StageBox) => React.ReactNode;
  /** Encima de la imagen, en coordenadas del contenedor (no se agranda con el zoom) */
  overlay?: (box: StageBox & { toScreen: (x: number, y: number) => { left: number; top: number } }) => React.ReactNode;
  controlsRef?: React.Ref<ZoomControls>;
  /** Con zoom, un mapa chico de la imagen entera con la zona visible; tocarlo mueve la vista */
  minimap?: React.ReactNode;
  minimapLabel?: string;
}

/** La imagen ajustada a su espacio, con zoom (rueda, pellizco, doble clic) y desplazamiento */
export function ZoomStage({ aspect, view: controlled, onViewChange, panEnabled = true, onSwipe, className, children, overlay, controlsRef, minimap, minimapLabel }: ZoomStageProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  const [internal, setInternal] = React.useState<ZoomView>(FIT_VIEW);
  const view = controlled ?? internal;
  const viewRef = React.useRef(view);
  React.useLayoutEffect(() => { viewRef.current = view; });
  const [gesturing, setGesturing] = React.useState(false);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const box = React.useMemo(() => {
    if (!aspect || !size.width || !size.height) return { width: 0, height: 0 };
    const width = Math.min(size.width, size.height / aspect);
    return { width, height: width * aspect };
  }, [aspect, size]);

  const clampView = React.useCallback((next: ZoomView): ZoomView => {
    const zoom = Math.max(1, Math.min(MAX_ZOOM, next.zoom));
    const maxX = Math.max(0, (box.width * zoom - size.width) / 2) + (zoom > 1 ? box.width * 0.25 : 0);
    const maxY = Math.max(0, (box.height * zoom - size.height) / 2) + (zoom > 1 ? box.height * 0.25 : 0);
    return { zoom, x: Math.max(-maxX, Math.min(maxX, zoom === 1 ? 0 : next.x)), y: Math.max(-maxY, Math.min(maxY, zoom === 1 ? 0 : next.y)) };
  }, [box, size]);

  const setView = React.useCallback((next: ZoomView) => {
    const clamped = clampView(next);
    if (controlled) onViewChange?.(clamped);
    else {
      setInternal(clamped);
      onViewChange?.(clamped);
    }
  }, [clampView, controlled, onViewChange]);

  /** Zoom manteniendo quieto el punto de la pantalla (clientX, clientY) */
  const zoomAt = React.useCallback((factor: number, clientX: number, clientY: number) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const current = viewRef.current;
    const px = clientX - rect.left - rect.width / 2;
    const py = clientY - rect.top - rect.height / 2;
    const zoom = Math.max(1, Math.min(MAX_ZOOM, current.zoom * factor));
    const ratio = zoom / current.zoom;
    setView({ zoom, x: px - (px - current.x) * ratio, y: py - (py - current.y) * ratio });
  }, [setView]);

  React.useImperativeHandle(controlsRef, () => {
    const atCenter = (factor: number) => {
      const rect = ref.current?.getBoundingClientRect();
      if (rect) zoomAt(factor, rect.left + rect.width / 2, rect.top + rect.height / 2);
    };
    return {
      zoomIn: () => atCenter(1.4),
      zoomOut: () => atCenter(1 / 1.4),
      fit: () => setView(FIT_VIEW),
      pan: (dx, dy) => {
        const v = viewRef.current;
        setView({ ...v, x: v.x - dx * size.width * 0.25, y: v.y - dy * size.height * 0.25 });
      },
    };
  }, [zoomAt, setView, size]);

  /** Centra la vista en un punto de la imagen (0..1) */
  const centerOn = (nx: number, ny: number) => {
    const v = viewRef.current;
    setView({ ...v, x: -(nx * box.width - box.width / 2) * v.zoom, y: -(ny * box.height - box.height / 2) * v.zoom });
  };
  const minimapDrag = React.useRef(false);
  const onMinimap = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    centerOn(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)), Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)));
  };

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const gesture = React.useRef<{ kind: 'pan' | 'swipe' | 'pinch'; startX: number; startY: number; view: ZoomView; distance?: number } | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setGesturing(true);
    if (pointers.current.size === 2) {
      const [a, b] = Array.from(pointers.current.values());
      gesture.current = { kind: 'pinch', startX: (a.x + b.x) / 2, startY: (a.y + b.y) / 2, view: viewRef.current, distance: Math.hypot(a.x - b.x, a.y - b.y) };
      return;
    }
    if (viewRef.current.zoom > 1 && panEnabled) {
      gesture.current = { kind: 'pan', startX: e.clientX, startY: e.clientY, view: viewRef.current };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } else if (onSwipe && panEnabled) {
      gesture.current = { kind: 'swipe', startX: e.clientX, startY: e.clientY, view: viewRef.current };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch' && pointers.current.size === 2 && g.distance) {
      const [a, b] = Array.from(pointers.current.values());
      const factor = Math.hypot(a.x - b.x, a.y - b.y) / g.distance;
      setView({ ...g.view, zoom: g.view.zoom * factor });
    } else if (g.kind === 'pan') {
      setView({ ...g.view, x: g.view.x + e.clientX - g.startX, y: g.view.y + e.clientY - g.startY });
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (g?.kind === 'swipe') {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe?.(dx < 0 ? 1 : -1);
    }
    if (pointers.current.size === 0) {
      gesture.current = null;
      setGesturing(false);
    }
  };

  const stageBox: StageBox = { width: box.width, height: box.height, zoom: view.zoom };
  const left = (size.width - box.width) / 2;
  const top = (size.height - box.height) / 2;
  const toScreen = (x: number, y: number) => ({
    left: size.width / 2 + view.x + (x * box.width - box.width / 2) * view.zoom,
    top: size.height / 2 + view.y + (y * box.height - box.height / 2) * view.zoom,
  });

  return (
    <div
      ref={ref}
      className={cn('relative h-full w-full touch-none select-none overflow-hidden', view.zoom > 1 && panEnabled && 'cursor-grab active:cursor-grabbing', className)}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={(e) => {
        if (!panEnabled) return;
        if (viewRef.current.zoom > 1) setView(FIT_VIEW);
        else zoomAt(2.5, e.clientX, e.clientY);
      }}
    >
      {box.width > 0 && (
        <div
          className="absolute will-change-transform"
          style={{
            left,
            top,
            width: box.width,
            height: box.height,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
            transition: gesturing ? 'none' : 'transform 120ms ease-out',
          }}
        >
          {children(stageBox)}
        </div>
      )}
      {box.width > 0 && overlay?.({ ...stageBox, toScreen })}
      {minimap && aspect && view.zoom > 1 && box.width > 0 && (() => {
        const mw = Math.min(176, 120 / aspect);
        const mh = mw * aspect;
        // Zona visible, en fracciones de la imagen
        const left = (-size.width / 2 - view.x) / view.zoom / box.width + 0.5;
        const right = (size.width / 2 - view.x) / view.zoom / box.width + 0.5;
        const topV = (-size.height / 2 - view.y) / view.zoom / box.height + 0.5;
        const bottom = (size.height / 2 - view.y) / view.zoom / box.height + 0.5;
        const clamp = (v: number) => Math.max(0, Math.min(1, v));
        return (
          <div
            role="slider"
            aria-label={minimapLabel}
            aria-valuenow={Math.round(view.zoom * 100)}
            aria-valuetext={`${Math.round(view.zoom * 100)}%`}
            tabIndex={-1}
            className="absolute bottom-3 right-3 z-10 cursor-crosshair overflow-hidden rounded-lg border-2 border-background bg-muted shadow-lg ring-1 ring-border"
            style={{ width: mw, height: mh }}
            onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); minimapDrag.current = true; onMinimap(e); }}
            onPointerMove={(e) => { if (minimapDrag.current) onMinimap(e); }}
            onPointerUp={() => { minimapDrag.current = false; }}
            onPointerCancel={() => { minimapDrag.current = false; }}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <div className="pointer-events-none h-full w-full opacity-80">{minimap}</div>
            <div
              className="pointer-events-none absolute rounded-sm border-2 border-primary bg-primary/10 shadow-[0_0_0_999px_rgba(0,0,0,0.35)]"
              style={{ left: `${clamp(left) * 100}%`, top: `${clamp(topV) * 100}%`, width: `${(clamp(right) - clamp(left)) * 100}%`, height: `${(clamp(bottom) - clamp(topV)) * 100}%` }}
            />
          </div>
        );
      })()}
    </div>
  );
}
