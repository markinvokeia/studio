'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { sliceContour } from '@/lib/dental3d/contours';
import type { Vec3 } from '@/lib/dental3d/types';
import { AXIS_INDEX, type SliceAxis, type VolumeData } from '@/lib/dental3d/volume';

import type { FindingSphere } from './scene';

export interface SliceMesh {
  id: string;
  color: string;
  ijk: Float32Array;
}

interface SliceViewProps {
  volume: VolumeData;
  axis: SliceAxis;
  index: number;
  windowCenter: number;
  windowWidth: number;
  crosshair: Vec3 | null;
  meshes: SliceMesh[];
  markers: { position: Vec3; color: string }[];
  /** Hallazgos: esferas en LPS; se dibuja el círculo que corta cada una */
  spheres?: FindingSphere[];
  picking: boolean;
  onIndexChange: (index: number) => void;
  onPick: (lps: Vec3) => void;
  helpId?: string;
}

const AXIS_COLOR: Record<SliceAxis, string> = { axial: '#3b82f6', coronal: '#22c55e', sagittal: '#ef4444' };

export function SliceView({
  volume, axis, index, windowCenter, windowWidth, crosshair, meshes, markers, spheres, picking, onIndexChange, onPick, helpId,
}: SliceViewProps) {
  const t = useTranslations('Dental3d.viewer');
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const bufferRef = React.useRef<HTMLCanvasElement | null>(null);
  const imageRef = React.useRef<ImageData | undefined>(undefined);
  const layoutRef = React.useRef({ x: 0, y: 0, su: 1, sv: 1 });
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const shape = volume.sliceShape(axis);

  React.useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const contours = React.useMemo(
    () => meshes.map((m) => ({ color: m.color, segs: sliceContour(m.ijk, axis, index, volume) })),
    [meshes, axis, index, volume],
  );

  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size.w || !size.h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, size.w, size.h);

    imageRef.current = volume.slice(axis, index, windowCenter, windowWidth, imageRef.current);
    const buffer = bufferRef.current ?? (bufferRef.current = document.createElement('canvas'));
    buffer.width = shape.width;
    buffer.height = shape.height;
    buffer.getContext('2d')?.putImageData(imageRef.current, 0, 0);

    // Proporción física: cada píxel mide du x dv mm.
    const s = Math.min(size.w / (shape.width * shape.du), size.h / (shape.height * shape.dv));
    const su = s * shape.du, sv = s * shape.dv;
    const x = (size.w - shape.width * su) / 2, y = (size.h - shape.height * sv) / 2;
    layoutRef.current = { x, y, su, sv };
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(buffer, x, y, shape.width * su, shape.height * sv);
    const P = (u: number, v: number): [number, number] => [x + (u + 0.5) * su, y + (v + 0.5) * sv];

    ctx.lineWidth = 1.5;
    for (const c of contours) {
      ctx.strokeStyle = c.color;
      ctx.beginPath();
      for (let i = 0; i < c.segs.length; i += 4) {
        ctx.moveTo(...P(c.segs[i], c.segs[i + 1]));
        ctx.lineTo(...P(c.segs[i + 2], c.segs[i + 3]));
      }
      ctx.stroke();
    }

    if (crosshair) {
      const px = volume.ijkToPixel(axis, volume.toIjk(crosshair));
      const [cx, cy] = P(px.u, px.v);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, y); ctx.lineTo(cx, y + shape.height * sv);
      ctx.moveTo(x, cy); ctx.lineTo(x + shape.width * su, cy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const f of spheres ?? []) {
      const px = volume.ijkToPixel(axis, volume.toIjk(f.position));
      const away = (px.index - index) * volume.geometry.spacing[AXIS_INDEX[axis]];
      if (Math.abs(away) >= f.radius) continue;
      const [fx, fy] = P(px.u, px.v);
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(3, Math.sqrt(f.radius ** 2 - away ** 2) * s), 0, Math.PI * 2);
      ctx.globalAlpha = f.opacity * 0.45;
      ctx.fillStyle = f.color;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = f.color;
      ctx.lineWidth = f.active ? 3 : 1.5;
      ctx.setLineDash(f.pending ? [4, 3] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    for (const m of markers) {
      const px = volume.ijkToPixel(axis, volume.toIjk(m.position));
      if (Math.abs(px.index - index) > 2) continue;
      const [mx, my] = P(px.u, px.v);
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.arc(mx, my, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = AXIS_COLOR[axis];
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.fillText(`${t(`axis.${axis}`)}  ${index + 1}/${shape.count}`, 8, 16);
  }, [size, volume, axis, index, windowCenter, windowWidth, contours, crosshair, markers, spheres, shape, t]);

  const onWheel = (e: React.WheelEvent) => {
    const step = e.deltaY > 0 ? 1 : -1;
    onIndexChange(Math.max(0, Math.min(shape.count - 1, index + step * (e.shiftKey ? 5 : 1))));
  };

  const onClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const { x, y, su, sv } = layoutRef.current;
    const u = (e.clientX - rect.left - x) / su - 0.5;
    const v = (e.clientY - rect.top - y) / sv - 0.5;
    if (u < -0.5 || v < -0.5 || u > shape.width - 0.5 || v > shape.height - 0.5) return;
    onPick(volume.toLps(volume.pixelToIjk(axis, index, u, v)));
  };

  return (
    <div ref={wrapRef} className="relative h-full min-h-0 w-full overflow-hidden bg-black" onWheel={onWheel} data-help-id={helpId}>
      <canvas
        ref={canvasRef}
        className={picking ? 'h-full w-full cursor-crosshair' : 'h-full w-full cursor-pointer'}
        style={{ width: size.w, height: size.h }}
        onClick={onClick}
        aria-label={t(`axis.${axis}`)}
      />
    </div>
  );
}
