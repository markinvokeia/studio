'use client';

import * as React from 'react';
import { useDroppable } from '@dnd-kit/core';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { cn } from '@/lib/utils';

export interface BoardColumnProps {
    /** También es el destino al soltar una tarjeta (`over.id`). */
    id: string;
    /** Color de la franja superior y del punto. */
    accent: string;
    /** Relleno del contador: el mismo color en un tono claro, la cantidad va siempre en negro. */
    countFill: string;
    label: string;
    total: number;
    /** Tarjetas ya cargadas. */
    shown: number;
    isLoading: boolean;
    loadingMore: boolean;
    onLoadMore: () => void;
    /** Filtros y orden: si cambian, la columna vuelve arriba. */
    viewKey: string;
    collapsed: boolean;
    onToggleCollapsed: () => void;
    /** Mientras se arrastra: si acepta la tarjeta, si no, o si es de donde salió. */
    dragState: 'idle' | 'origin' | 'allowed' | 'blocked';
    children?: React.ReactNode;
}

/** Una columna de tablero: se pliega, recibe tarjetas y pide más al llegar a su final. */
export function BoardColumn({
    id, accent, countFill, label, total, shown, isLoading, loadingMore, onLoadMore, viewKey, collapsed, onToggleCollapsed, dragState, children,
}: BoardColumnProps) {
    const t = useTranslations('Board');
    const { setNodeRef, isOver } = useDroppable({ id });
    const hasMore = !isLoading && shown < total;

    // Carga por partes: cuando el final de la columna entra en pantalla se piden las siguientes.
    const scrollRef = React.useRef<HTMLDivElement>(null);
    const sentinelRef = React.useRef<HTMLDivElement>(null);
    const onLoadMoreRef = React.useRef(onLoadMore);
    React.useEffect(() => { onLoadMoreRef.current = onLoadMore; });
    React.useEffect(() => {
        const root = scrollRef.current;
        const sentinel = sentinelRef.current;
        if (!hasMore || loadingMore || !root || !sentinel || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(
            (entries) => { if (entries.some((e) => e.isIntersecting)) onLoadMoreRef.current(); },
            { root, rootMargin: '0px 0px 160px 0px' },
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, loadingMore, shown, collapsed]);

    // Otro filtro u otro orden: la columna arranca desde la primera tarjeta.
    React.useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
    }, [viewKey]);

    // Plegada: una franja angosta con el nombre y el total. Igual acepta tarjetas (anular).
    if (collapsed) {
        return (
            <div
                ref={setNodeRef}
                role="listitem"
                className={cn(
                    'flex w-11 flex-none snap-start flex-col items-center gap-2 rounded-lg border bg-muted/40 py-2 transition-colors',
                    dragState === 'allowed' && 'border-primary/50 bg-primary/5',
                    dragState === 'allowed' && isOver && 'bg-primary/15 ring-2 ring-primary',
                    dragState === 'blocked' && 'opacity-50',
                )}
            >
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onToggleCollapsed}
                    aria-label={t('expandColumn', { status: label })} title={t('expandColumn', { status: label })}>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
                <span className={cn('h-2 w-2 rounded-full', accent)} aria-hidden="true" />
                <span className={cn('min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold tabular-nums text-gray-950', countFill)}>
                    {isLoading ? '…' : total}
                </span>
                <span className="text-xs font-medium text-muted-foreground [writing-mode:vertical-rl]">{label}</span>
            </div>
        );
    }

    return (
        <section
            ref={setNodeRef}
            role="listitem"
            aria-label={`${label} (${total})`}
            className={cn(
                'flex w-[288px] flex-none snap-start flex-col overflow-hidden rounded-lg border bg-muted/40 transition-colors',
                dragState === 'allowed' && 'border-primary/50 bg-primary/5',
                dragState === 'allowed' && isOver && 'bg-primary/15 ring-2 ring-primary',
                dragState === 'blocked' && 'opacity-50',
            )}
        >
            <div className={cn('h-1 w-full', accent)} aria-hidden="true" />
            <header className="flex items-center gap-2 px-3 py-2">
                <h3 className="min-w-0 flex-1 truncate text-sm font-semibold">{label}</h3>
                <span className={cn('min-w-6 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums text-gray-950', countFill)}>
                    {isLoading ? '…' : total}
                </span>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground" onClick={onToggleCollapsed}
                    aria-label={t('collapseColumn', { status: label })} title={t('collapseColumn', { status: label })}>
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
            </header>
            {dragState === 'blocked' && (
                <p className="px-3 pb-1 text-[11px] text-muted-foreground">{t('notAllowedHere')}</p>
            )}
            <div ref={scrollRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pb-2">
                {isLoading ? (
                    <>
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                    </>
                ) : children}
                {hasMore && (
                    <div ref={sentinelRef} className="flex min-h-9 items-center justify-center">
                        {loadingMore ? (
                            <span role="status" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                                {t('loadingMore')}
                            </span>
                        ) : (
                            // Respaldo si el final de la columna no dispara la carga (sin IntersectionObserver).
                            <Button variant="ghost" size="sm" className="h-7 w-full text-xs text-muted-foreground" onClick={onLoadMore}>
                                {t('loadMore', { shown, total })}
                            </Button>
                        )}
                    </div>
                )}
            </div>
        </section>
    );
}
