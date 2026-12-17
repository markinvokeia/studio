'use client';

import * as React from 'react';
import { CalendarClock, ExternalLink, Maximize2, Minimize2, TriangleAlert, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

import { daysUntilDue } from '@/components/lab-orders/lab-order-shared';
import { LabField, LabFields, LabNote, LabSpecFields } from '@/components/lab-requests/lab-detail-fields';
import { LabRequestFileList } from '@/components/lab-requests/lab-request-files';
import { LabSegmentBadge } from '@/components/lab-requests/lab-request-shared';

import { usePermissions } from '@/hooks/usePermissions';
import { getErrorMessage } from '@/lib/error-utils';
import { cn, formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
import { isAbortError } from '@/services/api';
import { fetchLabWorkOrder } from '@/services/lab-requests';

import { LAB_REQUESTS_PERMISSIONS } from '@/constants/permissions';
import type { LabWorkOrderDetail } from '@/lib/types';

const SECTION = 'min-w-0 space-y-3 rounded-xl border bg-card p-3';
const SECTION_TITLE = 'text-sm font-semibold';

/** Entrega de una orden de trabajo, en rojo si ya pasó. */
export function LabWorkOrderDueDate({ date, isOverdue }: { date: string | null; isOverdue: boolean }) {
  const t = useTranslations('LabWorkOrdersPage');
  if (!date) return <span className="whitespace-nowrap text-muted-foreground">{t('noDate')}</span>;
  return (
    <span className={cn('whitespace-nowrap', isOverdue && 'font-medium text-destructive')}>
      {formatDisplayDate(date)}{isOverdue && ` · ${t('overdue')}`}
    </span>
  );
}

/** Aviso de la lista: cuánto falta para la entrega. La fecha exacta va en el tooltip. */
export function LabWorkOrderDueNote({ date, isOverdue }: { date: string | null; isOverdue: boolean }) {
  const t = useTranslations('LabWorkOrdersPage');
  if (!date) return <span className="text-[11px] text-muted-foreground">{t('noDate')}</span>;
  const days = daysUntilDue(date);
  const Icon = isOverdue ? TriangleAlert : CalendarClock;
  const text = isOverdue ? t('dueNote.overdue', { count: Math.max(1, -days) })
    : days <= 0 ? t('dueNote.today')
      : t('dueNote.inDays', { count: days });
  return (
    <span
      title={formatDisplayDate(date)}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap text-[11px]',
        isOverdue ? 'font-semibold text-destructive' : days <= 0 ? 'font-semibold text-amber-700 dark:text-amber-400' : 'text-muted-foreground',
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {text}
    </span>
  );
}

interface LabWorkOrderDetailPanelProps {
  orderId: string;
  /** Cambia al actualizar la lista: se vuelve a cargar. */
  reloadKey: number;
  onClose: () => void;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  /** Dentro de un Sheet (tablero): sin marco propio. */
  frameless?: boolean;
}

/**
 * Detalle de una orden de trabajo, con el mismo estilo que el de la solicitud: para quién es y en qué
 * estado está, siempre a la vista; después los datos, el trabajo y sus archivos. Solo lectura.
 */
export function LabWorkOrderDetailPanel({ orderId, reloadKey, onClose, isExpanded, onToggleExpanded, frameless = false }: LabWorkOrderDetailPanelProps) {
  const t = useTranslations('LabWorkOrdersPage.detail');
  const tPage = useTranslations('LabWorkOrdersPage');
  const tRequests = useTranslations('LabRequestsPage');
  const locale = useLocale();
  const { hasPermission } = usePermissions();

  const [detail, setDetail] = React.useState<LabWorkOrderDetail | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [retryKey, setRetryKey] = React.useState(0);

  React.useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    fetchLabWorkOrder(orderId, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setDetail(data); })
      .catch((error) => { if (!isAbortError(error)) setLoadError(getErrorMessage(error)); });
    return () => controller.abort();
  }, [orderId, reloadKey, retryKey]);

  return (
    <Card className={cn('flex h-full flex-col border-0 shadow-none [container-type:inline-size]', frameless ? 'rounded-none' : 'lg:border lg:shadow-sm')}>
      <header data-help-id="lab-work-orders.section.detail" className="flex flex-none items-start gap-2 border-b p-4 pb-3">
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="font-mono text-base font-semibold tabular-nums">{detail?.work_order_number ?? (loadError ? '—' : t('loading'))}</h2>
          {detail && (
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <p className="min-w-0 break-words">
                <span className="sr-only">{t('patient')}: </span>
                <span className="font-medium">{detail.patient_name || tPage('noPatient')}</span>
                {detail.patient_document && <span className="text-muted-foreground"> · {detail.patient_document}</span>}
              </p>
              <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-muted-foreground">
                <span className="sr-only">{t('doctor')}: </span>
                {detail.doctor_name} <LabSegmentBadge segment={detail.customer_segment} />
              </div>
              <Badge className="whitespace-nowrap">{tPage(`status.${detail.status}`)}</Badge>
              {detail.due_date && <LabWorkOrderDueNote date={detail.due_date} isOverdue={detail.is_overdue} />}
            </div>
          )}
        </div>
        <div className="flex flex-none items-center">
          <Button variant="ghost" size="icon" className="hidden h-8 w-8 text-muted-foreground lg:inline-flex" aria-label={isExpanded ? t('restore') : t('expand')} title={isExpanded ? t('restore') : t('expand')} onClick={onToggleExpanded}>
            {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive" aria-label={t('close')} onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>
      </header>

      <div className="relative min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
        {loadError && (
          <Alert variant="destructive">
            <TriangleAlert className="h-4 w-4" />
            <AlertDescription className="flex flex-wrap items-center gap-3">
              <span>{loadError}</span>
              <Button size="sm" variant="outline" onClick={() => setRetryKey((k) => k + 1)}>{tPage('retry')}</Button>
            </AlertDescription>
          </Alert>
        )}
        {!detail && !loadError && (
          <div className="space-y-3">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}

        {detail && (
          <>
            <section data-help-id="lab-work-orders.section.data" className={SECTION}>
              <h3 className={SECTION_TITLE}>{t('sectionData')}</h3>
              <LabFields>
                <LabField label={t('responsible')}>{detail.responsible_name}</LabField>
                <LabField label={t('due')}><LabWorkOrderDueDate date={detail.due_date} isOverdue={detail.is_overdue} /></LabField>
                <LabField label={t('assigned')}>
                  {detail.assigned_by_name
                    ? t('assignedBy', { date: formatUtcDateTime(detail.assigned_at), name: detail.assigned_by_name })
                    : formatUtcDateTime(detail.assigned_at)}
                </LabField>
                <LabField label={t('request')}>
                  {hasPermission(LAB_REQUESTS_PERMISSIONS.VIEW_MENU)
                    ? <Link data-help-id="lab-work-orders.btn.request" href={`/${locale}/lab-requests?request=${encodeURIComponent(detail.request_id)}`} className="text-primary hover:underline">{detail.request_number}</Link>
                    : detail.request_number}
                </LabField>
                {detail.study_order_number && <LabField label={t('studyOrder')}>{detail.study_order_number}</LabField>}
                <LabField label={t('sede')}>{detail.received_at_lab ? tRequests('laboratory') : detail.sede_name || '—'}</LabField>
              </LabFields>
              {detail.internal_notes && <LabNote label={t('notes')} text={detail.internal_notes} />}
            </section>

            {/* Con ancho de sobra, los archivos van al lado del trabajo. */}
            <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 [@container_(min-width:56rem)]:grid-cols-[minmax(0,1fr)_20rem]">
              <section data-help-id="lab-work-orders.section.work" className={SECTION}>
                <div>
                  <h3 className={SECTION_TITLE}>{t('sectionWork')}</h3>
                  <p className="mt-1 break-words text-base font-semibold">{detail.product_name}</p>
                </div>
                <LabFields>
                  <LabField label={t('quantity')}>{detail.quantity}</LabField>
                  <LabField label={t('origin')}>{tRequests(`origin.${detail.origin}`)}</LabField>
                  <LabField label={t('family')}>{detail.family_name}</LabField>
                  <LabSpecFields specifications={detail.specifications_text} teeth={detail.teeth} teethLabel={t('teeth')} />
                </LabFields>
                {detail.indications && <LabNote label={t('indications')} text={detail.indications} />}
              </section>

              <section data-help-id="lab-work-orders.section.files" className={SECTION}>
                <h3 className={SECTION_TITLE}>{t('sectionFiles')}</h3>
                {detail.attachments.length === 0 && detail.external_links.length === 0 && <p className="text-sm text-muted-foreground">{tRequests('files.empty')}</p>}
                <LabRequestFileList requestId={detail.request_id} attachments={detail.attachments} canEdit={false} onChanged={() => undefined} />
                {detail.external_links.map((link, i) => (
                  <a key={`${link.url}-${i}`} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-md border px-2 py-1.5 text-sm text-primary hover:underline">
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{link.label || link.url}</span>
                  </a>
                ))}
              </section>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
