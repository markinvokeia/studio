'use client';

import * as React from 'react';
import type { ColumnDef, ColumnFiltersState, PaginationState } from '@tanstack/react-table';
import { CalendarClock, CheckCircle2, Inbox, MessageCircleQuestion, Paperclip } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { DatePickerInput } from '@/components/ui/date-picker';
import { DoctorSelector } from '@/components/ui/doctor-selector';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createSelectColumn } from '@/components/ui/table-select-column';

import { BoardDetailDrawer } from '@/components/board/board-detail-drawer';
import { BoardToolbar } from '@/components/board/board-toolbar';
import { useViewMode, ViewModeSwitch, type ViewMode } from '@/components/board/view-mode-switch';
import { LabRequestBoard } from '@/components/lab-requests/lab-request-board';
import { LabRequestDetailPanel } from '@/components/lab-requests/lab-request-detail-panel';
import { LabRequestFormSheet } from '@/components/lab-requests/lab-request-form-sheet';
import { LabDoctorName, LabRequestStatusBadge, LabSegmentBadge, LabStudyOrderNote } from '@/components/lab-requests/lab-request-shared';
import type { LabFormTarget } from '@/components/lab-requests/lab-request-wizard';
import { LabMoreFilters, LabQuickFilter, LabToolbarSelect, useSelectedRow } from '@/components/lab-requests/lab-table-toolbar';
import { TwoPanelLayout } from '@/components/layout/two-panel-layout';
import { VoiceCommandHost } from '@/components/voice/voice-command-host';

