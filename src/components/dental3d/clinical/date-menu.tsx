'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { CalendarDays, Check, ChevronDown } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { useHelpScope } from '@/components/help/help-scope';
import { composeHelpId } from '@/lib/help/help-id';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { TimelineEntry } from '@/lib/dental3d/clinical';
import { MODULE_DOT } from './styles';
import type { ClinicalView } from './use-clinical-view';

/** Una sola fecha para todo el visor: elegir una visita muestra la boca como estaba ese día. Cada una dice qué se hizo. */
export function DateMenu({ view }: { view: ClinicalView }) {
  const t = useTranslations('Dental3d.clinical');
  const helpScope = useHelpScope();
  const [open, setOpen] = React.useState(false);
  const { timeline, asOf, setAsOf } = view;
  const days = React.useMemo(() => {
    const map = new Map<string, TimelineEntry[]>();
    for (const e of timeline) map.set(e.date, [...(map.get(e.date) ?? []), e]);
    return [...map.entries()].reverse();
  }, [timeline]);
  if (!days.length) return null;
  const pick = (date: string | null) => { setAsOf(date); setOpen(false); };
  const row = 'flex w-full items-start gap-2 rounded-md px-2 py-2 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" className={cn('h-8 text-xs', asOf && 'border-amber-500 bg-amber-500/10')} aria-label={t('timeline.label')}
          data-help-id={composeHelpId(helpScope, 'section', 'dental3d-timeline')}>
          <CalendarDays className="mr-1.5 h-3.5 w-3.5" />{asOf ? formatDisplayDate(asOf) : t('timeline.today')}<ChevronDown className="ml-1 h-3.5 w-3.5 opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-1.5">
        <p className="px-2 pb-1.5 pt-1 text-xs text-muted-foreground">{t('timeline.hint')}</p>
        <button type="button" className={row} aria-pressed={!asOf} onClick={() => pick(null)}>
          <span className="flex-1 text-sm font-medium">{t('timeline.today')}</span>{!asOf && <Check className="h-4 w-4 text-primary" />}
        </button>
        {days.map(([date, entries]) => (
          <button key={date} type="button" className={row} aria-pressed={asOf === date} onClick={() => pick(date)}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium tabular-nums">{formatDisplayDate(date)}</span>
              {entries.map((e) => (
                <span key={e.id} className="mt-0.5 flex items-baseline gap-1.5 text-xs text-muted-foreground">
                  <span className={cn('h-1.5 w-1.5 shrink-0 -translate-y-px rounded-full', MODULE_DOT[e.module])} aria-hidden />
                  <span className="min-w-0 flex-1">{t(`modules.${e.module}`)}: {e.title || t('panel.untitled')}</span>
                </span>
              ))}
            </span>
            {asOf === date && <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />}
          </button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
