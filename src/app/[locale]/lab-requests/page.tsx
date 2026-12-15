'use client';

import * as React from 'react';
import { type ColumnDef, type PaginationState } from '@tanstack/react-table';
import { ArrowUpDown, ChevronDown, Inbox, Paperclip, Plus, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DatePickerInput } from '@/components/ui/date-picker';
import { DoctorSelector } from '@/components/ui/doctor-selector';
import {
  DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { Can } from '@/components/auth/Can';
import { LabRequestDetailPanel } from '@/components/lab-requests/lab-request-detail-panel';
import { LabRequestFormSheet } from '@/components/lab-requests/lab-request-form-sheet';
import { LabRequestStatusBadge, LabSegmentBadge } from '@/components/lab-requests/lab-request-shared';
import { TwoPanelLayout } from '@/components/layout/two-panel-layout';

import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/use-debounce';
import { getErrorMessage } from '@/lib/error-utils';
import { cn, formatDisplayDate, formatUtcDateTime } from '@/lib/utils';
import { isAbortError } from '@/services/api';
import { searchLabRequests } from '@/services/lab-requests';

import { LAB_REQUESTS_PERMISSIONS } from '@/constants/permissions';
import type {
  LabRequestChannel, LabRequestDetail, LabRequestFilters, LabRequestListItem, LabRequestSort, LabRequestStatus,
} from '@/lib/types';

const STATUSES: LabRequestStatus[] = ['received', 'clarification', 'validated', 'assigned', 'cancelled'];
/** Lo que se ve al entrar: todo lo que todavía no pasó a producción. */
const DEFAULT_STATUSES: LabRequestStatus[] = ['received', 'clarification', 'validated'];
const CHANNELS: LabRequestChannel[] = ['whatsapp', 'phone', 'email', 'in_person', 'ci_referral'];
const SORTS: LabRequestSort[] = ['received_desc', 'received_asc', 'due_asc'];
const ALL = '__all__';
const LAB = 'lab';

const sameStatuses = (a: LabRequestStatus[], b: LabRequestStatus[]) => a.length === b.length && a.every((s) => b.includes(s));

function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState(false);
  React.useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const update = () => setIsMobile(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return isMobile;
}

/** Bandeja de solicitudes de pedido de Imagen Lab: pedidos directos y derivaciones de la clínica. */
export default function LabRequestsPage() {
  const t = useTranslations('LabRequestsPage');
  const { sedes } = useAuth();
  const isMobile = useIsMobile();

  const [search, setSearch] = React.useState('');
  const [statuses, setStatuses] = React.useState<LabRequestStatus[]>(DEFAULT_STATUSES);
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

  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [detailKey, setDetailKey] = React.useState(0);
  const [isExpanded, setIsExpanded] = React.useState(false);
  /** undefined = cerrado; null = alta. */
  const [formRequest, setFormRequest] = React.useState<LabRequestDetail | null | undefined>(undefined);

  // /lab-requests?request=<id> abre el detalle.
  const requestParam = useSearchParams().get('request');
  React.useEffect(() => { if (requestParam) setSelectedId(requestParam); }, [requestParam]);

  const debouncedSearch = useDebounce(search, 300);
  const filters = React.useMemo<LabRequestFilters>(() => ({
    search: debouncedSearch.trim() || undefined,
    status: statuses,
    channel: channel !== ALL ? [channel as LabRequestChannel] : undefined,
    received_at_lab: sede === LAB || undefined,
    sede_id: sede !== ALL && sede !== LAB ? [Number(sede)] : undefined,
    doctor_id: doctor?.id,
    from: from || undefined,
    to: to || undefined,
    sort,
  }), [debouncedSearch, statuses, channel, sede, doctor, from, to, sort]);

  // Un filtro nuevo vuelve a la primera página.
  React.useEffect(() => {
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }, [filters]);

  React.useEffect(() => {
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
  }, [filters, pagination, reloadKey]);

  const reload = () => setReloadKey((k) => k + 1);

  const popoverCount = [channel !== ALL, sede !== ALL, doctor, from, to].filter(Boolean).length;
  const hasFilters = popoverCount > 0 || search !== '' || !sameStatuses(statuses, DEFAULT_STATUSES);
  const clearFilters = () => {
    setSearch(''); setStatuses(DEFAULT_STATUSES); setChannel(ALL); setSede(ALL); setDoctor(null); setFrom(''); setTo('');
  };

  const isRightOpen = selectedId !== null;
  const closeDetail = () => { setSelectedId(null); setIsExpanded(false); };

  const columns = React.useMemo<ColumnDef<LabRequestListItem>[]>(() => [
    {
      accessorKey: 'request_number',
      header: t('columns.number'),
      cell: ({ row }) => (
        <div>
          <p className="whitespace-nowrap font-medium">{row.original.request_number}</p>
          <p className="whitespace-nowrap text-xs text-muted-foreground">{formatUtcDateTime(row.original.received_at)}</p>
        </div>
      ),
    },
    {
      accessorKey: 'doctor_name',
      header: t('columns.doctor'),
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1">
          <span>{row.original.doctor_name}</span>
          <LabSegmentBadge segment={row.original.doctor_segment} />
        </div>
      ),
    },
    {
      accessorKey: 'patient_name',
      header: t('columns.patient'),
      cell: ({ row }) => (
        <div>
          <p>{row.original.patient_name || <span className="text-muted-foreground">{t('noPatient')}</span>}</p>
          {row.original.patient_document && <p className="text-xs text-muted-foreground">{row.original.patient_document}</p>}
        </div>
      ),
    },
    {
      id: 'items',
      header: t('columns.items'),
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
      id: 'reception',
      header: t('columns.reception'),
      cell: ({ row }) => (
        <div>
          <p>{row.original.received_at_lab ? t('laboratory') : row.original.sede_name || '—'}</p>
          {row.original.channel && <p className="text-xs text-muted-foreground">{t(`channel.${row.original.channel}`)}</p>}
        </div>
      ),
    },
    {
      id: 'due',
      header: t('columns.due'),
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
      id: 'status',
      header: t('columns.status'),
      cell: ({ row }) => <StatusCell row={row.original} />,
    },
  ], [t]);

  const statusSummary = sameStatuses(statuses, DEFAULT_STATUSES) ? t('filters.statusPending')
    : statuses.length === STATUSES.length ? t('filters.statusAll')
      : statuses.length === 1 ? t(`status.${statuses[0]}`)
        : t('filters.statusCount', { count: statuses.length });

  const toolbar = (end: React.ReactNode) => (
    <div data-help-id="lab-requests.section.filters" className="flex flex-none flex-wrap items-center gap-2 pb-3">
      <div className="relative min-w-[10rem] flex-1 sm:max-w-[18rem]">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input data-help-id="lab-requests.filter.search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('filters.search')} aria-label={t('filters.search')} className="h-9 pl-8" />
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button data-help-id="lab-requests.filter.status" variant="outline" size="sm" className="h-9 gap-1.5 font-normal" aria-label={`${t('filters.status')}: ${statusSummary}`}>
            <span className={cn('text-muted-foreground', isRightOpen && 'hidden')}>{t('filters.status')}:</span>
            <span className="font-medium">{statusSummary}</span>
            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-60">
          {STATUSES.map((status) => {
            const checked = statuses.includes(status);
            return (
              <DropdownMenuCheckboxItem
                key={status}
                checked={checked}
                // Siempre queda al menos uno elegido.
                disabled={checked && statuses.length === 1}
                onCheckedChange={() => setStatuses((prev) => (checked ? prev.filter((s) => s !== status) : [...prev, status]))}
                // No cerrar: se suelen marcar varios.
                onSelect={(e) => e.preventDefault()}
                className="py-2"
              >
                <LabRequestStatusBadge status={status} />
                <span className="ml-auto pl-3 text-xs tabular-nums text-muted-foreground">{counts[status] ?? 0}</span>
              </DropdownMenuCheckboxItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setStatuses(DEFAULT_STATUSES)} disabled={sameStatuses(statuses, DEFAULT_STATUSES)}>{t('filters.statusShowPending')}</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setStatuses(STATUSES)} disabled={statuses.length === STATUSES.length}>{t('filters.statusShowAll')}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Select value={sort} onValueChange={(v) => { if (v) setSort(v as LabRequestSort); }}>
        <SelectTrigger data-help-id="lab-requests.filter.sort" className={cn('h-9 w-auto gap-1.5', isRightOpen && '[&>span]:sr-only')} aria-label={t('filters.sort')} title={t('filters.sort')}>
          <ArrowUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">
          {SORTS.map((s) => <SelectItem key={s} value={s}>{t(`sort.${s}`)}</SelectItem>)}
        </SelectContent>
      </Select>
      <Popover>
        <PopoverTrigger asChild>
          <Button data-help-id="lab-requests.btn.filters" variant="outline" size="sm" className="h-9 gap-1.5" aria-label={t('filters.more')}>
            <SlidersHorizontal className="h-4 w-4" />
            <span className={cn(isRightOpen && 'hidden')}>{t('filters.more')}</span>
            {popoverCount > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{popoverCount}</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[min(30rem,calc(100vw-2rem))] p-4">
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
        </PopoverContent>
      </Popover>
      {hasFilters && (
        <Button variant="ghost" size="sm" className="h-9 gap-1.5" onClick={clearFilters}>
          <X className="h-3.5 w-3.5" />
          {t('filters.clear')}
        </Button>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {end}
        <Button variant="outline" size="icon" className="h-9 w-9" onClick={reload} disabled={isRefreshing} aria-label={t('reload')} title={t('reload')}>
          <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
        </Button>
      </div>
    </div>
  );

  const leftPanel = (
    <Card className="flex h-full flex-col border-0 shadow-none lg:border lg:shadow-sm">
      <CardHeader className="flex-none p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="header-icon-circle mt-0.5"><Inbox className="h-5 w-5" /></div>
          <div className="flex min-w-[11rem] flex-1 flex-col text-left">
            <CardTitle className="text-lg">{t('title')}</CardTitle>
            <CardDescription className="text-xs">{t('description')}</CardDescription>
          </div>
          <Can permission={LAB_REQUESTS_PERMISSIONS.CREATE}>
            <Button data-help-id="lab-requests.btn.new" size="sm" className="h-9 gap-1.5" onClick={() => setFormRequest(null)}>
              <Plus className="h-4 w-4" />
              {t('new')}
            </Button>
          </Can>
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card p-4 pt-0">
        <DataTable
          columns={columns}
          data={rows}
          isLoading={isLoading}
          isRefreshing={isRefreshing}
          onRefresh={reload}
          customToolbar={(_table: unknown, paginationNode: React.ReactNode) => toolbar(paginationNode)}
          loadError={loadError}
          manualPagination
          pagination={pagination}
          onPaginationChange={setPagination}
          pageCount={Math.max(1, Math.ceil(total / pagination.pageSize))}
          rowCount={total}
          getRowId={(row) => row.id}
          onRowClick={(row) => setSelectedId(row.id)}
          getRowClassName={(row) => cn(row.id === selectedId && 'bg-primary/5')}
          emptyState={(
            <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
              <p>{t(hasFilters ? 'empty.filtered' : 'empty.default')}</p>
              {hasFilters && <Button variant="outline" size="sm" onClick={clearFilters}>{t('filters.clear')}</Button>}
            </div>
          )}
          isNarrow={isMobile || isRightOpen}
          renderCard={(row) => (
            <DataCard
              title={row.doctor_name}
              badge={<span className="text-xs font-medium text-muted-foreground">{row.request_number}</span>}
              subtitle={[row.patient_name || t('noPatient'), row.items.map((i) => i.product).join(', ')].filter(Boolean).join(' · ')}
              isSelected={row.id === selectedId}
              showArrow
              actions={<StatusCell row={row} />}
            />
          )}
        />
      </CardContent>
    </Card>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <TwoPanelLayout
        minLeftSize={20}
        isRightPanelOpen={isRightOpen}
        onBack={closeDetail}
        forceRightOnly={isExpanded}
        leftPanel={leftPanel}
        rightPanel={selectedId !== null && (
          <LabRequestDetailPanel
            key={selectedId}
            requestId={selectedId}
            reloadKey={detailKey}
            onClose={closeDetail}
            onEdit={setFormRequest}
            onChanged={reload}
            isExpanded={isExpanded}
            onToggleExpanded={() => setIsExpanded((v) => !v)}
          />
        )}
      />
      <LabRequestFormSheet
        open={formRequest !== undefined}
        request={formRequest ?? null}
        onOpenChange={(open) => { if (!open) setFormRequest(undefined); }}
        onSaved={(detail) => {
          setSelectedId(detail.id);
          setDetailKey((k) => k + 1);
          reload();
        }}
      />
    </div>
  );
}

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
      {row.status === 'clarification' && (
        <span className="text-xs text-muted-foreground">
          {[row.clarification_reason && t(`reason.${row.clarification_reason}`), t('clarificationDays', { count: row.clarification_days ?? 0 })].filter(Boolean).join(' · ')}
        </span>
      )}
    </div>
  );
}
