'use client';

import * as React from 'react';
import { Activity, ArrowLeft, CalendarClock, CalendarDays, ChevronDown, FileText, FileUp, Inbox, Link2, ListChecks, Maximize2, MessageCircle, Pencil, Printer, Send, Stethoscope, Trash2, UserPlus, UserRound, UserRoundX, X, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { VerticalTabStrip, type VerticalTab } from '@/components/ui/vertical-tab-strip';

import { VoiceCommandButton } from '@/components/voice/voice-command-host';
import { StudyOrderAppointmentDate } from './study-order-appointment-date';
import { StudyOrderAppointmentsTab } from './study-order-appointments-tab';
import { StudyOrderOverview } from './study-order-overview';
import { isStudyOrderAssignable } from './study-order-assign-dialog';
import { StudyOrderBookingLinkTab } from './study-order-booking-link-tab';
import { StudyOrderChatter } from './study-order-chatter';
import { StudyOrderLabReferral } from './study-order-lab-referral';
import { StudyOrderReferralLine } from './study-order-referral-line';
import { countPendingBlocking } from './study-order-review-list';
import { StudyOrderReviewTab } from './study-order-review-tab';
import { StudyOrderSessionTab } from './study-order-session-tab';
import { StudyOrderStatusBadge } from './study-order-status-badge';
import { StudyOrderNextStep, StudyOrderStepper } from './study-order-stepper';
import { StudyOrderTimeline } from './study-order-timeline';
import { StudyOrderWhatsappTab } from './study-order-whatsapp-tab';
import { WhatsappSourceBadge } from './whatsapp-source-badge';

import { STUDY_ORDERS_PERMISSIONS, TIMELINE_PERMISSIONS } from '@/constants/permissions';
import { STUDY_ORDERS_FEATURES, isStudyOrderCancellable, isStudyOrderOpen } from '@/constants/study-order-status';
import { useStudyOrderChatterMode } from '@/hooks/use-study-order-chatter-source';
import { usePermissions } from '@/hooks/usePermissions';
import { useVoiceDetailActions } from '@/hooks/use-voice-detail-actions';
import { getErrorMessage } from '@/lib/error-utils';
import { cn, formatDateTime, formatDisplayDate } from '@/lib/utils';
import { STUDY_ORDER_DETAIL_VOICE_DOMAIN } from '@/lib/voice/commands/detail-status';
import type { VoiceDetailAction, VoiceDetailTarget } from '@/lib/voice/detail-actions';
import type { StudyOrder } from '@/lib/types';
import { fetchStudyOrder } from '@/services/study-orders';
import { usePatientView } from '@/stores/patient-view-store';

/**
 * Panel de detalle de una orden. La pestaña "Orden" es la vista precargada de
 * lo que el derivador pidió: los mismos agrupamientos, piezas y modificadores
 * del formulario, en modo lectura.
 */

export interface StudyOrderDetailPanelProps {
    orderId: string;
    scope: 'mine' | 'clinic';
    onClose: () => void;
    /**
     * Acciones de la cabecera. Cada una se muestra sólo si el estado de la orden
     * la admite y el usuario tiene el permiso; el gating vive acá porque el panel
     * tiene el dato fresco, mientras que la fila de la lista puede estar vieja.
     */
    onEdit?: (order: StudyOrder) => void;
    onSubmit?: (order: StudyOrder) => void;
    onDelete?: (order: StudyOrder) => void;
    /** Cambia al toque: la promesa resuelve `true` si se aplicó (para la voz). */
    onAcknowledge?: (order: StudyOrder) => unknown;
    onSchedule?: (order: StudyOrder) => void;
    /** Abrir la cita en la agenda. Solo lo pasa la bandeja: desde la propia cita no hace falta. */
    onViewAppointment?: (order: StudyOrder, appointmentId: string) => void;
    /** Mover una cita existente de la orden a otra fecha y hora. */
    onReschedule?: (order: StudyOrder) => void;
    onCancel?: (order: StudyOrder) => void;
    /** Confirmada → Agenda pendiente. La promesa resuelve `true` si se aplicó (para la voz). */
    onMarkPending?: (order: StudyOrder) => unknown;
    /** Estudio completado → Entregada. */
    onDeliver?: (order: StudyOrder) => void;
    /** Imprime la orden. Disponible en cualquier estado salvo borrador. */
    onPrint?: (order: StudyOrder) => void;
    /** Asignar el responsable (quien tenga STUDY_ORDERS_ASSIGN; el padre ya lo resolvió). */
    onAssign?: (order: StudyOrder) => void;
    /** Se incrementa al guardar para forzar la recarga del detalle abierto. */
    refreshKey?: number;
    /** Se marcó un punto a revisar: la bandeja actualiza su contador de pendientes. */
    onReviewChanged?: () => void;
    /**
     * Consulta desde la ficha de un paciente o doctor: sin marcar puntos a
     * revisar, sin registrar sesiones y sin el link de agendamiento. Las
     * acciones de cabecera ya quedan fuera al no pasar sus callbacks.
     */
    readOnly?: boolean;
    /**
     * Quien lo muestra ya tiene su propio "Atrás" en pantallas chicas (la bandeja, por debajo de
     * lg): ahí la X sobra y solo se muestra en escritorio.
     */
    closeOnDesktopOnly?: boolean;
    /**
     * Sin marco propio (ni borde ni esquinas redondeadas): para cuando lo contiene otro panel que
     * ya pone el borde, como el detalle sobre el Tablero.
     */
    frameless?: boolean;
    /** El detalle ocupa toda la pantalla (la lista queda oculta). */
    isExpanded?: boolean;
    /** Pasar a pantalla entera o volver. Sin él no se ofrece el botón. */
    onToggleExpand?: () => void;
    /** Texto del botón "Volver" a pantalla entera ("Volver al tablero", "Volver a la lista"). */
    backLabel?: string;
    /** La pantalla tiene comandos de voz: el micrófono en la cabecera. */
    voiceCommands?: boolean;
}

export function StudyOrderDetailPanel({
    orderId, scope, onClose, refreshKey = 0, onReviewChanged, readOnly = false,
    onEdit, onSubmit, onDelete, onAcknowledge, onSchedule, onViewAppointment, onReschedule, onCancel, onMarkPending, onDeliver, onPrint, onAssign, closeOnDesktopOnly = false,
    isExpanded = false, onToggleExpand, backLabel, frameless = false, voiceCommands = false,
}: StudyOrderDetailPanelProps) {
    /** Marco de la tarjeta: el de siempre, o ninguno si la contiene otro panel. */
    const frame = frameless ? 'rounded-none border-0 shadow-none' : 'border-0 shadow-none lg:border lg:shadow-sm';
    const t = useTranslations('StudyOrdersPage');
    const { hasPermission } = usePermissions();
    const chatterMode = useStudyOrderChatterMode();
    const showChatter = STUDY_ORDERS_FEATURES.chatter && chatterMode !== 'off';

    const [order, setOrder] = React.useState<StudyOrder | null>(null);
    const [isLoading, setIsLoading] = React.useState(true);
    /** La última carga falló. Si había una orden a la vista, sigue ahí con un aviso. */
    const [loadError, setLoadError] = React.useState<string | null>(null);
    /** Recarga pedida desde adentro del panel, sin depender del padre. */
    const [reloadKey, setReloadKey] = React.useState(0);
    /**
     * El header pide abrir el formulario de sesión. Va por un contador y no por
     * un booleano para que pedirlo dos veces seguidas vuelva a abrirlo: si fuera
     * un flag, cerrar el diálogo lo dejaría en true y el segundo clic no haría
     * nada.
     */
    const [sessionRequest, setSessionRequest] = React.useState(0);
    const [activeTab, setActiveTab] = React.useState('order');

    /** Id de la orden en pantalla: recargar la misma no vuelve a mostrar el esqueleto. */
    const loadedIdRef = React.useRef<string | null>(null);

    React.useEffect(() => {
        let cancelled = false;
        if (loadedIdRef.current !== orderId) setIsLoading(true);
        fetchStudyOrder(orderId)
            .then((result) => {
                if (cancelled) return;
                setOrder(result);
                setLoadError(null);
                loadedIdRef.current = orderId;
            })
            .catch((error) => {
                if (cancelled) return;
                // Otra orden: no dejar la anterior como si fuera esta.
                if (loadedIdRef.current !== orderId) setOrder(null);
                setLoadError(getErrorMessage(error));
            })
            .finally(() => { if (!cancelled) setIsLoading(false); });
        // Evita que una respuesta lenta de la orden anterior pise a la actual.
        return () => { cancelled = true; };
    }, [orderId, refreshKey, reloadKey]);

    // Se guardó al paciente desde su ficha: la orden muestra sus datos, así que se vuelve a pedir.
    const updatedPatient = usePatientView((state) => state.lastUpdatedPatient);
    const seenPatientRef = React.useRef(updatedPatient);
    const orderPatientId = order?.patient_id;
    React.useEffect(() => {
        if (seenPatientRef.current === updatedPatient) return;
        seenPatientRef.current = updatedPatient;
        if (updatedPatient && String(updatedPatient.id) === String(orderPatientId)) setReloadKey((k) => k + 1);
    }, [updatedPatient, orderPatientId]);

    const hasOriginals = STUDY_ORDERS_FEATURES.originals && !!order?.whatsapp && hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_ALL);
    const isImported = order?.whatsapp?.channel === 'import';
    const reviewItems = order?.review_items ?? [];
    const reviewPending = reviewItems.filter((i) => i.status === 'pending').length;
    // Marcar puntos: el mismo alcance que el backend (la orden propia o, con VIEW_ALL, cualquiera).
    const canReview = !readOnly && !!order && order.status !== 'cancelled'
        && (scope === 'mine' || hasPermission(STUDY_ORDERS_PERMISSIONS.VIEW_ALL));

    const tabs = React.useMemo<VerticalTab[]>(
        () => [
            { id: 'order', icon: FileText, label: t('tabs.order') },
            // Lo que el agente de WhatsApp no tuvo claro: aparece solo si dejó algo, con el
            // número de pendientes en la etiqueta para que se vea sin abrirla.
            ...(STUDY_ORDERS_FEATURES.review && reviewItems.length > 0
                ? [{
                    id: 'review',
                    icon: ListChecks,
                    label: reviewPending > 0 ? `${t('tabs.review')} (${reviewPending})` : t('tabs.review'),
                }]
                : []),
            ...(scope === 'clinic' && hasPermission(STUDY_ORDERS_PERMISSIONS.SCHEDULE)
                ? [{ id: 'appointments', icon: CalendarDays, label: t('tabs.appointments') }]
                : []),
            // A diferencia de Citas, esta pestaña también se ve en Mis Órdenes: al
            // derivador le importa qué se le hizo a su paciente y quién lo hizo,
            // que es el desenlace de la orden que mandó. Registrar, en cambio,
            // está gateado por CLINICAL_SESSION_CREATE dentro de la pestaña.
            ...(STUDY_ORDERS_FEATURES.sessions ? [{ id: 'sessions', icon: Stethoscope, label: t('tabs.sessions') }] : []),
            ...(STUDY_ORDERS_FEATURES.bookingLink && !readOnly && hasPermission(STUDY_ORDERS_PERMISSIONS.SHARE_LINK)
                ? [{ id: 'link', icon: Link2, label: t('tabs.link') }]
                : []),
            // Solo órdenes que entraron por WhatsApp o que se importaron subiendo sus fotos: los
            // originales y lo que leyó el asistente. Los archivos se piden con VIEW_ALL, así que
            // sin ese permiso la pestaña no tendría nada que mostrar.
            ...(hasOriginals
                ? [{ id: 'original', icon: isImported ? FileUp : MessageCircle, label: t('tabs.original') }]
                : []),
            { id: 'activity', icon: Activity, label: t('tabs.activity') },
        ],
        [t, scope, hasPermission, hasOriginals, isImported, reviewItems.length, reviewPending, readOnly],
    );

    /** Agrupa las líneas por sección, respetando el orden del formulario. */
    const itemsBySection = React.useMemo(() => {
        if (!order) return [];
        const map = new Map<string, StudyOrder['items']>();
        for (const item of order.items) {
            const bucket = map.get(item.section_code);
            if (bucket) bucket.push(item);
            else map.set(item.section_code, [item]);
        }
        return Array.from(map.entries());
    }, [order]);

    /**
     * Mismas reglas que las acciones de la fila: qué se puede hacer depende del
     * estado de la orden, no de la vista desde la que se la mire.
     */
    const headerActions = React.useMemo(() => {
        if (!order) return [];
        const isDraft = order.status === 'draft';
        const isOpen = isStudyOrderOpen(order.status);
        const isClinic = scope === 'clinic';
        const can = (code: string) => hasPermission(code);

        const actions: Array<{
            key: string; label: string; icon: React.ElementType;
            onClick: () => unknown; variant: 'default' | 'destructive';
            /** Motivo por el que no se puede usar. Presente = ítem gris con el motivo debajo. */
            disabledReason?: string;
        }> = [];

        if (isDraft && onEdit && can(STUDY_ORDERS_PERMISSIONS.UPDATE)) {
            actions.push({ key: 'edit', label: t('actions.edit'), icon: Pencil, onClick: () => onEdit(order), variant: 'default' });
        }
        // Confirmar, agendar, agenda pendiente y entregar están en la línea de etapas.
        // Tomar es trabajo de la clínica: no aparece en Mis Órdenes
        // ni siquiera para un administrador, que sí tiene los permisos.
        if (STUDY_ORDERS_FEATURES.acknowledge && isClinic && isOpen && !order.acknowledged_at && onAcknowledge && can(STUDY_ORDERS_PERMISSIONS.ACKNOWLEDGE)) {
            actions.push({ key: 'ack', label: t('actions.acknowledge'), icon: Inbox, onClick: () => onAcknowledge(order), variant: 'default' });
        }
        // Con todas las líneas ya cubiertas por una cita, la orden sale del
        // panel: mover o reprogramar esa cita es trabajo del calendario, que es
        // donde se ven los huecos, las sedes y los choques de agenda. Acá sólo
        // se ofrece agendar mientras quede algo sin agendar.
        const activeItems = (order.items ?? []).filter((i) => !i.is_cancelled);
        const isFullyScheduled = activeItems.length > 0 && activeItems.every((i) => i.is_scheduled);

        // Reagendar aparece cuando hay una cita que todavía se puede mover: una
        // ya atendida o cancelada no se toca.
        const hasMovable = (order.appointments ?? []).some(
            (a) => !['completed', 'cancelled', 'deleted', 'no_show'].includes(a.status),
        );
        if (STUDY_ORDERS_FEATURES.reschedule && isClinic && hasMovable && !isFullyScheduled && onReschedule && can(STUDY_ORDERS_PERMISSIONS.SCHEDULE)) {
            actions.push({ key: 'reschedule', label: t('actions.reschedule'), icon: CalendarClock, onClick: () => onReschedule(order), variant: 'default' });
        }

        // Enviar el link del paciente. No genera nada: lleva a la pestaña Link,
        // que es donde se decide la vigencia y desde donde se manda. Un botón de
        // cabecera que emitiera un token al primer clic sería demasiado fácil de
        // apretar sin querer, y cada uno revoca el anterior.
        //
        // Mismas condiciones que la pestaña, para no ofrecer un atajo hacia algo
        // que allá va a estar bloqueado.
        if (STUDY_ORDERS_FEATURES.bookingLink && isOpen && !isFullyScheduled && order.patient_id
            && can(STUDY_ORDERS_PERMISSIONS.SHARE_LINK)) {
            actions.push({
                key: 'share-link',
                label: t('bookingLink.send'),
                icon: Send,
                onClick: () => setActiveTab('link'),
                variant: 'default',
            });
        }

        // Registrar la sesión desde la cabecera: es el mismo alta de la pestaña
        // Sesión, a un clic. Sólo cuando hay una cita agendada sin sesión — sin
        // cita no hay nada que registrar, y con todas registradas tampoco.
        const recordable = (order.appointments ?? []).some(
            (a) => !a.session && !['cancelled', 'deleted', 'no_show'].includes(a.status),
        );
        if (STUDY_ORDERS_FEATURES.sessions && isOpen && recordable && order.patient_id && can(TIMELINE_PERMISSIONS.CREATE)) {
            actions.push({
                key: 'session',
                label: t('sessionTab.record'),
                icon: Stethoscope,
                onClick: () => { setActiveTab('sessions'); setSessionRequest((n) => n + 1); },
                variant: 'default',
            });
        }

        // Imprimir: cualquiera que pueda ver la orden puede llevársela en papel.
        // No se ofrece en borrador — lo que no se envió todavía puede cambiar, y
        // un papel con una orden que después se editó es peor que ningún papel.
        // Asignar quién la revisa: lo que ve la clínica (enviadas, o borradores del agente de WhatsApp) y no anulado.
        if (STUDY_ORDERS_FEATURES.assign && onAssign && isClinic && isStudyOrderAssignable(order)) {
            actions.push({
                key: 'assign',
                label: order.assigned_to ? t('assign.reassign') : t('assign.action'),
                icon: UserPlus,
                onClick: () => onAssign(order),
                variant: 'default',
            });
        }

        if (STUDY_ORDERS_FEATURES.print && !isDraft && onPrint) {
            actions.push({ key: 'print', label: t('actions.print'), icon: Printer, onClick: () => onPrint(order), variant: 'default' });
        }

        if (isDraft && onDelete && can(STUDY_ORDERS_PERMISSIONS.DELETE)) {
            actions.push({ key: 'delete', label: t('actions.delete'), icon: Trash2, onClick: () => onDelete(order), variant: 'destructive' });
        }

        // Anular: la clínica siempre; el derivador sólo mientras nadie la haya
        // tomado. Ya tomada, el botón queda a la vista pero gris y explica por qué
        // — es más útil que esconderlo y dejar al doctor buscándolo.
        if (isStudyOrderCancellable(order.status) && onCancel) {
            const clinicMayCancel = isClinic && can(STUDY_ORDERS_PERMISSIONS.CANCEL);
            const ownerMayCancel = !isClinic;
            if (clinicMayCancel || ownerMayCancel) {
                const blocked = ownerMayCancel && !clinicMayCancel && !!order.acknowledged_at;
                actions.push({
                    key: 'cancel',
                    label: t('actions.cancel'),
                    icon: XCircle,
                    onClick: () => onCancel(order),
                    variant: 'destructive',
                    disabledReason: blocked ? t('actions.cancelBlocked') : undefined,
                });
            }
        }

        // En consulta quedan imprimir y, si quien lo muestra lo ofrece, editar el borrador: el link y
        // registrar sesión no dependen de un callback, así que hay que sacarlos acá.
        return readOnly ? actions.filter((action) => action.key === 'print' || action.key === 'edit') : actions;
    }, [order, scope, hasPermission, t, onEdit, onDelete, onAcknowledge, onReschedule, onCancel, onPrint, onAssign, readOnly]);

    // Tomar y anular, para cambiar el estado por voz (el resto lo publica la línea de etapas).
    const voiceHeader = React.useMemo<VoiceDetailTarget | null>(() => {
        if (!order || readOnly) return null;
        const actions: VoiceDetailAction[] = headerActions.flatMap((a): VoiceDetailAction[] => {
            if (a.key === 'ack') return [{ key: 'ack', label: a.label, mode: 'direct', run: a.onClick, disabledReason: a.disabledReason }];
            if (a.key === 'cancel') return [{ key: 'cancel', label: a.label, mode: 'dialog', run: a.onClick, disabledReason: a.disabledReason }];
            return [];
        });
        return { targetId: order.id, title: order.order_number, actions };
    }, [order, readOnly, headerActions]);
    useVoiceDetailActions(STUDY_ORDER_DETAIL_VOICE_DOMAIN, voiceHeader);

    if (isLoading) {
        return (
            <Card className={cn('flex h-full flex-col', frame)}>
                <CardHeader><Skeleton className="h-6 w-48" /></CardHeader>
                <CardContent className="space-y-3">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-32 w-full" />
                </CardContent>
            </Card>
        );
    }

    if (!order) {
        return (
            <Card className={cn('flex h-full flex-col items-center justify-center gap-3 p-6 text-center', frame)}>
                <div role="alert" className="space-y-1 text-sm">
                    <p className="font-medium text-destructive">{t('detail.loadError')}</p>
                    {loadError && <p className="break-words text-muted-foreground">{loadError}</p>}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => setReloadKey((k) => k + 1)}>{t('board.retry')}</Button>
                    <Button variant="ghost" size="sm" onClick={onClose}>{t('detail.close')}</Button>
                </div>
            </Card>
        );
    }

    /** La cita vigente de la orden: una sola por orden, salvo las que se cancelaron o a las que faltó. */
    const currentAppointment = (order.appointments ?? []).find((a) => !['cancelled', 'deleted', 'no_show'].includes(a.status));

    return (
        <Card className={cn('flex h-full flex-col', frame)}>
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
                <div className="min-w-0 flex-1 space-y-1">
                    {/* A pantalla entera, la salida tiene que verse: un botón con texto y no solo un ícono. */}
                    {isExpanded && onToggleExpand && (
                        <Button
                            variant="outline"
                            size="sm"
                            className="mb-2 h-8 gap-1.5 border-primary/40 bg-primary/5 px-3 text-primary hover:bg-primary/10 hover:text-primary"
                            onClick={onToggleExpand}
                        >
                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                            {backLabel ?? t('detail.back')}
                        </Button>
                    )}
                    <CardTitle className="font-mono text-base tabular-nums">{order.order_number}</CardTitle>
                    {/* El estado va pegado al paciente y no al número: la pregunta
                        que trae a alguien acá es "¿en qué anda lo de fulano?", no
                        "¿en qué anda la OE-000123?". */}
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="truncate text-sm">
                            <StudyOrderReferralLine
                                patientName={order.patient_name}
                                // En Mis Órdenes el derivador es quien está
                                // mirando: decírselo es redundante.
                                doctorName={scope === 'clinic' ? order.doctor_name ?? order.referring_doctor_name : null}
                            />
                        </p>
                        <StudyOrderStatusBadge status={order.status} />
                        {currentAppointment && (
                            <StudyOrderAppointmentDate
                                order={{ appointment_start: currentAppointment.start_datetime, appointment_sede_name: currentAppointment.sede_name }}
                                onOpen={onViewAppointment && (() => onViewAppointment(order, currentAppointment.id))}
                                className="text-xs"
                            />
                        )}
                        <WhatsappSourceBadge source={order.source} />
                        {/* Quién la revisa: solo en la bandeja de la clínica, que es donde se asigna. */}
                        {STUDY_ORDERS_FEATURES.assign && scope === 'clinic' && order.assigned_to_name && (
                            <span
                                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
                                title={order.assigned_at ? t('assign.assignedAt', { date: formatDateTime(order.assigned_at) }) : undefined}
                            >
                                <UserRound className="h-3 w-3" aria-hidden="true" />
                                {t('actions.reviewedBy', { name: order.assigned_to_name })}
                            </span>
                        )}
                    </div>
                </div>
                {/* Siempre arriba a la derecha: las acciones van en un desplegable para dejarle el
                    ancho a las pestañas; después, pantalla entera y cerrar. */}
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1 max-sm:max-w-[55%]">
                    <StudyOrderNextStep
                        order={order}
                        scope={scope}
                        readOnly={readOnly}
                        onConfirm={onSubmit && (() => onSubmit(order))}
                        onMarkPending={onMarkPending && (() => onMarkPending(order))}
                        onSchedule={onSchedule && (() => onSchedule(order))}
                        onDeliver={onDeliver && (() => onDeliver(order))}
                        onChanged={() => {
                            setReloadKey((k) => k + 1);
                            onReviewChanged?.();
                        }}
                    />
                    {headerActions.length > 0 && (
                        // No modal: varias acciones abren un diálogo de confirmación y, con el menú
                        // modal, Radix puede dejar la página sin poder hacer clic al cerrarlo.
                        <DropdownMenu modal={false}>
                            <DropdownMenuTrigger asChild>
                                <Button size="sm" variant="outline" className="h-8 gap-1.5 px-3">
                                    {t('actions.menu')}
                                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-64">
                                {headerActions.map(({ key, label, icon: Icon, onClick, variant, disabledReason }, index) => (
                                    <React.Fragment key={key}>
                                        {/* Lo destructivo queda abajo, separado del resto. */}
                                        {variant === 'destructive' && index > 0 && headerActions[index - 1].variant !== 'destructive' && (
                                            <DropdownMenuSeparator />
                                        )}
                                        <DropdownMenuItem
                                            onSelect={() => void onClick()}
                                            disabled={!!disabledReason}
                                            className={cn(
                                                'items-start gap-2',
                                                variant === 'destructive' && 'text-destructive focus:bg-destructive/10 focus:text-destructive',
                                            )}
                                        >
                                            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                                            <span className="min-w-0">
                                                <span className="block">{label}</span>
                                                {/* Deshabilitada: el motivo a la vista (un tooltip no sale en un ítem gris). */}
                                                {disabledReason && (
                                                    <span className="block text-xs text-muted-foreground">{disabledReason}</span>
                                                )}
                                            </span>
                                        </DropdownMenuItem>
                                    </React.Fragment>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                    {voiceCommands && !readOnly && (
                        <VoiceCommandButton
                            compact
                            helpId="study-orders.btn.voice"
                            hintKey="detail.studyOrderHint"
                            className="h-8 w-8 border-0 p-0 shadow-none"
                        />
                    )}
                    {/* Expandido, la salida es el "Volver" de arriba a la izquierda. */}
                    {onToggleExpand && !isExpanded && (
                        <Button
                            variant="ghost"
                            size="icon"
                            // En pantallas chicas el panel ya ocupa todo.
                            className="hidden h-8 w-8 text-muted-foreground hover:text-foreground lg:inline-flex"
                            onClick={onToggleExpand}
                            aria-label={t('detail.expand')}
                            title={t('detail.expand')}
                        >
                            <Maximize2 className="h-4 w-4" />
                        </Button>
                    )}
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onClose}
                        aria-label={t('detail.close')}
                        title={t('detail.close')}
                        className={cn(
                            'h-8 w-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive',
                            // Quien tiene su propio "Atrás" no la necesita en pantallas chicas; a pantalla
                            // entera sí, porque ahí no hay "Atrás".
                            closeOnDesktopOnly && !isExpanded && 'max-lg:hidden',
                        )}
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>
            </CardHeader>

            {loadError && (
                <div role="alert" className="mx-4 mb-2 flex items-center gap-3 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1">{t('detail.reloadError')}</span>
                    <Button variant="outline" size="sm" className="h-7 shrink-0" onClick={() => setReloadKey((k) => k + 1)}>{t('board.retry')}</Button>
                </div>
            )}

            <VerticalTabStrip tabs={tabs} activeTabId={activeTab} onTabClick={(tab) => setActiveTab(tab.id)} />

            {/* Revisión ocupa todo el cuerpo: lleva los originales al lado, con su propio scroll. */}
            {activeTab === 'review' && (
                <StudyOrderReviewTab
                    order={order}
                    canReview={canReview}
                    canSeeOriginals={hasOriginals}
                    onChanged={() => {
                        setReloadKey((k) => k + 1);
                        onReviewChanged?.();
                    }}
                />
            )}

            {activeTab !== 'review' && (
                <CardContent className="flex-1 space-y-4 overflow-y-auto pt-4">
                    {activeTab === 'order' && (
                        <div className="space-y-3">
                            {STUDY_ORDERS_FEATURES.review && countPendingBlocking(order.review_items) > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('review')}
                                    className="flex w-full items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-left text-sm transition-colors hover:bg-amber-500/15"
                                >
                                    <ListChecks className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                                    <span>{t('review.banner', { count: countPendingBlocking(order.review_items) })}</span>
                                </button>
                            )}
                            <StudyOrderStepper order={order} />
                            {scope === 'clinic' && order.status !== 'draft' && (
                                <StudyOrderLabReferral orderId={order.id} refreshKey={refreshKey + reloadKey} readOnly={readOnly} />
                            )}
                            <StudyOrderOverview order={order} canOpenPatient={scope === 'clinic' && !readOnly} />
                        </div>
                    )}

                    {activeTab === 'appointments' && (
                        <StudyOrderAppointmentsTab
                            order={order}
                            scope={scope}
                            readOnly={readOnly}
                            onSchedule={onSchedule && (() => onSchedule(order))}
                            onViewAppointment={onViewAppointment && ((id) => onViewAppointment(order, id))}
                        />
                    )}

                    {activeTab === 'sessions' && (
                        <StudyOrderSessionTab
                            order={order}
                            readOnly={readOnly}
                            openRequest={sessionRequest}
                            // Recargar la orden tras guardar: la sesión recién creada
                            // llega con el detalle, no se puede pintar desde el form.
                            onSaved={() => setReloadKey((k) => k + 1)}
                        />
                    )}

                    {activeTab === 'link' && (
                        <StudyOrderBookingLinkTab order={order} />
                    )}

                    {activeTab === 'original' && hasOriginals && <StudyOrderWhatsappTab order={order} />}

                    {/* Chatter: mensajes, notas internas y la bitácora de la orden, en un solo hilo.
                        Apagado (NEXT_PUBLIC_STUDY_ORDER_CHATTER=off), la línea de tiempo de siempre. */}
                    {activeTab === 'activity' && !showChatter && <StudyOrderTimeline events={order.events ?? []} />}
                    {activeTab === 'activity' && showChatter && (
                        <StudyOrderChatter
                            orderId={order.id}
                            variant="embedded"
                            readOnly={readOnly}
                            refreshKey={refreshKey + reloadKey}
                        />
                    )}
                </CardContent>
            )}
        </Card>
    );
}

export default StudyOrderDetailPanel;
