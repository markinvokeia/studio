'use client';

import * as React from 'react';
import { Plus, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { useLabMissingText } from './lab-request-shared';

import { cn } from '@/lib/utils';

import type { LabRequestMissing } from '@/lib/types';

/**
 * Pasos del formulario de solicitud: odontólogo y paciente → un paso por trabajo → pedido y
 * archivos → revisión. Ningún paso bloquea al siguiente: la solicitud se guarda incompleta.
 */
export type LabStepKey = 'people' | 'no-items' | 'order' | 'review' | `item:${string}`;
export type LabStepKind = 'people' | 'item' | 'no-items' | 'order' | 'review';

/**
 *   done        verde  — no le falta nada
 *   incomplete  ámbar  — falta algo y ya se pasó por ahí (o la solicitud ya existía)
 *   empty       gris   — todavía no se tocó
 */
export type LabStepState = 'done' | 'incomplete' | 'empty';

export interface LabWizardStep {
  key: LabStepKey;
  kind: LabStepKind;
  label: string;
  state: LabStepState;
  /** Cuántos datos le faltan para validar. */
  missing: number;
}

export const itemStepKey = (itemId: string): LabStepKey => `item:${itemId}`;

/** En qué paso se completa lo que falta. */
export function labStepOfMissing(missing: LabRequestMissing, itemIds: string[]): LabStepKey {
  if (missing.item_id && itemIds.includes(missing.item_id)) return itemStepKey(missing.item_id);
  switch (missing.code) {
    case 'doctor':
    case 'patient':
    case 'patient_document':
      return 'people';
    case 'sede':
    case 'channel':
      return 'order';
    case 'items':
      return itemIds[0] ? itemStepKey(itemIds[0]) : 'no-items';
    default:
      return 'review';
  }
}

const DOT: Record<LabStepState, string> = {
  done: 'bg-emerald-500',
  incomplete: 'bg-amber-500',
  empty: 'bg-muted-foreground/30',
};
const TEXT: Record<LabStepState, string> = {
  done: 'text-emerald-700 dark:text-emerald-400',
  incomplete: 'text-amber-700 dark:text-amber-400',
  empty: 'text-muted-foreground',
};

interface RailProps {
  steps: LabWizardStep[];
  active: LabStepKey;
  onSelect: (key: LabStepKey) => void;
  onAddItem: () => void;
  disabled?: boolean;
}

/**
 * La lista de pasos: columna a la izquierda en pantallas anchas, una tira horizontal en el
 * celular. Los trabajos van agrupados, con «Agregar trabajo» al final del grupo.
 */
export function LabWizardRail({ steps, active, onSelect, onAddItem, disabled }: RailProps) {
  const t = useTranslations('LabRequestsPage.form');
  const tWizard = useTranslations('LabRequestsPage.form.wizard');

  const firstItem = steps.findIndex((s) => s.kind === 'item' || s.kind === 'no-items');
  const lastItem = steps.length - 1 - [...steps].reverse().findIndex((s) => s.kind === 'item' || s.kind === 'no-items');

  // Que el paso actual se vea en la tira del celular.
  const stripRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const strip = stripRef.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current="step"]');
    if (strip && current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.clientWidth) / 2;
  }, [active]);

  const addButton = (compact: boolean) => (
    <button
      type="button"
      data-help-id={compact ? undefined : 'lab-requests.btn.add-item'}
      onClick={onAddItem}
      disabled={disabled}
      className={cn(
        'flex items-center gap-2 rounded-md text-sm text-primary transition-colors hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-50',
        compact ? 'shrink-0 border border-dashed border-primary/40 px-2.5 py-1.5' : 'w-full px-2.5 py-2',
      )}
    >
      <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className={cn(compact && 'sr-only')}>{t('addItem')}</span>
    </button>
  );

  return (
    <>
      {/* Escritorio */}
      <nav
        data-help-id="lab-requests.section.steps"
        aria-label={tWizard('steps')}
        className="hidden w-60 flex-none flex-col gap-0.5 overflow-y-auto border-r bg-violet-50 p-2 dark:bg-violet-950/30 md:flex"
      >
        {steps.map((step, index) => (
          <React.Fragment key={step.key}>
            {index === firstItem && (
              <p className="px-2.5 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t('sectionItems')}</p>
            )}
            <button
              type="button"
              onClick={() => onSelect(step.key)}
              aria-current={step.key === active ? 'step' : undefined}
              className={cn(
                'flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors',
                step.kind === 'item' || step.kind === 'no-items' ? 'pl-4' : '',
                step.key === active ? 'bg-primary/20 ring-1 ring-primary/40' : 'hover:bg-primary/10',
              )}
            >
              <span className={cn('mt-1.5 h-2.5 w-2.5 flex-none rounded-full', DOT[step.state])} aria-hidden="true" />
              <span className={cn('line-clamp-2 flex-1 text-sm leading-snug', TEXT[step.state], step.key === active && 'font-semibold')}>
                {step.label}
              </span>
              {step.state === 'incomplete' && step.missing > 0 && (
                <span
                  className="mt-0.5 grid h-4 min-w-4 flex-none place-items-center rounded-full bg-amber-500/15 px-1 text-[10px] font-medium tabular-nums text-amber-700 dark:text-amber-400"
                  title={tWizard('missingCount', { count: step.missing })}
                >
                  {step.missing}
                  <span className="sr-only">{tWizard('missingCount', { count: step.missing })}</span>
                </span>
              )}
            </button>
            {index === lastItem && <div className="pl-1.5">{addButton(false)}</div>}
            {index === lastItem && <div className="h-2" aria-hidden="true" />}
          </React.Fragment>
        ))}
      </nav>

      {/* Celular */}
      <div
        ref={stripRef}
        role="navigation"
        aria-label={tWizard('steps')}
        className="flex flex-none gap-1.5 overflow-x-auto border-b bg-violet-50 px-3 py-2 [scrollbar-width:none] dark:bg-violet-950/30 md:hidden [&::-webkit-scrollbar]:hidden"
      >
        {steps.map((step, index) => (
          <React.Fragment key={step.key}>
            <button
              type="button"
              onClick={() => onSelect(step.key)}
              aria-current={step.key === active ? 'step' : undefined}
              className={cn(
                'flex max-w-[11rem] shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs transition-colors',
                step.key === active ? 'border-primary/40 bg-primary/20 font-semibold' : 'border-border bg-card',
              )}
            >
              <span className={cn('h-2 w-2 flex-none rounded-full', DOT[step.state])} aria-hidden="true" />
              <span className={cn('truncate', TEXT[step.state])}>{step.label}</span>
            </button>
            {index === lastItem && addButton(true)}
          </React.Fragment>
        ))}
      </div>
    </>
  );
}

/** Lo que falta en el paso que se está viendo. */
export function LabStepMissingNote({ missing }: { missing: LabRequestMissing[] }) {
  const tWizard = useTranslations('LabRequestsPage.form.wizard');
  const text = useLabMissingText();
  if (missing.length === 0) return null;
  return (
    <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p className="min-w-0">{tWizard('stepMissing', { list: missing.map((m) => text(m, false)).join(' · ') })}</p>
    </div>
  );
}
