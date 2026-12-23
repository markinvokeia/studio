'use client';

import * as React from 'react';
import { CalendarClock, ChevronDown, Paperclip } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

import { daysUntilDue } from '@/components/lab-orders/lab-order-shared';
import { LabWorkOrderDueDate } from '@/components/lab-work-orders/lab-work-order-detail-panel';
import { LabField, LabFields, LabNote, LabSpecFields } from './lab-detail-fields';

import { usePermissions } from '@/hooks/usePermissions';
import { labItemBilling } from '@/lib/lab-billing';
import { cn, formatDisplayDate, formatUtcDateTime } from '@/lib/utils';

import { LAB_WORK_ORDERS_PERMISSIONS } from '@/constants/permissions';
import type { LabRequestItem, LabRequestMissing, LabWorkOrder } from '@/lib/types';

interface LabRequestWorksProps {
  items: LabRequestItem[];
  /** Lo que falta para validar: cada tarjeta cuenta lo suyo (la lista para completarlo está arriba). */
  missing: LabRequestMissing[];
  onShowFiles: () => void;
}

/**
 * Los trabajos de la solicitud, en tarjetas que se pliegan: parte de Detalles. Arranca abierto el
 * primero. Los que ya son órdenes de trabajo muestran su número; los datos de la orden están en su
 * pestaña.
 */
export function LabRequestWorks({ items, missing, onShowFiles }: LabRequestWorksProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const [openIds, setOpenIds] = React.useState<ReadonlySet<string>>(() => new Set(items.slice(0, 1).map((i) => i.id)));
  const allOpen = items.every((i) => openIds.has(i.id));
  const toggle = (id: string) => setOpenIds((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  return (
    <section data-help-id="lab-requests.section.detail-items" className="space-y-2">
      <div className="flex min-h-7 items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{t('works', { count: items.length })}</h3>
        {items.length > 1 && (
          <Button type="button" variant="ghost" size="sm" className="ml-auto h-7 shrink-0 text-xs" onClick={() => setOpenIds(new Set(allOpen ? [] : items.map((i) => i.id)))}>
            {t(allOpen ? 'collapseAll' : 'expandAll')}
          </Button>
        )}
      </div>
      {items.length === 0 && <p className="py-4 text-sm text-muted-foreground">{t('noItems')}</p>}
      {items.map((item, index) => (
        <WorkCard
          key={item.id}
          item={item}
          index={index}
          open={openIds.has(item.id)}
          onToggle={() => toggle(item.id)}
          missing={missing.filter((m) => m.item_id === item.id)}
          onShowFiles={onShowFiles}
        />
      ))}
    </section>
  );
}

interface WorkCardProps extends Omit<LabRequestWorksProps, 'items'> {
  item: LabRequestItem;
  index: number;
  open: boolean;
  onToggle: () => void;
}

function WorkCard({ item, index, open, onToggle, missing, onShowFiles }: WorkCardProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const tPage = useTranslations('LabRequestsPage');
  const contentId = React.useId();
  const billing = labItemBilling(item);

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
              {billing !== 'ok' && billing !== 'no_charge' && (
                <span className="rounded-full border border-amber-500/50 px-2 py-0.5 font-medium text-amber-800 dark:text-amber-300">{tPage('articles.missing')}</span>
              )}
              {item.attachments.length > 0 && (
                <span className="inline-flex items-center gap-1" title={tPage('filesCount', { count: item.attachments.length })}>
                  <Paperclip className="h-3 w-3" aria-hidden="true" />
                  <span aria-hidden="true">{item.attachments.length}</span>
                  <span className="sr-only">{tPage('filesCount', { count: item.attachments.length })}</span>
                </span>
              )}
              {item.work_order && <span className="font-mono font-medium text-foreground">{item.work_order.number}</span>}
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

      <div id={contentId} hidden={!open} className="space-y-3 border-t p-3">
        {(item.specifications_text || item.teeth.length > 0) && (
          <LabFields><LabSpecFields specifications={item.specifications_text} teeth={item.teeth} teethLabel={tPage('item.teeth')} /></LabFields>
        )}
        {item.indications && <LabNote label={tPage('item.indications')} text={item.indications} />}
        {(item.articles.length > 0 || billing !== 'ok' || item.attachments.length > 0) && (
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            {(item.articles.length > 0 || billing !== 'ok') && (
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">{tPage('articles.title')}</p>
                {billing !== 'ok' && <p className="text-xs">{tPage(`articles.status.${billing}`)}</p>}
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

/**
 * Las órdenes de trabajo en las que se convirtieron los trabajos al asignar la solicitud a producción.
 * Solo los trabajos que ya tienen una.
 */
export function LabRequestWorkOrders({ items }: { items: LabRequestItem[] }) {
  return (
    <section data-help-id="lab-requests.section.work-orders" className="space-y-2">
      {items.map((item, index) => item.work_order && (
        <article key={item.id} className="rounded-xl border bg-card p-3 text-sm">
          <h4 className="mb-2 flex flex-wrap items-center gap-2 font-semibold">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{index + 1}</span>
            {item.product_name}
            {item.quantity > 1 && <Badge variant="secondary">×{item.quantity}</Badge>}
          </h4>
          <WorkOrderData order={item.work_order} dueDate={item.due_date} />
        </article>
      ))}
    </section>
  );
}

/** La orden en la que se convirtió el trabajo. */
function WorkOrderData({ order, dueDate }: { order: LabWorkOrder; dueDate: string | null }) {
  const t = useTranslations('LabWorkOrdersPage');
  const locale = useLocale();
  const { hasPermission } = usePermissions();
  return (
    <div data-help-id="lab-requests.section.work-order" className="space-y-2 rounded-lg bg-primary/5 px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {hasPermission(LAB_WORK_ORDERS_PERMISSIONS.VIEW_MENU) ? (
          <Link data-help-id="lab-requests.btn.work-order" href={`/${locale}/lab-work-orders?order=${encodeURIComponent(order.id)}`} className="rounded font-mono font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {order.number}
          </Link>
        ) : <span className="font-mono font-semibold">{order.number}</span>}
        <Badge className="whitespace-nowrap">{t(`status.${order.status}`)}</Badge>
      </div>
      <LabFields>
        <LabField label={t('detail.responsible')}>{order.responsible_name}</LabField>
        <LabField label={t('detail.due')}><LabWorkOrderDueDate date={dueDate} isOverdue={!!dueDate && daysUntilDue(dueDate) < 0} /></LabField>
        <LabField label={t('detail.assigned')}>
          {order.assigned_by_name
            ? t('detail.assignedBy', { date: formatUtcDateTime(order.assigned_at), name: order.assigned_by_name })
            : formatUtcDateTime(order.assigned_at)}
        </LabField>
      </LabFields>
    </div>
  );
}
