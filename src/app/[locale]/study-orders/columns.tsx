'use client';

import * as React from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import { CalendarPlus, Inbox, PackageCheck, Pencil, Send, Trash2, UserPlus, UserRound, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { DataTableColumnHeader } from '@/components/ui/data-table-column-header';
import { createSelectColumn } from '@/components/ui/table-select-column';

import { StudyOrderAppointmentDate } from '@/components/study-orders/study-order-appointment-date';
import { StudyOrderStatusBadge } from '@/components/study-orders/study-order-status-badge';
import { WhatsappSourceBadge } from '@/components/study-orders/whatsapp-source-badge';
import { ReviewPendingBadge } from '@/components/study-orders/review-pending-badge';
import { isStudyOrderAssignable } from '@/components/study-orders/study-order-assign-dialog';

import { STUDY_ORDERS_FEATURES, isStudyOrderCancellable, isStudyOrderOpen } from '@/constants/study-order-status';
import { formatDisplayDate } from '@/lib/utils';
import type { StudyOrderListItem } from '@/lib/types';

/**
 * Columnas de la bandeja. Las dos pantallas (Mis Órdenes y Órdenes) comparten
 * la definición: la única diferencia es la columna del derivador, que sólo tiene
 * sentido cuando se ven órdenes de varios doctores.
 *
 * Se llama como función, no como componente — es la convención del repo para
 * los `*ColumnsWrapper`, y por eso el archivo lleva 'use client' (usa hooks).
 */

export interface StudyOrderColumnsProps {
    /** `clinic` agrega la columna del derivador y las acciones de la clínica. */
    scope: 'mine' | 'clinic';
    onEdit?: (order: StudyOrderListItem) => void;
    onSubmit?: (order: StudyOrderListItem) => void;
    onDelete?: (order: StudyOrderListItem) => void;
    onAcknowledge?: (order: StudyOrderListItem) => void;
    onSchedule?: (order: StudyOrderListItem) => void;
    onCancel?: (order: StudyOrderListItem) => void;
    onDeliver?: (order: StudyOrderListItem) => void;
    /** Asignar quién la revisa. El padre ya resolvió el permiso; sin él no se ofrece. */
    onAssign?: (order: StudyOrderListItem) => void;
    /** Abrir la cita de la orden en la agenda (con permiso). */
    onViewAppointment?: (order: StudyOrderListItem) => void;
}

interface RowActionProps {
    label: string;
    icon: React.ElementType;
    onClick: () => void;
    destructive?: boolean;
    /** Motivo por el que no se puede usar. Presente = botón gris con explicación. */
    disabledReason?: string;
}

function RowAction({ label, icon: Icon, onClick, destructive, disabledReason }: RowActionProps) {
    const isDisabled = !!disabledReason;
    return (
        <button
            type="button"
            // `title` alcanza acá: en una celda de tabla un tooltip de Radix por
            // fila serían decenas de proveedores montados a la vez.
            title={disabledReason ?? label}
            aria-label={label}
            disabled={isDisabled}
            onClick={isDisabled ? undefined : onClick}
            className={
                'flex w-[46px] shrink-0 flex-col items-center gap-0.5 rounded px-1 py-1 transition-colors ' +
                (isDisabled ? 'cursor-not-allowed opacity-40 ' : 'hover:bg-accent ') +
                (destructive ? 'text-destructive' : 'text-muted-foreground')
            }
        >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="w-full truncate text-center text-[9px] leading-none">{label}</span>
        </button>
    );
}

/**
 * Anchos de columna.
 *
 * Todas llevan ancho fijo MENOS "Estudios", que va sin `size` a propósito:
 * `DataTable` sólo escribe el atributo `width` cuando el tamaño difiere del
 * default de TanStack (150), así que la columna sin `size` queda sin ancho
 * declarado y, con la tabla en `width: 100%`, absorbe todo el espacio que
 * sobra. Es la que más texto tiene, así que es la que tiene que estirarse:
 *
 *   viewport 1280 → ~275px    viewport 1680 → ~675px
 *
 * Los fijos suman poco justamente para dejarle margen. El recorte a dos líneas
 * evita que un resumen largo empuje el ancho de la tabla y fuerce scroll.
 */
const WIDTHS = {
    select: 36,
    // "OE-2026-000004" en monoespaciada de 12px entra en 100px.
    order: 105,
    patient: 140,
    referrer: 120,
    status: 120,
    // Cuatro acciones simultáneas como máximo (Tomar, Agendar, Asignar, Anular), de 46px cada una,
    // más los huecos.
    actions: 192,
} as const;

export const StudyOrderColumnsWrapper = ({
    scope,
    onEdit,
    onSubmit,
    onDelete,
    onAcknowledge,
    onSchedule,
    onCancel,
    onDeliver,
    onAssign,
    onViewAppointment,
}: StudyOrderColumnsProps): ColumnDef<StudyOrderListItem>[] => {
    const t = useTranslations('StudyOrdersPage.columns');
    const tActions = useTranslations('StudyOrdersPage.actions');
    const tChannel = useTranslations('StudyOrdersPage.channel');

    const columns: ColumnDef<StudyOrderListItem>[] = [
        { ...createSelectColumn<StudyOrderListItem>(), size: WIDTHS.select },
        {
            // Número y fecha en una sola columna: por separado eran dos anchos de
            // 100px para dos datos cortos que siempre se leen juntos.
            accessorKey: 'order_number',
            size: WIDTHS.order,
            // El orden lo elige "Ordenar por" de la barra (el mismo que el tablero), en el servidor.
            enableSorting: false,
            header: ({ column }) => <DataTableColumnHeader column={column} title={t('orderNumber')} />,
            cell: ({ row }) => (
                <div className="min-w-0 leading-snug">
                    <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate font-mono text-xs tabular-nums">{row.original.order_number}</span>
                        <WhatsappSourceBadge source={row.original.source} />
                        <ReviewPendingBadge count={row.original.review_pending} />
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground">
                        {row.original.submitted_at ? formatDisplayDate(row.original.submitted_at) : '—'}
                    </div>
                </div>
            ),
        },
        {
            accessorKey: 'patient_name',
            size: WIDTHS.patient,
            enableSorting: false,
            header: ({ column }) => <DataTableColumnHeader column={column} title={t('patient')} />,
            cell: ({ row }) => (
                <div className="min-w-0">
                    <div className="line-clamp-2 font-medium leading-snug">{row.original.patient_name}</div>
                    {row.original.patient_document && (
                        <div className="truncate text-xs text-muted-foreground">{row.original.patient_document}</div>
                    )}
                </div>
            ),
        },
    ];

    if (scope === 'clinic') {
        columns.push({
            // Derivador, sede y canal juntos: son datos cortos que no justifican
            // una columna propia.
            accessorKey: 'doctor_name',
            size: WIDTHS.referrer,
            enableSorting: false,
            header: ({ column }) => <DataTableColumnHeader column={column} title={t('doctor')} />,
            cell: ({ row }) => (
                <div className="min-w-0 leading-snug">
                    <div className="line-clamp-2 text-sm">{row.original.doctor_name ?? row.original.referring_doctor_name ?? '—'}</div>
                    {!row.original.doctor_id && row.original.referring_doctor_name && (
                        <div className="truncate text-[11px] text-muted-foreground">{t('doctorOnOrder')}</div>
                    )}
                    {(row.original.preferred_sede_name || row.original.channel) && (
                        <div className="truncate text-[11px] text-muted-foreground">
                            {[row.original.preferred_sede_name, row.original.channel && tChannel(row.original.channel)]
                                .filter(Boolean).join(' · ')}
                        </div>
                    )}
                </div>
            ),
        });
    }

    columns.push(
        {
            id: 'items',
            accessorKey: 'items_summary',
            // Sin `size`: es la columna elástica (ver el comentario de WIDTHS).
            enableSorting: false,
            header: ({ column }) => <DataTableColumnHeader column={column} title={t('items')} />,
            cell: ({ row }) => {
                const { items_summary, items_total } = row.original;
                if (!items_summary) {
                    return <span className="text-xs tabular-nums text-muted-foreground">{items_total}</span>;
                }
                // Dos líneas y puntos suspensivos: el resumen de once estudios no
                // puede decidir el ancho de la tabla. El detalle los muestra todos.
                return (
                    <span
                        className="line-clamp-2 min-w-0 break-words text-sm leading-snug"
                        title={items_summary}
                    >
                        {items_summary}
                    </span>
                );
            },
        },
        {
            id: 'status',
            accessorKey: 'board_status',
            size: WIDTHS.status,
            enableSorting: false,
            header: ({ column }) => <DataTableColumnHeader column={column} title={t('status')} />,
            cell: ({ row }) => (
                <div className="min-w-0 space-y-1">
                    <StudyOrderStatusBadge
                        status={row.original.board_status}
                        isOverdue={row.original.is_overdue}
                        itemsScheduled={row.original.items_scheduled}
                        itemsTotal={row.original.items_total}
                    />
                    <div className="empty:hidden"><StudyOrderAppointmentDate order={row.original} onOpen={onViewAppointment && (() => onViewAppointment(row.original))} /></div>
                    {/* Quién la revisa, debajo del estado: no justifica una columna propia. */}
                    {scope === 'clinic' && row.original.assigned_to_name && (
                        <div
                            className="flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground"
                            title={tActions('reviewedBy', { name: row.original.assigned_to_name })}
                        >
                            <UserRound className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{tActions('reviewedBy', { name: row.original.assigned_to_name })}</span>
                        </div>
                    )}
                </div>
            ),
        },
        {
            id: 'actions',
            size: WIDTHS.actions,
            enableSorting: false,
            enableHiding: false,
            header: () => <span className="sr-only">{t('actions')}</span>,
            cell: ({ row }) => {
                const order = row.original;
                const isDraft = order.status === 'draft';
                const isOpen = isStudyOrderOpen(order.status);
                const isClinic = scope === 'clinic';

                return (
                    // stopPropagation para que tocar una acción no abra el detalle.
                    <div className="flex items-center justify-end gap-0.5" onClick={(e) => e.stopPropagation()}>
                        {isDraft && onEdit && (
                            <RowAction label={tActions('edit')} icon={Pencil} onClick={() => onEdit(order)} />
                        )}
                        {isDraft && onSubmit && (
                            <RowAction label={tActions('submit')} icon={Send} onClick={() => onSubmit(order)} />
                        )}
                        {isClinic && isOpen && !order.acknowledged_at && STUDY_ORDERS_FEATURES.acknowledge && onAcknowledge && (
                            <RowAction label={tActions('acknowledge')} icon={Inbox} onClick={() => onAcknowledge(order)} />
                        )}
                        {/* Una orden con todas sus líneas agendadas se gestiona
                            desde el calendario: acá deja de ofrecerse. */}
                        {isClinic && isOpen && Number(order.items_scheduled) < Number(order.items_total) && onSchedule && (
                            <RowAction label={tActions('schedule')} icon={CalendarPlus} onClick={() => onSchedule(order)} />
                        )}
                        {isClinic && order.status === 'completed' && onDeliver && (
                            <RowAction label={tActions('deliver')} icon={PackageCheck} onClick={() => onDeliver(order)} />
                        )}
                        {isClinic && onAssign && isStudyOrderAssignable(order) && (
                            <RowAction
                                label={order.assigned_to ? tActions('reassign') : tActions('assign')}
                                icon={UserPlus}
                                onClick={() => onAssign(order)}
                            />
                        )}
                        {isDraft && onDelete && (
                            <RowAction label={tActions('delete')} icon={Trash2} onClick={() => onDelete(order)} destructive />
                        )}
                        {isStudyOrderCancellable(order.status) && onCancel && (
                            <RowAction
                                label={tActions('cancel')}
                                icon={XCircle}
                                onClick={() => onCancel(order)}
                                destructive
                                // El derivador no puede anular una orden que la
                                // clínica ya tomó; la regla también está en el SQL.
                                disabledReason={!isClinic && order.acknowledged_at
                                    ? tActions('cancelBlocked')
                                    : undefined}
                            />
                        )}
                    </div>
                );
            },
        },
    );

    return columns;
};

export default StudyOrderColumnsWrapper;
