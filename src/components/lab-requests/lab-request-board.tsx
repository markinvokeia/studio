'use client';

import * as React from 'react';
import { AlertTriangle, CalendarClock, GripVertical, Paperclip } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { LazyBoard, type LazyBoardColumn } from '@/components/board/lazy-board';
import { LabRequestAssignDialog } from './lab-request-assign-dialog';
import { LabDoctorName, LabSegmentBadge, LabStudyOrderNote, useLabMissingText } from './lab-request-shared';
import { LabRequestCancelDialog, LabRequestClarifyDialog } from './lab-request-status-dialogs';

import { useAsyncAction } from '@/hooks/use-async-action';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
import { REQUEST_TIMEOUT_MS, isTimeoutError } from '@/services/api';
import { changeLabRequestStatus, fetchLabRequest, missingFromError, searchLabRequests } from '@/services/lab-requests';

import { LAB_REQUESTS_PERMISSIONS } from '@/constants/permissions';
import type { LabRequestDetail, LabRequestFilters, LabRequestListItem, LabRequestMissing, LabRequestStatus } from '@/lib/types';

/** En el orden en que avanza una solicitud, con los colores del badge de cada estado. */
const COLUMNS: { id: LabRequestStatus; accent: string; countFill: string }[] = [
  { id: 'pipeline', accent: 'bg-slate-400', countFill: 'bg-slate-200' },
  { id: 'received', accent: 'bg-sky-500', countFill: 'bg-sky-200' },
  { id: 'clarification', accent: 'bg-amber-500', countFill: 'bg-amber-200' },
  { id: 'validated', accent: 'bg-emerald-500', countFill: 'bg-emerald-200' },
  { id: 'assigned', accent: 'bg-primary', countFill: 'bg-violet-200' },
  { id: 'cancelled', accent: 'bg-destructive', countFill: 'bg-red-200' },
];
const COLLAPSED: LabRequestStatus[] = ['cancelled'];

const isOpen = (status: LabRequestStatus) => status === 'received' || status === 'clarification';
const isFinal = (status: LabRequestStatus) => status === 'assigned' || status === 'cancelled';

type BlockedReason = 'receiveFirst' | 'noPipeline' | 'validateFirst' | 'reopenFirst' | 'final' | 'permission';
type Notice =
  | { kind: 'blocked'; number: string; to: LabRequestStatus; reason: BlockedReason }
  | { kind: 'missing'; item: LabRequestListItem; missing: LabRequestMissing[] };

/** El permiso de cada cambio de estado, o null si no existe. Mismas reglas que los botones del detalle. */
function permissionFor(from: LabRequestStatus, to: LabRequestStatus): string | null {
  if (isOpen(from)) {
    if (to === 'validated') return LAB_REQUESTS_PERMISSIONS.VALIDATE;
    if (to === 'cancelled') return LAB_REQUESTS_PERMISSIONS.CANCEL;
    if (isOpen(to)) return LAB_REQUESTS_PERMISSIONS.UPDATE;
  }
  if (from === 'pipeline') {
    if (to === 'received') return LAB_REQUESTS_PERMISSIONS.UPDATE;
    if (to === 'cancelled') return LAB_REQUESTS_PERMISSIONS.CANCEL;
  }
  if (from === 'validated' && to === 'received') return LAB_REQUESTS_PERMISSIONS.VALIDATE;
  if (from === 'validated' && to === 'assigned') return LAB_REQUESTS_PERMISSIONS.ASSIGN;
  return null;
}

function blockedReason(from: LabRequestStatus, to: LabRequestStatus): BlockedReason {
  if (isFinal(from)) return 'final';
  if (to === 'pipeline') return 'noPipeline';
  if (permissionFor(from, to)) return 'permission';
  if (from === 'pipeline') return 'receiveFirst';
  return from === 'validated' ? 'reopenFirst' : 'validateFirst';
}

interface LabRequestBoardProps {
  /** Los de la lista, sin el estado: acá cada estado es una columna. */
  filters: Omit<LabRequestFilters, 'status' | 'page' | 'limit'>;
  reloadKey: number;
  selectedId: string | null;
  onOpen: (id: string) => void;
  /** Cambió una solicitud, o hay que ver cómo quedó. */
  onChanged: () => void;
  onLoadingChange: (loading: boolean) => void;
}

