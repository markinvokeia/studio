'use client';

import * as React from 'react';
import { ArrowLeftRight, Columns2, Layers, Loader2, SplitSquareHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';

import { useHelpScope } from '@/components/help/help-scope';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDateTime } from '@/lib/utils';

import type { PatientFile } from '@/lib/types';
import { AnnotationLayer } from './annotation-layer';
import { FileThumb } from './file-thumb';
import { useImageSize, usePatientFileUrl } from './use-file-url';
import { FIT_VIEW, type StageBox, ZoomStage, type ZoomView } from './zoom-stage';

export type CompareMode = 'slider' | 'side' | 'overlay';
const MODES: Array<{ mode: CompareMode; icon: React.ComponentType<{ className?: string }> }> = [
  { mode: 'slider', icon: SplitSquareHorizontal },
  { mode: 'side', icon: Columns2 },
  { mode: 'overlay', icon: Layers },
];

const TAG = 'pointer-events-none absolute bottom-3 max-w-[calc(50%-1rem)] truncate rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white backdrop-blur';

interface CompareViewProps {
  images: PatientFile[];
  patientId: string;
  /** Antes (A) y después (B) */
  aKey: string;
  bKey: string;
  onChange: (aKey: string, bKey: string) => void;
  showAnnotations: boolean;
}

/** Una imagen ajustada dentro de una caja, con sus anotaciones */
function FittedImage({ file, url, aspect, box, showAnnotations, opacity = 1 }: { file: PatientFile; url: string; aspect: number; box: StageBox; showAnnotations: boolean; opacity?: number }) {
  const boxAspect = box.height / box.width;
  const width = aspect > boxAspect ? box.height / aspect : box.width;
  const height = width * aspect;
  return (
    <div className="absolute" style={{ left: (box.width - width) / 2, top: (box.height - height) / 2, width, height, opacity }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- blob local */}
      <img src={url} alt={file.name} draggable={false} className="h-full w-full select-none" />
      {showAnnotations && file.annotations.length > 0 && (
        <AnnotationLayer annotations={file.annotations} aspect={aspect} box={{ width, height, zoom: box.zoom }} className="pointer-events-none" />
      )}
    </div>
  );
}

function useLoaded(file: PatientFile | undefined, patientId: string) {
  const url = usePatientFileUrl(file, patientId);
  const size = useImageSize(url);
  return { url, aspect: size ? size.height / size.width : null };
}

