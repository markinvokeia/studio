'use client';

import * as React from 'react';
import type { ColumnFiltersState, PaginationState, RowSelectionState } from '@tanstack/react-table';
import { ArrowUpDown, ClipboardList, Globe, Inbox, Loader2, MessageCircle, Pencil, UserCheck, UserPlus, UserRound, UserX, Users, X } from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DataCard } from '@/components/ui/data-card';
import { DataTable } from '@/components/ui/data-table';
import { ConfirmActionDialog } from '@/components/ui/confirm-action-dialog';
import { useDataTableToolbarCompact } from '@/components/ui/data-table-toolbar-context';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { TwoPanelLayout, useNarrowMode } from '@/components/layout/two-panel-layout';

import { StudyOrderColumnsWrapper } from '@/app/[locale]/study-orders/columns';
import { BoardDetailDrawer } from '@/components/board/board-detail-drawer';
import { BoardToolbar } from '@/components/board/board-toolbar';
import { useViewMode, ViewModeSwitch, type ViewMode } from '@/components/board/view-mode-switch';
import { VoiceCommandHost } from '@/components/voice/voice-command-host';
import { StudyOrderAssignDialog, isStudyOrderAssignable } from './study-order-assign-dialog';
import { StudyOrderMoreFilters } from './study-order-more-filters';
import { StudyOrderChannelFilterSelect, type ChannelFilterValue } from './study-order-channel';
import { StudyOrderBoard, type BoardCapabilities, type BoardMove } from './study-order-board';
import { StudyOrderDetailPanel } from './study-order-detail-panel';
import { StudyOrderImportDialog, type StudyOrderPhotos } from './study-order-import-dialog';
import { StudyOrderRescheduleDialog } from './study-order-reschedule-dialog';
import { ReviewPendingBadge } from './review-pending-badge';
import { StudyOrderWizard } from './study-order-wizard';
import { StudyOrderAppointmentDate } from './study-order-appointment-date';
import { referralLabel } from './study-order-referral-line';
import { StudyOrderStatusBadge } from './study-order-status-badge';
import { WhatsappSourceBadge } from './whatsapp-source-badge';

