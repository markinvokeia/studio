'use client';

import * as React from 'react';
import { ClipboardList, PanelRightOpen, Stethoscope } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { StudyOrderStatusBadge } from '@/components/study-orders/study-order-status-badge';

import { usePermissions } from '@/hooks/usePermissions';
import { getStudyOrderByAppointment, type StudyOrderRef } from '@/services/study-orders';
import { useStudyOrderSheet } from '@/stores/study-order-sheet-store';

import { STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';
import type { StudyOrderBoardStatus } from '@/lib/types';

/**
 * La orden de estudio a la que pertenece una cita.
 *
 * `study_order_id` no viaja con la cita (Get_Appointments es el monolito de la agenda), así que
 * se consulta aparte, y sólo con permiso de ver el detalle de órdenes. Lo habitual es que la cita
 * no tenga orden: `order` queda en null.
 *
 * `refreshToken` cambia cuando cambia algo de la cita que puede mover el estado de la orden (su
 * estado, por ejemplo): se vuelve a consultar para no mostrar un estado viejo.
 */
export function useAppointmentStudyOrder(
    appointmentId: string | number | null | undefined,
    enabled: boolean,
    refreshToken?: string,
) {
    const { hasPermission } = usePermissions();
    const canViewDetail = hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_DETAIL);
    const id = appointmentId != null && appointmentId !== '' ? String(appointmentId) : '';
    const [order, setOrder] = React.useState<StudyOrderRef | null>(null);
    const [isLoading, setIsLoading] = React.useState(false);

    React.useEffect(() => {
        if (!enabled || !id || !canViewDetail) {
            setOrder(null);
            setIsLoading(false);
            return;
        }
        // Sólo la última respuesta escribe: pasar rápido de una cita a otra no deja la orden de la anterior.
        let active = true;
        setIsLoading(true);
        void getStudyOrderByAppointment(id).then((found) => {
            if (!active) return;
            setOrder(found);
            setIsLoading(false);
        });
        return () => { active = false; };
    }, [enabled, id, canViewDetail, refreshToken]);

    return { order, isLoading, isAvailable: canViewDetail && !!id };
}

export interface AppointmentStudyOrderSectionProps {
    /** Cita del panel. Sin id (todavía no guardada) no hay orden que buscar. */
    appointmentId?: string | number | null;
    /** El panel está abierto: cerrado no se consulta nada. */
    open: boolean;
    refreshToken?: string;
}

/**
 * Sección "Orden de estudio" del panel lateral de la cita (modo normal). "Ver orden" abre el
 * detalle en el Sheet global (`StudyOrderSheetHost`).
 */
export function AppointmentStudyOrderSection({ appointmentId, open, refreshToken }: AppointmentStudyOrderSectionProps) {
    const t = useTranslations('StudyOrdersPage.appointmentLink');
    const { open: openOrder } = useStudyOrderSheet();
    const { order, isLoading, isAvailable } = useAppointmentStudyOrder(appointmentId, open, refreshToken);

    if (!isAvailable || (!isLoading && !order)) return null;

    return (
        <section className="mt-6 border-t border-border pt-4" data-help-id="appointments.section.study-order">
            <div className="mb-3 flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <h3 className="text-base font-semibold">{t('title')}</h3>
            </div>

            {isLoading || !order ? (
                <Skeleton className="h-[60px] w-full rounded-lg" />
            ) : (
                <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/20 p-3">
                    <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-semibold">{order.order_number}</span>
                            <StudyOrderStatusBadge status={order.board_status as StudyOrderBoardStatus} />
                        </div>
                        {order.doctor_name && (
                            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Stethoscope className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{t('referredBy', { doctor: order.doctor_name })}</span>
                            </p>
                        )}
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 shrink-0 gap-1.5"
                        onClick={() => openOrder(order)}
                        data-help-id="appointments.btn.view-study-order"
                    >
                        <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
                        {t('view')}
                    </Button>
                </div>
            )}
        </section>
    );
}

/**
 * La orden de la cita en una línea, para los resúmenes compactos del modo personalizado (ventana
 * flotante y sheet móvil). Mientras se consulta no ocupa lugar: la mayoría de las citas no tiene
 * orden y no conviene que el resumen salte.
 */
export function AppointmentStudyOrderLine({ appointmentId, refreshToken, onOpen }: {
    appointmentId?: string | number | null;
    refreshToken?: string;
    /** Antes de abrir el Sheet (p. ej. cerrar la ventana flotante). */
    onOpen?: () => void;
}) {
    const t = useTranslations('StudyOrdersPage.appointmentLink');
    const { open: openOrder } = useStudyOrderSheet();
    const { order } = useAppointmentStudyOrder(appointmentId, true, refreshToken);

    if (!order) return null;

    return (
        <div className="flex items-center gap-2.5" data-help-id="appointments.section.study-order">
            <ClipboardList className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                <span className="font-mono text-xs font-semibold" title={t('title')}>{order.order_number}</span>
                <StudyOrderStatusBadge status={order.board_status as StudyOrderBoardStatus} />
            </div>
            <Button
                type="button"
                variant="link"
                size="sm"
                className="h-6 shrink-0 px-0 text-xs"
                onClick={() => { onOpen?.(); openOrder(order); }}
                data-help-id="appointments.btn.view-study-order"
            >
                {t('view')}
            </Button>
        </div>
    );
}

export default AppointmentStudyOrderSection;
