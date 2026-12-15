'use client';

import * as React from 'react';
import { CircleCheck, Pencil, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { LAB_SEDE, type LabRequestFormValues } from './lab-request-schema';
import { useLabMissingText } from './lab-request-shared';
import { itemStepKey, labFieldOfMissing, labStepOfMissing, type LabStepKey } from './lab-request-wizard';

import { findLabProduct } from '@/lib/lab-requests';
import { cn, formatDisplayDate } from '@/lib/utils';

import type { LabCatalog, LabRequestMissing } from '@/lib/types';

export interface LabRequestReviewStepProps {
  values: LabRequestFormValues;
  catalog: LabCatalog | null;
  missing: LabRequestMissing[];
  /** Nombres ya resueltos por el formulario. */
  sedeName: string;
  agreementName: string | null;
  studyOrderNumber: string | null;
  /** Archivos (subidos + por subir) de toda la solicitud y de cada trabajo. */
  generalFileCount: number;
  itemFileCount: (itemId: string) => number;
  /** Lleva al paso y, si se indica, al campo. */
  onGo: (step: LabStepKey, field?: string) => void;
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Último paso: lo que falta, agrupado por dónde se completa, y el resumen de lo cargado. */
export function LabRequestReviewStep({
  values, catalog, missing, sedeName, agreementName, studyOrderNumber, generalFileCount, itemFileCount, onGo,
}: LabRequestReviewStepProps) {
  const t = useTranslations('LabRequestsPage.form');
  const tWizard = useTranslations('LabRequestsPage.form.wizard');
  const tItem = useTranslations('LabRequestsPage.item');
  const tOrigin = useTranslations('LabRequestsPage.origin');
  const tChannel = useTranslations('LabRequestsPage.channel');
  const tPage = useTranslations('LabRequestsPage');
  const missingText = useLabMissingText();
  const itemIds = values.items.map((i) => i.id);
  const none = tWizard('empty');
  const itemName = (index: number) => {
    const item = values.items[index];
    return (catalog && findLabProduct(catalog, item.product_id)?.name) || item.product_name || tItem('noProduct');
  };

  const groups = new Map<LabStepKey, LabRequestMissing[]>();
  missing.forEach((m) => {
    const key = labStepOfMissing(m, itemIds);
    groups.set(key, [...(groups.get(key) ?? []), m]);
  });
  const groupTitle = (key: LabStepKey) => {
    if (key === 'order') return tWizard('step.order');
    const index = key.startsWith('item:') ? itemIds.indexOf(key.slice(5)) : -1;
    return index >= 0 ? `${index + 1}. ${itemName(index)}` : tWizard('step.items');
  };

  return (
    <div data-help-id="lab-requests.step.review" className="space-y-6">
      <div
        data-help-id="lab-requests.section.missing"
        className={cn('rounded-xl border p-4', missing.length === 0 ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-amber-500/30 bg-amber-500/10')}
      >
        {missing.length === 0 ? (
          <p className="flex items-center gap-2 text-sm font-medium"><CircleCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />{t('complete')}</p>
        ) : (
          <>
            <p className="flex items-center gap-2 text-sm font-medium"><TriangleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />{t('missingTitle', { count: missing.length })}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{t('missingHint')}</p>
            <dl className="mt-3 grid gap-x-4 gap-y-1 [@container_(min-width:36rem)]:grid-cols-[minmax(8rem,14rem)_minmax(0,1fr)] [@container_(min-width:36rem)]:gap-y-2">
              {Array.from(groups, ([key, list]) => (
                <React.Fragment key={key}>
                  <dt className="pt-1.5 text-sm font-medium">{groupTitle(key)}</dt>
                  <dd className="flex flex-wrap gap-1.5">
                    {list.map((m, i) => (
                      <button
                        key={`${m.code}-${m.label ?? m.kind ?? ''}-${i}`}
                        type="button"
                        onClick={() => onGo(key, labFieldOfMissing(m))}
                        className="min-h-8 rounded-md border border-amber-500/40 bg-card px-2.5 py-1 text-left text-sm transition-colors hover:border-amber-600 hover:bg-amber-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {capitalize(missingText(m, false))}
                      </button>
                    ))}
                  </dd>
                </React.Fragment>
              ))}
            </dl>
          </>
        )}
      </div>

      <div className="grid gap-x-8 gap-y-6 [@container_(min-width:56rem)]:grid-cols-[minmax(0,1fr)_24rem]">
        <section className="space-y-2">
          <h3 className="flex h-8 items-center text-sm font-semibold">{t('sectionItems')}</h3>
          {values.items.length === 0 && (
            <button type="button" onClick={() => onGo('no-items')} className="w-full rounded-xl border border-dashed p-3 text-left text-sm text-muted-foreground hover:bg-muted/40">
              {tWizard('noItems')}
            </button>
          )}
          {values.items.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onGo(itemStepKey(item.id))}
              className="flex w-full items-start gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold">{itemName(index)}</span>
                  {item.quantity > 1 && <Badge variant="secondary">×{item.quantity}</Badge>}
                  {item.origin !== 'new' && <Badge variant="outline">{tOrigin(item.origin)}</Badge>}
                </span>
                {item.teeth.length > 0 && <span className="block text-xs text-muted-foreground">{tItem('teeth')}: {item.teeth.join(', ')}</span>}
                {item.indications.trim() && <span className="line-clamp-2 block text-xs text-muted-foreground">{item.indications}</span>}
                <span className="block text-xs text-muted-foreground">
                  {tWizard('fileCount', { count: itemFileCount(item.id) })}
                  {item.due_date && ` · ${tItem('dueDate')}: ${formatDisplayDate(item.due_date)}`}
                </span>
              </span>
              <Pencil className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            </button>
          ))}
        </section>

        <section className="space-y-2">
          <div className="flex h-8 items-center gap-2">
            <h3 className="flex-1 text-sm font-semibold">{tWizard('step.order')}</h3>
            <Button type="button" variant="ghost" size="sm" className="h-8 gap-1.5 text-xs" onClick={() => onGo('order')}>
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              {tWizard('edit')}
            </Button>
          </div>
          <dl className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-xl border bg-card p-4 text-sm">
            <Row label={t('doctor')} value={values.doctor_name || none} />
            <Row label={t('patient')} value={values.patient_name || none} />
            <Row label={t('patientDocument')} value={values.patient_document || none} />
            <Row label={t('channel')} value={values.channel ? tChannel(values.channel) : none} />
            <Row label={t('sede')} value={values.sede === LAB_SEDE ? tPage('laboratory') : sedeName || none} />
            <Row label={t('requiredDate')} value={values.required_date ? formatDisplayDate(values.required_date) : tWizard('standardDate')} />
            <Row label={t('agreement')} value={agreementName ?? t('agreementNone')} />
            {studyOrderNumber && <Row label={t('studyOrder')} value={studyOrderNumber} />}
            <Row label={t('generalFiles')} value={tWizard('fileCount', { count: generalFileCount })} />
            {values.external_links.length > 0 && <Row label={tWizard('links')} value={String(values.external_links.length)} />}
            {values.internal_notes.trim() && <Row label={t('notes')} value={values.internal_notes} />}
          </dl>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 whitespace-pre-line break-words">{value}</dd>
    </>
  );
}
