'use client';

import * as React from 'react';
import { ExternalLink } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { BoardDetailDrawer } from '@/components/study-orders/board-detail-drawer';
import { StudyOrderDetailPanel } from '@/components/study-orders/study-order-detail-panel';

import { useAuth } from '@/context/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { usePrintDocument } from '@/hooks/usePrintDocument';
import { useToast } from '@/hooks/use-toast';
import { useStudyOrderSheet } from '@/stores/study-order-sheet-store';
import { getStudyOrder } from '@/services/study-orders';

import { STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';

/**
 * Host global del Sheet de detalle de una orden (store `useStudyOrderSheet`), en sólo lectura
 * —igual que desde la ficha del paciente— y con el atajo a la bandeja para operarla (agendar,
 * anular, entregar…): esas acciones dependen de la pantalla de órdenes.
 */
export function StudyOrderSheetHost() {
    const t = useTranslations('StudyOrdersPage');
    const router = useRouter();
    const locale = useLocale();
    const { toast } = useToast();
    const { user } = useAuth();
    const { hasPermission } = usePermissions();
    const { printStudyOrder } = usePrintDocument();
    const { orderId, orderNumber, close } = useStudyOrderSheet();
    const [isExpanded, setIsExpanded] = React.useState(false);
    /** Doctor de la orden abierta: decide si quien sólo ve las suyas puede operarla en Mis Órdenes. */
    const [orderDoctorId, setOrderDoctorId] = React.useState<string | null>(null);

    const canViewDetail = hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_DETAIL);
    const canViewAll = hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_ALL);
    const canViewMine = hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_MINE);

    React.useEffect(() => {
        setOrderDoctorId(null);
        if (!orderId || canViewAll || !canViewMine) return;
        let active = true;
        void getStudyOrder(orderId).then((order) => {
            if (active) setOrderDoctorId(order?.doctor_id ? String(order.doctor_id) : null);
        });
        return () => { active = false; };
    }, [orderId, canViewAll, canViewMine]);

    const inbox = !orderId ? null
        : canViewAll ? 'study-orders'
            : canViewMine && orderDoctorId && orderDoctorId === String(user?.id ?? '') ? 'study-orders/mine'
                : null;

    const handlePrint = React.useCallback(async (id: string) => {
        try {
            await printStudyOrder(id);
        } catch (error) {
            toast({
                variant: 'destructive',
                title: t('toast.genericError'),
                description: error instanceof Error && error.message !== 'no_data' ? error.message : undefined,
            });
        }
    }, [printStudyOrder, toast, t]);

    if (!canViewDetail || !orderId) return null;

    return (
        <BoardDetailDrawer
            open={!!orderId}
            onClose={close}
            expanded={isExpanded}
            label={t('appointmentLink.detailLabel', { number: orderNumber })}
        >
            {inbox && (
                <div className="flex shrink-0 justify-end border-b px-3 py-2">
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5"
                        onClick={() => {
                            close();
                            router.push(`/${locale}/${inbox}?orderId=${encodeURIComponent(orderId)}`);
                        }}
                    >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        {t('related.manageInInbox')}
                    </Button>
                </div>
            )}
            <div className="min-h-0 flex-1">
                <StudyOrderDetailPanel
                    orderId={orderId}
                    scope={canViewAll ? 'clinic' : 'mine'}
                    readOnly
                    frameless
                    isExpanded={isExpanded}
                    onToggleExpand={() => setIsExpanded((v) => !v)}
                    backLabel={t('appointmentLink.backToAppointment')}
                    onClose={close}
                    onPrint={(o) => void handlePrint(o.id)}
                />
            </div>
        </BoardDetailDrawer>
    );
}

export default StudyOrderSheetHost;
