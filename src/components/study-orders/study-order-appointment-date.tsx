'use client';

import { CalendarClock } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn, formatDateTime } from '@/lib/utils';
import type { StudyOrderListItem } from '@/lib/types';

/** Fecha de la cita de la orden; nada si todavía no tiene. */
export function StudyOrderAppointmentDate({ order, className }: { order: StudyOrderListItem; className?: string }) {
    const t = useTranslations('StudyOrdersPage');
    if (!order.appointment_start) return null;
    const date = formatDateTime(order.appointment_start);
    const label = [t('appointmentOn', { date }), order.appointment_sede_name].filter(Boolean).join(' · ');
    return (
        <span className={cn('inline-flex min-w-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium tabular-nums text-foreground', className)} title={label}>
            <CalendarClock className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
            <span className="sr-only">{label}</span>
            <span aria-hidden="true">{date}</span>
        </span>
    );
}