export function CompareView({ images, patientId, aKey, bKey, onChange, showAnnotations }: CompareViewProps) {
  const t = useTranslations('PatientFiles.compare');
  const helpScope = useHelpScope();
  const [mode, setMode] = React.useState<CompareMode>('slider');
  const [position, setPosition] = React.useState(50);
  const [opacity, setOpacity] = React.useState(50);
  const [view, setView] = React.useState<ZoomView>(FIT_VIEW);
  const dividerDrag = React.useRef(false);
  const boxRef = React.useRef<HTMLDivElement>(null);

  const a = images.find((f) => f.key === aKey) ?? images[0];
  const b = images.find((f) => f.key === bKey) ?? images.at(-1);
  const A = useLoaded(a, patientId);
  const B = useLoaded(b, patientId);
  const label = (f: PatientFile | undefined) => (f ? `${f.name} · ${formatDateTime(f.uploadedAt)}` : '');

  React.useEffect(() => { setView(FIT_VIEW); }, [aKey, bKey, mode]);

  const picker = (which: 'a' | 'b', value: PatientFile | undefined) => (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold text-white', which === 'a' ? 'bg-sky-600' : 'bg-emerald-600')}>{which === 'a' ? 'A' : 'B'}</span>
      <Select value={value?.key} onValueChange={(key) => (which === 'a' ? onChange(key, bKey) : onChange(aKey, key))}>
        <SelectTrigger className="h-9 min-w-0 flex-1" aria-label={which === 'a' ? t('before') : t('after')} data-help-id={composeHelpId(helpScope, 'field', `compare-${which}`)}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-80">
          {[...images].reverse().map((f) => (
            <SelectItem key={f.key} value={f.key}>
              <span className="flex items-center gap-2">
                <span className="h-7 w-7 shrink-0 overflow-hidden rounded"><FileThumb file={f} patientId={patientId} /></span>
                <span className="truncate">{f.name}</span>
                <span className="text-xs text-muted-foreground">{formatDateTime(f.uploadedAt)}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );

  const ready = a && b && A.url && B.url && A.aspect && B.aspect;
  const loading = !ready && (A.url === undefined || B.url === undefined || (A.url && !A.aspect) || (B.url && !B.aspect));

  /** Dónde está la imagen B en pantalla (lo actualiza el overlay en cada render) */
  const mappingRef = React.useRef({ left: 0, width: 0 });
  const moveDivider = (clientX: number) => {
    const rect = boxRef.current?.getBoundingClientRect();
    const { left, width } = mappingRef.current;
    if (rect && width) setPosition(Math.max(0, Math.min(100, ((clientX - rect.left - left) / width) * 100)));
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {picker('a', a)}
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => onChange(bKey, aKey)} aria-label={t('swap')} title={t('swap')}>
          <ArrowLeftRight className="h-4 w-4" />
        </Button>
        {picker('b', b)}
        <div role="group" aria-label={t('mode')} data-help-id={composeHelpId(helpScope, 'section', 'compare-modes')} className="inline-flex gap-0.5 rounded-xl border bg-muted/50 p-0.5">
          {MODES.map(({ mode: m, icon: Icon }) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={cn('inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors', mode === m ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}
            >
              <Icon className="h-4 w-4" />
              <span className="hidden md:inline">{t(`modes.${m}`)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="relative min-h-0 flex-1 overflow-hidden rounded-xl border bg-muted/60">
        {loading && <div className="absolute inset-0 grid place-items-center"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}
        {ready && mode === 'side' && (
          <div className="grid h-full grid-cols-2 gap-1">
            {[{ f: a, s: A, tag: 'A' }, { f: b, s: B, tag: 'B' }].map(({ f, s, tag }) => (
              <div key={tag} className="relative h-full min-w-0">
                <ZoomStage aspect={s.aspect} view={view} onViewChange={setView}>
                  {(box) => (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element -- blob local */}
                      <img src={s.url!} alt={f!.name} draggable={false} className="h-full w-full select-none" />
                      {showAnnotations && f!.annotations.length > 0 && <AnnotationLayer annotations={f!.annotations} aspect={s.aspect!} box={box} className="pointer-events-none" />}
                    </>
                  )}
                </ZoomStage>
                <span className={cn(TAG, 'left-2.5 max-w-[calc(100%-1.25rem)]')}>{tag} · {label(f)}</span>
              </div>
            ))}
          </div>
        )}
        {ready && mode !== 'side' && (
          <div ref={boxRef} className="relative h-full w-full">
            <ZoomStage
              aspect={B.aspect}
              view={view}
              onViewChange={setView}
              overlay={({ width, height, zoom, toScreen }) => {
                const origin = toScreen(0, 0);
                mappingRef.current = { left: origin.left, width: width * zoom };
                return mode === 'slider' ? (
                  <div
                    className="absolute z-10 w-8 -translate-x-1/2 cursor-ew-resize touch-none"
                    style={{ left: toScreen(position / 100, 0).left, top: Math.max(0, origin.top), height: Math.min(height * zoom, boxRef.current?.clientHeight ?? height * zoom) }}
                    onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); dividerDrag.current = true; }}
                    onPointerMove={(e) => { if (dividerDrag.current) moveDivider(e.clientX); }}
                    onPointerUp={() => { dividerDrag.current = false; }}
                    onPointerCancel={() => { dividerDrag.current = false; }}
                    onDoubleClick={(e) => e.stopPropagation()}
                  >
                    <div className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgba(0,0,0,.15)]" />
                    <span className="pointer-events-none absolute left-1/2 top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-sm text-slate-700 shadow">⇆</span>
                  </div>
                ) : null;
              }}
            >
              {(box) => (
                <>
                  <FittedImage file={a!} url={A.url!} aspect={A.aspect!} box={box} showAnnotations={showAnnotations} />
                  <div className="absolute inset-0" style={mode === 'slider' ? { clipPath: `inset(0 0 0 ${position}%)` } : undefined}>
                    <FittedImage file={b!} url={B.url!} aspect={B.aspect!} box={box} showAnnotations={showAnnotations} opacity={mode === 'overlay' ? opacity / 100 : 1} />
                  </div>
                </>
              )}
            </ZoomStage>
            {mode === 'slider' ? (
              <>
                <span className={cn(TAG, 'left-3')}>A · {label(a)}</span>
                <span className={cn(TAG, 'right-3')}>B · {label(b)}</span>
              </>
            ) : (
              <span className={cn(TAG, 'left-3 max-w-[calc(100%-1.5rem)]')}>A + B · {Math.round(opacity)}% B</span>
            )}
          </div>
        )}
      </div>

      {mode === 'overlay' && (
        <div className="flex items-center gap-3 px-1">
          <span className="text-xs font-semibold text-sky-600">A</span>
          <Slider value={[opacity]} min={0} max={100} step={1} onValueChange={([v]) => setOpacity(v)} aria-label={t('opacity')} className="flex-1" />
          <span className="text-xs font-semibold text-emerald-600">B</span>
        </div>
      )}
      {mode === 'slider' && (
        <input type="range" min={0} max={100} value={Math.round(position)} onChange={(e) => setPosition(Number(e.target.value))} aria-label={t('divider')} className="sr-only" />
      )}
    </div>
  );
}
