'use client';

import * as React from 'react';
import { Check, CircleAlert, CircleCheck, LocateFixed, RotateCcw, ScanText, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

import { hasSource, useReviewActions, useReviewLocate } from './review-locate';

import { cn } from '@/lib/utils';
import type { StudyOrderReviewItem, StudyOrderReviewStatus } from '@/lib/types';

/**
 * Marca junto a un dato de la orden que salió de leer el papel (carga asistida o WhatsApp). El
 * ícono dice en qué estado está el dato y, al tocarlo, una tarjeta muestra qué se leyó, con qué
 * dónde, y deja marcarlo desde ahí mismo (la confianza del modelo es interna: no se muestra):
 *
 *   rojo      ilegible o muy dudoso (en la carga asistida no deja guardar)
 *   ámbar     dudoso
 *   verde     ya revisado (confirmado, corregido o descartado; también si se cambió el dato)
 *   neutro    leído con confianza: solo informa que el dato salió de la foto
 *
 * Si se sabe dónde se leyó el dato, tocar la marca abre el visor en ese lugar (con la tarjeta para
 * corregirlo); si no, muestra la tarjeta. No hay "Corregido": cambiar el dato ya lo marca así.
 * Sin marcas no muestra nada.
 * `data-review-marks` lleva los ids, para que el formulario pueda ir hasta la marca.
 */
export interface ReviewFlagProps {
    items?: StudyOrderReviewItem[] | null;
    className?: string;
}

type FlagState = 'error' | 'warn' | 'done' | 'ok';

function flagState(items: StudyOrderReviewItem[]): FlagState {
    const pending = items.filter((i) => i.status === 'pending' && i.level !== 'ok');
    if (pending.some((i) => i.level === 'error')) return 'error';
    if (pending.length > 0) return 'warn';
    return items.some((i) => i.level !== 'ok') ? 'done' : 'ok';
}

const STATE_ICON: Record<FlagState, React.ElementType> = {
    error: CircleAlert,
    warn: TriangleAlert,
    done: CircleCheck,
    ok: ScanText,
};

const STATE_CLASS: Record<FlagState, string> = {
    error: 'text-destructive',
    warn: 'text-amber-600 dark:text-amber-400',
    done: 'text-emerald-600 dark:text-emerald-400',
    ok: 'text-muted-foreground/70',
};

export function ReviewFlag({ items, className }: ReviewFlagProps) {
    const t = useTranslations('StudyOrdersPage.review');
    const locate = useReviewLocate();
    const actions = useReviewActions();
    const [open, setOpen] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    if (!items || items.length === 0) return null;

    const state = flagState(items);
    const Icon = STATE_ICON[state];
    const title = state === 'error' ? t('levelError')
        : state === 'warn' ? (items.some((i) => i.level) ? t('levelWarn') : t('flag'))
            : state === 'done' ? t('marker.done')
                : t('marker.read');
    const pending = items.filter((i) => i.status === 'pending' && i.level !== 'ok');
    const resolved = items.filter((i) => i.status !== 'pending' && i.level !== 'ok');
    // Lo pendiente primero: es lo que hay que ir a corregir.
    const located = locate ? pending.find(hasSource) ?? items.find(hasSource) : undefined;

    const markAll = async (targets: StudyOrderReviewItem[], status: StudyOrderReviewStatus) => {
        if (!actions || targets.length === 0) return;
        setBusy(true);
        try {
            if (actions.markMany) await actions.markMany(targets.map((i) => i.id), status);
            else for (const item of targets) await actions.mark(item, status);
            if (status !== 'pending') setOpen(false);
        } finally {
            setBusy(false);
        }
    };

    return (
        <Popover
            open={open}
            onOpenChange={(next) => {
                // Si se sabe dónde se leyó, la marca abre directamente el visor en ese lugar, con la
                // tarjeta para corregir o confirmar el dato ahí mismo. Si no, la tarjeta de siempre.
                if (next && located && locate) { locate(located); return; }
                setOpen(next);
            }}
        >
            <PopoverTrigger asChild>
                <button
                    type="button"
                    data-review-marks={items.map((i) => i.id).join(' ')}
                    className={cn(
                        'inline-flex shrink-0 items-center rounded-full align-middle transition-opacity hover:opacity-80',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        // Más superficie para el dedo sin agrandar el ícono.
                        '[@media(pointer:coarse)]:-m-1.5 [@media(pointer:coarse)]:p-1.5',
                        STATE_CLASS[state],
                        className,
                    )}
                    aria-label={`${title}: ${items.map((i) => i.label).join('; ')}`}
                    title={title}
                    onClick={(e) => e.stopPropagation()}
                >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-72 space-y-2 p-3 text-xs" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-1.5">
                    <Icon className={cn('h-4 w-4 shrink-0', STATE_CLASS[state])} aria-hidden="true" />
                    <p className="min-w-0 flex-1 text-sm font-medium">{title}</p>
                    {located && locate && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="-my-1 -mr-1 h-7 w-7 shrink-0 text-primary [@media(pointer:coarse)]:h-9 [@media(pointer:coarse)]:w-9"
                            onClick={() => { setOpen(false); locate(located); }}
                            aria-label={t('marker.locate')}
                            title={t('marker.locate')}
                        >
                            <LocateFixed className="h-4 w-4" aria-hidden="true" />
                        </Button>
                    )}
                </div>

                <ul className="space-y-1.5">
                    {items.map((item) => (
                        <li key={item.id} className="space-y-0.5">
                            {/* `label` y `detail` vienen de la lectura: van tal cual. */}
                            <p className="break-words text-muted-foreground">{item.label}</p>
                            {item.value_read && (
                                <p className="break-words">
                                    <span className="text-muted-foreground">{t('marker.readValue')}: </span>
                                    <span className="font-mono font-medium">{item.value_read}</span>
                                </p>
                            )}
                            {item.detail && <p className="break-words text-muted-foreground">{item.detail}</p>}
                            {item.source?.quote && item.source.quote !== item.value_read && (
                                <p className="break-words text-muted-foreground">
                                    {t('sourceWhere')} <span className="italic">“{item.source.quote}”</span>
                                </p>
                            )}
                            {item.status !== 'pending' && item.level !== 'ok' && (
                                <p className="text-emerald-700 dark:text-emerald-400">
                                    {t(`status.${item.status}` as never)}
                                    {item.reviewed_by_name && ` · ${item.reviewed_by_name}`}
                                </p>
                            )}
                        </li>
                    ))}
                </ul>

                {actions && (pending.length > 0 || resolved.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1.5 border-t pt-2">
                        {actions && pending.length > 0 && (
                            <>
                                <Button size="sm" variant="outline" className="h-7 px-2 text-xs" disabled={busy}
                                    onClick={() => void markAll(pending, 'confirmed')}>
                                    <Check className="mr-1 h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                                    {t('actions.confirm')}
                                </Button>
                            </>
                        )}
                        {actions && pending.length === 0 && resolved.length > 0 && (
                            <Button size="sm" variant="ghost" className="h-7 px-2 text-xs text-muted-foreground" disabled={busy}
                                onClick={() => void markAll(resolved, 'pending')}>
                                <RotateCcw className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                                {t('marker.undo')}
                            </Button>
                        )}
                    </div>
                )}
            </PopoverContent>
        </Popover>
    );
}

export default ReviewFlag;
