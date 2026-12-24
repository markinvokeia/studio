'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';
import { ChevronRight } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useHelpScope } from '@/components/help/help-scope';
import { getToothKind, surfaceLetter } from '@/components/users/dental-record/odontogram-catalog';
import { useConditionLabel } from '@/components/users/dental-record/tooth-inspector';
import { composeHelpId } from '@/lib/help/help-id';
import { cn } from '@/lib/utils';

import type { Finding, FindingReason, Severity } from '@/lib/dental3d/clinical';

const FIRST = 4;
export const SEVERITY_DOT: Record<Severity, string> = { high: 'bg-red-600', medium: 'bg-amber-500' };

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

/** «Primer molar inferior derecho» */
export function useToothName() {
  const t = useTranslations('Dental3d.clinical');
  const tRecord = useTranslations('DentalRecord');
  return React.useCallback((fdi: number) => {
    const kind = getToothKind(fdi);
    return t('toothName', { kind: kind ? tRecord(`toothNames.${kind}`) : tRecord('board.piece', { tooth: fdi }), side: t(`side.q${Math.floor(fdi / 10)}`) });
  }, [t, tRecord]);
}

/** Los dientes con algo por atender, primero lo urgente. De cada uno, solo el motivo que más pesa: el resto está en su ficha. */
export function FindingsList({ findings, tooth, onSelect, title }: { findings: Finding[]; tooth: number | null; onSelect: (fdi: number) => void; title?: string }) {
  const t = useTranslations('Dental3d.clinical.findings');
  const helpScope = useHelpScope();
  const reason = useReasonLabel();
  const name = useToothName();
  const [all, setAll] = React.useState(false);
  const row = (f: Finding) => (
    <li key={f.fdi}>
      <button type="button" onClick={() => onSelect(f.fdi)} aria-pressed={tooth === f.fdi}
        className="group flex w-full items-center gap-3 rounded-lg border bg-background px-3 py-2.5 text-left transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold tabular-nums', f.severity === 'high' ? 'bg-red-600 text-white' : 'bg-amber-500/20 text-amber-900 dark:text-amber-200')}>{f.fdi}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium leading-snug">{reason(f.fdi, f.reasons[0])}</span>
          <span className="block text-xs text-muted-foreground">{name(f.fdi)}{f.reasons.length > 1 && ` · ${t('extra', { count: f.reasons.length - 1 })}`}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary" />
      </button>
    </li>
  );
  const urgent = findings.filter((f) => f.severity === 'high');
  const rest = findings.filter((f) => f.severity === 'medium');
  const shown = all ? rest : rest.slice(0, Math.max(FIRST - urgent.length, 2));
  const heading = (severity: Severity, count: number) => (
    <h3 className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"><span className={cn('h-2 w-2 rounded-full', SEVERITY_DOT[severity])} aria-hidden />{t(severity)} <span className="tabular-nums">{count}</span></h3>
  );
  return (
    <section className="space-y-3" data-help-id={composeHelpId(helpScope, 'section', 'dental3d-findings')}>
      {title && <h2 className="text-sm font-semibold">{title}</h2>}
      {!findings.length && <p className="text-sm text-muted-foreground">{t('empty')}</p>}
      {urgent.length > 0 && <div className="space-y-1.5">{heading('high', urgent.length)}<ul className="space-y-1.5">{urgent.map(row)}</ul></div>}
      {rest.length > 0 && <div className="space-y-1.5">{heading('medium', rest.length)}<ul className="space-y-1.5">{shown.map(row)}</ul></div>}
      {(all || shown.length < rest.length) && rest.length > 2 && (
        <Button variant="ghost" size="sm" className="h-8 w-full text-xs" onClick={() => setAll((v) => !v)}>{all ? t('less') : t('more', { count: rest.length - shown.length })}</Button>
      )}
    </section>
  );
}
