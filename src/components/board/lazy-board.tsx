'use client';

import * as React from 'react';
import {
    DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useSensor, useSensors,
    type Announcements, type DragEndEvent,
} from '@dnd-kit/core';
import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';

import { BoardColumn } from './board-column';

import { cn } from '@/lib/utils';
import { isAbortError } from '@/services/api';

/** Tarjetas que se piden por vez en cada columna. */
const PAGE_SIZE = 20;
/** Al recargar se vuelve a pedir lo que ya estaba a la vista, hasta este máximo (el del servidor). */
const MAX_RELOAD = 100;

export interface LazyBoardColumn<C extends string> {
    id: C;
    label: string;
    accent: string;
    countFill: string;
}

export interface LazyBoardPage<T> {
    total: number;
    items: T[];
}

interface ColumnState<T> extends LazyBoardPage<T> {
    /** Tandas de PAGE_SIZE ya pedidas. */
    pages: number;
}

/** Mover tarjetas entre columnas. Sin esto el tablero es solo para mirar. */
export interface LazyBoardMoves<T, C extends string> {
    canMove: (item: T, from: C, to: C) => boolean;
    onMove: (item: T, from: C, to: C) => void;
    /** Se soltó en una columna que no la acepta. */
    onBlocked: (item: T, from: C, to: C) => void;
    /** Empezó a arrastrar: para cerrar el aviso anterior. */
    onDragStart?: () => void;
}

export interface LazyBoardProps<T extends { id: string }, C extends string> {
    label: string;
    columns: LazyBoardColumn<C>[];
    /** Para recordar qué columnas están plegadas. */
    storageKey: string;
    /** Plegadas hasta que la persona elija otra cosa. */
    defaultCollapsed?: C[];
    /** Resume filtros y orden: si cambia, el tablero arranca de nuevo desde arriba. */
    viewKey: string;
    /** Cambia para volver a pedir el tablero (después de una acción, o con Actualizar). */
    reloadKey: number;
    fetchPage: (column: C, page: number, limit: number, signal?: AbortSignal) => Promise<LazyBoardPage<T>>;
    renderCard: (item: T) => React.ReactNode;
    /** Nombre de la tarjeta para lectores de pantalla. */
    itemLabel: (item: T) => string;
    selectedId?: string | null;
    /** Tarjeta con una acción en curso. */
    busyId?: string | null;
    onOpen: (item: T) => void;
    onLoadingChange?: (loading: boolean) => void;
    moves?: LazyBoardMoves<T, C>;
    /** Aviso arriba del tablero. */
    notice?: React.ReactNode;
    'data-help-id'?: string;
}

/**
 * Tablero con una columna por grupo, cada una con su propia carga: pide de a 20 y sigue al llegar
 * a su final. Mismas columnas y mismo arrastre que el tablero de órdenes de estudio.
 */