import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/use-debounce';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { usePermissions } from '@/hooks/usePermissions';
import { getErrorMessage } from '@/lib/error-utils';
import { cn, formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
import { LAB_REQUEST_DETAIL_VOICE_DOMAIN } from '@/lib/voice/commands/detail-status';
import { isAbortError } from '@/services/api';
import { searchLabRequests } from '@/services/lab-requests';

import { LAB_REQUESTS_PERMISSIONS } from '@/constants/permissions';
import type {
  LabRequestChannel, LabRequestDetail, LabRequestFilters, LabRequestListItem, LabRequestSort, LabRequestStatus,
} from '@/lib/types';

const STATUSES: LabRequestStatus[] = ['pipeline', 'received', 'clarification', 'validated', 'assigned', 'cancelled'];
/** Lo que se ve al entrar: todo lo que todavía no pasó a producción. */
const DEFAULT_STATUSES: LabRequestStatus[] = ['pipeline', 'received', 'clarification', 'validated'];
const CHANNELS: LabRequestChannel[] = ['whatsapp', 'phone', 'email', 'in_person', 'ci_referral'];
const SORTS: LabRequestSort[] = ['received_desc', 'received_asc', 'due_asc'];
const ALL = '__all__';
const LAB = 'lab';

/** Filtros de un toque: los pasos por los que pasa una solicitud pendiente. */
const QUICK = [
  { status: 'pipeline', icon: CalendarClock },
  { status: 'received', icon: Inbox },
  { status: 'clarification', icon: MessageCircleQuestion },
  { status: 'validated', icon: CheckCircle2 },
] as const;

type StatusFilter = LabRequestStatus | 'pending' | 'all';

/** Bandeja de solicitudes de pedido de Imagen Lab: pedidos directos y derivaciones de la clínica. */
export default function LabRequestsPage() {
  const t = useTranslations('LabRequestsPage');
  const { sedes } = useAuth();
  const { hasPermission } = usePermissions();
  const canCreate = hasPermission(LAB_REQUESTS_PERMISSIONS.CREATE);
  const isViewportNarrow = useViewportNarrow();

  // La búsqueda va en la columna de paciente, pero el servidor busca también por número, odontólogo y cédula.
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const search = (columnFilters.find((f) => f.id === 'patient_name')?.value as string | undefined) ?? '';
  const [status, setStatus] = React.useState<StatusFilter>('pending');
  const [channel, setChannel] = React.useState<string>(ALL);
  const [sede, setSede] = React.useState<string>(ALL);
  const [doctor, setDoctor] = React.useState<{ id: string; name: string } | null>(null);
  const [from, setFrom] = React.useState('');
  const [to, setTo] = React.useState('');
  const [sort, setSort] = React.useState<LabRequestSort>('received_desc');
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 25 });

  const [rows, setRows] = React.useState<LabRequestListItem[]>([]);
  const [total, setTotal] = React.useState(0);
  const [counts, setCounts] = React.useState<Partial<Record<LabRequestStatus, number>>>({});
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);

  // Lista o tablero, con la misma búsqueda y los mismos filtros.
  const [viewMode, setViewMode] = useViewMode('lab-requests-view');
  const isBoard = viewMode === 'board';
  const [isBoardLoading, setIsBoardLoading] = React.useState(false);

  const { selectedId, setSelectedId, rowSelection, setRowSelection } = useSelectedRow();
  const [detailKey, setDetailKey] = React.useState(0);
  const [isExpanded, setIsExpanded] = React.useState(false);
  /** undefined = cerrado; null = alta. */
  const [formRequest, setFormRequest] = React.useState<LabRequestDetail | null | undefined>(undefined);
  const [formTarget, setFormTarget] = React.useState<LabFormTarget | null>(null);

  // /lab-requests?request=<id> abre el detalle.
  const requestParam = useSearchParams().get('request');
  React.useEffect(() => { if (requestParam) setSelectedId(requestParam); }, [requestParam, setSelectedId]);

  const debouncedSearch = useDebounce(search, 300);
  const boardFilters = React.useMemo<LabRequestFilters>(() => ({
    search: debouncedSearch.trim() || undefined,
    channel: channel !== ALL ? [channel as LabRequestChannel] : undefined,
    received_at_lab: sede === LAB || undefined,
    sede_id: sede !== ALL && sede !== LAB ? [Number(sede)] : undefined,
    doctor_id: doctor?.id,
    from: from || undefined,
    to: to || undefined,
    sort,
  }), [debouncedSearch, channel, sede, doctor, from, to, sort]);
  // En el tablero cada estado es una columna: el filtro de estado es solo de la lista.
  const filters = React.useMemo<LabRequestFilters>(() => ({
    ...boardFilters,
    status: status === 'pending' ? DEFAULT_STATUSES : status === 'all' ? STATUSES : [status],
  }), [boardFilters, status]);

  // Un filtro nuevo vuelve a la primera página.
  React.useEffect(() => {
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }, [filters]);

  React.useEffect(() => {
    if (isBoard) return undefined;
    const controller = new AbortController();
    setIsRefreshing(true);
    setLoadError(null);
    searchLabRequests({ ...filters, page: pagination.pageIndex + 1, limit: pagination.pageSize }, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setRows(result.items);
        setTotal(result.total);
        setCounts(result.status_counts);
      })
      .catch((error) => { if (!isAbortError(error)) setLoadError(getErrorMessage(error)); })
      .finally(() => {
        if (controller.signal.aborted) return;
        setIsLoading(false);
        setIsRefreshing(false);
      });
    return () => controller.abort();
  }, [filters, pagination, reloadKey, isBoard]);

  const reload = () => setReloadKey((k) => k + 1);

  const popoverCount = [channel !== ALL, sede !== ALL, doctor, from, to].filter(Boolean).length;
  const hasFilters = popoverCount > 0 || search !== '' || status !== 'pending';
  const clearMoreFilters = () => { setChannel(ALL); setSede(ALL); setDoctor(null); setFrom(''); setTo(''); };
  const clearFilters = () => { setColumnFilters([]); setStatus('pending'); clearMoreFilters(); };

  const isRightOpen = selectedId !== null;
  const closeDetail = () => { setSelectedId(null); setIsExpanded(false); };
  /** Cada vista muestra el detalle a su manera: cambiar de vista lo cierra. */
  const changeViewMode = (mode: ViewMode) => {
    if (mode !== viewMode) closeDetail();
    setViewMode(mode);
  };

  const columns = React.useMemo<ColumnDef<LabRequestListItem>[]>(() => [
    createSelectColumn<LabRequestListItem>(),
    {
      accessorKey: 'request_number',
      // El orden lo elige "Ordenar por", en el servidor.
      enableSorting: false,
      size: 130,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.number')} />,
      cell: ({ row }) => <span className="whitespace-nowrap font-medium">{row.original.request_number}</span>,
    },
    {
      accessorKey: 'received_at',
      enableSorting: false,
      size: 140,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.received')} />,
      cell: ({ row }) => (
        <div>
          <p className="whitespace-nowrap">{formatUtcDateTime(row.original.received_at)}</p>
          {row.original.channel && <p className="text-xs text-muted-foreground">{t(`channel.${row.original.channel}`)}</p>}
        </div>
      ),
    },
    {
      accessorKey: 'patient_name',
      enableSorting: false,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.patient')} />,
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.patient_name || <span className="font-normal text-muted-foreground">{t('noPatient')}</span>}</p>
          {row.original.patient_document && <p className="text-xs text-muted-foreground">{row.original.patient_document}</p>}
        </div>
      ),
    },
    {
      accessorKey: 'doctor_name',
      enableSorting: false,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.doctor')} />,
      cell: ({ row }) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5"><LabDoctorName id={row.original.doctor_id} name={row.original.doctor_name} /> <LabSegmentBadge segment={row.original.doctor_segment} /></div>
          <p className="text-xs text-muted-foreground">{row.original.received_at_lab ? t('laboratory') : row.original.sede_name || '—'}</p>
        </div>
      ),
    },
    {
      accessorKey: 'items',
      enableSorting: false,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.items')} />,
      cell: ({ row }) => (
        <div className="max-w-[16rem]">
          <ItemsSummary row={row.original} />
          {row.original.attachments_count > 0 && (
            <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Paperclip className="h-3 w-3" aria-hidden="true" />
              {t('filesCount', { count: row.original.attachments_count })}
            </p>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'next_due_date',
      enableSorting: false,
      size: 120,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.due')} />,
      cell: ({ row }) => {
        const date = row.original.next_due_date ?? row.original.required_date;
        return (
          <div>
            <p className="whitespace-nowrap">{date ? formatDisplayDate(date) : '—'}</p>
            {date && <p className="text-xs text-muted-foreground">{t(row.original.required_date ? 'dueRequired' : 'dueStandard')}</p>}
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      enableSorting: false,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.status')} />,
      cell: ({ row }) => <StatusCell row={row.original} />,
    },
  ], [t]);

  const extraButtons = (
    <>
      {!isBoard && QUICK.map((quick) => (
        <LabQuickFilter
          key={quick.status}
          icon={quick.icon}
          label={t(`quick.${quick.status}`)}
          count={counts[quick.status]}
          active={status === quick.status}
          onToggle={() => setStatus((prev) => (prev === quick.status ? 'pending' : quick.status))}
        />
      ))}
      <LabToolbarSelect
        data-help-id="lab-requests.filter.sort"
        label={t('filters.sort')}
        value={sort}
        options={SORTS.map((value) => ({ value, label: t(`sort.${value}`) }))}
        onChange={(value) => setSort(value as LabRequestSort)}
      />
      <LabMoreFilters data-help-id="lab-requests.btn.filters" label={t('filters.more')} clearLabel={t('filters.clear')} count={popoverCount} onClear={clearMoreFilters}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Filter label={t('filters.sede')}>
            <Select value={sede} onValueChange={(v) => { if (v) setSede(v); }}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t('filters.any')}</SelectItem>
                <SelectItem value={LAB}>{t('laboratory')}</SelectItem>
                {sedes.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Filter>
          <Filter label={t('filters.channel')}>
            <Select value={channel} onValueChange={(v) => { if (v) setChannel(v); }}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t('filters.any')}</SelectItem>
                {CHANNELS.map((c) => <SelectItem key={c} value={c}>{t(`channel.${c}`)}</SelectItem>)}
              </SelectContent>
            </Select>
          </Filter>
          <Filter label={t('filters.doctor')} className="sm:col-span-2">
            <DoctorSelector
              includeReferrers
              value={doctor?.id ?? ''}
              selectedDoctorName={doctor?.name}
              onValueChange={(id, option) => setDoctor(id ? { id, name: option?.name ?? '' } : null)}
              placeholder={t('form.doctorSearch')}
              triggerText={t('filters.any')}
              className="w-full"
            />
          </Filter>
          <Filter label={t('filters.from')}><DatePickerInput value={from} onChange={setFrom} /></Filter>
          <Filter label={t('filters.to')}><DatePickerInput value={to} onChange={setTo} /></Filter>
        </div>
      </LabMoreFilters>
    </>
  );

  const leftPanel = (
    <Card className="flex h-full flex-col border-0 shadow-none lg:border lg:shadow-sm">
      <CardHeader className="flex-none p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="header-icon-circle mt-0.5"><Inbox className="h-5 w-5" /></div>
          <div className="flex min-w-[12rem] flex-1 flex-col text-left">
            <CardTitle className="text-lg">{t('title')}</CardTitle>
            <CardDescription className="text-xs">{t('description')}</CardDescription>
          </div>
          <ViewModeSwitch data-help-id="lab-requests.filter.view" value={viewMode} onChange={changeViewMode} />
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card p-4 pt-0">
        {isBoard ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <BoardToolbar
              helpScope="lab-requests"
              filtersHelpId="lab-requests.section.filters"
              search={search}
              onSearchChange={(value) => setColumnFilters(value ? [{ id: 'patient_name', value }] : [])}
              searchPlaceholder={t('filters.search')}
              onRefresh={reload}
              isRefreshing={isBoardLoading}
              onCreate={canCreate ? () => setFormRequest(null) : undefined}
              createLabel={t('new')}
            >
              {extraButtons}
            </BoardToolbar>
            <LabRequestBoard
              filters={boardFilters}
              reloadKey={reloadKey}
              selectedId={selectedId}
              onOpen={setSelectedId}
              onChanged={() => { setDetailKey((k) => k + 1); reload(); }}
              onLoadingChange={setIsBoardLoading}
            />
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={rows}
            isLoading={isLoading}
            loadError={loadError}
            manualPagination
            pagination={pagination}
            onPaginationChange={setPagination}
            pageCount={Math.max(1, Math.ceil(total / pagination.pageSize))}
            rowCount={total}
            columnFilters={columnFilters}
            onColumnFiltersChange={setColumnFilters}
            filterColumnId="patient_name"
            filterPlaceholder={t('filters.search')}
            filterOptions={[
              { value: 'pending', label: t('filters.statusPending') },
              ...STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
            ]}
            filterValue={status}
            onFilterChange={(value) => { if (value) setStatus(value as StatusFilter); }}
            extraButtons={extraButtons}
            filtersHelpId="lab-requests.section.filters"
            // Son muchos filtros: con el detalle abierto no entran con su texto.
            toolbarCompactBelow={1000}
            columnTranslations={{
              request_number: t('columns.number'),
              received_at: t('columns.received'),
              patient_name: t('columns.patient'),
              doctor_name: t('columns.doctor'),
              items: t('columns.items'),
              next_due_date: t('columns.due'),
              status: t('columns.status'),
            }}
            onCreate={canCreate ? () => setFormRequest(null) : undefined}
            createButtonLabel={t('new')}
            onRefresh={reload}
            isRefreshing={isRefreshing}
            enableSingleRowSelection
            rowSelection={rowSelection}
            setRowSelection={setRowSelection}
            emptyState={(
              <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
                <p>{t(hasFilters ? 'empty.filtered' : 'empty.default')}</p>
                {hasFilters && <Button variant="outline" size="sm" onClick={clearFilters}>{t('filters.clear')}</Button>}
              </div>
            )}
            isNarrow={isRightOpen || isViewportNarrow}
            renderCard={(row, isSelected) => (
              <DataCard
                title={row.patient_name || t('noPatient')}
                badge={<span className="text-xs font-medium text-muted-foreground">{row.request_number}</span>}
                subtitle={[row.doctor_name, row.items.map((i) => i.product).join(', ')].filter(Boolean).join(' · ')}
                isSelected={isSelected}
                showArrow
                actions={<StatusCell row={row} />}
              />
            )}
          />
        )}
      </CardContent>
    </Card>
  );

  // En la lista va en el panel derecho; en el tablero, en un Sheet que entra por la derecha.
  const detailPanel = selectedId !== null ? (
    <LabRequestDetailPanel
      key={selectedId}
      requestId={selectedId}
      reloadKey={detailKey}
      onClose={closeDetail}
      onEdit={(detail, target) => { setFormTarget(target ?? null); setFormRequest(detail); }}
      onChanged={reload}
      isExpanded={isExpanded}
      onToggleExpanded={() => setIsExpanded((v) => !v)}
      frameless={isBoard}
      voiceCommands
    />
  ) : null;

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <TwoPanelLayout
        minLeftSize={20}
        isRightPanelOpen={isRightOpen && !isBoard}
        onBack={closeDetail}
        forceRightOnly={isExpanded && !isBoard}
        leftPanel={leftPanel}
        rightPanel={!isBoard && detailPanel}
      />
      {isBoard && (
        <BoardDetailDrawer open={isRightOpen} onClose={closeDetail} expanded={isExpanded} label={t('board.detailLabel')}>
          {detailPanel}
        </BoardDetailDrawer>
      )}
      <LabRequestFormSheet
        open={formRequest !== undefined}
        request={formRequest ?? null}
        target={formTarget}
        onOpenChange={(open) => { if (!open) setFormRequest(undefined); }}
        onSaved={(detail) => {
          setSelectedId(detail.id);
          setDetailKey((k) => k + 1);
          reload();
        }}
      />

      {/* Cambiar el estado de la solicitud abierta por voz: Ctrl+Espacio o el micrófono del detalle. */}
      <VoiceCommandHost domains={LAB_REQUEST_VOICE_DOMAINS} notUnderstoodKey="VoiceCommands.detail.labRequestNotUnderstood" />
    </div>
  );
}

