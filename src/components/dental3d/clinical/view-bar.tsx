'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { History, Rows3 } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useHelpScope } from '@/components/help/help-scope';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { ClinicalModule, TimelineEntry } from '@/lib/dental3d/clinical';
import type { ChartMode, ClinicalView } from './use-clinical-view';

export const MODULE_DOT: Record<ClinicalModule, string> = { odontogram: 'bg-blue-500', perio: 'bg-rose-500', aesthetic: 'bg-violet-500' };
/** Botón de vista encendido */
export const ON = 'bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary dark:bg-primary dark:text-primary-foreground';
const MODES: ChartMode[] = ['2d', 'both', '3d'];

/**
 * Una sola línea de tiempo para todo: elegir una fecha muestra la boca como estaba ese día en el gráfico, en el 3D y
 * en la ficha del diente.
 */
export function ViewBar({ view, hasCuts }: { view: ClinicalView; hasCuts: boolean }) {
  const t = useTranslations('Dental3d.clinical');
  const helpScope = useHelpScope();
  const { timeline, asOf, setAsOf, clinical } = view;
  const days = React.useMemo(() => {
    const map = new Map<string, TimelineEntry[]>();
    for (const e of timeline) map.set(e.date, [...(map.get(e.date) ?? []), e]);
    return [...map.entries()];
  }, [timeline]);
  // La sesión que se está viendo en este módulo (puede ser anterior a la fecha elegida)
  const shown = clinical ? view[clinical].current?.date : undefined;
  const activeRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => { activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [asOf, shown]);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b bg-card px-3 py-1.5" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-timeline')}>
      <History className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-0.5 [scrollbar-width:thin]" role="group" aria-label={t('timeline.label')}>
        {days.map(([date, entries]) => {
          const selected = asOf === date;
          const inUse = shown === date;
          return (
            <button key={date} ref={inUse ? activeRef : undefined} type="button" aria-pressed={selected} onClick={() => setAsOf(selected ? null : date)}
              title={entries.map((e) => `${t(`modules.${e.module}`)}: ${e.title}`).join('\n')}
              className={cn('flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs tabular-nums text-muted-foreground transition-colors hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                inUse && 'border-primary/50 text-foreground', selected && 'border-primary bg-primary/10 dark:bg-primary font-medium text-foreground')}>
              <span className="flex gap-0.5">{[...new Set(entries.map((e) => e.module))].map((m) => <span key={m} className={cn('h-1.5 w-1.5 rounded-full', MODULE_DOT[m], m !== clinical && 'opacity-40')} />)}</span>
              {formatDisplayDate(date)}
            </button>
          );
        })}
        <button type="button" aria-pressed={!asOf} onClick={() => setAsOf(null)}
          className={cn('h-7 shrink-0 rounded-full border px-2.5 text-xs text-muted-foreground hover:border-primary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', !asOf && 'border-primary bg-primary/10 dark:bg-primary font-medium text-foreground')}>
          {t('timeline.today')}
        </button>
      </div>
      {clinical && clinical !== 'aesthetic' && (
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border" role="group" aria-label={t('chartMode.label')}>
            {MODES.map((m) => (
              <Button key={m} size="sm" variant="ghost" aria-pressed={view.chartMode === m} onClick={() => view.setChartMode(m)}
                className={cn('h-7 rounded-none px-2.5 text-xs first:rounded-l-md last:rounded-r-md', view.chartMode === m && ON)} data-help-id={composeHelpId(helpScope, 'btn', `dental3d-chart-${m}`)}>
                {t(`chartMode.${m}`)}
              </Button>
            ))}
          </div>
          {hasCuts && (
            <Button size="sm" variant="outline" className={cn('h-7 px-2.5 text-xs', view.cuts && ON)} aria-pressed={view.cuts} title={t('cutsHint')}
              onClick={() => view.setCuts(!view.cuts)} data-help-id={composeHelpId(helpScope, 'btn', 'dental3d-cuts')}>
              <Rows3 className="mr-1.5 h-3.5 w-3.5" />{t('cuts')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