export function LazyBoard<T extends { id: string }, C extends string>({
    label, columns, storageKey, defaultCollapsed = [], viewKey, reloadKey, fetchPage, renderCard, itemLabel,
    selectedId, busyId, onOpen, onLoadingChange, moves, notice, 'data-help-id': helpId,
}: LazyBoardProps<T, C>) {
    const t = useTranslations('Board');
    type BoardData = Record<C, ColumnState<T>>;
    const [data, setData] = React.useState<BoardData | null>(null);
    const [error, setError] = React.useState(false);
    const [retryKey, setRetryKey] = React.useState(0);
    const [loadingMore, setLoadingMore] = React.useState<ReadonlySet<C>>(new Set());
    const [dragging, setDragging] = React.useState<{ item: T; from: C } | null>(null);

    const [collapsed, setCollapsed] = React.useState<ReadonlySet<C>>(() => new Set(defaultCollapsed));
    React.useEffect(() => {
        try {
            const raw = localStorage.getItem(storageKey);
            if (raw) setCollapsed(new Set(JSON.parse(raw) as C[]));
        } catch { /* sin storage: valores por defecto */ }
    }, [storageKey]);
    const toggleCollapsed = (id: C) => {
        const next = new Set(collapsed);
        if (!next.delete(id)) next.add(id);
        setCollapsed(next);
        try { localStorage.setItem(storageKey, JSON.stringify([...next])); } catch { /* sin storage */ }
    };

    const dataRef = React.useRef<BoardData | null>(null);
    const lastViewKeyRef = React.useRef<string | null>(null);
    React.useEffect(() => { dataRef.current = data; }, [data]);
    /** Cambia con cada carga completa: una tanda de "más" que llega tarde se descarta. */
    const generationRef = React.useRef(0);

    // Al recargar se deja lo que había a la vista y se vuelve a pedir esa misma cantidad, para que
    // la columna no se achique ni salte al principio.
    React.useEffect(() => {
        const controller = new AbortController();
        const generation = ++generationRef.current;
        const current = lastViewKeyRef.current === viewKey ? dataRef.current : null;
        lastViewKeyRef.current = viewKey;

        setError(false);
        setLoadingMore(new Set());
        onLoadingChange?.(true);
        Promise.all(columns.map(async ({ id }) => {
            const pages = Math.min(MAX_RELOAD / PAGE_SIZE, Math.max(1, current?.[id]?.pages ?? 1));
            const page = await fetchPage(id, 1, pages * PAGE_SIZE, controller.signal);
            return [id, { ...page, pages }] as const;
        }))
            .then((entries) => {
                if (!controller.signal.aborted && generation === generationRef.current) setData(Object.fromEntries(entries) as BoardData);
            })
            .catch((e) => { if (!controller.signal.aborted && !isAbortError(e)) setError(true); })
            .finally(() => { if (!controller.signal.aborted) onLoadingChange?.(false); });
        return () => controller.abort();
        // `viewKey` resume los filtros que usa `fetchPage`; las columnas no cambian mientras se mira
        // y `onLoadingChange` es un aviso hacia afuera.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewKey, reloadKey, retryKey]);

    const hasMore = (column: ColumnState<T>) => column.pages * PAGE_SIZE < column.total;

    // Siguientes tarjetas de una columna: la pide la columna cuando su final entra en pantalla.
    const loadMore = async (id: C) => {
        const column = data?.[id];
        if (!column || !hasMore(column) || loadingMore.has(id)) return;
        const generation = generationRef.current;
        setLoadingMore((prev) => new Set(prev).add(id));
        try {
            const page = await fetchPage(id, column.pages + 1, PAGE_SIZE);
            if (generation !== generationRef.current) return;
            setData((prev) => prev && ({
                ...prev,
                [id]: {
                    total: page.total,
                    pages: column.pages + 1,
                    // Sin repetidas: si entró una nueva, el corrimiento puede traer una que ya está.
                    items: [...prev[id].items, ...page.items.filter((i) => !prev[id].items.some((p) => p.id === i.id))],
                },
            }));
        } catch {
            if (generation === generationRef.current) setError(true);
        } finally {
            if (generation === generationRef.current) {
                setLoadingMore((prev) => { const next = new Set(prev); next.delete(id); return next; });
            }
        }
    };

    // Con el mouse recién después de moverse unos píxeles (un clic abre la tarjeta), en pantallas
    // táctiles con una pulsación larga, y con el teclado con la barra espaciadora.
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
        useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
        useSensor(KeyboardSensor, { keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] } }),
    );

    const find = (itemId: string): { item: T; from: C } | null => {
        for (const { id } of columns) {
            const item = data?.[id].items.find((i) => i.id === itemId);
            if (item) return { item, from: id };
        }
        return null;
    };
    const columnLabel = (id: unknown) => columns.find((c) => c.id === id)?.label ?? '';

    const handleDragEnd = (event: DragEndEvent) => {
        // La de cuando empezó: el tablero pudo recargarse mientras tanto.
        const moved = dragging;
        setDragging(null);
        const to = event.over?.id as C | undefined;
        if (!moved || !moves || !to || to === moved.from) return;
        if (moves.canMove(moved.item, moved.from, to)) moves.onMove(moved.item, moved.from, to);
        else moves.onBlocked(moved.item, moved.from, to);
    };

    const announcements: Announcements = {
        onDragStart: ({ active }) => { const found = find(String(active.id)); return t('a11y.start', { item: found ? itemLabel(found.item) : '' }); },
        onDragOver: ({ over }) => (over ? t('a11y.over', { status: columnLabel(over.id) }) : t('a11y.outside')),
        onDragEnd: ({ over }) => (over ? t('a11y.drop', { status: columnLabel(over.id) }) : t('a11y.cancel')),
        onDragCancel: () => t('a11y.cancel'),
    };

    if (error && !data) {
        return (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
                <AlertTriangle className="h-8 w-8 text-destructive" aria-hidden="true" />
                <p className="text-sm text-muted-foreground">{t('loadError')}</p>
                <Button variant="outline" size="sm" onClick={() => setRetryKey((k) => k + 1)}>{t('retry')}</Button>
            </div>
        );
    }

    return (
        <div data-help-id={helpId} className="flex min-h-0 flex-1 flex-col gap-2">
            {notice}
            {error && (
                <div role="alert" className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm">
                    <span className="flex-1">{t('loadError')}</span>
                    <Button variant="outline" size="sm" className="h-7" onClick={() => setRetryKey((k) => k + 1)}>{t('retry')}</Button>
                </div>
            )}

            <DndContext
                sensors={sensors}
                onDragStart={({ active }) => { moves?.onDragStart?.(); setDragging(find(String(active.id))); }}
                onDragEnd={handleDragEnd}
                onDragCancel={() => setDragging(null)}
                accessibility={{ announcements, screenReaderInstructions: { draggable: t('a11y.instructions') } }}
            >
                <div className="flex min-h-0 flex-1 snap-x gap-3 overflow-x-auto pb-2" role="list" aria-label={label}>
                    {columns.map((column) => {
                        const state = data?.[column.id];
                        return (
                            <BoardColumn
                                key={column.id}
                                id={column.id}
                                label={column.label}
                                accent={column.accent}
                                countFill={column.countFill}
                                total={state?.total ?? 0}
                                // Al terminar las tandas no queda nada por pedir, aunque el total haya cambiado.
                                shown={state ? (hasMore(state) ? Math.min(state.items.length, state.total - 1) : state.total) : 0}
                                isLoading={!data}
                                loadingMore={loadingMore.has(column.id)}
                                onLoadMore={() => void loadMore(column.id)}
                                viewKey={viewKey}
                                collapsed={collapsed.has(column.id)}
                                onToggleCollapsed={() => toggleCollapsed(column.id)}
                                dragState={!dragging || !moves ? 'idle'
                                    : dragging.from === column.id ? 'origin'
                                        : moves.canMove(dragging.item, dragging.from, column.id) ? 'allowed' : 'blocked'}
                            >
                                {state?.items.map((item) => (
                                    <BoardCard
                                        key={item.id}
                                        id={item.id}
                                        label={itemLabel(item)}
                                        draggable={!!moves && busyId !== item.id}
                                        isSelected={item.id === selectedId}
                                        isBusy={item.id === busyId}
                                        onOpen={() => onOpen(item)}
                                    >
                                        {renderCard(item)}
                                    </BoardCard>
                                ))}
                                {state?.items.length === 0 && (
                                    <p className="px-2 py-6 text-center text-xs text-muted-foreground">{t('emptyColumn')}</p>
                                )}
                            </BoardColumn>
                        );
                    })}
                </div>
                <DragOverlay dropAnimation={null}>
                    {dragging && <div className="w-[272px] rotate-1 rounded-md shadow-xl ring-1 ring-primary/40">{renderCard(dragging.item)}</div>}
                </DragOverlay>
            </DndContext>
        </div>
    );
}

interface BoardCardProps {
    id: string;
    label: string;
    draggable: boolean;
    isSelected: boolean;
    isBusy: boolean;
    onOpen: () => void;
    children: React.ReactNode;
}

function BoardCard({ id, label, draggable, isSelected, isBusy, onOpen, children }: BoardCardProps) {
    const t = useTranslations('Board');
    const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id, disabled: !draggable });
    return (
        <div
            ref={setNodeRef}
            {...(draggable ? { ...attributes, ...listeners, 'aria-roledescription': t('a11y.card') } : { role: 'button', tabIndex: 0 })}
            aria-label={label}
            aria-busy={isBusy || undefined}
            onClick={onOpen}
            onKeyDown={(e) => {
                if (draggable) listeners?.onKeyDown?.(e);
                if (!e.defaultPrevented && (e.key === 'Enter' || (!draggable && e.key === ' '))) { e.preventDefault(); onOpen(); }
            }}
            className={cn(
                'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring',
                draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer',
                isSelected && 'ring-2 ring-primary',
                isDragging && 'opacity-30',
                isBusy && 'pointer-events-none animate-pulse opacity-60',
            )}
        >
            {children}
        </div>
    );
}
