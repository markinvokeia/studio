'use client';

import * as React from 'react';
import { CalendarClock, ChevronDown, Paperclip } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { useLabMissingText } from './lab-request-shared';

import { usePermissions } from '@/hooks/usePermissions';
import { labSpecPairs } from '@/lib/lab-requests';
import { cn, formatDisplayDate, formatUtcDateTime } from '@/lib/utils';

import { LAB_WORK_ORDERS_PERMISSIONS } from '@/constants/permissions';
import type { LabRequestItem, LabRequestMissing } from '@/lib/types';

interface LabRequestWorksProps {
  items: LabRequestItem[];
  missing: LabRequestMissing[];
  /** Lleva al campo del formulario; sin él (no se puede editar) lo que falta es solo texto. */
  onComplete?: (missing: LabRequestMissing) => void;
  onShowFiles: () => void;
}

/** Los trabajos de la solicitud, en tarjetas que se pliegan. Arranca abierto el primero. */
export function LabRequestWorks({ items, missing, onComplete, onShowFiles }: LabRequestWorksProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const [openIds, setOpenIds] = React.useState<ReadonlySet<string>>(() => new Set(items.slice(0, 1).map((i) => i.id)));
  const allOpen = items.every((i) => openIds.has(i.id));
  const toggle = (id: string) => setOpenIds((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  return (
    <div data-help-id="lab-requests.section.detail-items" className="space-y-2">
      {items.length === 0 && <p className="py-4 text-sm text-muted-foreground">{t('noItems')}</p>}
      {items.length > 1 && (
        <div className="flex justify-end">
          <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setOpenIds(new Set(allOpen ? [] : items.map((i) => i.id)))}>
            {t(allOpen ? 'collapseAll' : 'expandAll')}
          </Button>
        </div>
      )}
      {items.map((item, index) => (
        <WorkCard
          key={item.id}
          item={item}
          index={index}
          open={openIds.has(item.id)}
          onToggle={() => toggle(item.id)}
          missing={missing.filter((m) => m.item_id === item.id)}
          onComplete={onComplete}
          onShowFiles={onShowFiles}
        />
      ))}
    </div>
  );
}

interface WorkCardProps extends Omit<LabRequestWorksProps, 'items'> {
  item: LabRequestItem;
  index: number;
  open: boolean;
  onToggle: () => void;
}

function WorkCard({ item, index, open, onToggle, missing, onComplete, onShowFiles }: WorkCardProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const tPage = useTranslations('LabRequestsPage');
  const locale = useLocale();
  const { hasPermission } = usePermissions();
  const missingText = useLabMissingText();
  const contentId = React.useId();

  const specs = labSpecPairs(item.specifications_text);
  if (item.teeth.length > 0) specs.push({ label: tPage('item.teeth'), value: item.teeth.join(', ') });
  const order = item.work_order;

  return (
    <article className="rounded-xl border bg-card text-sm">
      <h4>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={contentId}
          onClick={onToggle}
          className="flex w-full items-start gap-2.5 rounded-xl p-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex min-w-0 flex-1 basis-40 flex-wrap items-center gap-1.5 font-semibold">
              {item.product_name}
              {item.quantity > 1 && <Badge variant="secondary">×{item.quantity}</Badge>}
              {item.origin !== 'new' && <Badge variant="outline">{tPage(`origin.${item.origin}`)}</Badge>}
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-normal text-muted-foreground">
              {missing.length > 0 && (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300">{tPage('form.wizard.missingCount', { count: missing.length })}</span>
              )}
              {item.attachments.length > 0 && (
                <span className="inline-flex items-center gap-1" title={tPage('filesCount', { count: item.attachments.length })}>
                  <Paperclip className="h-3 w-3" aria-hidden="true" />
                  <span aria-hidden="true">{item.attachments.length}</span>
                  <span className="sr-only">{tPage('filesCount', { count: item.attachments.length })}</span>
                </span>
              )}
              {item.due_date && (
                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                  <CalendarClock className="h-3 w-3" aria-hidden="true" />
                  {formatDisplayDate(item.due_date)}
                </span>
              )}
            </span>
          </span>
          <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </button>
      </h4>

      {/* Ya asignada, lo primero es en qué orden quedó: se ve aunque esté plegada. */}
      {order && (
        <p data-help-id="lab-requests.section.work-order" className="mx-3 mb-3 flex flex-wrap items-baseline gap-x-2 rounded-lg bg-primary/5 px-3 py-2">
          {hasPermission(LAB_WORK_ORDERS_PERMISSIONS.VIEW_MENU) ? (
            <Link href={`/${locale}/lab-work-orders?order=${encodeURIComponent(order.id)}`} className="font-mono font-semibold text-primary hover:underline">{order.number}</Link>
          ) : <span className="font-mono font-semibold">{order.number}</span>}
          <span>{order.responsible_name}</span>
          <span className="text-xs text-muted-foreground">{t('since', { date: formatUtcDateTime(order.assigned_at) })}</span>
        </p>
      )}

      <div id={contentId} hidden={!open} className="space-y-3 border-t p-3">
        {specs.length > 0 && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 [@container_(min-width:40rem)]:grid-cols-3">
            {specs.map((spec, i) => (
              <div key={`${spec.label}-${i}`} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{spec.label}</dt>
                <dd className="break-words">{spec.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {item.indications && (
          <div className="rounded-lg bg-muted/40 px-3 py-2">
            <p className="text-xs text-muted-foreground">{tPage('item.indications')}</p>
            <p className="whitespace-pre-wrap break-words">{item.indications}</p>
          </div>
        )}
        {missing.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-amber-800 dark:text-amber-300">{tPage('form.wizard.fieldMissing')}:</span>
            {missing.map((m, i) => (onComplete ? (
              <button
                key={`${m.code}-${i}`}
                type="button"
                onClick={() => onComplete(m)}
                className="min-h-7 rounded-md border border-amber-500/40 px-2 text-left text-xs transition-colors hover:bg-amber-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {missingText(m, false)}
              </button>
            ) : <span key={`${m.code}-${i}`} className="text-xs">{missingText(m, false)}</span>))}
          </div>
        )}
        {(item.articles.length > 0 || item.attachments.length > 0) && (
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            {item.articles.length > 0 && (
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{tPage('articles.title')}</p>
                <ul className="text-xs">
                  {item.articles.map((a) => (
                    <li key={a.service_id}><span className="font-mono">{a.code}</span> {a.name}{a.quantity !== 1 && ` ×${a.quantity}`}</li>
                  ))}
                </ul>
              </div>
            )}
            {item.attachments.length > 0 && (
              <Button type="button" variant="outline" size="sm" className="ml-auto h-8 gap-1.5" onClick={onShowFiles}>
                <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                {t('showFiles', { count: item.attachments.length })}
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
