'use client';

import * as React from 'react';
import { CalendarClock, ExternalLink, Layers, Maximize2, Minimize2, TriangleAlert, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';

import { daysUntilDue } from '@/components/lab-orders/lab-order-shared';
import { LabRequestFileList } from '@/components/lab-requests/lab-request-files';
import { LabSegmentBadge } from '@/components/lab-requests/lab-request-shared';

import { usePermissions } from '@/hooks/usePermissions';
import { getErrorMessage } from '@/lib/error-utils';
import { cn, formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
import { isAbortError } from '@/services/api';
import { fetchLabWorkOrder } from '@/services/lab-requests';

import { LAB_REQUESTS_PERMISSIONS } from '@/constants/permissions';
import type { LabWorkOrderDetail } from '@/lib/types';

const SECTION_TITLE = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';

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

/** Detalle de una orden de trabajo: lo que hace falta para producirla. Solo lectura. */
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
    <Card className={cn('flex h-full flex-col border-0 shadow-none', frameless ? 'rounded-none' : 'lg:border lg:shadow-sm')}>
      <CardHeader data-help-id="lab-work-orders.section.detail" className="flex-none space-y-0 p-4 pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="header-icon-circle flex-none"><Layers className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <CardTitle className="truncate text-base lg:text-lg">{detail?.work_order_number ?? (loadError ? '—' : t('loading'))}</CardTitle>
            <CardDescription className="truncate text-xs">{detail?.product_name ?? ' '}</CardDescription>
          </div>
          <Button variant="ghost" size="icon" className="hidden h-8 w-8 text-muted-foreground lg:inline-flex" aria-label={isExpanded ? t('restore') : t('expand')} title={isExpanded ? t('restore') : t('expand')} onClick={onToggleExpanded}>
            {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive" aria-label={t('close')} onClick={onClose}>
            <X className="h-5 w-5" />
          </Button>
        </div>
      </CardHeader>
      <Separator />

      <div className="relative min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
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
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-32 w-full" />
          </div>
        )}

        {detail && (
          <>
            <dl className="grid grid-cols-[8rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-2 rounded-xl border border-border bg-card p-3 text-sm">
              <Row label={tPage('columns.status')}><Badge>{tPage(`status.${detail.status}`)}</Badge></Row>
              <Row label={t('responsible')}>{detail.responsible_name}</Row>
              <Row label={t('due')}><LabWorkOrderDueDate date={detail.due_date} isOverdue={detail.is_overdue} /></Row>
              <Row label={t('assigned')}>
                {detail.assigned_by_name
                  ? t('assignedBy', { date: formatUtcDateTime(detail.assigned_at), name: detail.assigned_by_name })
                  : formatUtcDateTime(detail.assigned_at)}
              </Row>
            </dl>

            <section className="space-y-2">
              <h3 className={SECTION_TITLE}>{t('sectionWork')}</h3>
              <p className="font-semibold">{detail.product_name}</p>
              <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
                <Row label={t('family')}>{detail.family_name}</Row>
                <Row label={t('origin')}>{tRequests(`origin.${detail.origin}`)}</Row>
                <Row label={t('quantity')}>{detail.quantity}</Row>
                {detail.specifications_text && <Row label={t('specifications')}>{detail.specifications_text}</Row>}
                {detail.teeth.length > 0 && <Row label={t('teeth')}>{detail.teeth.join(', ')}</Row>}
              </dl>
              {detail.indications && <Note label={t('indications')} text={detail.indications} />}
            </section>

            <section data-help-id="lab-work-orders.section.files" className="space-y-2">
              <h3 className={SECTION_TITLE}>{t('sectionFiles')}</h3>
              {detail.attachments.length === 0 && detail.external_links.length === 0 && <p className="text-sm text-muted-foreground">{tRequests('files.empty')}</p>}
              <LabRequestFileList requestId={detail.request_id} attachments={detail.attachments} canEdit={false} onChanged={() => undefined} />
              {detail.external_links.map((link, i) => (
                <a key={`${link.url}-${i}`} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-sm text-primary hover:underline">
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{link.label || link.url}</span>
                </a>
              ))}
            </section>

            <section className="space-y-2">
              <h3 className={SECTION_TITLE}>{t('sectionData')}</h3>
              <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
                <Row label={t('request')}>
                  {hasPermission(LAB_REQUESTS_PERMISSIONS.VIEW_MENU)
                    ? <Link href={`/${locale}/lab-requests?request=${encodeURIComponent(detail.request_id)}`} className="text-primary hover:underline">{detail.request_number}</Link>
                    : detail.request_number}
                </Row>
                {detail.study_order_number && <Row label={t('studyOrder')}>{detail.study_order_number}</Row>}
                <Row label={t('doctor')}><span className="flex flex-wrap items-center gap-1.5">{detail.doctor_name} <LabSegmentBadge segment={detail.customer_segment} /></span></Row>
                <Row label={t('patient')}>{detail.patient_name || '—'}{detail.patient_document && <span className="text-muted-foreground"> · {detail.patient_document}</span>}</Row>
                <Row label={t('sede')}>{detail.received_at_lab ? tRequests('laboratory') : detail.sede_name || '—'}</Row>
              </dl>
              {detail.internal_notes && <Note label={t('notes')} text={detail.internal_notes} />}
            </section>
          </>
        )}
      </div>
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </>
  );
}

function Note({ label, text }: { label: string; text: string }) {
  return (
    <div className="rounded-lg bg-muted/40 px-3 py-2 text-sm">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="whitespace-pre-wrap break-words">{text}</p>
    </div>
  );
}