/**
 * Solicitudes en columnas por estado. Soltar una tarjeta en otra columna hace lo mismo que el botón
 * del detalle: pide el motivo o el responsable cuando hace falta, y el servidor vuelve a validar.
 */
export function LabRequestBoard({ filters, reloadKey, selectedId, onOpen, onChanged, onLoadingChange }: LabRequestBoardProps) {
  const t = useTranslations('LabRequestsPage');
  const tBoard = useTranslations('Board');
  const missingText = useLabMissingText();
  const { toast } = useToast();
  const { hasPermission } = usePermissions();

  const [notice, setNotice] = React.useState<Notice | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [dialog, setDialog] = React.useState<'clarify' | 'cancel' | null>(null);
  const [target, setTarget] = React.useState<LabRequestListItem | null>(null);
  const [assigning, setAssigning] = React.useState<LabRequestDetail | null>(null);
  const [assignOpen, setAssignOpen] = React.useState(false);

  const columns = React.useMemo<LazyBoardColumn<LabRequestStatus>[]>(
    () => COLUMNS.map((column) => ({ ...column, label: t(`status.${column.id}`) })),
    [t],
  );

  const change = useAsyncAction(
    async (item: LabRequestListItem, status: LabRequestStatus, extra?: { reason?: string; note?: string }) => {
      setBusyId(item.id);
      try {
        return { item, next: await changeLabRequestStatus(item.id, status, extra, { timeoutMs: REQUEST_TIMEOUT_MS.mutation }), missing: [] };
      } catch (error) {
        // Que falten datos no es un error: se muestra cuáles son.
        const missing = missingFromError(error);
        if (!missing) throw error;
        return { item, next: null, missing };
      } finally {
        setBusyId(null);
      }
    },
    {
      onSuccess: ({ item, next, missing }) => {
        setDialog(null);
        if (!next) { setNotice({ kind: 'missing', item, missing }); return; }
        toast({ title: t(`detail.statusChanged.${next.status}`, { number: next.request_number }) });
        onChanged();
      },
      // Pudo aplicarse, o la cambió otra persona: se vuelve a cargar.
      onError: (error) => {
        if (!isTimeoutError(error) && (error as { status?: number }).status !== 409) return;
        setDialog(null);
        onChanged();
      },
      errorTitle: t('detail.statusError'),
    },
  );

  // La asignación pide un responsable por trabajo: hace falta la solicitud entera.
  const openAssign = useAsyncAction(
    async (item: LabRequestListItem) => {
      setBusyId(item.id);
      try {
        return { item, detail: await fetchLabRequest(item.id) };
      } finally {
        setBusyId(null);
      }
    },
    {
      onSuccess: ({ item, detail }) => {
        if (detail.status !== 'validated') { onChanged(); return; }
        if (detail.missing.length > 0) { setNotice({ kind: 'missing', item, missing: detail.missing }); return; }
        setAssigning(detail);
        setAssignOpen(true);
      },
      errorTitle: t('detail.assignError'),
    },
  );

  const isBusy = change.isPending || openAssign.isPending;
  const canMove = (_item: LabRequestListItem, from: LabRequestStatus, to: LabRequestStatus) => {
    const permission = permissionFor(from, to);
    return permission !== null && hasPermission(permission) && !isBusy;
  };

  const handleMove = (item: LabRequestListItem, _from: LabRequestStatus, to: LabRequestStatus) => {
    if (to === 'clarification' || to === 'cancelled') {
      setTarget(item);
      setDialog(to === 'clarification' ? 'clarify' : 'cancel');
    } else if (to === 'assigned') void openAssign.run(item);
    else void change.run(item, to);
  };

  return (
    <>
      <LazyBoard<LabRequestListItem, LabRequestStatus>
        data-help-id="lab-requests.section.board"
        label={t('board.label')}
        columns={columns}
        storageKey="lab-requests-board-collapsed"
        defaultCollapsed={COLLAPSED}
        viewKey={JSON.stringify(filters)}
        reloadKey={reloadKey}
        fetchPage={(status, page, limit, signal) => searchLabRequests({ ...filters, status: [status], page, limit }, { signal })}
        renderCard={(item) => <RequestCard item={item} />}
        itemLabel={(item) => `${item.request_number} · ${item.patient_name || t('noPatient')}`}
        selectedId={selectedId}
        busyId={busyId}
        onOpen={(item) => onOpen(item.id)}
        onLoadingChange={onLoadingChange}
        moves={{
          canMove,
          onMove: handleMove,
          onBlocked: (item, from, to) => {
            if (!isBusy) setNotice({ kind: 'blocked', number: item.request_number, to, reason: blockedReason(from, to) });
          },
          onDragStart: () => setNotice(null),
        }}
        notice={notice && (
          <div role="status" className="flex flex-wrap items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <p className="min-w-0 flex-1">
              {notice.kind === 'blocked' ? (
                <>
                  <span className="font-medium">{t('board.blockedTitle', { number: notice.number, status: t(`status.${notice.to}`) })}</span>{' '}
                  {t(`board.${notice.reason}`)}
                </>
              ) : t('board.missing', { number: notice.item.request_number, list: notice.missing.map((m) => missingText(m)).join('; ') })}
            </p>
            {notice.kind === 'missing' && (
              <Button variant="outline" size="sm" className="h-6 px-2 text-xs" onClick={() => { setNotice(null); onOpen(notice.item.id); }}>{t('board.openDetail')}</Button>
            )}
            <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => setNotice(null)}>{tBoard('dismiss')}</Button>
          </div>
        )}
      />

      <LabRequestClarifyDialog
        open={dialog === 'clarify'}
        onOpenChange={(open) => { if (!open) setDialog(null); }}
        isPending={change.isPending}
        onConfirm={(data) => { if (target) void change.run(target, 'clarification', data); }}
      />
      <LabRequestCancelDialog
        open={dialog === 'cancel'}
        onOpenChange={(open) => { if (!open) setDialog(null); }}
        requestNumber={target?.request_number ?? ''}
        isPending={change.isPending}
        onConfirm={(note) => { if (target) void change.run(target, 'cancelled', { note }); }}
      />
      {assigning && (
        <LabRequestAssignDialog
          open={assignOpen}
          onOpenChange={setAssignOpen}
          request={assigning}
          onAssigned={onChanged}
          // Se completa desde el detalle, que muestra lo que falta.
          onMissing={() => onOpen(assigning.id)}
          onStale={onChanged}
        />
      )}
    </>
  );
}

