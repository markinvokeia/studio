'use client';

import * as React from 'react';
import type { ColumnDef, ColumnFiltersState, PaginationState } from '@tanstack/react-table';
import { AlertTriangle, CalendarClock, Layers, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { createSelectColumn } from '@/components/ui/table-select-column';

import { BoardDetailDrawer } from '@/components/board/board-detail-drawer';
import { BoardToolbar } from '@/components/board/board-toolbar';
import { useViewMode, ViewModeSwitch, type ViewMode } from '@/components/board/view-mode-switch';
import { LabSegmentBadge } from '@/components/lab-requests/lab-request-shared';
import { LabQuickFilter, LabToolbarSelect, useSelectedRow } from '@/components/lab-requests/lab-table-toolbar';
import { LabWorkOrderBoard } from '@/components/lab-work-orders/lab-work-order-board';
import { LabWorkOrderDetailPanel, LabWorkOrderDueNote } from '@/components/lab-work-orders/lab-work-order-detail-panel';
import { TwoPanelLayout } from '@/components/layout/two-panel-layout';

import { useAuth } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/use-debounce';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { getErrorMessage } from '@/lib/error-utils';
import { isAbortError } from '@/services/api';
import { searchLabWorkOrders } from '@/services/lab-requests';

import type { LabWorkOrderDue, LabWorkOrderFilters, LabWorkOrderListItem, LabWorkOrderSearchResult, LabWorkOrderSort } from '@/lib/types';

const ALL = '__all__';
const DUE: LabWorkOrderDue[] = ['overdue', 'today', 'week', 'none'];
const SORTS: LabWorkOrderSort[] = ['due_asc', 'assigned_desc'];

/** Órdenes de trabajo de Imagen Lab. Solo lectura: se crean al asignar una solicitud a producción. */
export default function LabWorkOrdersPage() {
  const t = useTranslations('LabWorkOrdersPage');
  const { user } = useAuth();
  const isViewportNarrow = useViewportNarrow();

  // La búsqueda va en la columna de paciente, pero el servidor busca también por número, trabajo y odontólogo.
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>([]);
  const search = (columnFilters.find((f) => f.id === 'patient_name')?.value as string | undefined) ?? '';
  const [responsible, setResponsible] = React.useState(ALL);
  const [due, setDue] = React.useState<LabWorkOrderDue | 'all'>('all');
  const [sort, setSort] = React.useState<LabWorkOrderSort>('due_asc');
  const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 25 });

  const [result, setResult] = React.useState<LabWorkOrderSearchResult>({ total: 0, responsibles: [], items: [] });
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadKey, setReloadKey] = React.useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  const [quickCounts, setQuickCounts] = React.useState<{ overdue?: number; today?: number }>({});

  // Lista o tablero, con la misma búsqueda y los mismos filtros.
  const [viewMode, setViewMode] = useViewMode('lab-work-orders-view');
  const isBoard = viewMode === 'board';
  const [isBoardLoading, setIsBoardLoading] = React.useState(false);

  const { selectedId, setSelectedId, rowSelection, setRowSelection } = useSelectedRow();
  const [isExpanded, setIsExpanded] = React.useState(false);

  // /lab-work-orders?order=<id> abre el detalle.
  const orderParam = useSearchParams().get('order');
  React.useEffect(() => { if (orderParam) setSelectedId(orderParam); }, [orderParam, setSelectedId]);

  const debouncedSearch = useDebounce(search, 300);
  const boardFilters = React.useMemo<LabWorkOrderFilters>(() => ({
    search: debouncedSearch.trim() || undefined,
    responsible_id: responsible !== ALL ? responsible : undefined,
    sort,
  }), [debouncedSearch, responsible, sort]);
  // En el tablero la entrega son las columnas: ese filtro es solo de la lista.
  const filters = React.useMemo<LabWorkOrderFilters>(() => ({
    ...boardFilters,
    due: due !== 'all' ? due : undefined,
  }), [boardFilters, due]);

  // Un filtro nuevo vuelve a la primera página.
  React.useEffect(() => {
    setPagination((p) => (p.pageIndex === 0 ? p : { ...p, pageIndex: 0 }));
  }, [filters]);

  React.useEffect(() => {
    if (isBoard) return undefined;
    const controller = new AbortController();
    setIsRefreshing(true);
    setLoadError(null);
    searchLabWorkOrders({ ...filters, page: pagination.pageIndex + 1, limit: pagination.pageSize }, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setResult(data); })
      .catch((error) => { if (!isAbortError(error)) setLoadError(getErrorMessage(error)); })
      .finally(() => {
        if (controller.signal.aborted) return;
        setIsLoading(false);
        setIsRefreshing(false);
      });
    return () => controller.abort();
  }, [filters, pagination, reloadKey, isBoard]);

  // Tablero: cada columna trae solo lo suyo; las cantidades por responsable salen de todas juntas.
  // Si fallan, quedan las que había.
  React.useEffect(() => {
    if (!isBoard) return undefined;
    const controller = new AbortController();
    searchLabWorkOrders({ ...boardFilters, limit: 1 }, { signal: controller.signal })
      .then(({ responsibles }) => { if (!controller.signal.aborted) setResult((prev) => ({ ...prev, responsibles })); }, () => undefined);
    return () => controller.abort();
  }, [boardFilters, reloadKey, isBoard]);

  // Cantidades de los filtros de un toque, sin los demás filtros. Si fallan, no se muestran.
  React.useEffect(() => {
    if (isBoard) return undefined;
    const controller = new AbortController();
    const count = (value: LabWorkOrderDue) => searchLabWorkOrders({ due: value, limit: 1 }, { signal: controller.signal })
      .then((data) => data.total, () => undefined);
    void Promise.all([count('overdue'), count('today')]).then(([overdue, today]) => {
      if (!controller.signal.aborted) setQuickCounts({ overdue, today });
    });
    return () => controller.abort();
  }, [reloadKey, isBoard]);

  const hasFilters = search !== '' || responsible !== ALL || due !== 'all';
  const clearFilters = () => { setColumnFilters([]); setResponsible(ALL); setDue('all'); };
  const toggleDue = (value: LabWorkOrderDue) => setDue((prev) => (prev === value ? 'all' : value));

  const isRightOpen = selectedId !== null;
  const closeDetail = () => { setSelectedId(null); setIsExpanded(false); };
  /** Cada vista muestra el detalle a su manera: cambiar de vista lo cierra. */
  const changeViewMode = (mode: ViewMode) => {
    if (mode !== viewMode) closeDetail();
    setViewMode(mode);
  };

  const myId = user?.id != null ? String(user.id) : null;
  const mine = result.responsibles.find((r) => r.id === myId);
  const others = result.responsibles.filter((r) => r.id !== myId);

  const columns = React.useMemo<ColumnDef<LabWorkOrderListItem>[]>(() => [
    createSelectColumn<LabWorkOrderListItem>(),
    {
      accessorKey: 'work_order_number',
      // El orden lo elige "Ordenar por", en el servidor.
      enableSorting: false,
      size: 130,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.number')} />,
      cell: ({ row }) => (
        <div>
          <p className="whitespace-nowrap font-medium">{row.original.work_order_number}</p>
          <p className="whitespace-nowrap text-xs text-muted-foreground">{row.original.request_number}</p>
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
      accessorKey: 'product_name',
      enableSorting: false,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.work')} />,
      cell: ({ row }) => (
        <div className="max-w-[18rem]">
          <p>{row.original.product_name}{row.original.quantity > 1 && <span className="text-muted-foreground"> ×{row.original.quantity}</span>}</p>
          {row.original.specifications_text && <p className="truncate text-xs text-muted-foreground" title={row.original.specifications_text}>{row.original.specifications_text}</p>}
        </div>
      ),
    },
    {
      accessorKey: 'doctor_name',
      enableSorting: false,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.doctor')} />,
      cell: ({ row }) => (
        <div className="flex flex-col items-start gap-1">
          <span>{row.original.doctor_name}</span>
          <LabSegmentBadge segment={row.original.customer_segment} />
        </div>
      ),
    },
    {
      accessorKey: 'responsible_name',
      enableSorting: false,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.responsible')} />,
    },
    {
      accessorKey: 'status',
      enableSorting: false,
      size: 180,
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('columns.status')} />,
      cell: ({ row }) => <StatusCell row={row.original} />,
    },
  ], [t]);

  const extraButtons = (
    <>
      {!isBoard && (
        <>
          <LabQuickFilter
            data-help-id="lab-work-orders.filter.overdue"
            icon={AlertTriangle}
            label={t('filters.overdueOnly')}
            count={quickCounts.overdue}
            active={due === 'overdue'}
            activeVariant="destructive"
            onToggle={() => toggleDue('overdue')}
          />
          <LabQuickFilter
            data-help-id="lab-work-orders.filter.today"
            icon={CalendarClock}
            label={t('filters.dueToday')}
            count={quickCounts.today}
            active={due === 'today'}
            onToggle={() => toggleDue('today')}
          />
        </>
      )}
      <LabToolbarSelect
        data-help-id="lab-work-orders.filter.responsible"
        icon={UserRound}
        label={t('filters.responsible')}
        value={responsible}
        options={[
          { value: ALL, label: t('filters.responsibleAll') },
          ...(myId ? [{ value: myId, label: `${t('filters.mine')} (${mine?.count ?? 0})` }] : []),
          ...others.map((r) => ({ value: r.id, label: `${r.name} (${r.count})` })),
        ]}
        onChange={setResponsible}
      />
      <LabToolbarSelect
        data-help-id="lab-work-orders.filter.sort"
        label={t('filters.sort')}
        value={sort}
        options={SORTS.map((value) => ({ value, label: t(`sort.${value}`) }))}
        onChange={(value) => setSort(value as LabWorkOrderSort)}
      />
    </>
  );

  const leftPanel = (
    <Card className="flex h-full flex-col border-0 shadow-none lg:border lg:shadow-sm">
      <CardHeader className="flex-none p-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="header-icon-circle mt-0.5"><Layers className="h-5 w-5" /></div>
          <div className="flex min-w-[12rem] flex-1 flex-col text-left">
            <CardTitle className="text-lg">{t('title')}</CardTitle>
            <CardDescription className="text-xs">{t('description')}</CardDescription>
          </div>
          <ViewModeSwitch data-help-id="lab-work-orders.filter.view" value={viewMode} onChange={changeViewMode} />
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card p-4 pt-0">
        {isBoard ? (
          <div className="flex min-h-0 flex-1 flex-col gap-3">
            <BoardToolbar
              helpScope="lab-work-orders"
              filtersHelpId="lab-work-orders.section.filters"
              search={search}
              onSearchChange={(value) => setColumnFilters(value ? [{ id: 'patient_name', value }] : [])}
              searchPlaceholder={t('filters.search')}
              onRefresh={reload}
              isRefreshing={isBoardLoading}
            >
              {extraButtons}
            </BoardToolbar>
            <LabWorkOrderBoard
              filters={boardFilters}
              reloadKey={reloadKey}
              selectedId={selectedId}
              onOpen={setSelectedId}
              onLoadingChange={setIsBoardLoading}
            />
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={result.items}
            isLoading={isLoading}
            loadError={loadError}
            manualPagination
            pagination={pagination}
            onPaginationChange={setPagination}
            pageCount={Math.max(1, Math.ceil(result.total / pagination.pageSize))}
            rowCount={result.total}
            columnFilters={columnFilters}
            onColumnFiltersChange={setColumnFilters}
            filterColumnId="patient_name"
            filterPlaceholder={t('filters.search')}
            filterOptions={DUE.map((value) => ({ value, label: t(`due.${value}`) }))}
            filterValue={due}
            onFilterChange={(value) => { if (value) setDue(value as LabWorkOrderDue | 'all'); }}
            extraButtons={extraButtons}
            filtersHelpId="lab-work-orders.section.filters"
            // Son muchos filtros: con el detalle abierto no entran con su texto.
            toolbarCompactBelow={920}
            columnTranslations={{
              work_order_number: t('columns.number'),
              patient_name: t('columns.patient'),
              product_name: t('columns.work'),
              doctor_name: t('columns.doctor'),
              responsible_name: t('columns.responsible'),
              status: t('columns.status'),
            }}
            onRefresh={reload}
            isRefreshing={isRefreshing}
            enableSingleRowSelection
            rowSelection={rowSelection}
            setRowSelection={setRowSelection}
            getRowClassName={(row) => (row.is_overdue ? 'bg-destructive/5' : '')}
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
                badge={<span className="text-xs font-medium text-muted-foreground">{row.work_order_number}</span>}
                subtitle={[row.doctor_name, row.product_name].join(' · ')}
                isSelected={isSelected}
                showArrow
                actions={<StatusCell row={row} inline />}
              />
            )}
          />
        )}
      </CardContent>
    </Card>
  );

  // En la lista va en el panel derecho; en el tablero, en un Sheet que entra por la derecha.
  const detailPanel = selectedId !== null ? (
    <LabWorkOrderDetailPanel
      key={selectedId}
      orderId={selectedId}
      reloadKey={reloadKey}
      onClose={closeDetail}
      isExpanded={isExpanded}
      onToggleExpanded={() => setIsExpanded((v) => !v)}
      frameless={isBoard}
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
    </div>
  );
}

/** El estado y, debajo, cuánto falta para la entrega. */
function StatusCell({ row, inline = false }: { row: LabWorkOrderListItem; inline?: boolean }) {
  const t = useTranslations('LabWorkOrdersPage');
  return (
    <div className={inline ? 'flex flex-wrap items-center gap-1.5' : 'flex flex-col items-start gap-1'}>
      <Badge className="whitespace-nowrap">{t(`status.${row.status}`)}</Badge>
      <LabWorkOrderDueNote date={row.due_date} isOverdue={row.is_overdue} />
    </div>
  );
}
