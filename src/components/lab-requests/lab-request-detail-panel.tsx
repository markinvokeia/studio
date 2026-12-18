'use client';

import * as React from 'react';
import { differenceInCalendarDays } from 'date-fns';
import { Activity, CalendarClock, CircleCheck, ClipboardList, Factory, Inbox, Layers, Maximize2, MessageCircleQuestion, Minimize2, MoreHorizontal, Paperclip, Pencil, RotateCcw, TriangleAlert, X, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { StageStepper } from '@/components/ui/stage-stepper';
import { VerticalTabStrip, type VerticalTab } from '@/components/ui/vertical-tab-strip';

import { daysUntilDue } from '@/components/lab-orders/lab-order-shared';
import { VoiceCommandButton } from '@/components/voice/voice-command-host';
import { LabRequestAssignDialog } from './lab-request-assign-dialog';
import { LabDoctorContact, LabRequestData } from './lab-request-detail-data';
import { LabRequestFilesTab } from './lab-request-detail-files';
import { LabRequestHistory } from './lab-request-detail-history';
import { LabRequestWorkOrders, LabRequestWorks } from './lab-request-detail-works';
import { LabDoctorName, LabRequestStatusBadge, LabSegmentBadge, LabStudyOrderNote, useLabMissingText } from './lab-request-shared';
import { LabRequestCancelDialog, LabRequestClarifyDialog } from './lab-request-status-dialogs';
import { labFieldOfMissing, labStepOfMissing, type LabFormTarget } from './lab-request-wizard';

import { useAsyncAction } from '@/hooks/use-async-action';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { useVoiceDetailActions } from '@/hooks/use-voice-detail-actions';
import { getErrorMessage } from '@/lib/error-utils';
import { cn, formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
import { LAB_REQUEST_DETAIL_VOICE_DOMAIN } from '@/lib/voice/commands/detail-status';
import type { VoiceDetailAction, VoiceDetailTarget } from '@/lib/voice/detail-actions';
import { REQUEST_TIMEOUT_MS, isAbortError, isTimeoutError } from '@/services/api';
import { changeLabRequestStatus, fetchLabRequest, missingFromError } from '@/services/lab-requests';

import { LAB_REQUESTS_PERMISSIONS } from '@/constants/permissions';
import type { LabRequestDetail, LabRequestMissing, LabRequestStatus } from '@/lib/types';

export interface LabRequestDetailPanelProps {
  requestId: string;
  /** Cambia cuando la solicitud se guardó desde otro lado: se vuelve a cargar. */
  reloadKey: number;
  onClose: () => void;
  /** Con `target`, el formulario se abre en ese paso y campo. */
  onEdit: (detail: LabRequestDetail, target?: LabFormTarget) => void;
  /** Cambió el estado o los archivos: para refrescar la bandeja. */
  onChanged: () => void;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  /** Dentro de un Sheet (tablero): sin marco propio. */
  frameless?: boolean;
  /** La pantalla tiene comandos de voz: el micrófono en la cabecera. */
  voiceCommands?: boolean;
}

/**
 * Detalle de una solicitud, con las pestañas y la línea de etapas de las órdenes de estudio. La
 * cabecera (quién, en qué estado, para cuándo) y las acciones quedan siempre a la vista. En Detalles,
 * el avance y los datos van primero. Las columnas dependen del ancho del panel, no de la ventana.
 */
export function LabRequestDetailPanel({ requestId, reloadKey, onClose, onEdit, onChanged, isExpanded, onToggleExpanded, frameless = false, voiceCommands = false }: LabRequestDetailPanelProps) {
  const t = useTranslations('LabRequestsPage.detail');
  const tPage = useTranslations('LabRequestsPage');
  const { toast } = useToast();
  const { hasPermission } = usePermissions();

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
  const runChange = change.run;

  const isPipeline = detail?.status === 'pipeline';
  const isOpen = detail?.status === 'received' || detail?.status === 'clarification';
  const isClarification = detail?.status === 'clarification';
  const isValidated = detail?.status === 'validated';
  const hasMissing = (isPipeline || isOpen || isValidated) && !!detail && detail.missing.length > 0;
  const canEdit = (isPipeline || isOpen) && hasPermission(LAB_REQUESTS_PERMISSIONS.UPDATE);
  const canValidate = isOpen && hasPermission(LAB_REQUESTS_PERMISSIONS.VALIDATE);
  const canAssign = isValidated && hasPermission(LAB_REQUESTS_PERMISSIONS.ASSIGN);
  const canReopen = isValidated && hasPermission(LAB_REQUESTS_PERMISSIONS.VALIDATE);
  const canCancel = (isPipeline || isOpen) && hasPermission(LAB_REQUESTS_PERMISSIONS.CANCEL);

  const patientName = detail?.patient?.name ?? detail?.patient_name;
  const patientDocument = detail?.patient_document ?? detail?.patient?.document;
  // yyyy-MM-dd: el orden alfabético es el de las fechas.
  const dueDate = detail ? detail.items.map((i) => i.due_date).filter((d): d is string => !!d).sort()[0] ?? detail.required_date : null;
  const isOverdue = !!dueDate && detail?.status !== 'cancelled' && daysUntilDue(dueDate) < 0;
  const fileCount = detail ? detail.attachments.length + detail.external_links.length + detail.items.reduce((n, i) => n + i.attachments.length, 0) : 0;

  // Los trabajos son parte de Detalles; la pestaña de órdenes aparece cuando ya hay alguna asignada.
  const workOrderCount = detail ? detail.items.filter((i) => i.work_order).length : 0;
  const [selectedTab, setTab] = React.useState('details');
  const tab = selectedTab === 'work-orders' && workOrderCount === 0 ? 'details' : selectedTab;
  const tabs = React.useMemo<VerticalTab[]>(() => [
    { id: 'details', icon: ClipboardList, label: t('tabDetails') },
    ...(workOrderCount > 0 ? [{
      id: 'work-orders',
      icon: Layers,
      label: `${t('tabWorkOrders')} (${workOrderCount})`,
      shortLabel: `${t('tabWorkOrdersShort')} (${workOrderCount})`,
    }] : []),
    { id: 'files', icon: Paperclip, label: detail ? `${t('tabFiles')} (${fileCount})` : t('tabFiles') },
    { id: 'history', icon: Activity, label: t('sectionHistory') },
  ], [t, workOrderCount, fileCount, detail]);

  // Lo mismo que los botones del pie y del menú, para cambiar el estado por voz.
  const voiceTarget = React.useMemo<VoiceDetailTarget | null>(() => {
    if (!detail) return null;
    const blocked = hasMissing ? t('missingTitle') : undefined;
    const actions: VoiceDetailAction[] = [];
    const direct = (key: string, label: string, status: LabRequestStatus, disabledReason?: string) =>
      actions.push({ key, label, mode: 'direct', disabledReason, run: async () => !!(await runChange(status)) });
    if (isPipeline && canEdit) direct('receive', t('receive'), 'received');
    if (isOpen && canEdit) actions.push({ key: 'clarify', label: t(isClarification ? 'clarifyEdit' : 'clarify'), mode: 'dialog', run: () => setClarifyOpen(true) });
    if (isClarification && canEdit) direct('resolve', t('resolve'), 'received');
    if (canValidate) direct('validate', t('validate'), 'validated', blocked);
    if (canAssign) actions.push({ key: 'assign', label: t('assign'), mode: 'dialog', disabledReason: blocked, run: () => setAssignOpen(true) });
    if (canReopen) direct('reopen', t('reopen'), 'received');
    if (canCancel) actions.push({ key: 'cancel', label: t('cancelRequest'), mode: 'dialog', run: () => setCancelOpen(true) });
    return { targetId: detail.id, title: detail.request_number, actions };
  }, [detail, hasMissing, isPipeline, isOpen, isClarification, canEdit, canValidate, canAssign, canReopen, canCancel, t, runChange]);
  useVoiceDetailActions(LAB_REQUEST_DETAIL_VOICE_DOMAIN, voiceTarget);

  const complete = canEdit && detail
    ? (missing: LabRequestMissing) => onEdit(detail, { step: labStepOfMissing(missing, detail.items.map((i) => i.id)), field: labFieldOfMissing(missing) })
    : undefined;

  return (
    <Card className={cn('flex h-full flex-col border-0 shadow-none [container-type:inline-size]', frameless ? 'rounded-none' : 'lg:border lg:shadow-sm')}>
      <header data-help-id="lab-requests.section.detail" className="flex-none p-4 pb-3">
        <div className="flex min-w-0 items-start gap-2">
          <div className="min-w-0 flex-1 space-y-1">
            <h2 className="font-mono text-base font-semibold tabular-nums">{detail?.request_number ?? (loadError ? '—' : t('loading'))}</h2>
            {detail && (
              <div data-help-id="lab-requests.section.status" className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <p className="min-w-0 break-words">
                  <span className="sr-only">{t('patient')}: </span>
                  <span className="font-medium">{patientName || tPage('noPatient')}</span>
                  {patientDocument && <span className="text-muted-foreground"> · {patientDocument}</span>}
                </p>
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-muted-foreground">
                  <span className="sr-only">{t('doctor')}: </span>
                  <LabDoctorName id={detail.doctor_id} name={detail.doctor.name} /> <LabSegmentBadge segment={detail.doctor.segment} />
                </div>
                <LabRequestStatusBadge status={detail.status} />
                <LabStudyOrderNote status={detail.status} scanAt={detail.scan_at} orderCancelled={detail.study_order_status === 'cancelled'} />
                {isClarification && detail.clarification_since && (
                  <span className="text-xs text-muted-foreground">{tPage('clarificationDays', { count: Math.max(0, differenceInCalendarDays(new Date(), new Date(detail.clarification_since))) })}</span>
                )}
                {dueDate && (
                  <span className={cn('flex items-center gap-1 whitespace-nowrap text-xs', isOverdue ? 'font-medium text-destructive' : 'text-muted-foreground')}>
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {t('due', { date: formatDisplayDate(dueDate) })}
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex flex-none items-center">
            {voiceCommands && detail && (
              <VoiceCommandButton compact helpId="lab-requests.btn.voice" hintKey="detail.labRequestHint" className="h-8 w-8 border-0 p-0 shadow-none" />
            )}
            {canEdit && detail && (
              <Button data-help-id="lab-requests.btn.edit" variant="ghost" size="icon" className="h-8 w-8" aria-label={t('edit')} title={t('edit')} onClick={() => onEdit(detail)} disabled={busy}>
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {(canReopen || canCancel) && (
              // No modal: sus opciones abren diálogos, y el menú modal puede dejar la página sin clics.
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button data-help-id="lab-requests.btn.more" variant="ghost" size="icon" className="h-8 w-8" aria-label={t('more')} title={t('more')} disabled={busy}>
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {canReopen && (
                    <DropdownMenuItem data-help-id="lab-requests.btn.reopen" onSelect={() => void change.run('received')}>
                      <RotateCcw className="mr-2 h-4 w-4" />{t('reopen')}
                    </DropdownMenuItem>
                  )}
                  {canCancel && (
                    <DropdownMenuItem data-help-id="lab-requests.btn.cancel" className="text-destructive focus:text-destructive" onSelect={() => setCancelOpen(true)}>
                      <XCircle className="mr-2 h-4 w-4" />{t('cancelRequest')}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button variant="ghost" size="icon" className="hidden h-8 w-8 text-muted-foreground lg:inline-flex" aria-label={isExpanded ? t('restore') : t('expand')} title={isExpanded ? t('restore') : t('expand')} onClick={onToggleExpanded}>
              {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-destructive/10 hover:text-destructive" aria-label={t('close')} onClick={onClose} disabled={busy}>
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <VerticalTabStrip tabs={tabs} activeTabId={tab} onTabClick={(next) => setTab(next.id)} />

      <div className="relative min-h-0 flex-1 overflow-y-auto p-4">
        {loadError && (
          <Alert variant="destructive" className="mb-4">
            <TriangleAlert className="h-4 w-4" />
            <AlertDescription className="flex flex-wrap items-center gap-3">
              <span>{loadError}</span>
              <Button size="sm" variant="outline" onClick={reload}>{tPage('retry')}</Button>
            </AlertDescription>
          </Alert>
        )}
        {!detail && !loadError && (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-9 w-64" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}

        {/* Montadas siempre: no se pierde qué trabajos estaban abiertos ni se deja de ver una subida en curso. */}
        {detail && (
          <div className={cn('space-y-4', tab !== 'details' && 'hidden')}>
            <Progress detail={detail} />
            <LabRequestData detail={detail} />
            {(isClarification || hasMissing) && (
              <section data-help-id="lab-requests.section.pending" className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                {isClarification && (
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                    <div className="min-w-[12rem] flex-1 text-sm">
                      <p>
                        <span className="font-medium">{detail.clarification_reason ? tPage(`reason.${detail.clarification_reason}`) : tPage('status.clarification')}</span>
                        {detail.clarification_since && <span className="text-muted-foreground"> · {t('since', { date: formatUtcDateTime(detail.clarification_since) })}</span>}
                      </p>
                      {detail.clarification_note && <p className="whitespace-pre-wrap break-words text-muted-foreground">{detail.clarification_note}</p>}
                    </div>
                    <LabDoctorContact phone={detail.doctor.phone} email={detail.doctor.email} />
                  </div>
                )}
                {hasMissing && <MissingChips missing={detail.missing} items={detail.items} onComplete={complete} />}
              </section>
            )}
            <LabRequestWorks items={detail.items} missing={hasMissing ? detail.missing : []} onShowFiles={() => setTab('files')} />
          </div>
        )}
        {detail && tab === 'work-orders' && <LabRequestWorkOrders items={detail.items} />}
        {detail && (
          <div className={cn(tab !== 'files' && 'hidden')}>
            <LabRequestFilesTab detail={detail} canEdit={canEdit} onChanged={apply} />
          </div>
        )}
        {detail && tab === 'history' && <LabRequestHistory events={detail.events} />}
      </div>

      {detail && (canEdit || canValidate || canAssign) && (
        <footer data-help-id="lab-requests.section.actions" className="flex flex-none flex-wrap items-center justify-end gap-2 border-t bg-card p-3">
          {isPipeline && canEdit && (
            <Button data-help-id="lab-requests.btn.receive" size="sm" className="gap-1.5" onClick={() => change.run('received')} loading={busy && target === 'received'} disabled={busy}>
              <Inbox className="h-4 w-4" />
              {t('receive')}
            </Button>
          )}
          {isOpen && canEdit && (
            <Button data-help-id="lab-requests.btn.clarify" size="sm" variant="outline" className="mr-auto gap-1.5" onClick={() => setClarifyOpen(true)} disabled={busy}>
              <MessageCircleQuestion className="h-4 w-4" />
              {t(isClarification ? 'clarifyEdit' : 'clarify')}
            </Button>
          )}
          {isClarification && canEdit && (
            <Button data-help-id="lab-requests.btn.resolve" size="sm" variant="outline" onClick={() => change.run('received')} loading={busy && target === 'received'} disabled={busy}>{t('resolve')}</Button>
          )}
          {canValidate && (
            <Button data-help-id="lab-requests.btn.validate" size="sm" className="gap-1.5" onClick={() => change.run('validated')} loading={busy && target === 'validated'} disabled={busy || hasMissing} title={hasMissing ? t('missingTitle') : undefined}>
              <CircleCheck className="h-4 w-4" />
              {t('validate')}
            </Button>
          )}
          {canAssign && (
            <Button data-help-id="lab-requests.btn.assign" size="sm" className="gap-1.5" onClick={() => setAssignOpen(true)} disabled={busy || hasMissing} title={hasMissing ? t('missingTitle') : undefined}>
              <Factory className="h-4 w-4" />
              {t('assign')}
            </Button>
          )}
        </footer>
      )}

      <LabRequestClarifyDialog
        open={clarifyOpen}
        onOpenChange={setClarifyOpen}
        initialReason={detail?.clarification_reason}
        initialNote={detail?.clarification_note}
        isPending={busy}
        onConfirm={(data) => void change.run('clarification', data)}
      />

      {detail && (
        <LabRequestAssignDialog
          open={assignOpen}
          onOpenChange={setAssignOpen}
          request={detail}
          // Los trabajos acaban de pasar a ser órdenes: se muestran.
          onAssigned={(next) => { apply(next); setTab('work-orders'); }}
          onMissing={(missing) => setDetail((prev) => (prev ? { ...prev, missing } : prev))}
          onStale={() => { reload(); onChanged(); }}
        />
      )}

      <LabRequestCancelDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        requestNumber={detail?.request_number ?? ''}
        isPending={busy}
        onConfirm={(note) => void change.run('cancelled', { note })}
      />
    </Card>
  );
}

const STAGES: LabRequestStatus[] = ['received', 'clarification', 'validated', 'assigned'];
/** Solo las que creó la clínica al confirmar la orden pasan por Pipeline. */
const PIPELINE_STAGES: LabRequestStatus[] = ['pipeline', ...STAGES];

/** Por dónde va. La aclaración se puede saltear: si no pasó por ahí, no se marca como hecha. */
function Progress({ detail }: { detail: LabRequestDetail }) {
  const t = useTranslations('LabRequestsPage');
  const isCancelled = detail.status === 'cancelled';
  const stages = detail.status === 'pipeline' || detail.events.some((e) => e.metadata.from === 'pipeline') ? PIPELINE_STAGES : STAGES;
  // Cancelada: hasta dónde había llegado.
  const reached = isCancelled ? detail.events.find((e) => e.type === 'cancelled')?.metadata.from as LabRequestStatus | undefined : detail.status;
  return (
    <StageStepper
      // Otra solicitud: la línea vuelve a centrarse en su etapa.
      key={detail.id}
      data-help-id="lab-requests.section.progress"
      title={t('detail.progress')}
      stages={stages.map((status) => ({
        id: status,
        label: status === 'clarification' ? t('detail.stepClarification') : t(`status.${status}`),
        skipped: status === 'clarification' && !detail.events.some((e) => e.type === 'clarification_requested'),
      }))}
      currentIndex={Math.max(0, stages.indexOf(reached ?? 'received'))}
      cancelled={isCancelled ? { label: t('status.cancelled'), reason: detail.cancellation_reason } : null}
    />
  );
}

/** Lo que falta para validar. Con permiso para editar, cada dato lleva a su campo del formulario. */
function MissingChips({ missing, items, onComplete }: { missing: LabRequestMissing[]; items: LabRequestDetail['items']; onComplete?: (missing: LabRequestMissing) => void }) {
  const t = useTranslations('LabRequestsPage.detail');
  const text = useLabMissingText();
  // Dos trabajos iguales se distinguen por su número.
  const label = (m: LabRequestMissing) => {
    const index = items.findIndex((i) => i.id === m.item_id);
    return index >= 0 ? `${index + 1}. ${items[index].product_name}: ${text(m, false)}` : text(m);
  };
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-medium"><TriangleAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />{t('missingTitle')}</p>
      <ul className="flex flex-wrap gap-1.5">
        {missing.map((m, i) => (
          <li key={`${m.code}-${m.item_id ?? ''}-${i}`}>
            {onComplete ? (
              <button
                type="button"
                data-help-id="lab-requests.btn.complete-missing"
                onClick={() => onComplete(m)}
                className="min-h-8 rounded-md border border-amber-500/40 bg-card px-2.5 py-1 text-left text-sm transition-colors hover:border-amber-600 hover:bg-amber-500/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {label(m)}
              </button>
            ) : <span className="inline-block rounded-md border border-amber-500/40 bg-card px-2.5 py-1 text-sm">{label(m)}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}
