'use client';

import * as React from 'react';
import { ArrowLeft, CalendarSearch, CircleCheck, ClipboardList, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { useStudyOrderScheduling } from '@/stores/study-order-scheduling-store';

/**
 * Aviso persistente de que hay una operación de agendado en curso para una
 * orden de estudio.
 *
 * Se muestra mientras el store tenga contexto, así que sigue visible aunque el
 * operario cierre el diálogo, cambie de sede o se mueva por el calendario. El
 * botón "Cancelar operación" es la única forma de sacarlo: además de ocultar el
 * cartel, corta la vinculación automática de la cita con la orden.
 */
export function StudyOrderSchedulingBanner() {
    const t = useTranslations('StudyOrdersPage.scheduling');
    const router = useRouter();
    const { context, finished, viewing, clear, dismissFinished, dismissViewing } = useStudyOrderScheduling();
    // El "listo" y el "viendo la cita" son de esta visita a la agenda: al salir de ella (por el
    // botón o por el menú) se van.
    React.useEffect(() => () => {
        const store = useStudyOrderScheduling.getState();
        store.dismissFinished();
        store.dismissViewing();
    }, []);

    // La cita ya quedó atada: se confirma y se ofrece volver a las órdenes como estaban.
    if (!context && finished) {
        return (
            <div
                role="status"
                className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 dark:border-emerald-900/50 dark:bg-emerald-950/30"
            >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                    <CircleCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="min-w-0 flex-1 text-sm">
                    {t.rich('finished', {
                        order: () => <span className="font-mono font-semibold">{finished.orderNumber}</span>,
                        patient: () => <span className="font-medium">{finished.patientName}</span>,
                    })}
                </p>
                {finished.returnTo && (
                    <Button
                        size="sm"
                        className="shrink-0"
                        onClick={() => {
                            const to = finished.returnTo!;
                            dismissFinished();
                            router.push(to);
                        }}
                    >
                        <ArrowLeft className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        {t('backToOrders')}
                    </Button>
                )}
                <Button variant="ghost" size="icon" onClick={dismissFinished} className="h-8 w-8 shrink-0" aria-label={t('dismiss')} title={t('dismiss')}>
                    <X className="h-4 w-4" aria-hidden="true" />
                </Button>
            </div>
        );
    }

    // Se vino a mirar la cita de una orden: se ofrece volver a ella como estaba.
    if (!context && viewing) {
        return (
            <div
                role="status"
                className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border bg-muted/40 px-3 py-2"
            >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                    <CalendarSearch className="h-4 w-4" aria-hidden="true" />
                </span>
                <p className="min-w-[12rem] flex-1 text-sm">
                    {t.rich('viewing', {
                        order: () => <span className="font-mono font-semibold">{viewing.orderNumber}</span>,
                        patient: () => <span className="font-medium">{viewing.patientName}</span>,
                    })}
                </p>
                {viewing.returnTo && (
                    <Button variant="outline" size="sm" onClick={() => router.push(viewing.returnTo!)} className="shrink-0">
                        <ArrowLeft className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                        {t('backToOrders')}
                    </Button>
                )}
                <Button variant="ghost" size="icon" onClick={dismissViewing} className="h-8 w-8 shrink-0" aria-label={t('dismiss')} title={t('dismiss')}>
                    <X className="h-4 w-4" aria-hidden="true" />
                </Button>
            </div>
        );
    }

    if (!context) return null;

    return (
        <div
            role="status"
            className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2"
        >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="min-w-0 flex-1 text-sm">
                {t.rich('active', {
                    order: () => <span className="font-mono font-semibold">{context.orderNumber}</span>,
                    patient: () => <span className="font-medium">{context.patientName}</span>,
                })}
            </p>
            {/* Volver sin agendar: la operación sigue en pie (el aviso vuelve a aparecer en la agenda). */}
            {context.returnTo && (
                <Button variant="outline" size="sm" onClick={() => router.push(context.returnTo!)} className="shrink-0">
                    <ArrowLeft className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                    {t('backToOrders')}
                </Button>
            )}
            <Button variant="ghost" size="sm" onClick={clear} className="shrink-0">
                <X className="mr-1.5 h-3.5 w-3.5" />
                {t('cancelOperation')}
            </Button>
        </div>
    );
}

export default StudyOrderSchedulingBanner;
