'use client';

import * as React from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Dialog, DialogCancelButton, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Form } from '@/components/ui/form';

import { LabSaveErrorAlert } from './lab-catalog-panel';
import { LabProductFields, LabProductLevels } from './lab-product-fields';
import { LAB_PRODUCT_FIELDS, LAB_PRODUCT_SECTIONS, useLabProductForm, type LabProductSection } from './use-lab-product-form';

import { cn } from '@/lib/utils';

import type { LabCatalog } from '@/lib/types';

const STEPS = [...LAB_PRODUCT_SECTIONS, 'review'] as const;
type Step = (typeof STEPS)[number];
const LAST = STEPS.length - 1;

interface LabProductWizardProps {
  catalog: LabCatalog;
  /** Familia propuesta. */
  familyId: number | null;
  onClose: () => void;
  /** Creado: la página recarga el catálogo y abre el producto. */
  onSaved: (id: number) => Promise<void>;
  /** Vuelve a leer el catálogo; lo que se está cargando se conserva. */
  onReload: () => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  onManageFamilies: () => void;
}

/** Alta de un producto, paso a paso. Nada se guarda hasta el último. */
export function LabProductWizard({ catalog, familyId, onClose, onSaved, onReload, onDirtyChange, onManageFamilies }: LabProductWizardProps) {
  const t = useTranslations('LabCatalogPage.product');
  const [current, setCurrent] = React.useState(0);
  /** Hasta qué paso se llegó: a esos se puede saltar. */
  const [reached, setReached] = React.useState(0);
  const step: Step = STEPS[current];

  const goTo = (index: number) => { setCurrent(index); setReached((r) => Math.max(r, index)); };
  const goToSection = (section: LabProductSection) => goTo(STEPS.indexOf(section));

  const { form, submit, busy, isDirty, error, clearError, invalidSections } = useLabProductForm({
    catalog, product: null, familyId, onSaved, onDirtyChange, onInvalidSection: goToSection,
  });

  /** Para avanzar, el paso actual tiene que estar bien. Volver, siempre. */
  const move = async (index: number) => {
    if (index > current && step !== 'review' && !(await form.trigger(LAB_PRODUCT_FIELDS[step], { shouldFocus: true }))) return;
    goTo(index);
  };

  const bodyRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { bodyRef.current?.scrollTo({ top: 0 }); }, [current]);

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent maxWidth="4xl" confirmOnClose isDirty={isDirty && !busy} aria-describedby={undefined} className="h-[92vh] sm:h-[min(92vh,46rem)]">
        <DialogHeader><DialogTitle>{t('newTitle')}</DialogTitle></DialogHeader>
        <Stepper current={current} reached={reached} invalid={invalidSections} onSelect={(index) => { void move(index); }} disabled={busy} />
        <Form {...form}>
          <form
            data-help-id="lab-catalog.products.section.wizard"
            noValidate
            className="flex min-h-0 flex-1 flex-col"
            // Enter avanza; solo el último paso guarda.
            onSubmit={(e) => {
              e.stopPropagation();
              if (current === LAST) void submit(e);
              else { e.preventDefault(); void move(current + 1); }
            }}
          >
            <div ref={bodyRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 [container-type:inline-size] sm:p-6">
              <LabProductFields form={form} catalog={catalog} product={null} familyId={familyId} busy={busy} section={step === 'review' ? null : step} onManageFamilies={onManageFamilies} />
              {step === 'review' && (
                <>
                  <p className="text-sm text-muted-foreground">{t('wizard.reviewHint')}</p>
                  <LabProductLevels form={form} catalog={catalog} detailed />
                </>
              )}
              <LabSaveErrorAlert error={error} onReload={async () => { await onReload(); clearError(); }} />
            </div>
            <DialogFooter className="justify-between">
              <DialogCancelButton disabled={busy}>{t('wizard.cancel')}</DialogCancelButton>
              <div className="flex gap-2">
                {current > 0 && (
                  <Button type="button" variant="outline" className="gap-1.5" onClick={() => goTo(current - 1)} disabled={busy}>
                    <ArrowLeft className="h-4 w-4" />{t('wizard.back')}
                  </Button>
                )}
                <Button
                  type="submit"
                  className="gap-1.5"
                  data-help-id={current === LAST ? 'lab-catalog.products.btn.create-product' : 'lab-catalog.products.btn.next-step'}
                  loading={busy}
                  // Un doble clic en «Siguiente» no tiene que terminar en «Crear».
                  onClick={(e) => { if (e.detail > 1) e.preventDefault(); }}
                >
                  {current === LAST ? t('wizard.create') : <>{t('wizard.next')}<ArrowRight className="h-4 w-4" /></>}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

interface StepperProps {
  current: number;
  reached: number;
  invalid: LabProductSection[];
  onSelect: (index: number) => void;
  disabled: boolean;
}

function Stepper({ current, reached, invalid, onSelect, disabled }: StepperProps) {
  const t = useTranslations('LabCatalogPage.product');
  const label = (step: Step) => (step === 'review' ? t('wizard.review') : t(`tabs.${step}`));
  return (
    <nav aria-label={t('wizard.steps')} className="flex-none border-b px-4 py-3 sm:px-6">
      {/* En lo angosto no entran los siete: una barra y el paso actual. */}
      <div className="space-y-1.5 md:hidden">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{t('wizard.progress', { current: current + 1, total: STEPS.length })}</span>
          <span className="font-semibold text-primary">{label(STEPS[current])}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${((current + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      <ol className="hidden md:flex">
        {STEPS.map((step, index) => {
          const isCurrent = index === current;
          const hasError = step !== 'review' && invalid.includes(step);
          const isDone = index < reached && !isCurrent && !hasError;
          return (
            <li key={step} className="relative min-w-0 flex-1">
              {index > 0 && (
                <span aria-hidden="true" className={cn('absolute left-[calc(-50%+1.5rem)] right-[calc(50%+1.5rem)] top-[15px] h-0.5 transition-colors', index <= reached ? 'bg-primary' : 'bg-muted-foreground/20')} />
              )}
              <button
                type="button"
                onClick={() => onSelect(index)}
                disabled={disabled || index > reached}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={label(step)}
                className="group mx-auto flex flex-col items-center gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-8 w-8 items-center justify-center rounded-full border-2 bg-background text-sm font-medium transition-colors',
                    hasError ? 'border-destructive text-destructive'
                      : isDone ? 'border-primary bg-primary text-primary-foreground group-hover:bg-primary/90'
                        : isCurrent ? 'border-primary text-primary'
                          : 'border-muted-foreground/30 text-muted-foreground',
                  )}
                >
                  {isDone ? <Check className="h-4 w-4" /> : index + 1}
                </span>
                <span className={cn('text-center text-xs font-medium leading-tight', hasError ? 'text-destructive' : isCurrent || isDone ? 'text-primary' : 'text-muted-foreground')}>
                  {label(step)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