const LAB_REQUEST_VOICE_DOMAINS = [LAB_REQUEST_DETAIL_VOICE_DOMAIN];

function Filter({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('space-y-1', className)}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

/** El primer trabajo con sus especificaciones, y cuántos más hay. */
function ItemsSummary({ row }: { row: LabRequestListItem }) {
  const t = useTranslations('LabRequestsPage');
  const [first, ...rest] = row.items;
  if (!first) return <p className="text-muted-foreground">{t('noItems')}</p>;
  return (
    <>
      <p className="truncate" title={row.items.map((i) => i.product).join(', ')}>
        {first.product}
        {rest.length > 0 && <span className="text-muted-foreground"> {t('moreItems', { count: rest.length })}</span>}
      </p>
      {first.specifications && <p className="truncate text-xs text-muted-foreground" title={first.specifications}>{first.specifications}</p>}
    </>
  );
}

function StatusCell({ row }: { row: LabRequestListItem }) {
  const t = useTranslations('LabRequestsPage');
  return (
    <div className="flex flex-col items-start gap-1">
      <LabRequestStatusBadge status={row.status} />
      <LabStudyOrderNote status={row.status} scanAt={row.scan_at} orderCancelled={row.study_order_cancelled} />
      {row.status === 'clarification' && (
        <span className="text-xs text-muted-foreground">
          {[row.clarification_reason && t(`reason.${row.clarification_reason}`), t('clarificationDays', { count: row.clarification_days ?? 0 })].filter(Boolean).join(' · ')}
        </span>
      )}
    </div>
  );
}
