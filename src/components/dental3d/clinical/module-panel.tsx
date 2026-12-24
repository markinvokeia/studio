'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, FolderOpen, Loader2, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';

import { useHelpScope } from '@/components/help/help-scope';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { ClinicalModule } from '@/lib/dental3d/clinical';
import type { ClinicalView, Layers3d } from './use-clinical-view';

interface ModulePanelProps {
  view: ClinicalView;
  module: ClinicalModule;
  /** Sesiones del módulo, de la más vieja a la más nueva */
  sessions: { id?: string; date: string; title: string; doctorName?: string }[];
  chip?: React.ReactNode;
  onOpen: (sessionId: string | null) => void;
  children: React.ReactNode;
}

/** Marco del panel izquierdo: qué sesión se mira, cómo ir a otra y cómo registrar; el módulo pone el resto. */
export function ModulePanel({ view, module, sessions, chip, onOpen, children }: ModulePanelProps) {
  const t = useTranslations('Dental3d.clinical.panel');
  const helpScope = useHelpScope();
  const { loading, error, canRegister } = view.modules[module];
  const { asOf, setAsOf } = view;
  const id = view[module].current?.id;
  const index = view[module].current ? sessions.findIndex((s) => s.id === id) : -1;
  const session = sessions[index];
  const go = (i: number) => setAsOf(i === sessions.length - 1 ? null : sessions[i].date);
  // Con dos sesiones el mismo día, la fecha muestra la última: se salta a la primera de otra fecha
  const earlier = sessions.findLastIndex((s, i) => i < index && s.date < (session?.date ?? ''));

  if (error) {
    return (
      <div className="space-y-2 rounded-md border border-destructive/40 p-3 text-xs">
        <p className="text-destructive">{t('loadError', { error })}</p>
        <Button size="sm" variant="outline" onClick={() => void view.reload(module)}>{t('retry')}</Button>
      </div>
    );
  }
  if (loading && !sessions.length) return <p className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" />{t('loading')}</p>;

  const create = canRegister && (
    <Button size="sm" variant={session ? 'outline' : 'default'} className="h-8 flex-1 text-xs" onClick={() => onOpen(null)} data-help-id={composeHelpId(helpScope, 'btn', `dental3d-new-${module}`)}>
      <Plus className="mr-1 h-3.5 w-3.5" />{t('new')}
    </Button>
  );
  if (!sessions.length) return <div className="space-y-2 rounded-md border border-dashed p-3 text-xs text-muted-foreground"><p>{t(`empty.${module}`)}</p>{create}</div>;

  return (
    <>
      <section className="space-y-2" data-help-id={composeHelpId(helpScope, 'section', `dental3d-session-${module}`)}>
        {session ? (
          <div className="flex items-start gap-1">
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold leading-snug">{session.title || t('untitled')}</p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground"><span className="tabular-nums">{formatDisplayDate(session.date)}</span>{session.doctorName && <span>· {session.doctorName}</span>}{loading && <Loader2 className="h-3 w-3 animate-spin" />}</p>
              {chip}
            </div>
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={earlier < 0} onClick={() => go(earlier)} aria-label={t('previous')} title={t('previous')}><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={index >= sessions.length - 1} onClick={() => go(index + 1)} aria-label={t('next')} title={t('next')}><ChevronRight className="h-4 w-4" /></Button>
          </div>
        ) : <p className="text-xs text-muted-foreground">{t('noneYet', { date: asOf ? formatDisplayDate(asOf) : '' })}</p>}
        {asOf && (
          <p className="flex items-center justify-between gap-2 rounded-md bg-primary/10 px-2 py-1 text-xs">
            {t('past', { date: formatDisplayDate(asOf) })}
            <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => setAsOf(null)}>{t('backToToday')}</button>
          </p>
        )}
        <div className="flex gap-2">
          {session?.id && <Button size="sm" variant="outline" className="h-8 flex-1 text-xs" onClick={() => onOpen(session.id ?? null)} data-help-id={composeHelpId(helpScope, 'btn', `dental3d-open-${module}`)}><FolderOpen className="mr-1 h-3.5 w-3.5" />{t('open')}</Button>}
          {create}
        </div>
      </section>
      {children}
    </>
  );
}

const TOGGLES = ['scan', 'roots', 'bone', 'labels'] as const satisfies (keyof Layers3d)[];

/** Qué partes del modelo se ven detrás de lo clínico. */
export function SceneLayers({ view }: { view: ClinicalView }) {
  const t = useTranslations('Dental3d.clinical.scene');
  const helpScope = useHelpScope();
  const { layers, setLayers } = view;
  return (
    <section className="space-y-2 border-t pt-3" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-scene-layers')}>
      <h2 className="text-xs font-semibold">{t('title')}</h2>
      {TOGGLES.map((k) => (
        <Label key={k} className="flex cursor-pointer items-center justify-between text-xs font-normal">
          {t(k)}<Switch checked={layers[k]} onCheckedChange={(v) => setLayers((l) => ({ ...l, [k]: v }))} />
        </Label>
      ))}
      <Label className="flex cursor-pointer items-center justify-between text-xs font-normal">
        {t('findings')}<Switch checked={view.image.show} onCheckedChange={view.image.setShow} />
      </Label>
      <div className={cn('space-y-1.5', !layers.scan && 'pointer-events-none opacity-50')}>
        <Label className="text-xs font-normal">{t('gum')}</Label>
        <Slider min={0} max={1} step={0.05} value={[layers.gum]} onValueChange={([v]) => setLayers((l) => ({ ...l, gum: v }))} aria-label={t('gum')} disabled={!layers.scan} />
      </div>
    </section>
  );
}
