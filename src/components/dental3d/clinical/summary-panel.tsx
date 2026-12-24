'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { ChevronRight, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useHelpScope } from '@/components/help/help-scope';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { ClinicalModule, ViewerModule } from '@/lib/dental3d/clinical';
import { FindingsList } from './findings-list';
import { MODULE_DOT } from './styles';
import type { ClinicalView } from './use-clinical-view';

const MODULES: ClinicalModule[] = ['odontogram', 'perio', 'aesthetic'];

/** Lo primero que se lee: cómo está la boca en una frase, qué dientes piden algo y el estado de cada registro en una línea. */
export function SummaryPanel({ view, onSelect }: { view: ClinicalView; onSelect: (fdi: number) => void }) {
  const t = useTranslations('Dental3d.clinical.summary');
  const tClinical = useTranslations('Dental3d.clinical');
  const helpScope = useHelpScope();
  const { findings, modules, odontogram, perio, aesthetic, imageFindings, image, asOf } = view;
  const urgent = findings.filter((f) => f.severity === 'high').length;
  const loading = modules.odontogram.loading || modules.perio.loading;
  const failed = MODULES.filter((m) => modules[m].error);
  const recorded = !!odontogram.current || !!perio.current;
  const pending = imageFindings.filter((f) => f.status === 'pending').length;

  const line = (m: ClinicalModule): { date?: string; text: string } => {
    if (m === 'odontogram') return odontogram.current ? { date: odontogram.current.date, text: odontogram.current.description } : { text: t('none') };
    if (m === 'aesthetic') return aesthetic.current ? { date: aesthetic.current.date, text: aesthetic.current.title } : { text: t('none') };
    const stats = perio.current?.stats;
    return perio.current ? { date: perio.current.date, text: stats ? t('perio', { bop: Math.round(stats.bopPct), sites: stats.n5 }) : perio.current.title } : { text: t('none') };
  };
  const link = (module: ViewerModule, title: string, text: string, dot: string, date?: string) => (
    <li key={module}>
      <button type="button" onClick={() => view.setModule(module)}
        className="group flex w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
        <span className={cn('h-2 w-2 shrink-0 rounded-full', dot)} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2 text-sm font-medium">{title}{date && <span className="text-xs font-normal tabular-nums text-muted-foreground">{formatDisplayDate(date)}</span>}</span>
          <span className="block truncate text-xs text-muted-foreground" title={text}>{text}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
      </button>
    </li>
  );

  return (
    <div className="space-y-5" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-summary')}>
      <header>
        <p className="text-xs text-muted-foreground">{asOf ? t('titlePast', { date: formatDisplayDate(asOf) }) : t('title')}</p>
        {loading && !recorded ? <p className="mt-1 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{tClinical('panel.loading')}</p>
          : <h2 className="mt-0.5 text-xl font-semibold leading-snug">{!recorded && !findings.length ? t('noRecords') : findings.length === 0 ? t('clear') : urgent ? t('urgent', { urgent, rest: findings.length - urgent }) : t('pending', { count: findings.length })}</h2>}
      </header>
      {failed.map((m) => (
        <div key={m} className="flex items-center justify-between gap-2 rounded-md border border-destructive/40 p-2.5 text-xs">
          <span className="text-destructive">{t('failed', { module: tClinical(`modules.${m}`) })}</span>
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => void view.reload(m)}>{tClinical('panel.retry')}</Button>
        </div>
      ))}
      {findings.length > 0 && <FindingsList findings={findings} tooth={view.tooth} onSelect={onSelect} />}
      <section className="space-y-2">
        <h3 className="text-xs font-medium text-muted-foreground">{t('records')}</h3>
        <ul className="divide-y overflow-hidden rounded-lg border bg-background">
          {MODULES.filter((m) => modules[m].canView).map((m) => { const { date, text } = line(m); return link(m, tClinical(`modules.${m}`), text, MODULE_DOT[m], date); })}
          {link('models', tClinical('modules.models'), image.error ? t('imagesError') : pending ? t('imagesPending', { count: pending }) : t('imagesClear'), pending ? 'bg-amber-500' : 'bg-slate-400')}
        </ul>
      </section>
    </div>
  );
}
