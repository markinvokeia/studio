'use client';

import * as React from 'react';
import { FlipHorizontal2, FlipVertical2, Loader2, RotateCcw, RotateCw, Undo2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

import { useHelpScope } from '@/components/help/help-scope';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { composeHelpId } from '@/lib/help/help-id';
import { cn } from '@/lib/utils';

import type { PatientFile, PatientFileAnnotationGeometry } from '@/lib/types';
import { editAnnotation, type ImageEdit, NO_EDIT, type Rotation, rotatedSize } from './file-utils';
import { useFileActions, useFileErrorMessage } from './use-file-actions';
import { useImageSize, usePatientFileUrl } from './use-file-url';

type AspectPreset = 'free' | 'original' | '1:1' | '4:3' | '16:9';
const PRESETS: AspectPreset[] = ['free', 'original', '1:1', '4:3', '16:9'];
const MIN_CROP = 0.05;
const MAX_OUTPUT = 4096;
const PREVIEW_MAX = 1400;

interface ImageEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  file: PatientFile;
  patientId: string;
  onSaved?: (newKey: string) => void;
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/** La imagen girada y volteada, en un canvas de como mucho `maxSide` px */
function drawTransformed(img: HTMLImageElement, edit: Pick<ImageEdit, 'rotation' | 'flipH' | 'flipV'>, maxSide: number) {
  const rotated = rotatedSize(img.naturalWidth, img.naturalHeight, edit.rotation);
  const scale = Math.min(1, maxSide / Math.max(rotated.width, rotated.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(rotated.width * scale);
  canvas.height = Math.round(rotated.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(edit.flipH ? -1 : 1, edit.flipV ? -1 : 1);
  ctx.rotate((edit.rotation * Math.PI) / 180);
  ctx.drawImage(img, (-img.naturalWidth * scale) / 2, (-img.naturalHeight * scale) / 2, img.naturalWidth * scale, img.naturalHeight * scale);
  return canvas;
}

export function ImageEditorDialog({ open, onOpenChange, file, patientId, onSaved }: ImageEditorDialogProps) {
  const t = useTranslations('PatientFiles.editor');
  const helpScope = useHelpScope();
  const { toast } = useToast();
  const describeError = useFileErrorMessage();
  const actions = useFileActions(patientId);
  const url = usePatientFileUrl(open ? file : null, patientId);
  const natural = useImageSize(url);
  const [edit, setEdit] = React.useState<ImageEdit>(NO_EDIT);
  const [preset, setPreset] = React.useState<AspectPreset>('free');
  const [image, setImage] = React.useState<HTMLImageElement | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const previewRef = React.useRef<HTMLCanvasElement>(null);
  const frameRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setEdit(NO_EDIT);
    setPreset('free');
  }, [open, file.key]);

  React.useEffect(() => {
    if (!url) return;
    let active = true;
    loadImage(url).then((img) => { if (active) setImage(img); }).catch(() => undefined);
    return () => { active = false; };
  }, [url]);

  // Vista previa girada y volteada
  React.useEffect(() => {
    if (!image || !previewRef.current) return;
    const source = drawTransformed(image, edit, PREVIEW_MAX);
    const target = previewRef.current;
    target.width = source.width;
    target.height = source.height;
    target.getContext('2d')!.drawImage(source, 0, 0);
  }, [image, edit.rotation, edit.flipH, edit.flipV]); // eslint-disable-line react-hooks/exhaustive-deps -- el recorte no cambia el dibujo

  const rotated = natural ? rotatedSize(natural.width, natural.height, edit.rotation) : null;
  const ratioOf = (p: AspectPreset): number | null => {
    if (!rotated) return null;
    if (p === 'free') return null;
    if (p === 'original') return rotated.width / rotated.height;
    const [w, h] = p.split(':').map(Number);
    return w / h;
  };
  const ratio = ratioOf(preset);

  /** El recorte más grande con esa proporción, centrado */
  const fitCrop = (p: AspectPreset, rot = edit.rotation): ImageEdit['crop'] => {
    if (!natural) return NO_EDIT.crop;
    const size = rotatedSize(natural.width, natural.height, rot);
    const r = p === 'free' || p === 'original' ? null : (() => { const [w, h] = p.split(':').map(Number); return w / h; })();
    if (!r) return { x: 0, y: 0, w: 1, h: 1 };
    const imageRatio = size.width / size.height;
    const w = r > imageRatio ? 1 : r / imageRatio;
    const h = r > imageRatio ? imageRatio / r : 1;
    return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
  };

  const rotate = (delta: 90 | -90) => setEdit((e) => {
    const rotation = (((e.rotation + delta) % 360) + 360) % 360 as Rotation;
    return { ...e, rotation, crop: fitCrop(preset, rotation) };
  });

  // ─── Arrastre del recorte ──────────────────────────────────────────────────
  const drag = React.useRef<{ handle: string; startX: number; startY: number; crop: ImageEdit['crop'] } | null>(null);

  const startCropDrag = (e: React.PointerEvent, handle: string) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { handle, startX: e.clientX, startY: e.clientY, crop: edit.crop };
  };

  const onHandleMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const rect = frameRef.current?.getBoundingClientRect();
    if (!d || !rect || !rotated) return;
    const dx = (e.clientX - d.startX) / rect.width;
    const dy = (e.clientY - d.startY) / rect.height;
    let { x, y, w, h } = d.crop;
    if (d.handle === 'move') {
      x = Math.min(1 - w, Math.max(0, x + dx));
      y = Math.min(1 - h, Math.max(0, y + dy));
    } else {
      const right = x + w;
      const bottom = y + h;
      if (d.handle.includes('w')) x = Math.min(right - MIN_CROP, Math.max(0, x + dx));
      if (d.handle.includes('e')) w = Math.min(1 - x, Math.max(MIN_CROP, w + dx));
      if (d.handle.includes('n')) y = Math.min(bottom - MIN_CROP, Math.max(0, y + dy));
      if (d.handle.includes('s')) h = Math.min(1 - y, Math.max(MIN_CROP, h + dy));
      if (d.handle.includes('w')) w = right - x;
      if (d.handle.includes('n')) h = bottom - y;
      if (ratio) {
        // Con proporción fija manda el ancho; el alto se ajusta (y si no entra, al revés)
        const imageRatio = rotated.width / rotated.height;
        h = (w * imageRatio) / ratio;
        if (d.handle.includes('n')) y = bottom - h;
        if (y < 0 || y + h > 1) {
          h = d.handle.includes('n') ? bottom : 1 - y;
          if (d.handle.includes('n')) y = 0;
          const nw = (h * ratio) / imageRatio;
          if (d.handle.includes('w')) x = right - nw;
          w = nw;
        }
      }
    }
    setEdit((prev) => ({ ...prev, crop: { x, y, w, h } }));
  };

  const onHandleUp = () => { drag.current = null; };

  const isEdited = edit.rotation !== 0 || edit.flipH || edit.flipV || edit.crop.x > 0.001 || edit.crop.y > 0.001 || edit.crop.w < 0.999 || edit.crop.h < 0.999;

  const annotationChanges = React.useMemo(() => {
    if (!natural) return { kept: [] as Array<{ id: string; geometry: PatientFileAnnotationGeometry }>, removed: [] as number[] };
    const kept: Array<{ id: string; geometry: PatientFileAnnotationGeometry }> = [];
    const removed: number[] = [];
    file.annotations.forEach((a, i) => {
      const geometry = editAnnotation(a, edit, natural);
      if (geometry) kept.push({ id: a.id, geometry });
      else removed.push(i + 1);
    });
    return { kept, removed };
  }, [file.annotations, edit, natural]);

  const save = useAsyncAction(async () => {
    if (!image || !rotated) throw new Error('image');
    const full = drawTransformed(image, edit, MAX_OUTPUT);
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(edit.crop.w * full.width));
    out.height = Math.max(1, Math.round(edit.crop.h * full.height));
    out.getContext('2d')!.drawImage(full, edit.crop.x * full.width, edit.crop.y * full.height, out.width, out.height, 0, 0, out.width, out.height);
    const type = file.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, type, 0.92));
    if (!blob) throw new Error('image');
    return actions.replace(file, blob, annotationChanges.kept);
  }, {
    describeError,
    onSuccess: (result) => {
      toast({ title: t('saved') });
      setConfirmOpen(false);
      onOpenChange(false);
      onSaved?.(`profile:${result.drive.id}`);
    },
    onError: () => setConfirmOpen(false),
  });

  const handles = ratio ? ['nw', 'ne', 'sw', 'se'] : ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const handlePos: Record<string, string> = {
    nw: 'left-0 top-0 cursor-nwse-resize', n: 'left-1/2 top-0 cursor-ns-resize', ne: 'left-full top-0 cursor-nesw-resize',
    e: 'left-full top-1/2 cursor-ew-resize', se: 'left-full top-full cursor-nwse-resize', s: 'left-1/2 top-full cursor-ns-resize',
    sw: 'left-0 top-full cursor-nesw-resize', w: 'left-0 top-1/2 cursor-ew-resize',
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => { if (!next && save.isPending) return; onOpenChange(next); }}>
        <DialogContent maxWidth="5xl" className="h-[92vh]" confirmOnClose isDirty={isEdited && !save.isPending}>
          <DialogHeader>
            <DialogTitle>{t('title', { name: file.name })}</DialogTitle>
          </DialogHeader>
          <DialogBody className="flex min-h-0 flex-1 flex-col gap-3 px-4 py-3 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex gap-1" role="group" aria-label={t('transform')}>
                <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={() => rotate(-90)} aria-label={t('rotateLeft')} title={t('rotateLeft')} data-help-id={composeHelpId(helpScope, 'btn', 'editor-rotate')}>
                  <RotateCcw className="h-4 w-4" />
                </Button>
                <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={() => rotate(90)} aria-label={t('rotateRight')} title={t('rotateRight')}>
                  <RotateCw className="h-4 w-4" />
                </Button>
                <Button type="button" variant={edit.flipH ? 'secondary' : 'outline'} size="icon" className="h-9 w-9" aria-pressed={edit.flipH} onClick={() => setEdit((e) => ({ ...e, flipH: !e.flipH, crop: { ...e.crop, x: 1 - e.crop.x - e.crop.w } }))} aria-label={t('flipH')} title={t('flipH')}>
                  <FlipHorizontal2 className="h-4 w-4" />
                </Button>
                <Button type="button" variant={edit.flipV ? 'secondary' : 'outline'} size="icon" className="h-9 w-9" aria-pressed={edit.flipV} onClick={() => setEdit((e) => ({ ...e, flipV: !e.flipV, crop: { ...e.crop, y: 1 - e.crop.y - e.crop.h } }))} aria-label={t('flipV')} title={t('flipV')}>
                  <FlipVertical2 className="h-4 w-4" />
                </Button>
              </div>
              <div className="inline-flex flex-wrap gap-0.5 rounded-xl border bg-muted/50 p-0.5" role="group" aria-label={t('aspect')} data-help-id={composeHelpId(helpScope, 'section', 'editor-aspect')}>
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={preset === p}
                    onClick={() => { setPreset(p); setEdit((e) => ({ ...e, crop: fitCrop(p) })); }}
                    className={cn('h-8 rounded-lg px-2.5 text-xs font-medium transition-colors', preset === p ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
                  >
                    {p === 'free' || p === 'original' ? t(`aspects.${p}`) : p}
                  </button>
                ))}
              </div>
              <Button type="button" variant="ghost" size="sm" className="ml-auto" disabled={!isEdited} onClick={() => { setEdit(NO_EDIT); setPreset('free'); }}>
                <Undo2 className="mr-1.5 h-4 w-4" />
                {t('reset')}
              </Button>
            </div>

            <div className="relative grid min-h-0 flex-1 place-items-center overflow-hidden rounded-xl bg-[repeating-conic-gradient(#e5e7eb_0%_25%,#f9fafb_0%_50%)] bg-[length:20px_20px] p-4 dark:bg-[repeating-conic-gradient(#1f2937_0%_25%,#111827_0%_50%)]">
              {!image || !rotated ? (
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              ) : (
                <div
                  ref={frameRef}
                  className="relative max-h-full max-w-full touch-none select-none"
                  style={{ aspectRatio: `${rotated.width} / ${rotated.height}`, height: rotated.height / rotated.width > 0.62 ? '100%' : undefined, width: rotated.height / rotated.width > 0.62 ? undefined : '100%' }}
                  onPointerMove={onHandleMove}
                  onPointerUp={onHandleUp}
                  onPointerCancel={onHandleUp}
                >
                  <canvas ref={previewRef} className="block h-full w-full" />
                  <div
                    className="absolute cursor-move border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]"
                    style={{ left: `${edit.crop.x * 100}%`, top: `${edit.crop.y * 100}%`, width: `${edit.crop.w * 100}%`, height: `${edit.crop.h * 100}%` }}
                    onPointerDown={(e) => startCropDrag(e, 'move')}
                    data-help-id={composeHelpId(helpScope, 'section', 'editor-crop')}
                  >
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                      {Array.from({ length: 9 }, (_, i) => <span key={i} className="border border-white/25" />)}
                    </div>
                    {handles.map((h) => (
                      <span
                        key={h}
                        className={cn('absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-primary bg-white shadow', handlePos[h])}
                        onPointerDown={(e) => startCropDrag(e, h)}
                      />
                    ))}
                  </div>
                </div>
              )}
              {!image && url === null && <p className="text-sm text-destructive">{t('loadError')}</p>}
            </div>
            {file.annotations.length > 0 && (
              <p className={cn('text-xs', annotationChanges.removed.length ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}>
                {annotationChanges.removed.length
                  ? t('annotationsOutside', { list: annotationChanges.removed.map((n) => `#${n}`).join(', '), count: annotationChanges.removed.length })
                  : t('annotationsKept', { count: file.annotations.length })}
              </p>
            )}
          </DialogBody>
          <DialogFooter className="gap-2 border-t px-6 py-4">
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => onOpenChange(false)}>{t('cancel')}</Button>
            <Button type="button" disabled={!isEdited || !image} loading={save.isPending} onClick={() => setConfirmOpen(true)} data-help-id={composeHelpId(helpScope, 'btn', 'editor-save')}>
              {t('save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmOpen} onOpenChange={(next) => { if (!save.isPending) setConfirmOpen(next); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('confirmDescription', { name: file.name })}
              {annotationChanges.removed.length > 0 && (
                <span className="mt-2 block font-medium text-amber-600 dark:text-amber-400">
                  {t('confirmRemoved', { list: annotationChanges.removed.map((n) => `#${n}`).join(', '), count: annotationChanges.removed.length })}
                </span>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={save.isPending}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={save.isPending} onClick={(e) => { e.preventDefault(); void save.run(); }}>
              {save.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('confirmAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
