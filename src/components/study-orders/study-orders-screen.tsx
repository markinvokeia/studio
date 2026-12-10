'use client';

import * as React from 'react';
import type { ColumnFiltersState, PaginationState, RowSelectionState } from '@tanstack/react-table';
import { ArrowUpDown, ClipboardList, FileUp, Globe, Inbox, LayoutList, MessageCircle, Pencil, PlusCircle, RefreshCw, Search, SquareKanban, UserCheck, UserPlus, UserRound, UserX, Users, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { DataTableToolbarCompactProvider, useCompactWidth, useDataTableToolbarCompact } from '@/components/ui/data-table-toolbar-context';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { TwoPanelLayout, useNarrowMode } from '@/components/layout/two-panel-layout';

import { StudyOrderColumnsWrapper } from '@/app/[locale]/study-orders/columns';
import { BoardDetailDrawer } from './board-detail-drawer';
import { StudyOrderAssignDialog, isStudyOrderAssignable } from './study-order-assign-dialog';
import { StudyOrderBoard, type BoardCapabilities, type BoardMove } from './study-order-board';
import { StudyOrderDetailPanel } from './study-order-detail-panel';
import { StudyOrderImportDialog, type StudyOrderPhotoRead } from './study-order-import-dialog';
import { StudyOrderRescheduleDialog } from './study-order-reschedule-dialog';
import { ReviewPendingBadge } from './review-pending-badge';
import { StudyOrderWizard } from './study-order-wizard';
import { referralLabel } from './study-order-referral-line';
import { StudyOrderStatusBadge } from './study-order-status-badge';
import { WhatsappSourceBadge } from './whatsapp-source-badge';

import { STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';
import { STUDY_ORDERS_FEATURES, STUDY_ORDER_STATUSES } from '@/constants/study-order-status';
import { usePermissions } from '@/hooks/usePermissions';
import { useToast } from '@/hooks/use-toast';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { cn, formatDateTime, formatDisplayDate } from '@/lib/utils';
import { useStudyOrderScheduling } from '@/stores/study-order-scheduling-store';
import type { AppointmentStatus, StudyOrder, StudyOrderAppointment, StudyOrderAssignedFilter, StudyOrderBoardSort, StudyOrderListItem } from '@/lib/types';
import { usePrintDocument } from '@/hooks/usePrintDocument';
import {
    acknowledgeStudyOrder,
    cancelStudyOrder,
    deleteStudyOrder,
    getStudyOrder,
    getStudyOrders,
    submitStudyOrder,
    updateStudyOrderStatus,
    type StudyOrderOrigin,
    type StudyOrderScope,
} from '@/services/study-orders';
import { updateAppointmentStatusRequest } from '@/services/appointments';

/** Estados de cita que se ofrecen cancelar al anular la orden: el paciente todavía no vino. */
const CANCELLABLE_WITH_ORDER: AppointmentStatus[] = ['scheduled', 'pending', 'confirmed'];

/**
 * Pantalla de órdenes de estudio. Las dos vistas del producto — "Mis Órdenes"
 * del derivador y "Órdenes" de la clínica — son esta misma pantalla con otro
 * `scope`: cambia el filtro del backend, aparece la columna del derivador y se
 * habilitan las acciones operativas. Mantenerlas como un solo componente evita
 * que se separen con el tiempo.
 */

/** Horas sin agendar desde el envío a partir de las cuales la orden va a "atrasadas". */
const DEFAULT_SLA_HOURS = 48;

/**
 * Lo mínimo que necesita un diálogo de confirmación. Tanto `StudyOrderListItem`
 * (la fila de la tabla) como `StudyOrder` (lo que carga el detalle) lo cumplen,
 * así que las acciones sirven desde los dos lados sin convertir nada.
 */
interface PendingOrder {
    id: string;
    order_number: string;
    patient_name: string;
    source?: StudyOrderListItem['source'];
    source_intake_id?: string | null;
    doctor_id?: string | null;
    referring_doctor_name?: string | null;
}

/** Sin odontólogo: se confirma solo si quien lo hace lo acepta (las de WhatsApp o importadas no lo piden). */
const lacksDoctor = (order: PendingOrder | null) => !!order && order.source !== 'whatsapp' && !order.source_intake_id
    && !order.doctor_id && !order.referring_doctor_name?.trim();

export interface StudyOrdersScreenProps {
    scope: StudyOrderScope;
}

interface TableWithCardsProps {
    /**
     * En "Mis Órdenes" todas las filas son del mismo derivador —el que está
     * mirando—, así que repetir "derivado por X" en cada tarjeta no informa
     * nada. Sólo se muestra en la bandeja de la clínica, donde conviven órdenes
     * de distintos doctores.
     */
    scope: StudyOrderScope;
    orders: StudyOrderListItem[];
    total: number;
    columns: ReturnType<typeof StudyOrderColumnsWrapper>;
    selected: StudyOrderListItem | null;
    rowSelection: RowSelectionState;
    setRowSelection: React.Dispatch<React.SetStateAction<RowSelectionState>>;
    onRowSelect: (rows: StudyOrderListItem[]) => void;
    pagination: PaginationState;
    setPagination: React.Dispatch<React.SetStateAction<PaginationState>>;
    columnFilters: ColumnFiltersState;
    setColumnFilters: React.Dispatch<React.SetStateAction<ColumnFiltersState>>;
    bucket: string;
    onBucketChange: (value: string) => void;
    /** Filtros de origen y responsable (solo en la clínica) y "Ordenar por": se pintan junto al de estado. */
    originFilter?: React.ReactNode;
    /** Acciones junto a "Nueva orden" (importar). */
    createActions?: React.ReactNode;
    onCreate?: () => void;
    onEditOrder?: (order: StudyOrderListItem) => void;
    /** Asignar quién la revisa (con permiso). */
    onAssignOrder?: (order: StudyOrderListItem) => void;
    onRefresh: () => void;
    isRefreshing: boolean;
    isLoading: boolean;
}

type OriginFilterValue = 'all' | StudyOrderOrigin;

const ORIGIN_ICONS: Record<OriginFilterValue, React.ComponentType<{ className?: string }>> = {
    all: Inbox,
    portal: Globe,
    whatsapp: MessageCircle,
};

/**
 * Filtro por origen de la bandeja. En una barra angosta (celular o con el detalle abierto) queda
 * solo el ícono del origen elegido; el nombre sigue en el desplegable.
 */
function OriginFilter({ value, onChange }: { value: OriginFilterValue; onChange: (value: OriginFilterValue) => void }) {
    const t = useTranslations('StudyOrdersPage');
    const compact = useDataTableToolbarCompact();
    const Icon = ORIGIN_ICONS[value];
    return (
        <Select value={value} onValueChange={(next) => onChange(next as OriginFilterValue)}>
            {compact ? (
                <SelectTrigger
                    className="relative h-9 w-9 justify-center px-0 [&>svg:last-child]:hidden"
                    aria-label={t('origin.label')}
                    title={t('origin.label')}
                >
                    <Icon className="h-4 w-4" />
                    <span className="sr-only"><SelectValue /></span>
                    {value !== 'all' && (
                        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                    )}
                </SelectTrigger>
            ) : (
                <SelectTrigger className="h-9 w-[190px]" aria-label={t('origin.label')}>
                    <SelectValue />
                </SelectTrigger>
            )}
            <SelectContent>
                <SelectItem value="all">{t('origin.all')}</SelectItem>
                <SelectItem value="portal">{t('origin.portal')}</SelectItem>
                <SelectItem value="whatsapp">{t('origin.whatsapp')}</SelectItem>
            </SelectContent>
        </Select>
    );
}

/** "Importar orden": en una barra angosta, solo el ícono. */
/** Mismo color que "Nueva orden" pero más claro: es la otra forma de dar de alta una orden. */
const IMPORT_BUTTON_CLASSES = 'border border-primary/30 bg-primary/15 text-primary shadow-none hover:bg-primary/25 hover:text-primary';

function ImportOrderButton({ onClick }: { onClick: () => void }) {
    const t = useTranslations('StudyOrdersPage');
    const compact = useDataTableToolbarCompact();
    return compact ? (
        <Button size="icon" className={cn('h-9 w-9 shrink-0', IMPORT_BUTTON_CLASSES)} onClick={onClick}
            aria-label={t('importOrder')} title={t('importOrder')}>
            <FileUp className="h-4 w-4" aria-hidden="true" />
        </Button>
    ) : (
        <Button className={cn('h-9 shrink-0 gap-1.5 px-3', IMPORT_BUTTON_CLASSES)} onClick={onClick}>
            <FileUp className="h-4 w-4" aria-hidden="true" />
            {t('importOrder')}
        </Button>
    );
}

const ASSIGNED_ICONS: Record<StudyOrderAssignedFilter, React.ComponentType<{ className?: string }>> = {
    all: Users,
    me: UserCheck,
    none: UserX,
};

/** Filtro por responsable: todas, asignadas a mí o sin asignar. En una barra angosta, solo el ícono. */
function AssignedFilter({ value, onChange }: { value: StudyOrderAssignedFilter; onChange: (value: StudyOrderAssignedFilter) => void }) {
    const t = useTranslations('StudyOrdersPage');
    const compact = useDataTableToolbarCompact();
    const Icon = ASSIGNED_ICONS[value];
    return (
        <Select value={value} onValueChange={(next) => onChange(next as StudyOrderAssignedFilter)}>
            {compact ? (
                <SelectTrigger
                    className="relative h-9 w-9 justify-center px-0 [&>svg:last-child]:hidden"
                    aria-label={t('assignedFilter.label')}
                    title={t('assignedFilter.label')}
                >
                    <Icon className="h-4 w-4" />
                    <span className="sr-only"><SelectValue /></span>
                    {value !== 'all' && (
                        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                    )}
                </SelectTrigger>
            ) : (
                <SelectTrigger className="h-9 w-[170px]" aria-label={t('assignedFilter.label')}>
                    {/* div y no span: el trigger recorta sus span hijos a una línea y rompería la fila. */}
                    <div className="flex min-w-0 items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <SelectValue />
                    </div>
                </SelectTrigger>
            )}
            <SelectContent>
                <SelectItem value="all">{t('assignedFilter.all')}</SelectItem>
                <SelectItem value="me">{t('assignedFilter.me')}</SelectItem>
                <SelectItem value="none">{t('assignedFilter.none')}</SelectItem>
            </SelectContent>
        </Select>
    );
}

export type StudyOrdersViewMode = 'list' | 'board';

/** Lista o Estados (tablero). */
function ViewModeSwitch({ value, onChange }: { value: StudyOrdersViewMode; onChange: (mode: StudyOrdersViewMode) => void }) {
    const t = useTranslations('StudyOrdersPage.view');
    const options: { mode: StudyOrdersViewMode; icon: React.ComponentType<{ className?: string }>; label: string }[] = [
        { mode: 'list', icon: LayoutList, label: t('list') },
        { mode: 'board', icon: SquareKanban, label: t('board') },
    ];
    return (
        // Resaltado con el color de la marca: es lo que cambia toda la pantalla, tiene que verse.
        <div
            className="inline-flex h-10 shrink-0 items-center gap-1 rounded-lg border border-primary/30 bg-primary/5 p-1 shadow-sm"
            role="group"
            aria-label={t('label')}
        >
            {options.map(({ mode, icon: Icon, label }) => (
                <button
                    key={mode}
                    type="button"
                    aria-pressed={value === mode}
                    title={label}
                    onClick={() => onChange(mode)}
                    className={cn(
                        'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        value === mode
                            ? 'bg-primary text-primary-foreground shadow'
                            : 'text-primary/80 hover:bg-primary/10 hover:text-primary',
                    )}
                >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span className="hidden sm:inline">{label}</span>
                </button>
            ))}
        </div>
    );
}

/** Criterios de "Ordenar por" (lista y tablero), en el orden en que se ofrecen. */
const BOARD_SORTS: StudyOrderBoardSort[] = [
    'priority', 'submitted_at:desc', 'submitted_at:asc', 'patient_name:asc', 'patient_name:desc',
    'doctor_name:asc', 'doctor_name:desc', 'sede_name:asc', 'order_number:desc', 'order_number:asc',
];
const BOARD_SORT_STORAGE = 'study-orders-board-sort';

/** Clave de traducción de cada criterio (`board.sort.options.*`): los ':' no van en una clave. */
const boardSortKey = (sort: StudyOrderBoardSort) => sort.replace(':', '_') as
    'priority' | 'submitted_at_desc' | 'submitted_at_asc' | 'patient_name_asc' | 'patient_name_desc'
    | 'doctor_name_asc' | 'doctor_name_desc' | 'sede_name_asc' | 'order_number_desc' | 'order_number_asc';

/** "Ordenar por": el de la lista y el de las tarjetas dentro de cada columna del tablero. */
function BoardSortSelect({ value, onChange, showDoctor }: { value: StudyOrderBoardSort; onChange: (value: StudyOrderBoardSort) => void; showDoctor: boolean }) {
    const t = useTranslations('StudyOrdersPage.board.sort');
    const compact = useDataTableToolbarCompact();
    // En Mis Órdenes todas son del mismo doctor: ordenar por doctor no aporta.
    const options = showDoctor ? BOARD_SORTS : BOARD_SORTS.filter((s) => !s.startsWith('doctor_name'));
    return (
        <Select value={value} onValueChange={(next) => onChange(next as StudyOrderBoardSort)}>
            {compact ? (
                <SelectTrigger
                   
                    className="relative h-9 w-9 justify-center px-0 [&>svg:last-child]:hidden"
                    aria-label={t('label')}
                    title={`${t('label')}: ${t(`options.${boardSortKey(value)}`)}`}
                >
                    <ArrowUpDown className="h-4 w-4" />
                    <span className="sr-only"><SelectValue /></span>
                    {value !== 'priority' && (
                        <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                    )}
                </SelectTrigger>
            ) : (
                <SelectTrigger className="h-9 w-[180px]" aria-label={t('label')} title={`${t('label')}: ${t(`options.${boardSortKey(value)}`)}`}>
                    {/* div y no span: el trigger recorta sus span hijos a una línea y rompería la fila. */}
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                        <ArrowUpDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="min-w-0 truncate whitespace-nowrap text-left"><SelectValue /></span>
                    </div>
                </SelectTrigger>
            )}
            <SelectContent>
                {options.map((sort) => (
                    <SelectItem key={sort} value={sort}>{t(`options.${boardSortKey(sort)}`)}</SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

interface BoardToolbarProps {
    search: string;
    onSearchChange: (value: string) => void;
    sort: StudyOrderBoardSort;
    onSortChange: (value: StudyOrderBoardSort) => void;
    /** Ofrecer ordenar por doctor (solo en la bandeja de la clínica). */
    showDoctorSort: boolean;
    onRefresh: () => void;
    isRefreshing: boolean;
    onCreate?: () => void;
    /** Acciones junto a "Nueva orden" (importar). */
    createActions?: React.ReactNode;
    /** Filtros de la página (origen, responsable). */
    extra?: React.ReactNode;
}

/**
 * Barra del tablero: búsqueda, filtros, orden y actualizar. Como la de la lista, mide su propio
 * ancho: si no entra pasa a la línea siguiente y, muy angosta, queda solo con íconos.
 */
function BoardToolbar({ search, onSearchChange, sort, onSortChange, showDoctorSort, onRefresh, isRefreshing, onCreate, createActions, extra }: BoardToolbarProps) {
    const t = useTranslations('StudyOrdersPage');
    const tToolbar = useTranslations('DataTableToolbar');
    const rootRef = React.useRef<HTMLDivElement>(null);
    const compact = useCompactWidth(rootRef);
    return (
        <DataTableToolbarCompactProvider value={compact}>
            <div ref={rootRef} className="flex flex-wrap items-center gap-2">
                <div className="flex min-w-[12rem] flex-1 items-center gap-2">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <Input
                            value={search}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder={t('searchPlaceholder')}
                            title={t('searchHelp')}
                            className="h-9 w-full pl-9 pr-9"
                            aria-label={t('searchHelp')}
                        />
                        {search && (
                            <Button variant="ghost" onClick={() => onSearchChange('')}
                                className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 p-0 text-muted-foreground hover:bg-transparent hover:text-foreground">
                                <X className="h-4 w-4" />
                                <span className="sr-only">{tToolbar('clear')}</span>
                            </Button>
                        )}
                    </div>
                    {onCreate && (
                        <Button className={cn('h-9 shrink-0', compact ? 'w-9 px-0' : 'gap-1.5 px-3')} onClick={onCreate}
                            aria-label={t('newOrder')} title={t('newOrder')}>
                            <PlusCircle className="h-4 w-4" aria-hidden="true" />
                            {!compact && <span>{t('newOrder')}</span>}
                        </Button>
                    )}
                    {createActions}
                </div>
                <div className="flex max-w-full flex-wrap items-center gap-2">
                    {extra}
                    <BoardSortSelect value={sort} onChange={onSortChange} showDoctor={showDoctorSort} />
                    <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={onRefresh} disabled={isRefreshing}
                        aria-label={tToolbar('refresh')} title={tToolbar('refresh')}>
                        <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
                    </Button>
                </div>
            </div>
        </DataTableToolbarCompactProvider>
    );
}

/** Filtros que no son un estado: cada uno con su parte del módulo. */
const BUCKET_ENABLED = {
    new: STUDY_ORDERS_FEATURES.acknowledge,
    overdue: STUDY_ORDERS_FEATURES.overdue,
    review: STUDY_ORDERS_FEATURES.review,
};

/**
 * Subcomponente obligatorio: `useNarrowMode()` sólo devuelve algo distinto de
 * `false` dentro del subárbol de `leftPanel`, así que la decisión de mostrar
 * tarjetas en vez de tabla tiene que tomarse acá adentro y no en la página.
 */
function StudyOrdersTableWithCards({
    scope,
    orders, total, columns, selected, rowSelection, setRowSelection, onRowSelect,
    pagination, setPagination, columnFilters, setColumnFilters,
    bucket, onBucketChange, originFilter, createActions, onCreate, onEditOrder, onAssignOrder, onRefresh, isRefreshing, isLoading,
}: TableWithCardsProps) {
    const t = useTranslations('StudyOrdersPage');
    const tCols = useTranslations('StudyOrdersPage.columns');
    const tActions = useTranslations('StudyOrdersPage.actions');
    const { isNarrow: panelNarrow } = useNarrowMode();
    const isViewportNarrow = useViewportNarrow();
    const isNarrow = !!selected || panelNarrow || isViewportNarrow;

    // Sin 'all': DataTableToolbar ya agrega su propia opción "Todos" con ese
    // mismo value, y repetirla dejaba dos ítems marcados a la vez.
    const bucketOptions = React.useMemo(
        () => [
            ...(['new', 'overdue', 'review'] as const).filter((value) => BUCKET_ENABLED[value]).map((value) => ({ value: value as string, label: t(`buckets.${value}`) })),
            // Los nueve estados, en el orden en que avanza la orden.
            ...STUDY_ORDER_STATUSES.map((value) => ({ value: value as string, label: t(`status.${value}`) })),
        ],
        [t],
    );

    const columnTranslations = React.useMemo(
        () => ({
            order_number: tCols('orderNumber'),
            patient_name: tCols('patient'),
            doctor_name: tCols('doctor'),
            items: tCols('items'),
            status: tCols('status'),
        }),
        [tCols],
    );

    return (
        <DataTable
            columns={columns}
            data={orders}
            pageCount={Math.max(1, Math.ceil(total / pagination.pageSize))}
            rowCount={total}
            pagination={pagination}
            onPaginationChange={setPagination}
            manualPagination
            columnFilters={columnFilters}
            onColumnFiltersChange={setColumnFilters}
            filterColumnId="patient_name"
            filterPlaceholder={t('searchPlaceholder')}
            filterOptions={bucketOptions}
            filterValue={bucket}
            onFilterChange={onBucketChange}
            extraButtons={originFilter}
            primaryActions={createActions}
            columnTranslations={columnTranslations}
            onCreate={onCreate}
            createButtonLabel={t('newOrder')}
            onRefresh={onRefresh}
            isRefreshing={isRefreshing}
            isLoading={isLoading}
            enableSingleRowSelection
            rowSelection={rowSelection}
            setRowSelection={setRowSelection}
            onRowSelectionChange={onRowSelect}
            isNarrow={isNarrow}
            onRowClick={(order) => onRowSelect([order])}
            renderCard={(order, isSelected) => (
                <DataCard
                    isSelected={isSelected}
                    // "Ana Pérez derivado por Dra. García": el derivador es parte
                    // de la identidad de la orden, no un dato secundario.
                    title={referralLabel(order.patient_name, scope === 'clinic' ? order.doctor_name ?? order.referring_doctor_name : null, t)}
                    // `subtitle` es un string, así que los tres datos restantes
                    // (número, fecha y cantidad) van en una línea separados por punto.
                    subtitle={[
                        order.order_number,
                        formatDisplayDate(order.submitted_at ?? order.created_at),
                        t('itemsCountShort', { count: order.items_total }),
                    ].filter(Boolean).join(' · ')}
                    badge={
                        <span className="flex items-center gap-1.5">
                            <ReviewPendingBadge count={order.review_pending} />
                            <WhatsappSourceBadge source={order.source} />
                            <StudyOrderStatusBadge
                                status={order.board_status}
                                isOverdue={order.is_overdue}
                                itemsScheduled={order.items_scheduled}
                                itemsTotal={order.items_total}
                            />
                        </span>
                    }
                    showArrow
                    onClick={() => onRowSelect([order])}
                    actions={
                        (order.status === 'draft' && onEditOrder) || (STUDY_ORDERS_FEATURES.assign && scope === 'clinic' && (order.assigned_to_name || onAssignOrder)) ? (
                            <>
                                {order.status === 'draft' && onEditOrder && (
                                    <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); onEditOrder(order); }}
                                        className="flex items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent"
                                    >
                                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                        {tActions('edit')}
                                    </button>
                                )}
                                {/* Quién la revisa; con permiso, tocarlo abre la asignación. */}
                                {STUDY_ORDERS_FEATURES.assign && scope === 'clinic' && (onAssignOrder && isStudyOrderAssignable(order) ? (
                                    <button
                                        type="button"
                                        onClick={(e) => { e.stopPropagation(); onAssignOrder(order); }}
                                        className="flex min-w-0 items-center gap-1 rounded px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent"
                                    >
                                        <UserPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        <span className="truncate">
                                            {order.assigned_to_name ? tActions('reviewedBy', { name: order.assigned_to_name }) : tActions('assign')}
                                        </span>
                                    </button>
                                ) : order.assigned_to_name && (
                                    <span className="flex min-w-0 items-center gap-1 px-2 py-1 text-xs text-muted-foreground">
                                        <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        <span className="truncate">{tActions('reviewedBy', { name: order.assigned_to_name })}</span>
                                    </span>
                                ))}
                            </>
                        ) : undefined
                    }
                />
            )}
        />
    );
}

export function StudyOrdersScreen({ scope }: StudyOrdersScreenProps) {
    const t = useTranslations('StudyOrdersPage');
    const tAppointmentStatus = useTranslations('AppointmentStatus');
    const { toast } = useToast();
    const { hasPermission, hasAllPermissions } = usePermissions();
    const router = useRouter();
    const locale = useLocale();
    const searchParams = useSearchParams();
    const pathname = usePathname();
    // Búsqueda con la que se vuelve de la agenda ("Volver a órdenes"): la de la lista y la del tablero.
    const [initialSearch] = React.useState(() => searchParams.get('q') ?? '');
    const { start: startScheduling } = useStudyOrderScheduling();
    const { printStudyOrder } = usePrintDocument();


    const canCreate = hasPermission(STUDY_ORDERS_PERMISSIONS.CREATE);
    const canUpdate = hasPermission(STUDY_ORDERS_PERMISSIONS.UPDATE);
    const canSubmit = hasPermission(STUDY_ORDERS_PERMISSIONS.SUBMIT);
    const canDelete = hasPermission(STUDY_ORDERS_PERMISSIONS.DELETE);
    const isClinic = scope === 'clinic';
    // Tomar y agendar son trabajo de la clínica: no se ofrecen en Mis Órdenes
    // aunque el usuario tenga el permiso (un administrador, por ejemplo).
    const canAcknowledge = isClinic && hasPermission(STUDY_ORDERS_PERMISSIONS.ACKNOWLEDGE);
    const canSchedule = isClinic && hasPermission(STUDY_ORDERS_PERMISSIONS.SCHEDULE);
    const canDeliver = isClinic && hasPermission(STUDY_ORDERS_PERMISSIONS.DELIVER);
    // Anular: espeja la regla del backend. La clínica necesita el permiso; en
    // Mis Órdenes las órdenes son propias y el derivador puede anular las que
    // todavía no fueron tomadas — ese corte lo aplican la fila y el panel.
    const canCancel = !isClinic || hasPermission(STUDY_ORDERS_PERMISSIONS.CANCEL);
    // Importar una orden en papel (fotos o PDF): espeja el backend. Crea el borrador sin doctor
    // vinculado (CREATE_FOR_DOCTOR) y solo la clínica ve esos borradores y sus originales (VIEW_ALL).
    const canImport = STUDY_ORDERS_FEATURES.importOrder && isClinic && hasAllPermissions([
        STUDY_ORDERS_PERMISSIONS.CREATE,
        STUDY_ORDERS_PERMISSIONS.CREATE_FOR_DOCTOR,
        STUDY_ORDERS_PERMISSIONS.VIEW_ALL,
    ]);
    const [isImportOpen, setIsImportOpen] = React.useState(false);
    // Asignar el responsable y filtrar por él: solo en la bandeja de la clínica, con la bandeja completa.
    const canSeeAll = isClinic && hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_ALL);
    const canAssign = STUDY_ORDERS_FEATURES.assign && canSeeAll && hasPermission(STUDY_ORDERS_PERMISSIONS.ASSIGN);
    const [assigned, setAssigned] = React.useState<StudyOrderAssignedFilter>(() => {
        const value = searchParams.get('assigned');
        return value === 'me' || value === 'none' ? value : 'all';
    });
    const [assigningOrder, setAssigningOrder] = React.useState<{ id: string; order_number: string; assigned_to?: string | null } | null>(null);

    // Vista: lista o Estados (tablero). Se recuerda por bandeja.
    const viewStorageKey = `study-orders-view:${scope}`;
    const [viewMode, setViewModeState] = React.useState<StudyOrdersViewMode>('list');
    React.useEffect(() => {
        try {
            const stored = localStorage.getItem(viewStorageKey);
            if (stored === 'list' || stored === 'board') setViewModeState(stored);
        } catch { /* sin storage: lista */ }
    }, [viewStorageKey]);
    const setViewMode = React.useCallback((mode: StudyOrdersViewMode) => {
        setViewModeState(mode);
        try { localStorage.setItem(viewStorageKey, mode); } catch { /* sin storage */ }
    }, [viewStorageKey]);
    const isBoard = viewMode === 'board';

    // "Ordenar por": uno solo para la lista y el tablero, y se recuerda.
    // Tablero: búsqueda propia y recarga después de cada acción.
    // Las columnas no tienen tope: cada una carga más al llegar a su final.
    const [boardSort, setBoardSortState] = React.useState<StudyOrderBoardSort>('priority');
    React.useEffect(() => {
        try {
            const stored = localStorage.getItem(BOARD_SORT_STORAGE) as StudyOrderBoardSort | null;
            if (stored && BOARD_SORTS.includes(stored)) setBoardSortState(stored);
        } catch { /* sin storage */ }
    }, []);
    const setBoardSort = React.useCallback((value: StudyOrderBoardSort) => {
        setBoardSortState(value);
        try { localStorage.setItem(BOARD_SORT_STORAGE, value); } catch { /* sin storage */ }
    }, []);
    // En Mis Órdenes no se ofrece ordenar por doctor; un valor recordado de la clínica cae a prioridad.
    const effectiveBoardSort: StudyOrderBoardSort = !isClinic && boardSort.startsWith('doctor_name') ? 'priority' : boardSort;
    const [boardSearchInput, setBoardSearchInput] = React.useState(initialSearch);
    const [boardSearch, setBoardSearch] = React.useState(initialSearch);
    React.useEffect(() => {
        const timer = setTimeout(() => setBoardSearch(boardSearchInput.trim()), 400);
        return () => clearTimeout(timer);
    }, [boardSearchInput]);
    const [boardReloadKey, setBoardReloadKey] = React.useState(0);
    const [isBoardLoading, setIsBoardLoading] = React.useState(false);

    // Origen: portal o WhatsApp. Se combina con el filtro de estado: las que el agente de WhatsApp
    // pasó a una persona son las de WhatsApp en borrador. El aviso de derivación abre la bandeja
    // así (`?source=whatsapp&bucket=drafts`); `?view=whatsapp` es el link de antes.
    const legacyHandoffLink = searchParams.get('view') === 'whatsapp';
    const [origin, setOrigin] = React.useState<'all' | StudyOrderOrigin>(() => {
        const source = searchParams.get('source');
        if (legacyHandoffLink) return 'whatsapp';
        return source === 'portal' || source === 'whatsapp' ? source : 'all';
    });

    // Con el canal de WhatsApp apagado, la bandeja solo trae las cargadas en Invoke.
    const sourceFilter = !STUDY_ORDERS_FEATURES.whatsapp ? 'portal' : isClinic && origin !== 'all' ? origin : undefined;

    const [orders, setOrders] = React.useState<StudyOrderListItem[]>([]);
    const [total, setTotal] = React.useState(0);
    const [isLoading, setIsLoading] = React.useState(true);
    const [isRefreshing, setIsRefreshing] = React.useState(false);
    const [selected, setSelected] = React.useState<StudyOrderListItem | null>(null);
    const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
    const [bucket, setBucket] = React.useState(() => {
        const value = legacyHandoffLink ? 'draft' : searchParams.get('bucket') || 'all';
        // Links guardados antes de los nueve estados.
        return value === 'drafts' ? 'draft' : value;
    });
    const [pagination, setPagination] = React.useState<PaginationState>({ pageIndex: 0, pageSize: 25 });
    const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
        () => (initialSearch ? [{ id: 'patient_name', value: initialSearch }] : []),
    );

    const [pendingSubmit, setPendingSubmitOrder] = React.useState<PendingOrder | null>(null);
    const [confirmWithoutDoctor, setConfirmWithoutDoctor] = React.useState(false);
    const setPendingSubmit = React.useCallback((order: PendingOrder | null) => {
        setConfirmWithoutDoctor(false);
        setPendingSubmitOrder(order);
    }, []);
    const [pendingDelete, setPendingDelete] = React.useState<PendingOrder | null>(null);
    const [pendingDeliver, setPendingDeliver] = React.useState<PendingOrder | null>(null);
    const [pendingCancel, setPendingCancel] = React.useState<PendingOrder | null>(null);
    const [cancelReason, setCancelReason] = React.useState('');
    const [isMutating, setIsMutating] = React.useState(false);
    // Citas de la orden que todavía no pasaron (Programada, Pendiente o Confirmada): al anular la
    // orden se pregunta si se cancelan también, para no dejar el horario ocupado. `null` = cargando.
    const [cancelAppointments, setCancelAppointments] = React.useState<StudyOrderAppointment[] | null>(null);
    const [cancelAlsoAppointments, setCancelAlsoAppointments] = React.useState(true);
    const pendingCancelId = pendingCancel?.id ?? null;
    React.useEffect(() => {
        setCancelAppointments(null);
        setCancelAlsoAppointments(true);
        if (!pendingCancelId) return;
        let stale = false;
        void getStudyOrder(pendingCancelId).then((order) => {
            if (stale) return;
            setCancelAppointments((order?.appointments ?? []).filter((a) => CANCELLABLE_WITH_ORDER.includes(a.status)));
        });
        return () => { stale = true; };
    }, [pendingCancelId]);

    // `null` = alta; un id = edición de ese borrador. `isFormOpen` va aparte
    // porque `null` es un valor válido de `editingId`.
    const [isFormOpen, setIsFormOpen] = React.useState(false);
    const [editingId, setEditingId] = React.useState<string | null>(null);
    const [editingNumber, setEditingNumber] = React.useState<string | null>(null);
    /** "Importar orden": lo leído de la foto, para abrir el alta con los datos cargados (sin guardar nada). */
    const [photoRead, setPhotoRead] = React.useState<StudyOrderPhotoRead | null>(null);
    const [detailRefreshKey, setDetailRefreshKey] = React.useState(0);
    const [reschedulingOrder, setReschedulingOrder] = React.useState<StudyOrder | null>(null);

    const searchTerm = React.useMemo(
        () => (columnFilters.find((f) => f.id === 'patient_name')?.value as string | undefined) ?? '',
        [columnFilters],
    );

    const loadOrders = React.useCallback(
        async (silent = false) => {
            if (silent) setIsRefreshing(true);
            else setIsLoading(true);

            const { items, total: count } = await getStudyOrders({
                scope,
                boardStatus: bucket === 'all' ? undefined : bucket,
                source: sourceFilter,
                search: searchTerm || undefined,
                assigned: canSeeAll && STUDY_ORDERS_FEATURES.assign ? assigned : undefined,
                slaHours: DEFAULT_SLA_HOURS,
                sort: effectiveBoardSort,
                page: pagination.pageIndex + 1,
                limit: pagination.pageSize,
            });

            setOrders(items);
            setTotal(count);
            setIsLoading(false);
            setIsRefreshing(false);
        },
        [scope, bucket, sourceFilter, canSeeAll, assigned, searchTerm, effectiveBoardSort, pagination.pageIndex, pagination.pageSize],
    );

    // Cualquier cambio de filtro vuelve a la primera página, o se pediría una
    // página que ya no existe.
    React.useEffect(() => {
        setPagination((prev) => (prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }));
    }, [bucket, origin, assigned, searchTerm, effectiveBoardSort]);

    // Debounce: la búsqueda por paciente escribe letra a letra. En la vista Estados la lista no
    // se pide: el tablero trae lo suyo.
    React.useEffect(() => {
        if (isBoard) return;
        const timer = setTimeout(() => { void loadOrders(); }, 400);
        return () => clearTimeout(timer);
    }, [loadOrders, isBoard]);

    const handleRowSelect = React.useCallback((rows: StudyOrderListItem[]) => {
        setSelected(rows[0] ?? null);
    }, []);

    /**
     * Manda a la agenda con el paciente, el doctor y los estudios pendientes ya
     * puestos. Reutiliza el deep link que la agenda ya entiende para las
     * notificaciones (`?act=schedule&…`): los servicios no caben en la URL, así
     * que viajan por sessionStorage, igual que hace notification-card.
     *
     * `studyOrderId` es lo único nuevo: la agenda lo guarda y, cuando el
     * guardado devuelve el id de la cita, la ata a la orden.
     */
    /**
     * Imprime la orden. El hook la vuelve a pedir al backend, así que el papel
     * refleja el estado de este momento y no el que tenía el panel al abrirse.
     */
    const handlePrint = React.useCallback(async (orderId: string) => {
        try {
            await printStudyOrder(orderId);
        } catch (error) {
            toast({
                variant: 'destructive',
                title: t('toast.genericError'),
                description: error instanceof Error && error.message !== 'no_data' ? error.message : undefined,
            });
        }
    }, [printStudyOrder, toast, t]);

    /**
     * Esta pantalla tal como está (estado, origen, responsable y búsqueda; la vista y el orden ya
     * se recuerdan solos) con la orden abierta, para volver desde la agenda después de agendar.
     */
    const buildReturnTo = React.useCallback((orderId: string) => {
        const params = new URLSearchParams();
        if (bucket !== 'all') params.set('bucket', bucket);
        if (origin !== 'all') params.set('source', origin);
        if (assigned !== 'all') params.set('assigned', assigned);
        const search = (isBoard ? boardSearchInput : searchTerm).trim();
        if (search) params.set('q', search);
        params.set('orderId', orderId);
        return `${pathname}?${params.toString()}`;
    }, [bucket, origin, assigned, isBoard, boardSearchInput, searchTerm, pathname]);

    const handleSchedule = React.useCallback(async (orderId: string) => {
        const order = await getStudyOrder(orderId);
        if (!order) return;

        // Una única cita por orden: si ya la tiene, se mueve o se cancela desde la agenda.
        const active = order.items.filter((i) => !i.is_cancelled);
        if (active.some((i) => i.is_scheduled)) {
            toast({
                variant: 'destructive',
                title: t('scheduling.alreadyHasAppointment', { order: order.order_number }),
                description: t('scheduling.alreadyHasAppointmentDescription'),
            });
            return;
        }
        const items = active.map((i) => ({
            service_id: i.service_id,
            service_name: i.service_name,
        }));

        // La operación queda en un store global: sobrevive al cierre del diálogo,
        // al cambio de sede y a moverse por el calendario, y es lo que el aviso
        // de la agenda muestra hasta que el operario la cancele.
        startScheduling({
            orderId: order.id,
            orderNumber: order.order_number,
            patientId: order.patient_id,
            patientName: order.patient_name,
            doctorId: order.doctor_id,
            doctorName: order.doctor_name,
            serviceIds: items.map((i) => i.service_id),
            sedeId: order.preferred_sede_id != null ? String(order.preferred_sede_id) : null,
            returnTo: buildReturnTo(order.id),
        });

        try {
            sessionStorage.setItem(`notif-services:${order.id}`, JSON.stringify(items));
        } catch {
            // Sin sessionStorage se agenda igual: el selector de orden del
            // diálogo vuelve a resolver los estudios.
        }

        const params = new URLSearchParams({
            act: 'schedule',
            patientId: order.patient_id ?? '',
            patientName: order.patient_name,
            sessionRef: order.id,
            studyOrderId: order.id,
        });
        if (order.doctor_id) params.set('doctorId', order.doctor_id);
        if (order.doctor_name) params.set('doctorName', order.doctor_name);

        router.push(`/${locale}/appointments?${params.toString()}`);
    }, [router, locale, startScheduling, buildReturnTo, toast, t]);

    /**
     * Deep link desde la tarjeta de notificación: `?orderId=…&act=schedule|cancel`.
     * Abre el detalle de esa orden y, si viene `act=cancel`, el diálogo de
     * anulación con su motivo — meter ese formulario en la tarjeta habría sido
     * peor que traer al operario a donde ya está.
     */
    const handledDeepLinkRef = React.useRef<string | null>(null);

    React.useEffect(() => {
        const orderId = searchParams.get('orderId');
        if (!orderId || handledDeepLinkRef.current === orderId) return;
        handledDeepLinkRef.current = orderId;
        const act = searchParams.get('act');

        // Se limpia la URL enseguida para que un segundo clic en la misma
        // notificación vuelva a disparar.
        window.history.replaceState({}, '', window.location.pathname);

        void getStudyOrder(orderId).then((order) => {
            if (!order) return;
            const row: PendingOrder = {
                id: order.id,
                order_number: order.order_number,
                patient_name: order.patient_name,
            };
            setSelected(row as unknown as StudyOrderListItem);
            if (act === 'cancel') setPendingCancel(row);
            if (act === 'schedule') void handleSchedule(order.id);
        });
    }, [searchParams, handleSchedule]);

    const handleCreate = React.useCallback(() => {
        setEditingId(null);
        setEditingNumber(null);
        setPhotoRead(null);
        setIsFormOpen(true);
    }, []);

    const handleEdit = React.useCallback((order: StudyOrderListItem) => {
        // Sólo los borradores son editables; sobre una enviada se abre el detalle.
        if (order.status !== 'draft') {
            setSelected(order);
            return;
        }
        setEditingId(order.id);
        setEditingNumber(order.order_number);
        setIsFormOpen(true);
    }, []);

    /** Detalle a pantalla entera (la lista queda oculta). Cerrarlo vuelve a las dos columnas. */
    const [isDetailExpanded, setIsDetailExpanded] = React.useState(false);

    const handleCloseDetail = React.useCallback(() => {
        setSelected(null);
        setRowSelection({});
        setIsDetailExpanded(false);
    }, []);

    /** Envuelve una mutación con toasts y recarga silenciosa. */
    const runMutation = React.useCallback(
        async (action: () => Promise<unknown>, successTitle: string, successDescription?: string) => {
            setIsMutating(true);
            try {
                await action();
                toast({ title: successTitle, description: successDescription });
                if (isBoard) setBoardReloadKey((k) => k + 1);
                else await loadOrders(true);
                // El panel de detalle no se entera solo: su orderId no cambió.
                setDetailRefreshKey((k) => k + 1);
            } catch (error) {
                toast({
                    variant: 'destructive',
                    title: t('toast.errorTitle'),
                    description: error instanceof Error ? error.message : t('toast.genericError'),
                });
            } finally {
                setIsMutating(false);
            }
        },
        [toast, loadOrders, isBoard, t],
    );

    /** Recarga lo que esté a la vista: la lista o el tablero. */
    const reloadView = React.useCallback(() => {
        if (isBoard) setBoardReloadKey((k) => k + 1);
        else void loadOrders(true);
    }, [isBoard, loadOrders]);

    /** Además, el detalle abierto (su orderId no cambió, no se entera solo). */
    const reloadAll = React.useCallback(() => {
        reloadView();
        setDetailRefreshKey((k) => k + 1);
    }, [reloadView]);

    /** Abrir una orden desde el tablero: el detalle a pantalla completa. */
    /**
     * Abrir una orden desde el tablero: el detalle entra desde la derecha y el tablero sigue a la
     * vista detrás (pantalla entera queda a mano en el panel).
     */
    const openFromBoard = React.useCallback((order: StudyOrderListItem) => {
        setSelected(order);
    }, []);

    /** Cambiar de vista cierra el detalle abierto: cada vista lo muestra a su manera. */
    const changeViewMode = React.useCallback((mode: StudyOrdersViewMode) => {
        if (mode !== viewMode) handleCloseDetail();
        setViewMode(mode);
    }, [viewMode, handleCloseDetail, setViewMode]);

    const handleMarkPending = React.useCallback((orderId: string) => {
        void runMutation(() => updateStudyOrderStatus(orderId, 'pending_scheduling'), t('toast.pendingSchedulingTitle'));
    }, [runMutation, t]);

    /** Soltar una tarjeta en otra columna: la acción real que lleva a ese estado. */
    const handleBoardMove = React.useCallback((order: StudyOrderListItem, move: BoardMove) => {
        switch (move) {
            case 'submit': setPendingSubmit(order); break;
            case 'markPending': handleMarkPending(order.id); break;
            case 'deliver': setPendingDeliver(order); break;
            case 'schedule': void handleSchedule(order.id); break;
            case 'cancel': setPendingCancel(order); break;
        }
    }, [handleMarkPending, handleSchedule, setPendingSubmit]);

    const boardCapabilities = React.useMemo<BoardCapabilities>(() => ({
        submit: canSubmit,
        markPending: canAcknowledge || canSchedule,
        schedule: canSchedule,
        deliver: canDeliver,
        cancel: canCancel,
        isClinic,
    }), [canSubmit, canAcknowledge, canSchedule, canDeliver, canCancel, isClinic]);

    const columns = StudyOrderColumnsWrapper({
        scope,
        onEdit: canUpdate ? handleEdit : undefined,
        onSubmit: canSubmit ? setPendingSubmit : undefined,
        onDelete: canDelete ? setPendingDelete : undefined,
        onAcknowledge: canAcknowledge
            ? (order) => void runMutation(() => acknowledgeStudyOrder(order.id), t('toast.acknowledgedTitle'))
            : undefined,
        onSchedule: canSchedule ? (order) => void handleSchedule(order.id) : undefined,
        onCancel: canCancel ? setPendingCancel : undefined,
        onDeliver: canDeliver ? setPendingDeliver : undefined,
        onAssign: canAssign ? setAssigningOrder : undefined,
    });

    const isMine = !isClinic;

    // El detalle de la orden elegida: en la lista va en el panel derecho de las dos columnas; en el
    // tablero, en un Sheet que entra desde la derecha (BoardDetailDrawer).
    const detailPanel = selected ? (
        <StudyOrderDetailPanel
            orderId={selected.id}
            scope={scope}
            refreshKey={detailRefreshKey}
            onClose={handleCloseDetail}
            // En el tablero el panel no tiene el "Atrás" de las dos columnas: la X siempre.
            closeOnDesktopOnly={!isBoard}
            isExpanded={isDetailExpanded}
            onToggleExpand={() => setIsDetailExpanded((v) => !v)}
            backLabel={isBoard ? t('board.backToBoard') : t('detail.backToList')}
            frameless={isBoard}
            onEdit={(order) => {
                setEditingId(order.id);
                setEditingNumber(order.order_number);
                setIsFormOpen(true);
            }}
            onSubmit={setPendingSubmit}
            onDelete={setPendingDelete}
            onCancel={setPendingCancel}
            onMarkPending={(order) => handleMarkPending(order.id)}
            onDeliver={setPendingDeliver}
            onAcknowledge={(order) =>
                void runMutation(() => acknowledgeStudyOrder(order.id), t('toast.acknowledgedTitle'))}
            onSchedule={(order) => void handleSchedule(order.id)}
            onReschedule={setReschedulingOrder}
            onPrint={(order) => void handlePrint(order.id)}
            onAssign={canAssign ? setAssigningOrder : undefined}
            onReviewChanged={reloadView}
        />
    ) : null;

    return (
        <div className="flex flex-1 flex-col overflow-hidden">
            <TwoPanelLayout
                isRightPanelOpen={!!selected && !isBoard}
                forceRightOnly={isDetailExpanded && !isBoard}
                onBack={handleCloseDetail}
                storageKey={`study-orders-${scope}`}
                // Con el detalle abierto la lista pasa a modo tarjetas y necesita
                // poco ancho; el detalle, que muestra la orden entera, necesita mucho.
                leftPanelDefaultSize={30}
                rightPanelDefaultSize={70}
                minLeftSize={18}
                leftPanel={
                    // relative: el detalle del tablero se posiciona sobre esta tarjeta.
                    <Card className="relative flex h-full flex-col border-0 shadow-none lg:border lg:shadow-sm">
                        {/* flex-wrap: con poco ancho el selector de vista baja a una segunda fila en
                            vez de apretar el título. */}
                        <CardHeader className="flex flex-row flex-wrap items-center gap-3 space-y-0">
                            <div className="flex min-w-[16rem] flex-1 items-center gap-3">
                                <div className="header-icon-circle shrink-0">
                                    <ClipboardList className="h-5 w-5" aria-hidden="true" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <CardTitle>{isMine ? t('titleMine') : t('titleClinic')}</CardTitle>
                                    <CardDescription>
                                        {isMine ? t('descriptionMine') : t('descriptionClinic')}
                                    </CardDescription>
                                </div>
                            </div>
                            <ViewModeSwitch value={viewMode} onChange={changeViewMode} />
                        </CardHeader>
                        <CardContent className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card p-4 sm:p-6">
                            {isBoard ? (
                                <div className="flex min-h-0 flex-1 flex-col gap-3">
                                    <BoardToolbar
                                        search={boardSearchInput}
                                        onSearchChange={setBoardSearchInput}
                                        sort={effectiveBoardSort}
                                        onSortChange={setBoardSort}
                                        showDoctorSort={isClinic}
                                        onRefresh={() => setBoardReloadKey((k) => k + 1)}
                                        isRefreshing={isBoardLoading}
                                        onCreate={canCreate ? handleCreate : undefined}
                                        createActions={canImport ? <ImportOrderButton onClick={() => setIsImportOpen(true)} /> : undefined}
                                        extra={isClinic ? (
                                            <>
                                                {STUDY_ORDERS_FEATURES.whatsapp && <OriginFilter value={origin} onChange={setOrigin} />}
                                                {STUDY_ORDERS_FEATURES.assign && canSeeAll && <AssignedFilter value={assigned} onChange={setAssigned} />}
                                            </>
                                        ) : undefined}
                                    />
                                    <StudyOrderBoard
                                        scope={scope}
                                        source={sourceFilter}
                                        search={boardSearch}
                                        assigned={canSeeAll && STUDY_ORDERS_FEATURES.assign ? assigned : 'all'}
                                        sort={effectiveBoardSort}
                                        reloadKey={boardReloadKey}
                                        capabilities={boardCapabilities}
                                        selectedId={selected?.id}
                                        onOpen={openFromBoard}
                                        onMove={handleBoardMove}
                                        onAssign={canAssign ? setAssigningOrder : undefined}
                                        onLoadingChange={setIsBoardLoading}
                                    />
                                </div>
                            ) : (
                            <StudyOrdersTableWithCards
                                scope={scope}
                                orders={orders}
                                total={total}
                                columns={columns}
                                selected={selected}
                                rowSelection={rowSelection}
                                setRowSelection={setRowSelection}
                                onRowSelect={handleRowSelect}
                                pagination={pagination}
                                setPagination={setPagination}
                                columnFilters={columnFilters}
                                setColumnFilters={setColumnFilters}
                                bucket={bucket}
                                onBucketChange={setBucket}
                                originFilter={
                                    <>
                                        {isClinic && STUDY_ORDERS_FEATURES.whatsapp && <OriginFilter value={origin} onChange={setOrigin} />}
                                        {isClinic && STUDY_ORDERS_FEATURES.assign && canSeeAll && <AssignedFilter value={assigned} onChange={setAssigned} />}
                                        <BoardSortSelect value={effectiveBoardSort} onChange={setBoardSort} showDoctor={isClinic} />
                                    </>
                                }
                                createActions={canImport ? <ImportOrderButton onClick={() => setIsImportOpen(true)} /> : undefined}
                                onCreate={canCreate ? handleCreate : undefined}
                                onEditOrder={canUpdate ? handleEdit : undefined}
                                onAssignOrder={canAssign ? setAssigningOrder : undefined}
                                onRefresh={() => void loadOrders(true)}
                                isRefreshing={isRefreshing}
                                isLoading={isLoading}
                            />
                            )}
                        </CardContent>
                        {isBoard && (
                            <BoardDetailDrawer
                                open={!!selected}
                                onClose={handleCloseDetail}
                                expanded={isDetailExpanded}
                                label={t('board.detailLabel')}
                            >
                                {detailPanel}
                            </BoardDetailDrawer>
                        )}
                    </Card>
                }
                rightPanel={!isBoard && detailPanel}
            />

            {canAssign && (
                <StudyOrderAssignDialog
                    order={assigningOrder}
                    onOpenChange={(open) => { if (!open) setAssigningOrder(null); }}
                    onAssigned={reloadAll}
                />
            )}

            <StudyOrderRescheduleDialog
                open={!!reschedulingOrder}
                onOpenChange={(o) => { if (!o) setReschedulingOrder(null); }}
                order={reschedulingOrder}
                onDone={reloadAll}
            />

            <StudyOrderWizard
                open={isFormOpen}
                onOpenChange={setIsFormOpen}
                orderId={editingId}
                orderNumber={editingNumber}
                photoRead={editingId ? null : photoRead}
                onSaved={(created) => {
                    reloadAll();
                    // La orden recién creada queda abierta: lo siguiente es revisarla y confirmarla.
                    if (created) {
                        setSelected({ id: created.id, patient_name: created.patientName } as unknown as StudyOrderListItem);
                        setRowSelection({});
                    }
                }}
            />

            {canImport && (
                <StudyOrderImportDialog
                    open={isImportOpen}
                    onOpenChange={setIsImportOpen}
                    onReview={(read) => {
                        // Alta con lo leído: no hay nada guardado hasta que la persona lo guarde.
                        setEditingId(null);
                        setEditingNumber(null);
                        setPhotoRead(read);
                        setIsFormOpen(true);
                    }}
                />
            )}

            <AlertDialog open={!!pendingSubmit} onOpenChange={(open) => !open && setPendingSubmit(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('submitDialog.title')}</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogDescription>{t('submitDialog.description')}</AlertDialogDescription>
                    {lacksDoctor(pendingSubmit) && (
                        <div className="mx-6 mb-6 flex items-start gap-2 rounded-lg border p-3">
                            <Checkbox
                                id="confirm-without-doctor"
                                className="mt-0.5"
                                checked={confirmWithoutDoctor}
                                onCheckedChange={(checked) => setConfirmWithoutDoctor(checked === true)}
                            />
                            <Label htmlFor="confirm-without-doctor" className="cursor-pointer text-sm font-normal leading-snug">
                                {t('submitDialog.withoutDoctor')}
                            </Label>
                        </div>
                    )}
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('submitDialog.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={isMutating || (lacksDoctor(pendingSubmit) && !confirmWithoutDoctor)}
                            onClick={() => {
                                const order = pendingSubmit;
                                setPendingSubmit(null);
                                if (order) {
                                    void runMutation(
                                        () => submitStudyOrder(order.id, { withoutDoctor: confirmWithoutDoctor }),
                                        t('toast.submittedTitle'),
                                        t('toast.submittedDescription', { number: order.order_number }),
                                    );
                                }
                            }}
                        >
                            {t('submitDialog.confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={!!pendingDeliver} onOpenChange={(open) => !open && setPendingDeliver(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('deliverDialog.title')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('deliverDialog.description', { number: pendingDeliver?.order_number ?? '' })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('deliverDialog.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            disabled={isMutating}
                            onClick={() => {
                                const order = pendingDeliver;
                                setPendingDeliver(null);
                                if (order) {
                                    void runMutation(() => updateStudyOrderStatus(order.id, 'delivered'), t('toast.deliveredTitle'));
                                }
                            }}
                        >
                            {t('deliverDialog.confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('deleteDialog.title')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {t('deleteDialog.description', { patient: pendingDelete?.patient_name ?? '' })}
                            {pendingDelete?.source === 'whatsapp' && <> {t('deleteDialog.whatsappHandoff')}</>}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('deleteDialog.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive hover:bg-destructive/90"
                            disabled={isMutating}
                            onClick={() => {
                                const order = pendingDelete;
                                setPendingDelete(null);
                                if (order) {
                                    if (selected?.id === order.id) handleCloseDetail();
                                    void runMutation(() => deleteStudyOrder(order.id), t('toast.deletedTitle'));
                                }
                            }}
                        >
                            {t('deleteDialog.confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <AlertDialog
                open={!!pendingCancel}
                onOpenChange={(open) => { if (!open) { setPendingCancel(null); setCancelReason(''); } }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('cancelDialog.title')}</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogDescription>
                        {t('cancelDialog.description', { number: pendingCancel?.order_number ?? '' })}
                    </AlertDialogDescription>
                    <div className="space-y-4 px-6 pb-6">
                        <Textarea
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder={t('cancelDialog.reasonLabel')}
                            rows={3}
                        />
                        {cancelAppointments === null ? (
                            <p className="text-sm text-muted-foreground">{t('cancelDialog.loadingAppointments')}</p>
                        ) : cancelAppointments.length > 0 && (
                            <div className="space-y-2 rounded-lg border p-3">
                                <div className="flex items-start gap-2">
                                    <Checkbox
                                        id="cancel-order-appointments"
                                        checked={cancelAlsoAppointments}
                                        onCheckedChange={(checked) => setCancelAlsoAppointments(checked === true)}
                                        className="mt-0.5"
                                    />
                                    <Label htmlFor="cancel-order-appointments" className="text-sm font-normal leading-snug">
                                        {t('cancelDialog.alsoAppointments', { count: cancelAppointments.length })}
                                    </Label>
                                </div>
                                <ul className="space-y-0.5 pl-6 text-sm text-muted-foreground">
                                    {cancelAppointments.map((a) => (
                                        <li key={a.id}>
                                            {formatDateTime(a.start_datetime)}
                                            {a.sede_name ? ` · ${a.sede_name}` : ''}
                                            {' · '}{tAppointmentStatus(a.status)}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('cancelDialog.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive hover:bg-destructive/90"
                            disabled={isMutating || !cancelReason.trim() || cancelAppointments === null}
                            onClick={() => {
                                const order = pendingCancel;
                                const reason = cancelReason.trim();
                                const appointments = cancelAlsoAppointments ? cancelAppointments ?? [] : [];
                                setPendingCancel(null);
                                setCancelReason('');
                                if (order && reason) {
                                    void runMutation(async () => {
                                        // Primero la orden: si falla, las citas quedan como estaban.
                                        await cancelStudyOrder(order.id, reason);
                                        // Después cada cita por el mismo camino que la agenda (Google Calendar,
                                        // historial). La orden ya está anulada: lo que falle se avisa aparte.
                                        let failed = 0;
                                        for (const a of appointments) {
                                            try {
                                                await updateAppointmentStatusRequest({
                                                    appointment: {
                                                        id: a.id,
                                                        googleEventId: a.google_event_id ?? undefined,
                                                        calendar_source_id: a.calendar_source_id ?? undefined,
                                                    },
                                                    newStatus: 'cancelled',
                                                    cancellation_reason: 'by_clinic',
                                                    note: t('cancelDialog.appointmentNote', { number: order.order_number ?? '' }),
                                                });
                                            } catch {
                                                failed += 1;
                                            }
                                        }
                                        if (failed > 0) {
                                            toast({
                                                variant: 'destructive',
                                                title: t('toast.errorTitle'),
                                                description: t('cancelDialog.appointmentsFailed', { count: failed }),
                                            });
                                        }
                                    }, t('toast.cancelledTitle'));
                                }
                            }}
                        >
                            {t('cancelDialog.confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

export default StudyOrdersScreen;
