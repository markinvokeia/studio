'use client';

import * as React from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

import type { LabRequestMissing } from '@/lib/types';

/**
 * Pasos del formulario de solicitud: Pedido → Trabajos → Revisar, siempre arriba. Dentro de
 * Trabajos hay una pestaña por trabajo, y «Siguiente» las recorre antes de pasar a Revisar.
 * Ningún paso bloquea al siguiente: la solicitud se guarda incompleta.
 */
export type LabStep = 'order' | 'items' | 'review';
/** Lo que se está viendo: un paso o, en Trabajos, uno de ellos. */
export type LabStepKey = 'order' | 'no-items' | 'review' | `item:${string}`;

/**
 *   done        no le falta nada
 *   incomplete  falta algo y ya se pasó por ahí (o la solicitud ya existía)
 *   empty       todavía no se tocó
 */
export type LabStepState = 'done' | 'incomplete' | 'empty';

export interface LabStepStatus {
  state: LabStepState;
  /** Cuántos datos le faltan para validar. */
  missing: number;
}

export interface LabItemTab extends LabStepStatus {
  id: string;
  label: string;
}

/** Dos columnas según el ancho del panel (se puede achicar), no de la ventana. */
export const LAB_TWO_COLUMNS = '[@container_(min-width:56rem)]:grid-cols-[minmax(0,1fr)_20rem]';

export const itemStepKey = (itemId: string): LabStepKey => `item:${itemId}`;

export const labStepOf = (key: LabStepKey): LabStep => (key === 'order' || key === 'review' ? key : 'items');

/** En qué paso se completa lo que falta. */
export function labStepOfMissing(missing: LabRequestMissing, itemIds: string[]): LabStepKey {
  if (missing.item_id && itemIds.includes(missing.item_id)) return itemStepKey(missing.item_id);
  switch (missing.code) {
    case 'doctor':
    case 'patient':
    case 'patient_document':
    case 'sede':
    case 'channel':
      return 'order';
    case 'items':
      return itemIds[0] ? itemStepKey(itemIds[0]) : 'no-items';
    default:
      return 'review';
  }
}

/** En qué campo se completa: el `data-lab-field` de ese campo. */
export function labFieldOfMissing(missing: LabRequestMissing): string {
  switch (missing.code) {
    case 'specification': return `spec:${missing.label ?? ''}`;
    case 'file': return 'files';
    case 'items': return 'product';
    default: return missing.code;
  }
}

/** Dónde abrir el formulario: un paso y, dentro, un campo. */
export interface LabFormTarget {
  step: LabStepKey;
  field?: string;
}

/** Junto al nombre de un campo: el asterisco y, si ya se pasó por ahí sin completarlo, «Falta». */
export function LabRequiredMark({ missing }: { missing?: boolean }) {
  const tWizard = useTranslations('LabRequestsPage.form.wizard');
  return (
    <>
      <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>
      {missing && (
        <span className="ml-1.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-medium leading-none text-amber-800 dark:text-amber-300">
          {tWizard('fieldMissing')}
        </span>
      )}
    </>
  );
}

export const LAB_STEPS: LabStep[] = ['order', 'items', 'review'];

interface StepperProps {
  steps: Record<LabStep, LabStepStatus>;
  current: LabStep;
  onSelect: (step: LabStep) => void;
  /** `inline`: en la cabecera, con números. `bar`: tres tramos con su nombre, para lo angosto. */
  variant: 'inline' | 'bar';
  className?: string;
}

