'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { useHelpScope } from '@/components/help/help-scope';
import { composeHelpId } from '@/lib/help/help-id';
import { depthColor } from '@/lib/dental3d/clinical-paint';
import { isReplaced, isToothAbsent, maxDepth } from '@/lib/dental3d/clinical';
import { PERIO_LOWER, PERIO_UPPER } from '@/lib/perio/teeth';
import { cn } from '@/lib/utils';

import type { ClinicalView } from './use-clinical-view';

/** Los 32 dientes siempre a mano: qué tiene cada uno de un vistazo y un clic para ir a él. */
export function ToothStrip({ view, onSelect }: { view: ClinicalView; onSelect: (fdi: number) => void }) {
  const t = useTranslations('Dental3d.clinical');
  const helpScope = useHelpScope();
  const { state, perio, findings, tooth, module } = view;
  const severity = React.useMemo(() => new Map(findings.map((f) => [f.fdi, f.severity])), [findings]);
  const exam = perio.current;
  const depths = React.useMemo(() => new Map((exam?.teeth ?? []).map((x) => [x.tooth, maxDepth(x)])), [exam]);
  const selectedRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => { selectedRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [tooth]);

  const cell = (fdi: number) => {
    const absent = isToothAbsent(state, fdi) || exam?.teeth.find((x) => x.tooth === fdi)?.status === 'missing';
    const replaced = !absent && isReplaced(state, exam, fdi);
    const level = severity.get(fdi);
    const depth = depths.get(fdi);
    const status = absent ? t('strip.absent') : replaced ? t('strip.replaced') : level ? t(`strip.${level}`) : t('strip.clear');
    return (
      <button key={fdi} ref={tooth === fdi ? selectedRef : undefined} type="button" onClick={() => onSelect(fdi)} aria-pressed={tooth === fdi}
        aria-label={t('strip.tooth', { fdi, status })} title={t('strip.tooth', { fdi, status })}
        className={cn('relative flex h-8 min-w-[30px] flex-1 flex-col items-center justify-center rounded-md border border-transparent text-xs font-medium tabular-nums transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          absent && 'text-muted-foreground/60 line-through', replaced && 'border-dashed border-muted-foreground/40',
          tooth === fdi && 'border-primary bg-primary/10 text-primary dark:bg-primary dark:text-primary-foreground')}>
        {fdi}
        {module === 'perio' && depth != null
          ? <span className="mt-0.5 h-1 rounded-full" style={{ width: `${Math.min(100, depth * 10)}%`, background: depthColor(depth) }} />
          : <span className={cn('mt-0.5 h-1.5 w-1.5 rounded-full', level === 'high' ? 'bg-red-500' : level === 'medium' ? 'bg-amber-500' : 'bg-transparent')} />}
      </button>
    );
  };

  const row = (teeth: number[], label: string) => (
    <div className="flex min-w-[500px] flex-1 items-center" role="group" aria-label={label}>
      {teeth.slice(0, 8).map(cell)}<span className="mx-1 h-5 w-px shrink-0 bg-border" />{teeth.slice(8).map(cell)}
    </div>
  );
  return (
    <nav className="flex shrink-0 gap-x-4 overflow-x-auto border-t bg-card px-2 py-1 2xl:flex-row" aria-label={t('strip.label')} data-help-id={composeHelpId(helpScope, 'section', 'dental3d-tooth-strip')}>
      {row(PERIO_UPPER, t('strip.upper'))}
      {row(PERIO_LOWER, t('strip.lower'))}
    </nav>
  );
}
