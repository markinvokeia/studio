'use client';

import * as React from 'react';
import { CircleCheck, ClipboardList, ExternalLink, Factory, Maximize2, MessageCircleQuestion, Minimize2, Pencil, RotateCcw, TriangleAlert, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

import { LabRequestAssignDialog } from './lab-request-assign-dialog';
import { LabRequestFilesSection } from './lab-request-files';
import { LabMissingList, LabRequestStatusBadge, LabSegmentBadge } from './lab-request-shared';

import { useAsyncAction } from '@/hooks/use-async-action';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { getErrorMessage } from '@/lib/error-utils';
import { formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
import { REQUEST_TIMEOUT_MS, isAbortError, isTimeoutError } from '@/services/api';
import { changeLabRequestStatus, fetchLabRequest, missingFromError } from '@/services/lab-requests';

import { LAB_REQUESTS_PERMISSIONS, LAB_WORK_ORDERS_PERMISSIONS } from '@/constants/permissions';
import type { LabClarificationReason, LabRequestDetail, LabRequestEvent, LabRequestStatus } from '@/lib/types';

const SECTION_TITLE = 'text-xs font-semibold uppercase tracking-wide text-muted-foreground';
const REASONS: LabClarificationReason[] = ['missing_scan', 'missing_indications', 'missing_data', 'missing_payer', 'other'];
const EVENT_TYPES = [
  'created', 'updated', 'item_added', 'item_updated', 'item_removed', 'clarification_requested', 'clarification_resolved',
  'validated', 'reopened', 'cancelled', 'attachment_added', 'attachment_removed', 'work_order_created',
];

export interface LabRequestDetailPanelProps {
  requestId: string;
  /** Cambia cuando la solicitud se guardó desde otro lado: se vuelve a cargar. */
  reloadKey: number;
  onClose: () => void;
  onEdit: (detail: LabRequestDetail) => void;
  /** Cambió el estado o los archivos: para refrescar la bandeja. */
  onChanged: () => void;
  isExpanded: boolean;
  onToggleExpanded: () => void;
}

/** Detalle de una solicitud: estado y acciones, datos, trabajos, archivos e historial. */
export function LabRequestDetailPanel({ requestId, reloadKey, onClose, onEdit, onChanged, isExpanded, onToggleExpanded }: LabRequestDetailPanelProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const tPage = useTranslations('LabRequestsPage');
  const tChannel = useTranslations('LabRequestsPage.channel');
  const tOrigin = useTranslations('LabRequestsPage.origin');
  const tReason = useTranslations('LabRequestsPage.reason');
  const { toast } = useToast();
  const { hasPermission } = usePermissions();
  const locale = useLocale();

  const [detail, setDetail] = React.useState<LabRequestDetail | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [retryKey, setRetryKey] = React.useState(0);
  const reload = () => setRetryKey((k) => k + 1);

  React.useEffect(() => {
    const controller = new AbortController();
    setLoadError(null);
    // Otra solicitud: no mostrar la anterior mientras carga.
    setDetail((prev) => (prev?.id === requestId ? prev : null));
    fetchLabRequest(requestId, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setDetail(data); })
      .catch((error) => { if (!isAbortError(error)) setLoadError(getErrorMessage(error)); });
    return () => controller.abort();
  }, [requestId, reloadKey, retryKey]);

  const apply = (next: LabRequestDetail) => {
    setDetail((prev) => (prev?.id === next.id ? next : prev));
    onChanged();
  };

  // --- Cambios de estado -----------------------------------------------------
  const [clarifyOpen, setClarifyOpen] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [reason, setReason] = React.useState<LabClarificationReason>('missing_scan');
  const [note, setNote] = React.useState('');
  const [noteError, setNoteError] = React.useState(false);
  const [target, setTarget] = React.useState<LabRequestStatus | null>(null);

  const change = useAsyncAction(
    (status: LabRequestStatus, extra?: { reason?: string; note?: string }) => {
      setTarget(status);
      return changeLabRequestStatus(requestId, status, extra, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    },
    {
      onSuccess: (next) => {
        apply(next);
        setClarifyOpen(false);
        setCancelOpen(false);
        toast({ title: t(`statusChanged.${next.status}`, { number: next.request_number }) });
      },
      onError: (error) => {
        const missing = missingFromError(error);
        if (missing) setDetail((prev) => (prev ? { ...prev, missing } : prev));
        // Pudo aplicarse, o la cambió otra persona: se muestra el estado real.
        else if (isTimeoutError(error) || (error as { status?: number }).status === 409) { reload(); onChanged(); }
      },
      errorTitle: t('statusError'),
    },
  );
  const busy = change.isPending;

  const openDialog = (which: 'clarify' | 'cancel') => {
    setNote(which === 'clarify' ? detail?.clarification_note ?? '' : '');
    setNoteError(false);
    if (detail?.clarification_reason) setReason(detail.clarification_reason);
    if (which === 'clarify') setClarifyOpen(true);
    else setCancelOpen(true);
  };

  const isOpen = detail?.status === 'received' || detail?.status === 'clarification';
  const canEdit = isOpen && hasPermission(LAB_REQUESTS_PERMISSIONS.UPDATE);
  const canValidate = hasPermission(LAB_REQUESTS_PERMISSIONS.VALIDATE);
  const canAssign = detail?.status === 'validated' && hasPermission(LAB_REQUESTS_PERMISSIONS.ASSIGN);
  const canCancel = isOpen && hasPermission(LAB_REQUESTS_PERMISSIONS.CANCEL);

  const patientName = detail?.patient?.name ?? detail?.patient_name;
  const document = detail?.patient_document ?? detail?.patient?.document;

  return (
    <Card className="flex h-full flex-col border-0 shadow-none lg:border lg:shadow-sm">
      <CardHeader data-help-id="lab-requests.section.detail" className="flex-none space-y-0 p-4 pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="header-icon-circle flex-none"><ClipboardList className="h-5 w-5" /></div>
          <div className="min-w-0 flex-1">
            <CardTitle className="truncate text-base lg:text-lg">{detail?.request_number ?? t('loading')}</CardTitle>
            <CardDescription className="truncate text-xs">{detail ? detail.doctor.name : ' '}</CardDescription>
          </div>
          {canEdit && detail && (
            <Button data-help-id="lab-requests.btn.edit" variant="ghost" size="icon" className="h-8 w-8" aria-label={t('edit')} title={t('edit')} onClick={() => onEdit(detail)} disabled={busy}>
              <Pencil className="h-4 w-4" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="hidden h-8 w-8 text-muted-foreground lg:inline-flex" aria-label={isExpanded ? t('restore') : t('expand')} title={isExpanded ? t('restore') : t('expand')} onClick={onToggleExpanded}>
            {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive" aria-label={t('close')} onClick={onClose} disabled={busy}>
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
              <Button size="sm" variant="outline" onClick={reload}>{tPage('retry')}</Button>
            </AlertDescription>
          </Alert>
        )}
        {!detail && !loadError && (
          <div className="space-y-3">
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}

        {detail && (
          <>
            <section data-help-id="lab-requests.section.status" className="space-y-3 rounded-xl border border-border bg-card p-3">
              <LabRequestStatusBadge status={detail.status} />
              {detail.status === 'clarification' && detail.clarification_reason && (
                <p className="text-sm">
                  <span className="font-medium">{tReason(detail.clarification_reason)}</span>
                  {detail.clarification_since && <span className="text-muted-foreground"> · {t('since', { date: formatUtcDateTime(detail.clarification_since) })}</span>}
                  {detail.clarification_note && <span className="block whitespace-pre-wrap break-words text-muted-foreground">{detail.clarification_note}</span>}
                </p>
              )}
              {detail.status === 'cancelled' && detail.cancellation_reason && (
                <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{detail.cancellation_reason}</p>
              )}
              {(isOpen || detail.status === 'validated') && detail.missing.length > 0 && (
                <div className="space-y-1 rounded-lg bg-amber-500/10 p-2.5">
                  <p className="flex items-center gap-2 text-sm font-medium"><TriangleAlert className="h-4 w-4 text-amber-600" />{t('missingTitle')}</p>
                  <LabMissingList missing={detail.missing} />
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {isOpen && canValidate && (
                  <Button data-help-id="lab-requests.btn.validate" size="sm" className="gap-1.5" onClick={() => change.run('validated')} loading={busy && target === 'validated'} disabled={busy || detail.missing.length > 0} title={detail.missing.length > 0 ? t('missingTitle') : undefined}>
                    <CircleCheck className="h-4 w-4" />
                    {t('validate')}
                  </Button>
                )}
                {detail.status === 'clarification' && canEdit && (
                  <Button data-help-id="lab-requests.btn.resolve" size="sm" variant="outline" onClick={() => change.run('received')} loading={busy && target === 'received'} disabled={busy}>{t('resolve')}</Button>
                )}
                {canEdit && (
                  <Button data-help-id="lab-requests.btn.clarify" size="sm" variant="outline" className="gap-1.5" onClick={() => openDialog('clarify')} disabled={busy}>
                    <MessageCircleQuestion className="h-4 w-4" />
                    {t(detail.status === 'clarification' ? 'clarifyEdit' : 'clarify')}
                  </Button>
                )}
                {canAssign && (
                  <Button data-help-id="lab-requests.btn.assign" size="sm" className="gap-1.5" onClick={() => setAssignOpen(true)} disabled={busy || detail.missing.length > 0} title={detail.missing.length > 0 ? t('missingTitle') : undefined}>
                    <Factory className="h-4 w-4" />
                    {t('assign')}
                  </Button>
                )}
                {detail.status === 'validated' && canValidate && (
                  <Button data-help-id="lab-requests.btn.reopen" size="sm" variant="outline" className="gap-1.5" onClick={() => change.run('received')} loading={busy} disabled={busy}>
                    <RotateCcw className="h-4 w-4" />
                    {t('reopen')}
                  </Button>
                )}
                {canCancel && (
                  <Button data-help-id="lab-requests.btn.cancel" size="sm" variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={() => openDialog('cancel')} disabled={busy}>{t('cancelRequest')}</Button>
                )}
              </div>
            </section>

            <section className="space-y-2">
              <h3 className={SECTION_TITLE}>{t('sectionData')}</h3>
              <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
                <Row label={t('doctor')}><span className="flex flex-wrap items-center gap-1.5">{detail.doctor.name} <LabSegmentBadge segment={detail.doctor.segment} /></span></Row>
                <Row label={t('patient')}>{patientName || '—'}{document && <span className="text-muted-foreground"> · {document}</span>}</Row>
                <Row label={t('sede')}>{detail.received_at_lab ? tPage('laboratory') : detail.sede_name || '—'}</Row>
                <Row label={t('channel')}>{detail.channel ? tChannel(detail.channel) : '—'}</Row>
                {detail.study_order_number && <Row label={t('studyOrder')}>{detail.study_order_number}</Row>}
                {detail.agreement && <Row label={t('agreement')}>{detail.agreement.name}</Row>}
                <Row label={t('received')}>{formatUtcDateTime(detail.received_at)}</Row>
                <Row label={t('requiredDate')}>{detail.required_date ? formatDisplayDate(detail.required_date) : t('standard')}</Row>
              </dl>
              {detail.internal_notes && <p className="whitespace-pre-wrap break-words rounded-lg bg-muted/40 px-3 py-2 text-sm">{detail.internal_notes}</p>}
            </section>

            <section data-help-id="lab-requests.section.detail-items" className="space-y-2">
              <h3 className={SECTION_TITLE}>{t('sectionItems')}</h3>
              {detail.items.length === 0 && <p className="text-sm text-muted-foreground">{t('noItems')}</p>}
              {detail.items.map((item, index) => (
                <div key={item.id} className="space-y-2 rounded-xl border border-border bg-card p-3 text-sm">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="font-semibold">{index + 1}. {item.product_name}{item.quantity > 1 && <span className="font-normal text-muted-foreground"> ×{item.quantity}</span>}</p>
                    {item.due_date && <p className="text-xs text-muted-foreground">{t('due', { date: formatDisplayDate(item.due_date) })}</p>}
                  </div>
                  {item.work_order && (
                    <p data-help-id="lab-requests.section.work-order" className="flex flex-wrap items-baseline gap-x-2 rounded-lg bg-primary/5 px-3 py-2">
                      {hasPermission(LAB_WORK_ORDERS_PERMISSIONS.VIEW_MENU) ? (
                        <Link href={`/${locale}/lab-work-orders?order=${encodeURIComponent(item.work_order.id)}`} className="font-mono font-semibold text-primary hover:underline">{item.work_order.number}</Link>
                      ) : <span className="font-mono font-semibold">{item.work_order.number}</span>}
                      <span>{item.work_order.responsible_name}</span>
                      <span className="text-xs text-muted-foreground">{t('since', { date: formatUtcDateTime(item.work_order.assigned_at) })}</span>
                    </p>
                  )}
                  {item.origin !== 'new' && <p className="text-xs font-medium text-amber-700 dark:text-amber-500">{tOrigin(item.origin)}</p>}
                  {item.specifications_text && <p className="break-words">{item.specifications_text}</p>}
                  {item.teeth.length > 0 && <p className="text-muted-foreground">{t('teeth', { teeth: item.teeth.join(', ') })}</p>}
                  {item.indications && <p className="whitespace-pre-wrap break-words rounded-lg bg-muted/40 px-3 py-2">{item.indications}</p>}
                  {item.articles.length > 0 && (
                    <ul className="text-xs text-muted-foreground">
                      {item.articles.map((a) => (
                        <li key={a.service_id}><span className="font-mono">{a.code}</span> {a.name}{a.quantity !== 1 && ` ×${a.quantity}`}</li>
                      ))}
                    </ul>
                  )}
                  {(canEdit || item.attachments.length > 0) && (
                    <LabRequestFilesSection requestId={detail.id} itemId={item.id} attachments={item.attachments} canEdit={canEdit} onChanged={apply} />
                  )}
                </div>
              ))}
            </section>

            <section className="space-y-2">
              <h3 className={SECTION_TITLE}>{t('sectionFiles')}</h3>
              <LabRequestFilesSection requestId={detail.id} attachments={detail.attachments} canEdit={canEdit} onChanged={apply} />
              {detail.external_links.map((link, i) => (
                <a key={`${link.url}-${i}`} href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-sm text-primary hover:underline">
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{link.label || link.url}</span>
                </a>
              ))}
            </section>

            <section className="space-y-2">
              <h3 className={SECTION_TITLE}>{t('sectionHistory')}</h3>
              <ol className="space-y-2 border-l border-border pl-3">
                {detail.events.map((event) => <EventRow key={event.id} event={event} />)}
              </ol>
            </section>
          </>
        )}
      </div>

      <Dialog open={clarifyOpen} onOpenChange={(open) => { if (!busy) setClarifyOpen(open); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('clarifyTitle')}</DialogTitle>
            <DialogDescription>{t('clarifyDescription')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 px-6 py-4">
            <div className="space-y-1.5">
              <Label htmlFor="lab-clarify-reason">{t('reason')}</Label>
              <Select value={reason} onValueChange={(v) => { if (v) setReason(v as LabClarificationReason); }} disabled={busy}>
                <SelectTrigger id="lab-clarify-reason"><SelectValue /></SelectTrigger>
                <SelectContent>{REASONS.map((r) => <SelectItem key={r} value={r}>{tReason(r)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lab-clarify-note">{t('note')}</Label>
              <Textarea id="lab-clarify-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setClarifyOpen(false)} disabled={busy}>{t('back')}</Button>
            <Button onClick={() => change.run('clarification', { reason, note })} loading={busy}>{t('clarifyConfirm')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {detail && (
        <LabRequestAssignDialog
          open={assignOpen}
          onOpenChange={setAssignOpen}
          request={detail}
          onAssigned={apply}
          onMissing={(missing) => setDetail((prev) => (prev ? { ...prev, missing } : prev))}
          onStale={() => { reload(); onChanged(); }}
        />
      )}

      <ConfirmActionDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={t('cancelTitle')}
        description={t('cancelDescription', { number: detail?.request_number ?? '' })}
        cancelLabel={t('back')}
        confirmLabel={t('cancelConfirm')}
        onConfirm={() => {
          if (!note.trim()) { setNoteError(true); return; }
          void change.run('cancelled', { note });
        }}
        isPending={busy}
      >
        <div className="space-y-1.5 px-6 pb-4">
          <Label htmlFor="lab-cancel-note">{t('cancelReason')}</Label>
          <Textarea id="lab-cancel-note" rows={3} value={note} aria-invalid={noteError || undefined} onChange={(e) => { setNote(e.target.value); setNoteError(false); }} disabled={busy} />
          {noteError && <p role="alert" className="text-sm text-destructive">{t('cancelReasonRequired')}</p>}
        </div>
      </ConfirmActionDialog>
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

function EventRow({ event }: { event: LabRequestEvent }) {
  const t = useTranslations('LabRequestsPage.event');
  const tReason = useTranslations('LabRequestsPage.reason');
  const meta = event.metadata as Record<string, string | undefined>;
  const extra = [
    meta.work_order_number, meta.product, meta.responsible_name, meta.file_name,
    meta.reason && (REASONS as string[]).includes(meta.reason) ? tReason(meta.reason) : undefined,
    meta.note,
  ].filter(Boolean).join(' · ');
  return (
    <li className="text-sm">
      <p>{EVENT_TYPES.includes(event.type) ? t(event.type) : event.type}{extra && <span className="text-muted-foreground"> · {extra}</span>}</p>
      <p className="text-xs text-muted-foreground">{[event.actor_name, formatUtcDateTime(event.created_at)].filter(Boolean).join(' · ')}</p>
    </li>
  );
}
