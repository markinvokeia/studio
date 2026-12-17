'use client';

import * as React from 'react';
import { format } from 'date-fns';
import {
    CalendarSearch, ChevronDown, Clock, MapPin, StickyNote, Stethoscope, User,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

import { getDateFnsLocale } from '@/lib/locale';
import { cn, formatDateTime } from '@/lib/utils';
import type { StudyOrderAppointment } from '@/lib/types';

/**
 * Una cita de la orden, compacta: cuándo (bloque de fecha a la izquierda), a qué hora, dónde, con
 * quién y qué estudios. Lo que se mira menos (notas, sesión clínica, motivo de cancelación, datos
 * de registro) queda en "Detalles", plegado.
 *
 * Es sólo lectura: editar sigue siendo trabajo del calendario, que es donde se ven los huecos y
 * los choques.
 */

/** `HH:mm` sin pasar por Date: el string viene sin zona y convertirlo la corre. */
function timeOf(iso: string): string {
    return (iso.replace('Z', '').split('T')[1] ?? '').slice(0, 5);
}

/** La fecha de pared de la cita, sin zona: se quita la `Z` para no correr el día. */
function wallDate(iso: string): Date {
    return new Date(iso.replace('Z', ''));
}

function durationMinutes(start: string, end: string): number {
    const a = wallDate(start);
    const b = wallDate(end);
    return Math.max(0, Math.round((b.getTime() - a.getTime()) / 60000));
}

const STATUS_TONE: Record<string, 'default' | 'secondary' | 'destructive' | 'success' | 'outline'> = {
    scheduled: 'secondary',
    confirmed: 'default',
    arrived: 'default',
    in_progress: 'default',
    completed: 'success',
    attended_late: 'success',
    cancelled: 'destructive',
    no_show: 'destructive',
    deleted: 'destructive',
};

export interface StudyOrderAppointmentCardProps {
    appointment: StudyOrderAppointment;
    /** Cancelada o ausente: se atenúa para que no compita con las vigentes. */
    muted?: boolean;
    /** Abre la cita en la agenda. Sin él no se ofrece. */
    onView?: () => void;
}

export function StudyOrderAppointmentCard({ appointment, muted = false, onView }: StudyOrderAppointmentCardProps) {
    // Etiquetas propias en vez de las del módulo de citas: depender del árbol de claves de otro
    // módulo hace que renombrar allá rompa esto sin aviso.
    const t = useTranslations('StudyOrdersPage');
    const tStatus = useTranslations('AppointmentStatus');
    const locale = useLocale();
    const dateLocale = getDateFnsLocale(locale);

    const start = wallDate(appointment.start_datetime);
    const validStart = !Number.isNaN(start.getTime());
    const minutes = durationMinutes(appointment.start_datetime, appointment.end_datetime);
    const services = appointment.services ?? [];
    const place = [appointment.sede_name, appointment.calendar_name].filter(Boolean).join(' · ');
    const hasCancellation = !!(appointment.cancellation_reason || appointment.cancellation_note);
    const hasDetails = !!appointment.notes || !!appointment.session || hasCancellation || !!appointment.summary;
    const accent = appointment.color || 'hsl(var(--primary))';

    return (
        <article className={cn('flex overflow-hidden rounded-lg border bg-card', muted && 'opacity-75')}>
            {/* Bloque de fecha con el color de la cita: el mismo dato que usa el calendario. */}
            <div
                className="flex w-16 shrink-0 flex-col items-center justify-center gap-0.5 border-r py-2 text-center"
                style={{ boxShadow: `inset 3px 0 0 ${accent}` }}
            >
                {validStart ? (
                    <>
                        <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                            {format(start, 'EEE', { locale: dateLocale })}
                        </span>
                        <span className="text-xl font-semibold leading-none tabular-nums">{format(start, 'd')}</span>
                        <span className="text-[10px] uppercase text-muted-foreground">
                            {format(start, 'MMM yyyy', { locale: dateLocale })}
                        </span>
                    </>
                ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                )}
            </div>

            <div className="min-w-0 flex-1 space-y-2 p-3">
                <header className="flex flex-wrap items-start justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-semibold tabular-nums">
                        <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        {timeOf(appointment.start_datetime)}–{timeOf(appointment.end_datetime)}
                        {minutes > 0 && (
                            <span className="font-normal text-muted-foreground">· {t('appointmentCard.minutes', { minutes })}</span>
                        )}
                    </p>
                    <Badge variant={STATUS_TONE[appointment.status] ?? 'outline'} className="shrink-0">
                        {tStatus(appointment.status)}
                    </Badge>
                </header>

                <div className="space-y-1 text-xs text-muted-foreground">
                    {place && (
                        <p className="flex items-center gap-1.5" title={t('appointmentCard.place')}>
                            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{place}</span>
                        </p>
                    )}
                    {appointment.doctor_name && (
                        <p className="flex items-center gap-1.5" title={t('appointmentCard.doctor')}>
                            <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{appointment.doctor_name}</span>
                        </p>
                    )}
                </div>

                {services.length > 0 && (
                    <div className="flex flex-wrap gap-1.5" aria-label={t('appointmentCard.services')}>
                        {services.map((service) => (
                            <Badge key={service.id} variant="outline" className="font-normal">
                                {service.name}
                                {service.duration_minutes ? (
                                    <span className="ml-1 opacity-60">{service.duration_minutes}′</span>
                                ) : null}
                            </Badge>
                        ))}
                    </div>
                )}

                {/* Por qué se cayó, a la vista: sin esto una cita cancelada es un badge rojo sin explicación. */}
                {hasCancellation && (
                    <p className="text-xs text-destructive">
                        {appointment.cancellation_reason}
                        {appointment.cancellation_note && (
                            <span className="italic text-muted-foreground"> — {appointment.cancellation_note}</span>
                        )}
                    </p>
                )}

                {appointment.session && (
                    <p className="flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                        <Stethoscope className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {t('appointmentCard.sessionRegistered')}
                    </p>
                )}

                {hasDetails && (
                    <Collapsible>
                        <CollapsibleTrigger className="group flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
                            {t('appointmentCard.details')}
                            <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
                        </CollapsibleTrigger>
                        <CollapsibleContent className="space-y-2 pt-2">
                            {appointment.summary && (
                                <p className="text-xs">
                                    <span className="text-muted-foreground">{t('appointmentCard.summary')}: </span>
                                    {appointment.summary}
                                </p>
                            )}
                            {appointment.notes && (
                                <div className="flex items-start gap-2 rounded-md bg-muted/50 p-2">
                                    <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                                    <p className="whitespace-pre-wrap text-xs">{appointment.notes}</p>
                                </div>
                            )}
                            {appointment.session && (
                                <div className="space-y-0.5 rounded-md border p-2">
                                    <p className="text-xs font-medium">{t('appointmentCard.session')}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {appointment.session.doctor_name}
                                        {appointment.session.fecha_sesion && ` · ${formatDateTime(appointment.session.fecha_sesion)}`}
                                    </p>
                                    {appointment.session.procedimiento_realizado && (
                                        <p className="text-xs">{appointment.session.procedimiento_realizado}</p>
                                    )}
                                    {appointment.session.diagnostico && (
                                        <p className="text-xs italic text-muted-foreground">{appointment.session.diagnostico}</p>
                                    )}
                                </div>
                            )}
                        </CollapsibleContent>
                    </Collapsible>
                )}

                <footer className="flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                    <span>#{appointment.id}</span>
                    {appointment.created_at && (
                        <span>{t('appointmentCard.createdAt', { date: formatDateTime(appointment.created_at) })}</span>
                    )}
                    {appointment.imported_from_google && <span>{t('appointmentCard.fromGoogle')}</span>}
                </footer>

                {onView && (
                    <Button variant="outline" size="sm" className="h-8 gap-1.5" data-help-id="study-orders.btn.view-in-calendar" onClick={onView}>
                        <CalendarSearch className="h-4 w-4" aria-hidden="true" />
                        {t('appointmentCard.viewInCalendar')}
                    </Button>
                )}
            </div>
        </article>
    );
}

export default StudyOrderAppointmentCard;
