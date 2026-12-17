'use client';

import * as React from 'react';
import { CalendarPlus, ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

import { StudyOrderAppointmentCard } from './study-order-appointment-card';

import { usePermissions } from '@/hooks/usePermissions';
import { cn } from '@/lib/utils';

import { STUDY_ORDERS_PERMISSIONS } from '@/constants/permissions';
import type { StudyOrder, StudyOrderAppointment } from '@/lib/types';

/** Citas que ya no van a pasar: van aparte y plegadas. */
const CLOSED = new Set(['cancelled', 'no_show', 'deleted']);
/** Citas atendidas. */
const DONE = new Set(['completed', 'attended_late']);

/** Estados en los que todavía tiene sentido agendar lo que falta. */
const SCHEDULABLE = new Set(['confirmed', 'pending_scheduling', 'scheduled', 'patient_present', 'in_execution']);

const startOf = (a: StudyOrderAppointment) => a.start_datetime.replace('Z', '');

export interface StudyOrderAppointmentsTabProps {
    order: StudyOrder;
    scope: 'mine' | 'clinic';
    readOnly?: boolean;
    /** Agendar los estudios que faltan (lo resuelve la bandeja). */
    onSchedule?: () => void;
    /** Abrir una cita en la agenda (lo resuelve la bandeja; sin permiso de agenda no viene). */
    onViewAppointment?: (appointmentId: string) => void;
}

/**
 * Pestaña Citas del detalle de la orden.
 *
 * Arriba, el avance de la orden en números (estudios, agendados, atendidos, sin agendar) y los
 * estudios que todavía no tienen cita, con el atajo para agendarlos. Debajo, las citas agrupadas:
 * próximas (de la más cercana a la más lejana), atendidas y, plegadas, las canceladas o ausentes.
 */
export function StudyOrderAppointmentsTab({ order, scope, readOnly = false, onSchedule, onViewAppointment }: StudyOrderAppointmentsTabProps) {
    const t = useTranslations('StudyOrdersPage');
    const { hasPermission } = usePermissions();

    const items = React.useMemo(() => order.items.filter((i) => !i.is_cancelled), [order.items]);
    const completed = items.filter((i) => i.is_completed).length;
    const scheduled = items.filter((i) => i.is_scheduled && !i.is_completed).length;
    const pending = items.filter((i) => !i.is_scheduled && !i.is_completed);

    const groups = React.useMemo(() => {
        const all = order.appointments ?? [];
        const upcoming = all.filter((a) => !CLOSED.has(a.status) && !DONE.has(a.status))
            .sort((a, b) => startOf(a).localeCompare(startOf(b)));
        const done = all.filter((a) => DONE.has(a.status))
            .sort((a, b) => startOf(b).localeCompare(startOf(a)));
        const closed = all.filter((a) => CLOSED.has(a.status))
            .sort((a, b) => startOf(b).localeCompare(startOf(a)));
        return { upcoming, done, closed, total: all.length };
    }, [order.appointments]);

    const canSchedule = !readOnly && scope === 'clinic' && !!onSchedule
        && SCHEDULABLE.has(order.status) && pending.length > 0
        && hasPermission(STUDY_ORDERS_PERMISSIONS.SCHEDULE);

    const stats: Array<{ key: string; value: number; tone?: string }> = [
        { key: 'studies', value: items.length },
        { key: 'scheduled', value: scheduled, tone: 'text-primary' },
        { key: 'completed', value: completed, tone: 'text-emerald-600 dark:text-emerald-400' },
        { key: 'pending', value: pending.length, tone: pending.length > 0 ? 'text-amber-600 dark:text-amber-400' : undefined },
    ];

    return (
        <div className="space-y-5">
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {stats.map((stat) => (
                    <div key={stat.key} className="rounded-lg border px-3 py-2">
                        <dt className="text-[11px] text-muted-foreground">{t(`appointmentsTab.stats.${stat.key}`)}</dt>
                        <dd className={cn('text-lg font-semibold tabular-nums', stat.tone)}>{stat.value}</dd>
                    </div>
                ))}
            </dl>

            {pending.length > 0 && (
                <section className="space-y-2 rounded-lg border border-amber-300/70 bg-amber-50/60 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold">{t('appointmentsTab.pendingTitle', { count: pending.length })}</h4>
                        {canSchedule && (
                            <Button size="sm" className="h-8 gap-1.5" onClick={onSchedule}>
                                <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                                {t('actions.schedule')}
                            </Button>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                        {pending.map((item) => (
                            <Badge key={item.id} variant="outline" className="bg-background font-normal">
                                {item.service_name}
                                {item.quantity > 1 && <span className="ml-1 opacity-60">×{item.quantity}</span>}
                            </Badge>
                        ))}
                    </div>
                </section>
            )}

            {groups.total === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">{t('appointmentCard.none')}</p>
            )}

            <Group title={t('appointmentsTab.upcoming')} appointments={groups.upcoming} onView={onViewAppointment} />
            <Group title={t('appointmentsTab.done')} appointments={groups.done} onView={onViewAppointment} />

            {groups.closed.length > 0 && (
                <Collapsible>
                    <CollapsibleTrigger className="group flex w-full items-center gap-2 text-left">
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {t('appointmentsTab.closed')}
                        </h4>
                        <span className="text-xs tabular-nums text-muted-foreground">{groups.closed.length}</span>
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-2 pt-2">
                        {groups.closed.map((appointment) => (
                            <StudyOrderAppointmentCard
                                key={appointment.id}
                                appointment={appointment}
                                muted
                                // Las canceladas no están en la agenda.
                                onView={onViewAppointment && appointment.status === 'no_show' ? () => onViewAppointment(appointment.id) : undefined}
                            />
                        ))}
                    </CollapsibleContent>
                </Collapsible>
            )}
        </div>
    );
}

function Group({ title, appointments, onView }: { title: string; appointments: StudyOrderAppointment[]; onView?: (appointmentId: string) => void }) {
    if (appointments.length === 0) return null;
    return (
        <section className="space-y-2">
            <div className="flex items-center gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4>
                <span className="text-xs tabular-nums text-muted-foreground">{appointments.length}</span>
            </div>
            {appointments.map((appointment) => (
                <StudyOrderAppointmentCard key={appointment.id} appointment={appointment} onView={onView && (() => onView(appointment.id))} />
            ))}
        </section>
    );
}

export default StudyOrderAppointmentsTab;