function RequestCard({ item }: { item: LabRequestListItem }) {
  const t = useTranslations('LabRequestsPage');
  const due = item.next_due_date ?? item.required_date;
  const [first, ...rest] = item.items;
  return (
    <article className="space-y-1.5 rounded-md border bg-card p-2.5 text-sm shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {!isFinal(item.status) && <GripVertical className="h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden="true" />}
        <span className="min-w-0 flex-1 truncate font-mono tabular-nums">{item.request_number}</span>
        {item.channel && <span className="shrink-0">{t(`channel.${item.channel}`)}</span>}
      </div>
      <p className="line-clamp-2 font-medium leading-snug">{item.patient_name || <span className="font-normal text-muted-foreground">{t('noPatient')}</span>}</p>
      <div className="flex flex-wrap items-center gap-1.5 text-xs"><LabDoctorName id={item.doctor_id} name={item.doctor_name} /> <LabSegmentBadge segment={item.doctor_segment} /></div>
      <p className="line-clamp-2 text-xs text-muted-foreground" title={item.items.map((i) => i.product).join(', ')}>
        {first ? <>{first.product}{rest.length > 0 && ` ${t('moreItems', { count: rest.length })}`}</> : t('noItems')}
      </p>
      <LabStudyOrderNote status={item.status} scanAt={item.scan_at} orderCancelled={item.study_order_cancelled} />
      {item.status === 'clarification' && (
        <p className="rounded bg-amber-500/10 px-1.5 py-1 text-xs text-amber-800 dark:text-amber-400">
          {[item.clarification_reason && t(`reason.${item.clarification_reason}`), t('clarificationDays', { count: item.clarification_days ?? 0 })].filter(Boolean).join(' · ')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] text-muted-foreground">
        {due ? (
          <span className="inline-flex items-center gap-1" title={t(item.required_date ? 'dueRequired' : 'dueStandard')}>
            <CalendarClock className="h-3 w-3" aria-hidden="true" />
            {t('detail.due', { date: formatDisplayDate(due) })}
          </span>
        ) : <span>{formatUtcDateTime(item.received_at)}</span>}
        {item.attachments_count > 0 && (
          <span className="inline-flex items-center gap-1">
            <Paperclip className="h-3 w-3" aria-hidden="true" />
            {t('filesCount', { count: item.attachments_count })}
          </span>
        )}
      </div>
    </article>
  );
}
