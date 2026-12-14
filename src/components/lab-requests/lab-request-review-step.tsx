'use client';

import * as React from 'react';
import { ChevronRight, CircleCheck, Pencil, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { LAB_SEDE, type LabRequestFormValues } from './lab-request-schema';
import { useLabMissingText } from './lab-request-shared';
import { itemStepKey, labStepOfMissing, type LabStepKey } from './lab-request-wizard';

import { findLabProduct } from '@/lib/lab-requests';
import { formatDisplayDate } from '@/lib/utils';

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
  onGo: (step: LabStepKey) => void;
}

/** Último paso: todo lo cargado, qué falta para validar y desde acá se guarda o se valida. */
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

  return (
    <div className="space-y-5">
      <div
        data-help-id="lab-requests.section.missing"
        className={missing.length === 0
          ? 'rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3'
          : 'space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3'}
      >
        {missing.length === 0 ? (
          <p className="flex items-center gap-2 text-sm font-medium"><CircleCheck className="h-4 w-4 text-emerald-600" />{t('complete')}</p>
        ) : (
          <>
            <p className="flex items-center gap-2 text-sm font-medium"><TriangleAlert className="h-4 w-4 text-amber-600" />{t('missingTitle', { count: missing.length })}</p>
            <ul className="space-y-0.5">
              {missing.map((m, i) => (
                <li key={`${m.code}-${m.item_id ?? ''}-${i}`}>
                  <button
                    type="button"
                    onClick={() => onGo(labStepOfMissing(m, itemIds))}
                    className="group flex w-full items-center gap-1 rounded px-1 py-0.5 text-left text-sm hover:bg-amber-500/15"
                  >
                    <span className="min-w-0 flex-1">{missingText(m)}</span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-50 group-hover:opacity-100" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">{t('missingHint')}</p>
          </>
        )}
      </div>

      <ReviewCard title={t('sectionPeople')} editLabel={tWizard('edit')} onEdit={() => onGo('people')}>
        <Row label={t('doctor')} value={values.doctor_name || none} />
        <Row label={t('patient')} value={values.patient_name || none} />
        <Row label={t('patientDocument')} value={values.patient_document || none} />
      </ReviewCard>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">{t('sectionItems')}</h3>
        {values.items.length === 0 && (
          <button type="button" onClick={() => onGo('no-items')} className="w-full rounded-xl border border-dashed p-3 text-left text-sm text-muted-foreground hover:bg-muted/40">
            {tWizard('noItems')}
          </button>
        )}
        {values.items.map((item, index) => {
          const product = catalog ? findLabProduct(catalog, item.product_id) : null;
          const itemMissing = missing.filter((m) => m.item_id === item.id).length;
          const files = itemFileCount(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onGo(itemStepKey(item.id))}
              className="group flex w-full items-start gap-3 rounded-xl border bg-card p-3 text-left transition-colors hover:bg-muted/40"
            >
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
              <span className="min-w-0 flex-1 space-y-0.5">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold">{product?.name ?? (item.product_name || tItem('noProduct'))}</span>
                  {item.quantity > 1 && <Badge variant="secondary">×{item.quantity}</Badge>}
                  {item.origin !== 'new' && <Badge variant="outline">{tOrigin(item.origin)}</Badge>}
                  {itemMissing > 0 && (
                    <Badge variant="outline" className="border-amber-500/40 text-amber-700 dark:text-amber-400">
                      {tWizard('missingCount', { count: itemMissing })}
                    </Badge>
                  )}
                </span>
                {item.teeth.length > 0 && <span className="block text-xs text-muted-foreground">{tItem('teeth')}: {item.teeth.join(', ')}</span>}
                {item.indications.trim() && <span className="line-clamp-2 block text-xs text-muted-foreground">{item.indications}</span>}
                <span className="block text-xs text-muted-foreground">
                  {tWizard('fileCount', { count: files })}
                  {item.due_date && ` · ${tItem('dueDate')}: ${formatDisplayDate(item.due_date)}`}
                </span>
              </span>
              <Pencil className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden="true" />
            </button>
          );
        })}
      </section>

      <ReviewCard title={t('sectionOrder')} editLabel={tWizard('edit')} onEdit={() => onGo('order')}>
        <Row label={t('sede')} value={values.sede === LAB_SEDE ? tPage('laboratory') : sedeName || none} />
        <Row label={t('channel')} value={values.channel ? tChannel(values.channel) : none} />
        <Row label={t('requiredDate')} value={values.required_date ? formatDisplayDate(values.required_date) : t('requiredDateHint')} />
        <Row label={t('agreement')} value={agreementName ?? t('agreementNone')} />
        {studyOrderNumber && <Row label={t('studyOrder')} value={studyOrderNumber} />}
        <Row label={t('generalFiles')} value={tWizard('fileCount', { count: generalFileCount })} />
        {values.external_links.length > 0 && <Row label={tWizard('links')} value={String(values.external_links.length)} />}
        {values.internal_notes.trim() && <Row label={t('notes')} value={values.internal_notes} />}
      </ReviewCard>
    </div>
  );
}

function ReviewCard({ title, editLabel, onEdit, children }: { title: string; editLabel: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border bg-card">
      <div className="flex items-center gap-2 border-b px-3 py-2">
        <h3 className="flex-1 text-sm font-semibold">{title}</h3>
        <Button type="button" variant="ghost" size="sm" className="h-7 gap-1.5 text-xs" onClick={onEdit}>
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          {editLabel}
        </Button>
      </div>
      <dl className="grid gap-x-4 gap-y-1.5 p-3 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">{children}</dl>
    </section>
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