import { BUSINESS_CONFIG_PERMISSIONS, STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';
import { STUDY_ORDERS_FEATURES, STUDY_ORDER_CHANNEL_FILTERS, STUDY_ORDER_STATUSES } from '@/constants/study-order-status';
import { useAuth } from '@/context/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useAsyncAction } from '@/hooks/use-async-action';
import { useToast } from '@/hooks/use-toast';
import { useViewportNarrow } from '@/hooks/use-viewport-narrow';
import { getErrorMessage } from '@/lib/error-utils';
import { studyOrderMissing, type StudyOrderMissing } from '@/lib/study-order-missing';
import { cn, formatDateTime, formatDisplayDate } from '@/lib/utils';
import { STUDY_ORDER_DETAIL_VOICE_DOMAIN } from '@/lib/voice/commands/detail-status';
import { useStudyOrderScheduling } from '@/stores/study-order-scheduling-store';
import type { AppointmentStatus, StudyOrder, StudyOrderAppointment, StudyOrderAssignedFilter, StudyOrderBoardSort, StudyOrderListItem } from '@/lib/types';
import { usePrintDocument } from '@/hooks/usePrintDocument';
import {
    acknowledgeStudyOrder,
    cancelStudyOrder,
    deleteStudyOrder,
    fetchStudyOrder,
    fetchStudyOrders,
    getStudyOrder,
    submitStudyOrder,
    updateStudyOrderStatus,
    type StudyOrderOrigin,
    type StudyOrderScope,
} from '@/services/study-orders';
import { isAbortError, isTimeoutError } from '@/services/api';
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

/** Con qué abre la lista: "En curso", todo menos lo entregado y lo cancelado. */
const DEFAULT_BUCKET = 'active';

/** Fecha de la URL: solo yyyy-MM-dd. */
const dateParam = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '');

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
    onCreate?: () => void;
    onEditOrder?: (order: StudyOrderListItem) => void;
    /** Asignar quién la revisa (con permiso). */
    onAssignOrder?: (order: StudyOrderListItem) => void;
    /** Abrir la cita de la orden en la agenda (con permiso). */
    onViewAppointment?: (order: StudyOrderListItem) => void;
    onRefresh: () => void;
    isRefreshing: boolean;
    isLoading: boolean;
    /** La última carga falló: no es lo mismo que no tener órdenes. */
    loadError: string | null;
    /** Con filtros puestos, la lista vacía ofrece quitarlos. */
    onClearFilters?: () => void;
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
    bucket, onBucketChange, originFilter, onCreate, onEditOrder, onAssignOrder, onViewAppointment, onRefresh, isRefreshing, isLoading, loadError, onClearFilters,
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
            ...(['active', 'to_schedule'] as const).map((value) => ({ value: value as string, label: t(`buckets.${value}`) })),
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
            columnTranslations={columnTranslations}
            onCreate={onCreate}
            createButtonLabel={t('newOrder')}
            onRefresh={onRefresh}
            isRefreshing={isRefreshing}
            isLoading={isLoading}
            loadError={loadError}
            emptyState={
                <div className="flex flex-col items-center gap-3 py-6 text-center text-sm text-muted-foreground">
                    <p>{onClearFilters ? t('noResults') : bucket === DEFAULT_BUCKET ? t('emptyActive') : t('emptyList')}</p>
                    <div className="flex flex-wrap justify-center gap-2">
                        {/* Puede estar entregada, cancelada o en otro estado: mismos filtros, en todas. */}
                        {bucket !== 'all' && (
                            <Button variant="outline" size="sm" onClick={() => onBucketChange('all')}>{t('searchAll')}</Button>
                        )}
                        {onClearFilters && (
                            <Button variant="ghost" size="sm" onClick={onClearFilters}>{t('moreFilters.clearAll')}</Button>
                        )}
                    </div>
                </div>
            }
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
                        order.appointment_start || (order.status === 'draft' && onEditOrder) || (STUDY_ORDERS_FEATURES.assign && scope === 'clinic' && (order.assigned_to_name || onAssignOrder)) ? (
                            <>
                                <StudyOrderAppointmentDate order={order} onOpen={onViewAppointment && (() => onViewAppointment(order))} className="px-2 py-1 text-xs" />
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
    const { sedes } = useAuth();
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
    const canViewCalendar = hasPermission(BUSINESS_CONFIG_PERMISSIONS.APPOINTMENT_VIEW);
    const canDeliver = isClinic && hasPermission(STUDY_ORDERS_PERMISSIONS.DELIVER);
    // Anular: espeja la regla del backend. La clínica necesita el permiso; en
    // Mis Órdenes las órdenes son propias y el derivador puede anular las que
    // todavía no fueron tomadas — ese corte lo aplican la fila y el panel.
    const canCancel = !isClinic || hasPermission(STUDY_ORDERS_PERMISSIONS.CANCEL);
    // Empezar por las fotos de la orden en papel: espeja los permisos con los que el backend las lee.
    // Sin ellos (o en Mis Órdenes) "Nueva orden" abre el formulario directamente.
    const canStartFromPhotos = STUDY_ORDERS_FEATURES.importOrder && isClinic && hasAllPermissions([
        STUDY_ORDERS_PERMISSIONS.CREATE,
        STUDY_ORDERS_PERMISSIONS.CREATE_FOR_DOCTOR,
        STUDY_ORDERS_PERMISSIONS.VIEW_ALL,
    ]);
    const [isNewOrderOpen, setIsNewOrderOpen] = React.useState(false);
    // Asignar el responsable y filtrar por él: solo en la bandeja de la clínica, con la bandeja completa.
    const canSeeAll = isClinic && hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_ALL);
    const canAssign = STUDY_ORDERS_FEATURES.assign && canSeeAll && hasPermission(STUDY_ORDERS_PERMISSIONS.ASSIGN);
    const [assigned, setAssigned] = React.useState<StudyOrderAssignedFilter>(() => {
        const value = searchParams.get('assigned');
        return value === 'me' || value === 'none' ? value : 'all';
    });
    const [assigningOrder, setAssigningOrder] = React.useState<{ id: string; order_number: string; assigned_to?: string | null } | null>(null);

    // Vista: lista o Estados (tablero). Se recuerda por bandeja.
    const [viewMode, setViewMode] = useViewMode(`study-orders-view:${scope}`);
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

    // Canal por el que llegó el pedido. En Mis Órdenes no se ofrece: el odontólogo no lo elige.
    const [channel, setChannel] = React.useState<ChannelFilterValue>(() => {
        const value = searchParams.get('channel');
        return STUDY_ORDER_CHANNEL_FILTERS.find((option) => option === value) ?? 'all';
    });
    const channelFilter = isClinic && channel !== 'all' ? channel : undefined;

    // Sede preferida y fecha de confirmación (yyyy-MM-dd). Con fecha, los borradores no salen:
    // todavía no se confirmaron.
    const [sedeId, setSedeId] = React.useState(() => {
        const value = searchParams.get('sede') ?? '';
        return /^\d+$/.test(value) ? value : '';
    });
    const [dateFrom, setDateFrom] = React.useState(() => dateParam(searchParams.get('from')));
    const [dateTo, setDateTo] = React.useState(() => dateParam(searchParams.get('to')));
    const clearMoreFilters = React.useCallback(() => {
        setSedeId('');
        setDateFrom('');
        setDateTo('');
    }, []);

    const [orders, setOrders] = React.useState<StudyOrderListItem[]>([]);
    const [total, setTotal] = React.useState(0);
    const [isLoading, setIsLoading] = React.useState(true);
    const [isRefreshing, setIsRefreshing] = React.useState(false);
    const [loadError, setLoadError] = React.useState<string | null>(null);
    const [selected, setSelected] = React.useState<StudyOrderListItem | null>(null);
    const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
    const [bucket, setBucket] = React.useState(() => {
        const value = legacyHandoffLink ? 'draft' : searchParams.get('bucket') || DEFAULT_BUCKET;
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
    // Qué le falta a la orden para confirmarse. `null` = revisando. Si no se pudo leer queda vacío:
    // se deja confirmar y el backend valida.
    const [submitMissing, setSubmitMissing] = React.useState<StudyOrderMissing[] | null>(null);
    const pendingSubmitId = pendingSubmit?.id ?? null;
    React.useEffect(() => {
        setSubmitMissing(null);
        if (!pendingSubmitId) return;
        let stale = false;
        void getStudyOrder(pendingSubmitId).then((order) => {
            if (!stale) setSubmitMissing(order ? studyOrderMissing(order) : []);
        });
        return () => { stale = true; };
    }, [pendingSubmitId]);
    const [pendingDelete, setPendingDelete] = React.useState<PendingOrder | null>(null);
    const [pendingDeliver, setPendingDeliver] = React.useState<PendingOrder | null>(null);
    const [pendingCancel, setPendingCancel] = React.useState<PendingOrder | null>(null);
    const [cancelReason, setCancelReason] = React.useState('');
    // Citas de la orden que todavía no pasaron (Programada, Pendiente o Confirmada): al anular la
    // orden se pregunta si se cancelan también, para no dejar el horario ocupado. `null` = cargando.
    const [cancelAppointments, setCancelAppointments] = React.useState<StudyOrderAppointment[] | null>(null);
    const [cancelAlsoAppointments, setCancelAlsoAppointments] = React.useState(true);
    // No se pudieron leer: se avisa, o la cita quedaría ocupando el horario sin que nadie lo note.
    const [cancelAppointmentsError, setCancelAppointmentsError] = React.useState(false);
    const pendingCancelId = pendingCancel?.id ?? null;
    React.useEffect(() => {
        setCancelAppointments(null);
        setCancelAlsoAppointments(true);
        setCancelAppointmentsError(false);
        setCancelReason('');
        if (!pendingCancelId) return;
        let stale = false;
        void getStudyOrder(pendingCancelId).then((order) => {
            if (stale) return;
            setCancelAppointmentsError(!order);
            setCancelAppointments((order?.appointments ?? []).filter((a) => CANCELLABLE_WITH_ORDER.includes(a.status)));
        });
        return () => { stale = true; };
    }, [pendingCancelId]);

    // `null` = alta; un id = edición de ese borrador. `isFormOpen` va aparte
    // porque `null` es un valor válido de `editingId`.
    const [isFormOpen, setIsFormOpen] = React.useState(false);
    const [editingId, setEditingId] = React.useState<string | null>(null);
    const [editingNumber, setEditingNumber] = React.useState<string | null>(null);
    /** Abierto con "Completar": el formulario va a lo primero que falta para confirmar. */
    const [showMissing, setShowMissing] = React.useState(false);
    /** Las fotos con las que se abre el alta: el formulario las lee en segundo plano. */
    const [initialPhotos, setInitialPhotos] = React.useState<StudyOrderPhotos | null>(null);
    const [detailRefreshKey, setDetailRefreshKey] = React.useState(0);
    const [reschedulingOrder, setReschedulingOrder] = React.useState<StudyOrder | null>(null);

    const searchTerm = React.useMemo(
        () => (columnFilters.find((f) => f.id === 'patient_name')?.value as string | undefined) ?? '',
        [columnFilters],
    );

    // Solo cuenta el último pedido: una respuesta vieja no pisa la de los filtros actuales.
    const loadAbortRef = React.useRef<AbortController | null>(null);
    React.useEffect(() => () => loadAbortRef.current?.abort(), []);

    const loadOrders = React.useCallback(
        async (silent = false) => {
            loadAbortRef.current?.abort();
            const controller = new AbortController();
            loadAbortRef.current = controller;
            if (silent) setIsRefreshing(true);
            else setIsLoading(true);

            try {
                const { items, total: count } = await fetchStudyOrders({
                    scope,
                    boardStatus: bucket === 'all' ? undefined : bucket,
                    source: sourceFilter,
                    channel: channelFilter,
                    search: searchTerm || undefined,
                    sedeId: sedeId || undefined,
                    dateFrom: dateFrom || undefined,
                    dateTo: dateTo || undefined,
                    assigned: canSeeAll && STUDY_ORDERS_FEATURES.assign ? assigned : undefined,
                    slaHours: DEFAULT_SLA_HOURS,
                    sort: effectiveBoardSort,
                    page: pagination.pageIndex + 1,
                    limit: pagination.pageSize,
                }, controller.signal);
                if (controller.signal.aborted) return;
                setOrders(items);
                setTotal(count);
                setLoadError(null);
            } catch (error) {
                if (controller.signal.aborted || isAbortError(error)) return;
                // Al actualizar quedan las filas que había, con el aviso; con otros filtros no
                // corresponden a lo que se pidió.
                if (!silent) {
                    setOrders([]);
                    setTotal(0);
                }
                setLoadError(getErrorMessage(error));
            }
            setIsLoading(false);
            setIsRefreshing(false);
        },
        [scope, bucket, sourceFilter, channelFilter, sedeId, dateFrom, dateTo, canSeeAll, assigned, searchTerm, effectiveBoardSort, pagination.pageIndex, pagination.pageSize],
    );

    // Cualquier cambio de filtro vuelve a la primera página, o se pediría una
    // página que ya no existe.
    React.useEffect(() => {
        setPagination((prev) => (prev.pageIndex === 0 ? prev : { ...prev, pageIndex: 0 }));
    }, [bucket, origin, channel, sedeId, dateFrom, dateTo, assigned, searchTerm, effectiveBoardSort]);

    const hasFilters = (bucket !== DEFAULT_BUCKET && bucket !== 'all') || origin !== 'all' || channel !== 'all' || assigned !== 'all'
        || !!searchTerm || !!sedeId || !!dateFrom || !!dateTo;
    const clearAllFilters = React.useCallback(() => {
        setBucket(DEFAULT_BUCKET);
        setOrigin('all');
        setChannel('all');
        setAssigned('all');
        setColumnFilters([]);
        clearMoreFilters();
    }, [clearMoreFilters]);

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
        if (bucket !== DEFAULT_BUCKET) params.set('bucket', bucket);
        if (origin !== 'all') params.set('source', origin);
        if (channel !== 'all') params.set('channel', channel);
        if (assigned !== 'all') params.set('assigned', assigned);
        if (sedeId) params.set('sede', sedeId);
        if (dateFrom) params.set('from', dateFrom);
        if (dateTo) params.set('to', dateTo);
        const search = (isBoard ? boardSearchInput : searchTerm).trim();
        if (search) params.set('q', search);
        params.set('orderId', orderId);
        return `${pathname}?${params.toString()}`;
    }, [bucket, origin, channel, assigned, sedeId, dateFrom, dateTo, isBoard, boardSearchInput, searchTerm, pathname]);

    /**
     * Va a la agenda, a la cita de la orden. Sin `appointmentId` (la lista no lo trae) la agenda
     * busca la cita vigente de la orden.
     */
    const viewAppointment = React.useCallback((orderId: string, appointmentId?: string) => {
        const params = new URLSearchParams({ act: 'view', studyOrderId: orderId, returnTo: buildReturnTo(orderId) });
        if (appointmentId) params.set('appointmentId', appointmentId);
        router.push(`/${locale}/appointments?${params.toString()}`);
    }, [router, locale, buildReturnTo]);
    const viewOrderAppointment = canViewCalendar ? (order: StudyOrderListItem) => viewAppointment(order.id) : undefined;

    const handleSchedule = React.useCallback(async (orderId: string) => {
        let order: StudyOrder;
        try {
            order = await fetchStudyOrder(orderId);
        } catch (error) {
            toast({ variant: 'destructive', title: t('detail.loadError'), description: getErrorMessage(error) });
            return;
        }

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

    /** Abre el formulario de alta, con las fotos de la orden o vacío. */
    const openNewForm = React.useCallback((photos: StudyOrderPhotos | null) => {
        setEditingId(null);
        setEditingNumber(null);
        setInitialPhotos(photos);
        setShowMissing(false);
        setIsFormOpen(true);
    }, []);

    const handleCreate = React.useCallback(() => {
        if (canStartFromPhotos) setIsNewOrderOpen(true);
        else openNewForm(null);
    }, [canStartFromPhotos, openNewForm]);

    const handleEdit = React.useCallback((order: StudyOrderListItem) => {
        // Sólo los borradores son editables; sobre una enviada se abre el detalle.
        if (order.status !== 'draft') {
            setSelected(order);
            return;
        }
        setEditingId(order.id);
        setEditingNumber(order.order_number);
        setShowMissing(false);
        setIsFormOpen(true);
    }, []);

    /** "Completar" en el diálogo de confirmar: el borrador, en lo primero que falta. */
    const handleComplete = React.useCallback((order: PendingOrder) => {
        setPendingSubmit(null);
        setEditingId(order.id);
        setEditingNumber(order.order_number);
        setShowMissing(true);
        setIsFormOpen(true);
    }, [setPendingSubmit]);

    /** Detalle a pantalla entera (la lista queda oculta). Cerrarlo vuelve a las dos columnas. */
    const [isDetailExpanded, setIsDetailExpanded] = React.useState(false);

    const handleCloseDetail = React.useCallback(() => {
        setSelected(null);
        setRowSelection({});
        setIsDetailExpanded(false);
    }, []);

    /** Recarga lo que esté a la vista (lista o tablero) y el detalle abierto, que no se entera solo. */
    const refreshAfterMutation = React.useCallback(async () => {
        if (isBoard) setBoardReloadKey((k) => k + 1);
        else await loadOrders(true);
        setDetailRefreshKey((k) => k + 1);
    }, [isBoard, loadOrders]);

    /**
     * Envuelve una mutación con toasts y recarga silenciosa, de a una por vez. `onDone` cierra el
     * diálogo que la pidió: si falla, queda abierto con lo que la persona escribió.
     */
    const { run: runMutation, isPending: isMutating } = useAsyncAction(
        async (action: () => Promise<unknown>, successTitle: string, { description, onDone }: { description?: string; onDone?: () => void } = {}) => {
            await action();
            toast({ title: successTitle, description });
            onDone?.();
            await refreshAfterMutation();
            // `run` devuelve undefined si falló: la voz sabe si se aplicó.
            return true;
        },
        {
            errorTitle: t('toast.errorTitle'),
            describeError: (error) => getErrorMessage(error) || t('toast.genericError'),
            // Pudo haberse aplicado igual: mostrar cómo quedó antes de que se reintente.
            onError: (error) => { if (isTimeoutError(error)) void refreshAfterMutation(); },
        },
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
    const changeViewMode = React.useCallback((mode: ViewMode) => {
        if (mode !== viewMode) handleCloseDetail();
        setViewMode(mode);
    }, [viewMode, handleCloseDetail, setViewMode]);

    const handleMarkPending = React.useCallback((orderId: string) =>
        runMutation(() => updateStudyOrderStatus(orderId, 'pending_scheduling'), t('toast.pendingSchedulingTitle')),
    [runMutation, t]);

    /** Soltar una tarjeta en otra columna: la acción real que lleva a ese estado. */
    const handleBoardMove = React.useCallback((order: StudyOrderListItem, move: BoardMove) => {
        switch (move) {
            case 'submit': setPendingSubmit(order); break;
            case 'markPending': void handleMarkPending(order.id); break;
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
        onViewAppointment: viewOrderAppointment,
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
                setShowMissing(false);
                setIsFormOpen(true);
            }}
            onSubmit={setPendingSubmit}
            onDelete={setPendingDelete}
            onCancel={setPendingCancel}
            onMarkPending={(order) => handleMarkPending(order.id)}
            onDeliver={setPendingDeliver}
            onAcknowledge={(order) => runMutation(() => acknowledgeStudyOrder(order.id), t('toast.acknowledgedTitle'))}
            onSchedule={(order) => void handleSchedule(order.id)}
            onViewAppointment={canViewCalendar ? (order, appointmentId) => viewAppointment(order.id, appointmentId) : undefined}
            onReschedule={setReschedulingOrder}
            onPrint={(order) => void handlePrint(order.id)}
            onAssign={canAssign ? setAssigningOrder : undefined}
            onReviewChanged={reloadView}
            voiceCommands
        />
    ) : null;

    /** Filtros y orden: los mismos en la lista y en el tablero. */
    const toolbarFilters = (
        <>
            {isClinic && <StudyOrderChannelFilterSelect value={channel} onChange={setChannel} />}
            {isClinic && STUDY_ORDERS_FEATURES.whatsapp && <OriginFilter value={origin} onChange={setOrigin} />}
            {isClinic && STUDY_ORDERS_FEATURES.assign && canSeeAll && <AssignedFilter value={assigned} onChange={setAssigned} />}
            <StudyOrderMoreFilters
                sedes={sedes}
                sedeId={sedeId}
                onSedeChange={setSedeId}
                dateFrom={dateFrom}
                onDateFromChange={setDateFrom}
                dateTo={dateTo}
                onDateToChange={setDateTo}
                onClear={clearMoreFilters}
            />
            <BoardSortSelect value={effectiveBoardSort} onChange={setBoardSort} showDoctor={isClinic} />
        </>
    );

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
                                        searchPlaceholder={t('searchPlaceholder')}
                                        searchHelp={t('searchHelp')}
                                        onRefresh={() => setBoardReloadKey((k) => k + 1)}
                                        isRefreshing={isBoardLoading}
                                        onCreate={canCreate ? handleCreate : undefined}
                                        createLabel={t('newOrder')}
                                    >
                                        {toolbarFilters}
                                    </BoardToolbar>
                                    <StudyOrderBoard
                                        scope={scope}
                                        source={sourceFilter}
                                        channel={channelFilter}
                                        search={boardSearch}
                                        sedeId={sedeId || undefined}
                                        dateFrom={dateFrom || undefined}
                                        dateTo={dateTo || undefined}
                                        assigned={canSeeAll && STUDY_ORDERS_FEATURES.assign ? assigned : 'all'}
                                        sort={effectiveBoardSort}
                                        reloadKey={boardReloadKey}
                                        capabilities={boardCapabilities}
                                        selectedId={selected?.id}
                                        onOpen={openFromBoard}
                                        onViewAppointment={viewOrderAppointment}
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
                                onViewAppointment={viewOrderAppointment}
                                pagination={pagination}
                                setPagination={setPagination}
                                columnFilters={columnFilters}
                                setColumnFilters={setColumnFilters}
                                bucket={bucket}
                                onBucketChange={setBucket}
                                originFilter={toolbarFilters}
                                onCreate={canCreate ? handleCreate : undefined}
                                onEditOrder={canUpdate ? handleEdit : undefined}
                                onAssignOrder={canAssign ? setAssigningOrder : undefined}
                                onRefresh={() => void loadOrders(true)}
                                isRefreshing={isRefreshing}
                                isLoading={isLoading}
                                loadError={loadError}
                                onClearFilters={hasFilters ? clearAllFilters : undefined}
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
                initialPhotos={editingId ? null : initialPhotos}
                showMissing={showMissing}
                onSaved={(created) => {
                    reloadAll();
                    // La orden recién creada queda abierta: lo siguiente es revisarla y confirmarla.
                    if (created) {
                        setSelected({ id: created.id, patient_name: created.patientName } as unknown as StudyOrderListItem);
                        setRowSelection({});
                    }
                }}
            />

            {canStartFromPhotos && (
                <StudyOrderImportDialog
                    open={isNewOrderOpen}
                    onOpenChange={setIsNewOrderOpen}
                    onContinue={openNewForm}
                    onManual={() => openNewForm(null)}
                />
            )}

            <AlertDialog open={!!pendingSubmit} onOpenChange={(open) => { if (!open && !isMutating) setPendingSubmit(null); }}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('submitDialog.title')}</AlertDialogTitle>
                    </AlertDialogHeader>
                    <AlertDialogDescription>{t('submitDialog.description')}</AlertDialogDescription>
                    {submitMissing === null && (
                        <p className="flex items-center gap-2 px-6 pb-6 text-sm text-muted-foreground" role="status">
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            {t('submitDialog.checking')}
                        </p>
                    )}
                    {!!submitMissing?.length && (
                        <div className="mx-6 mb-6 space-y-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm" role="alert">
                            <p className="font-medium">{t('submitDialog.missingTitle')}</p>
                            <ul className="list-disc space-y-0.5 pl-5">
                                {submitMissing.map((field) => <li key={field}>{t(`submitDialog.missing.${field}`)}</li>)}
                            </ul>
                        </div>
                    )}
                    {submitMissing?.length === 0 && lacksDoctor(pendingSubmit) && (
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
                        <AlertDialogCancel disabled={isMutating}>{t('submitDialog.cancel')}</AlertDialogCancel>
                        {submitMissing?.length ? canUpdate && (
                            <Button onClick={() => { if (pendingSubmit) handleComplete(pendingSubmit); }}>
                                {t('submitDialog.complete')}
                            </Button>
                        ) : (
                        <AlertDialogAction
                            disabled={isMutating || submitMissing === null || (lacksDoctor(pendingSubmit) && !confirmWithoutDoctor)}
                            aria-busy={isMutating || undefined}
                            onClick={(e) => {
                                // Abierto hasta que responda: si falla, se reintenta desde acá.
                                e.preventDefault();
                                const order = pendingSubmit;
                                if (!order) return;
                                void runMutation(
                                    () => submitStudyOrder(order.id, { withoutDoctor: confirmWithoutDoctor }),
                                    t('toast.submittedTitle'),
                                    {
                                        description: t('toast.submittedDescription', { number: order.order_number }),
                                        onDone: () => setPendingSubmit(null),
                                    },
                                );
                            }}
                        >
                            {isMutating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            {t('submitDialog.confirm')}
                        </AlertDialogAction>
                        )}
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            <ConfirmActionDialog
                open={!!pendingDeliver}
                onOpenChange={(open) => { if (!open) setPendingDeliver(null); }}
                title={t('deliverDialog.title')}
                description={t('deliverDialog.description', { number: pendingDeliver?.order_number ?? '' })}
                confirmLabel={t('deliverDialog.confirm')}
                cancelLabel={t('deliverDialog.cancel')}
                destructive={false}
                isPending={isMutating}
                onConfirm={() => {
                    const order = pendingDeliver;
                    if (!order) return;
                    void runMutation(() => updateStudyOrderStatus(order.id, 'delivered'), t('toast.deliveredTitle'), {
                        onDone: () => setPendingDeliver(null),
                    });
                }}
            />

            <ConfirmActionDialog
                open={!!pendingDelete}
                onOpenChange={(open) => { if (!open) setPendingDelete(null); }}
                title={t('deleteDialog.title')}
                description={<>
                    {t('deleteDialog.description', { patient: pendingDelete?.patient_name ?? '' })}
                    {pendingDelete?.source === 'whatsapp' && <> {t('deleteDialog.whatsappHandoff')}</>}
                </>}
                confirmLabel={t('deleteDialog.confirm')}
                cancelLabel={t('deleteDialog.cancel')}
                isPending={isMutating}
                onConfirm={() => {
                    const order = pendingDelete;
                    if (!order) return;
                    void runMutation(() => deleteStudyOrder(order.id), t('toast.deletedTitle'), {
                        onDone: () => {
                            setPendingDelete(null);
                            if (selected?.id === order.id) handleCloseDetail();
                        },
                    });
                }}
            />

            <AlertDialog
                open={!!pendingCancel}
                onOpenChange={(open) => { if (!open && !isMutating) setPendingCancel(null); }}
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
                            aria-label={t('cancelDialog.reasonLabel')}
                            rows={3}
                            disabled={isMutating}
                        />
                        {cancelAppointments === null ? (
                            <p className="text-sm text-muted-foreground">{t('cancelDialog.loadingAppointments')}</p>
                        ) : cancelAppointmentsError ? (
                            <p role="alert" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                                {t('cancelDialog.appointmentsLoadError')}
                            </p>
                        ) : cancelAppointments.length > 0 && (
                            <div className="space-y-2 rounded-lg border p-3">
                                <div className="flex items-start gap-2">
                                    <Checkbox
                                        id="cancel-order-appointments"
                                        checked={cancelAlsoAppointments}
                                        disabled={isMutating}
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
                        <AlertDialogCancel disabled={isMutating}>{t('cancelDialog.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive hover:bg-destructive/90"
                            disabled={isMutating || !cancelReason.trim() || cancelAppointments === null}
                            aria-busy={isMutating || undefined}
                            onClick={(e) => {
                                // Abierto hasta que responda: si falla, el motivo escrito sigue ahí.
                                e.preventDefault();
                                const order = pendingCancel;
                                const reason = cancelReason.trim();
                                const appointments = cancelAlsoAppointments ? cancelAppointments ?? [] : [];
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
                                    }, t('toast.cancelledTitle'), { onDone: () => setPendingCancel(null) });
                                }
                            }}
                        >
                            {isMutating && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                            {t('cancelDialog.confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Cambiar el estado de la orden abierta por voz: Ctrl+Espacio o el micrófono del detalle. */}
            <VoiceCommandHost domains={STUDY_ORDER_VOICE_DOMAINS} notUnderstoodKey="VoiceCommands.detail.studyOrderNotUnderstood" />
        </div>
    );
}

const STUDY_ORDER_VOICE_DOMAINS = [STUDY_ORDER_DETAIL_VOICE_DOMAIN];

export default StudyOrdersScreen;
