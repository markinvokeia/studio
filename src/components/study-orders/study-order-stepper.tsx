'use client';

import * as React from 'react';
import { ArrowRight, CalendarPlus, Check, ChevronDown, Hourglass, PackageCheck, Play, Undo2, UserCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
    AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { StageStepper } from '@/components/ui/stage-stepper';

import { countPendingBlocking } from './study-order-review-list';

import { BUSINESS_CONFIG_PERMISSIONS, STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';
import { STUDY_ORDER_PATH, STUDY_ORDER_STATUSES } from '@/constants/study-order-status';
import { useAppointmentStatus } from '@/hooks/use-appointment-status';
import { usePermissions } from '@/hooks/usePermissions';
import { useVoiceDetailActions } from '@/hooks/use-voice-detail-actions';
import { cn, formatDisplayDate, toLocalISOString } from '@/lib/utils';
import { STUDY_ORDER_DETAIL_VOICE_DOMAIN } from '@/lib/voice/commands/detail-status';
import type { VoiceDetailActionMode } from '@/lib/voice/detail-actions';
import type {
    Appointment, AppointmentStatus, StudyOrder, StudyOrderAppointment, StudyOrderEvent, StudyOrderStatus,
} from '@/lib/types';

/**
 * Las etapas de la orden en una línea (pestaña Orden) y el botón del paso siguiente (cabecera). Quién hizo cada cambio y cuándo
 * está en Actividad.
 *
 * De Paciente presente a Estudio completado el botón cambia la CITA y la orden la sigue: así la
 * agenda y la orden no pueden decir cosas distintas.
 */

/** Eventos anteriores a `status_changed` que equivalen a llegar a un estado. */
const LEGACY_EVENT_STATUS: Partial<Record<StudyOrderEvent['event_type'], StudyOrderStatus>> = {
    created: 'draft',
    submitted: 'confirmed',
    completed: 'completed',
    cancelled: 'cancelled',
};

/** La última vez que la orden llegó a cada estado. */
function lastEntryByStatus(events: StudyOrderEvent[]): Map<StudyOrderStatus, StudyOrderEvent> {
    const map = new Map<StudyOrderStatus, StudyOrderEvent>();
    for (const event of events) {
        const status = event.event_type === 'status_changed'
            ? (event.metadata?.to as StudyOrderStatus | undefined)
            : LEGACY_EVENT_STATUS[event.event_type];
        if (status) map.set(status, event);
    }
    return map;
}

interface StepAction {
    key: string;
    label: string;
    icon: React.ElementType;
    run: () => unknown;
    disabledReason?: string;
    /** Para los comandos de voz: qué acción es y si cambia al toque, abre un diálogo o lleva a otra pantalla. */
    voiceKey: string;
    voiceMode: VoiceDetailActionMode;
}

/** Un cambio de cita que espera confirmación porque la cita no es de hoy. */
interface PendingMove {
    appointment: StudyOrderAppointment;
    to: AppointmentStatus;
}

const WAITING: AppointmentStatus[] = ['pending', 'scheduled', 'confirmed'];
const PRESENT: AppointmentStatus[] = ['arrived', 'arrived_late'];
const EXECUTING: AppointmentStatus[] = ['in_progress', 'attended_late'];

/** `HH:mm` sin pasar por Date: el string viene sin zona y convertirlo la corre. */
const timeOf = (iso: string) => (iso.replace('Z', '').split(/[T ]/)[1] ?? '').slice(0, 5);

/** La línea de etapas. */
export function StudyOrderStepper({ order }: { order: StudyOrder }) {
    const t = useTranslations('StudyOrdersPage');

    const entries = React.useMemo(() => lastEntryByStatus(order.events ?? []), [order.events]);
    const isCancelled = order.status === 'cancelled';
    const cancelledEvent = entries.get('cancelled');
    // Cancelada: hasta dónde había llegado, según el último cambio de estado.
    const reached = (isCancelled ? cancelledEvent?.metadata?.from : order.status) as StudyOrderStatus | undefined;
    const currentIndex = STUDY_ORDER_STATUSES.indexOf(reached ?? 'draft');

    return (
        <StageStepper
            // Otra orden: la línea vuelve a centrarse en su etapa.
            key={order.id}
            title={t('progress.title')}
            stages={STUDY_ORDER_PATH.map((status) => ({
                id: status,
                label: t(`status.${status}`),
                // Agenda pendiente se puede saltear: si no pasó por ahí, no se marca como hecha.
                skipped: status === 'pending_scheduling' && !entries.has(status),
            }))}
            currentIndex={currentIndex}
            cancelled={isCancelled ? { label: t('status.cancelled'), reason: order.cancellation_reason } : null}
        />
    );
}

export interface StudyOrderNextStepProps {
    order: StudyOrder;
    scope: 'clinic' | 'mine';
    readOnly?: boolean;
    /** Abre el diálogo de confirmar. */
    onConfirm?: () => void;
    /** Cambia al toque: la promesa resuelve `true` si se aplicó. */
    onMarkPending?: () => unknown;
    onSchedule?: () => void;
    /** Abre el diálogo de entregar. */
    onDeliver?: () => void;
    /** Cambió una cita: hay que volver a pedir la orden. */
    onChanged: () => void;
}

/** El botón del paso siguiente, con las alternativas y volver atrás en el desplegable. */
export function StudyOrderNextStep({
    order, scope, readOnly = false, onConfirm, onMarkPending, onSchedule, onDeliver, onChanged,
}: StudyOrderNextStepProps) {
    const t = useTranslations('StudyOrdersPage');
    const { hasPermission } = usePermissions();
    const { updateStatus, isUpdating } = useAppointmentStatus({ onSuccess: onChanged });
    const [pendingMove, setPendingMove] = React.useState<PendingMove | null>(null);

    const applyMove = ({ appointment, to }: PendingMove) => {
        return updateStatus({
            appointment: {
                id: appointment.id,
                status: appointment.status,
                googleEventId: appointment.google_event_id ?? undefined,
                calendar_source_id: appointment.calendar_source_id ?? undefined,
                patientId: order.patient_id,
                patientName: order.patient_name,
            } as unknown as Appointment,
            newStatus: to,
        });
    };

    const isToday = (appointment: StudyOrderAppointment) =>
        appointment.start_datetime.slice(0, 10) === toLocalISOString(new Date()).slice(0, 10);

    /** La cita de hoy cambia al toque; la de otro día pregunta antes (diálogo). */
    const requestMove = (move: PendingMove) => {
        if (isToday(move.appointment)) return applyMove(move);
        setPendingMove(move);
        return undefined;
    };

    // ── Qué se puede hacer ahora ─────────────────────────────────────────────
    const forward: StepAction[] = [];
    const back: StepAction[] = [];

    if (!readOnly) {
        const isClinic = scope === 'clinic';
        const appointments = order.appointments ?? [];
        const activeItems = order.items.filter((i) => !i.is_cancelled);
        const hasUnscheduled = activeItems.some((i) => !i.is_scheduled);
        const canMoveAppointments = isClinic && hasPermission(BUSINESS_CONFIG_PERMISSIONS.APPOINTMENT_STATUS_UPDATE);

        /** Una acción por cita; con más de una, cada etiqueta dice cuál. */
        const appointmentActions = (
            from: AppointmentStatus[], to: AppointmentStatus, label: string, icon: React.ElementType, voiceKey: string,
        ): StepAction[] => {
            if (!canMoveAppointments) return [];
            const candidates = appointments.filter((a) => from.includes(a.status));
            return candidates.map((appointment) => ({
                key: `${to}-${appointment.id}`,
                label: candidates.length > 1
                    ? t('stepper.forAppointment', {
                        action: label,
                        date: `${formatDisplayDate(appointment.start_datetime)} ${timeOf(appointment.start_datetime)}`,
                    })
                    : label,
                icon,
                run: () => requestMove({ appointment, to }),
                voiceKey,
                voiceMode: isToday(appointment) ? 'direct' : 'dialog',
            }));
        };
        const arrive = () => appointmentActions(WAITING, 'arrived', t('stepper.arrive'), UserCheck, 'arrive');
        const start = () => appointmentActions(PRESENT, 'in_progress', t('stepper.start'), Play, 'start');
        const finish = () => appointmentActions(EXECUTING, 'completed', t('stepper.finish'), Check, 'finish');
        const schedule: StepAction[] = isClinic && hasUnscheduled && onSchedule && hasPermission(STUDY_ORDERS_PERMISSIONS.SCHEDULE)
            ? [{ key: 'schedule', label: t('actions.schedule'), icon: CalendarPlus, run: onSchedule, voiceKey: 'schedule', voiceMode: 'navigate' }]
            : [];

        switch (order.status) {
            case 'draft': {
                const blocking = countPendingBlocking(order.review_items);
                if (onConfirm && hasPermission(STUDY_ORDERS_PERMISSIONS.SUBMIT)) {
                    forward.push({
                        key: 'confirm', label: t('actions.submit'), icon: Check, run: onConfirm, voiceKey: 'confirm', voiceMode: 'dialog',
                        disabledReason: blocking > 0 ? t('review.submitBlocked', { count: blocking }) : undefined,
                    });
                }
                break;
            }
            case 'confirmed':
                forward.push(...schedule);
                if (isClinic && onMarkPending
                    && (hasPermission(STUDY_ORDERS_PERMISSIONS.SCHEDULE) || hasPermission(STUDY_ORDERS_PERMISSIONS.ACKNOWLEDGE))) {
                    forward.push({ key: 'pending', label: t('actions.markPending'), icon: Hourglass, run: onMarkPending, voiceKey: 'pending', voiceMode: 'direct' });
                }
                break;
            case 'pending_scheduling':
                forward.push(...schedule, ...arrive());
                break;
            case 'scheduled':
                forward.push(...arrive());
                break;
            case 'patient_present':
                forward.push(...start(), ...arrive());
                back.push(...appointmentActions(PRESENT, 'confirmed', t('stepper.undoArrive'), Undo2, 'undoArrive'));
                break;
            case 'in_execution':
                forward.push(...finish(), ...start(), ...arrive(), ...schedule);
                back.push(...appointmentActions(EXECUTING, 'arrived', t('stepper.undoStart'), Undo2, 'undoStart'));
                break;
            case 'completed':
                if (isClinic && onDeliver && hasPermission(STUDY_ORDERS_PERMISSIONS.DELIVER)) {
                    forward.push({ key: 'deliver', label: t('actions.deliver'), icon: PackageCheck, run: onDeliver, voiceKey: 'deliver', voiceMode: 'dialog' });
                }
                back.push(...appointmentActions(['completed'], 'in_progress', t('stepper.undoFinish'), Undo2, 'undoFinish'));
                break;
        }
    }

    // Lo mismo, para cambiar el estado por voz desde el detalle.
    useVoiceDetailActions(STUDY_ORDER_DETAIL_VOICE_DOMAIN, readOnly ? null : {
        targetId: order.id,
        title: order.order_number,
        actions: [...forward, ...back].map((a) => ({
            key: a.voiceKey, label: a.label, mode: a.voiceMode, run: a.run, disabledReason: a.disabledReason,
        })),
    });

    const [primary, ...rest] = forward;
    const PrimaryIcon = primary?.icon ?? ArrowRight;
    const hasMenu = rest.length > 0 || back.length > 0;

    return (
        <>
            {(primary || hasMenu) && (
                <div className="flex items-center">
                    <div className="flex items-center gap-1">
                        {primary && (
                            <Button
                                size="sm"
                                className="h-8 px-3"
                                loading={isUpdating}
                                disabled={!!primary.disabledReason}
                                title={primary.disabledReason ?? t('stepper.next')}
                                onClick={() => void primary.run()}
                                data-testid="study-order-next-step"
                            >
                                {!isUpdating && <PrimaryIcon className="mr-2 h-4 w-4" aria-hidden="true" />}
                                {primary.label}
                            </Button>
                        )}
                        {hasMenu && (
                            <DropdownMenu modal={false}>
                                <DropdownMenuTrigger asChild>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className={cn('h-8', primary ? 'px-2' : 'px-3')}
                                        disabled={isUpdating}
                                        aria-label={t('stepper.more')}
                                        title={t('stepper.more')}
                                    >
                                        {!primary && t('stepper.more')}
                                        <ChevronDown className={cn('h-4 w-4', !primary && 'ml-1.5')} aria-hidden="true" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-72">
                                    {rest.map(({ key, label, icon: Icon, run }) => (
                                        <DropdownMenuItem key={key} onSelect={() => void run()} className="gap-2">
                                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                            {label}
                                        </DropdownMenuItem>
                                    ))}
                                    {rest.length > 0 && back.length > 0 && <DropdownMenuSeparator />}
                                    {back.map(({ key, label, icon: Icon, run }) => (
                                        <DropdownMenuItem key={key} onSelect={() => void run()} className="gap-2 text-muted-foreground">
                                            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                            {label}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        )}
                    </div>
                </div>
            )}

            <AlertDialog open={!!pendingMove} onOpenChange={(open) => !open && setPendingMove(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>{t('stepper.otherDay.title')}</AlertDialogTitle>
                        <AlertDialogDescription>
                            {pendingMove && t('stepper.otherDay.description', {
                                date: `${formatDisplayDate(pendingMove.appointment.start_datetime)} ${timeOf(pendingMove.appointment.start_datetime)}`,
                            })}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>{t('stepper.otherDay.cancel')}</AlertDialogCancel>
                        <AlertDialogAction
                            onClick={() => {
                                if (pendingMove) applyMove(pendingMove);
                                setPendingMove(null);
                            }}
                        >
                            {t('stepper.otherDay.confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

export default StudyOrderStepper;