/** Los tres pasos. Se puede saltar a cualquiera. */
export function LabStepper({ steps, current, onSelect, variant, className }: StepperProps) {
  const tWizard = useTranslations('LabRequestsPage.form.wizard');
  const missingText = (step: LabStep) => (steps[step].state === 'incomplete' && steps[step].missing > 0
    ? tWizard('missingCount', { count: steps[step].missing }) : null);

  if (variant === 'bar') {
    const reached = LAB_STEPS.indexOf(current);
    return (
      <nav aria-label={tWizard('steps')} className={cn('grid flex-none grid-cols-3 gap-2 border-b px-4', className)}>
        {LAB_STEPS.map((step, index) => {
          const isCurrent = step === current;
          return (
            <button
              key={step}
              type="button"
              onClick={() => onSelect(step)}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex min-h-11 flex-col justify-center gap-1.5 text-left"
            >
              <span className={cn('h-1 w-full rounded-full', index <= reached ? 'bg-primary' : 'bg-muted-foreground/20')} aria-hidden="true" />
              <span className={cn('flex items-center gap-1 text-xs', isCurrent ? 'font-semibold text-primary' : 'text-muted-foreground')}>
                <span className="truncate">{index + 1}. {tWizard(`step.${step}`)}</span>
                {steps[step].state === 'done' && <Check className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />}
                {missingText(step) && (
                  <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 text-[11px] font-medium tabular-nums text-amber-800 dark:text-amber-300">
                    <span aria-hidden="true">{steps[step].missing}</span>
                    <span className="sr-only">{missingText(step)}</span>
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </nav>
    );
  }

  return (
    <nav data-help-id="lab-requests.section.steps" aria-label={tWizard('steps')} className={cn('flex-none items-center', className)}>
      {LAB_STEPS.map((step, index) => {
        const { state } = steps[step];
        const isCurrent = step === current;
        return (
          <React.Fragment key={step}>
            {index > 0 && <span className="mx-1 h-px w-8 bg-border" aria-hidden="true" />}
            <button
              type="button"
              onClick={() => onSelect(step)}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold tabular-nums',
                  isCurrent ? 'border-primary bg-primary text-primary-foreground'
                    : state === 'done' ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                      : state === 'incomplete' ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                        : 'border-border text-muted-foreground',
                )}
              >
                {state === 'done' && !isCurrent ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <span>
                <span className={cn('block text-sm leading-tight', isCurrent ? 'font-semibold' : 'text-muted-foreground')}>{tWizard(`step.${step}`)}</span>
                {missingText(step) && <span className="block text-[11px] leading-tight text-amber-700 dark:text-amber-400">{missingText(step)}</span>}
              </span>
            </button>
          </React.Fragment>
        );
      })}
    </nav>
  );
}

interface ItemTabsProps {
  items: LabItemTab[];
  activeId: string;
  onSelect: (id: string) => void;
  onAdd: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  disabled?: boolean;
}

/** Los trabajos de la solicitud y lo que se puede hacer con el que se está viendo. */
export function LabItemTabs({ items, activeId, onSelect, onAdd, onDuplicate, onRemove, disabled }: ItemTabsProps) {
  const t = useTranslations('LabRequestsPage.form');
  const tItem = useTranslations('LabRequestsPage.item');
  const tWizard = useTranslations('LabRequestsPage.form.wizard');

  // Que el trabajo actual se vea aunque la tira no entre entera.
  const stripRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const strip = stripRef.current;
    const current = strip?.querySelector<HTMLElement>('[aria-current="true"]');
    if (strip && current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.clientWidth) / 2;
  }, [activeId, items.length]);

  return (
    <div className="flex flex-none items-center gap-2 border-b bg-muted/30 px-4 py-2 sm:px-6">
      <div
        ref={stripRef}
        role="navigation"
        aria-label={t('sectionItems')}
        className="relative flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive || undefined}
              title={item.label}
              className={cn(
                'flex h-9 max-w-[18rem] shrink-0 items-center gap-2 rounded-lg border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isActive ? 'border-primary/50 bg-primary/10 font-semibold text-foreground' : 'border-border bg-card text-muted-foreground hover:bg-muted',
              )}
            >
              <span className="truncate">{item.label}</span>
              {item.state === 'done' && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />}
              {item.state === 'incomplete' && item.missing > 0 && (
                <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 text-[11px] font-medium tabular-nums text-amber-800 dark:text-amber-300" title={tWizard('missingCount', { count: item.missing })}>
                  <span aria-hidden="true">{item.missing}</span>
                  <span className="sr-only">{tWizard('missingCount', { count: item.missing })}</span>
                </span>
              )}
            </button>
          );
        })}
        <Button type="button" variant="ghost" size="sm" data-help-id="lab-requests.btn.add-item" className="h-9 shrink-0 gap-1.5 text-primary hover:text-primary" onClick={onAdd} disabled={disabled}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t('addItem')}
        </Button>
      </div>
      <div className="flex shrink-0 items-center">
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9" aria-label={tItem('duplicate')} title={tItem('duplicate')} onClick={onDuplicate} disabled={disabled}>
          <Copy className="h-4 w-4" />
        </Button>
        <Button type="button" variant="ghost" size="icon" className="h-9 w-9 hover:bg-destructive/10 hover:text-destructive" aria-label={tItem('remove')} title={tItem('remove')} onClick={onRemove} disabled={disabled}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
