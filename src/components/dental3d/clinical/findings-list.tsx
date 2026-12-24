'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { useHelpScope } from '@/components/help/help-scope';
import { surfaceLetter } from '@/components/users/dental-record/odontogram-catalog';
import { useConditionLabel } from '@/components/users/dental-record/tooth-inspector';
import { composeHelpId } from '@/lib/help/help-id';
import { cn } from '@/lib/utils';

import type { Finding, FindingReason } from '@/lib/dental3d/clinical';

const FIRST = 6;

export function useReasonLabel() {
  const t = useTranslations('Dental3d.clinical.reasons');
  const label = useConditionLabel();
  const tImage = useTranslations('Dental3d.image');
  return React.useCallback((fdi: number, r: FindingReason) => {
    switch (r.kind) {
      case 'mark': return r.mark.surface ? `${label(r.mark.condition)} (${surfaceLetter(fdi, r.mark.surface)})` : label(r.mark.condition);
      case 'pocket': return t(r.bleeding ? 'pocketBleeding' : 'pocket', { mm: r.mm });
      case 'suppuration': return t('suppuration');
      case 'furcation': return t('furcation', { grade: r.grade });
      case 'mobility': return t('mobility', { grade: r.grade });
      case 'worsening': return t('worsening', { mm: r.mm });
      case 'image': return r.finding.kind === 'other' && r.finding.note ? r.finding.note : tImage(`kind.${r.finding.kind}`);
    }
  }, [t, tImage, label]);
}

/** Lo pendiente de todos los módulos junto, de lo más a lo menos importante; un clic lleva al diente. */
export function FindingsList({ findings, tooth, onSelect }: { findings: Finding[]; tooth: number | null; onSelect: (fdi: number) => void }) {
  const t = useTranslations('Dental3d.clinical.findings');
  const helpScope = useHelpScope();
  const reason = useReasonLabel();
  const [all, setAll] = React.useState(false);
  const shown = all ? findings : findings.slice(0, FIRST);
  return (
    <section className="space-y-1.5" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-findings')}>
      <h2 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">{t('title')}<span className="font-normal text-muted-foreground">{findings.length}</span></h2>
      {findings.length === 0 && <p className="text-xs text-muted-foreground">{t('empty')}</p>}
      <ul className="space-y-1">
        {shown.map((f) => (
          <li key={f.fdi}>
            <button type="button" onClick={() => onSelect(f.fdi)} aria-pressed={tooth === f.fdi}
              className={cn('flex w-full items-start gap-2 rounded-md border px-2 py-1.5 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', tooth === f.fdi && 'border-primary bg-primary/5 dark:bg-primary/40')}>
              <span className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
                <span className={cn('h-2 w-2 rounded-full', f.severity === 'high' ? 'bg-red-500' : 'bg-amber-500')} role="img" aria-label={t(f.severity)} />{f.fdi}
              </span>
              <span className="min-w-0 flex-1 text-xs leading-5 text-muted-foreground">{f.reasons.map((r) => reason(f.fdi, r)).join(' · ')}</span>
            </button>
          </li>
        ))}
      </ul>
      {findings.length > FIRST && (
        <Button variant="ghost" size="sm" className="h-7 w-full text-xs" onClick={() => setAll((v) => !v)}>{all ? t('less') : t('more', { count: findings.length - FIRST })}</Button>
      )}
    </section>
  );
}
