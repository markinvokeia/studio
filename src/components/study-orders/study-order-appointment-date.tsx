'use client';

import * as React from 'react';
import { CalendarClock } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { cn, formatDateTime } from '@/lib/utils';
import type { StudyOrderListItem } from '@/lib/types';

export interface StudyOrderAppointmentDateProps {
    order: Pick<StudyOrderListItem, 'appointment_start' | 'appointment_sede_name'>;
    /** Abre la cita en la agenda. Sin él (sin permiso) la fecha es solo texto. */
    onOpen?: () => void;
    className?: string;
}

/** Evita que tocar la fecha abra además la orden, o empiece a arrastrar su tarjeta del tablero. */
const stop = (e: React.SyntheticEvent) => e.stopPropagation();

/** Fecha de la cita de la orden, con acceso a ella en la agenda; nada si todavía no tiene. */
export function StudyOrderAppointmentDate({ order, onOpen, className }: StudyOrderAppointmentDateProps) {
    const t = useTranslations('StudyOrdersPage');
    if (!order.appointment_start) return null;
    const date = formatDateTime(order.appointment_start);
    const label = [t('appointmentOn', { date }), order.appointment_sede_name].filter(Boolean).join(' · ');
    const base = cn('inline-flex min-w-0 items-center gap-1 whitespace-nowrap text-[11px] font-medium tabular-nums text-foreground', className);
    const content = (
        <>
            <CalendarClock className="h-3 w-3 shrink-0 text-primary" aria-hidden="true" />
            <span className="sr-only">{label}</span>
            <span aria-hidden="true">{date}</span>
        </>
    );
    if (!onOpen) return <span className={base} title={label}>{content}</span>;
    return (
        <button
            type="button"
            className={cn(base, 'rounded-sm text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}
            title={`${label} · ${t('appointmentCard.viewInCalendar')}`}
            onClick={(e) => { e.stopPropagation(); onOpen(); }}
            onPointerDown={stop}
            onMouseDown={stop}
            onTouchStart={stop}
            onKeyDown={stop}
        >
            {content}
            <span className="sr-only">{t('appointmentCard.viewInCalendar')}</span>
        </button>
    );
}
