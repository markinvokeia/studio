'use client';

import * as React from 'react';
import { CircleAlert, CircleCheck, LocateFixed, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { hasSource } from './review-locate';

import { cn } from '@/lib/utils';
import type { StudyOrderReviewItem } from '@/lib/types';

/**
 * Todo lo que falta corregir de una orden, en un solo lugar: las marcas de la lectura (o los puntos a
 * revisar de una orden guardada) que siguen pendientes, primero las rojas. Tocar uno lleva al dato:
 * el visor hace zoom donde se leyó y el formulario se desplaza hasta el campo.
 *
 * `rail` es la versión compacta del riel izquierdo; `panel`, la de arriba del resumen.
 */

export interface StudyOrderIssueListProps {
    items: StudyOrderReviewItem[];
    /** En qué parte del formulario está cada punto (nombre de la sección). */
    groupOf?: (item: StudyOrderReviewItem) => string | null;
    onSelect: (item: StudyOrderReviewItem) => void;
    /** El punto que se está mirando en el visor. */
    activeId?: string | null;
    variant?: 'rail' | 'panel';
    /** Contenido extra al pie del panel (p. ej. los datos obligatorios que faltan). */
    footer?: React.ReactNode;
    className?: string;
}

const LEVEL_RANK: Record<string, number> = { error: 0, warn: 1 };

/** Pendientes primero las rojas; dentro de cada nivel, en el orden en que llegaron. */
export function sortIssues(items: StudyOrderReviewItem[]): StudyOrderReviewItem[] {
    return items
        .map((item, index) => ({ item, index }))
        .sort((a, b) => (LEVEL_RANK[a.item.level ?? ''] ?? 2) - (LEVEL_RANK[b.item.level ?? ''] ?? 2) || a.index - b.index)
        .map(({ item }) => item);
}

export function StudyOrderIssueList({ items, groupOf, onSelect, activeId = null, variant = 'panel', footer, className }: StudyOrderIssueListProps) {
    const t = useTranslations('StudyOrdersPage.issues');
    const sorted = React.useMemo(() => sortIssues(items), [items]);
    const errors = sorted.filter((i) => i.level === 'error').length;
    const warnings = sorted.length - errors;
    const isRail = variant === 'rail';

    if (sorted.length === 0) {
        if (isRail) return null;
        return (
            <div className={cn('space-y-3', className)}>
                <p className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm" data-help-id="study-orders.issues.none">
                    <CircleCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    {t('none')}
                </p>
                {footer}
            </div>
        );
    }

    return (
        <section
            aria-label={t('title')}
            data-help-id={isRail ? 'study-orders.issues.rail' : 'study-orders.issues.panel'}
            className={cn(
                isRail ? 'mt-3 border-t border-violet-200/70 pt-3 dark:border-violet-900/60' : 'rounded-lg border',
                !isRail && (errors > 0 ? 'border-destructive/40' : 'border-amber-500/40'),
                className,
            )}
        >
            <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', isRail ? 'px-2.5 pb-1.5' : 'border-b px-3 py-2.5 sm:px-4')}>
                <p className={cn('font-semibold', isRail ? 'text-xs uppercase tracking-wide text-muted-foreground' : 'text-sm')}>
                    {t('title')}
                </p>
                <span className="ml-auto flex items-center gap-2 text-xs font-medium tabular-nums">
                    {errors > 0 && (
                        <span className="inline-flex items-center gap-1 text-destructive" title={t('errors', { count: errors })}>
                            <CircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            {errors}
                            <span className="sr-only">{t('errors', { count: errors })}</span>
                        </span>
                    )}
                    {warnings > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400" title={t('warnings', { count: warnings })}>
                            <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            {warnings}
                            <span className="sr-only">{t('warnings', { count: warnings })}</span>
                        </span>
                    )}
                </span>
                {!isRail && <p className="basis-full text-xs text-muted-foreground">{t('hint')}</p>}
            </div>

            <ol className={cn(isRail ? 'space-y-0.5' : 'divide-y')}>
                {sorted.map((item) => {
                    const isError = item.level === 'error';
                    const group = groupOf?.(item);
                    const isActive = item.id === activeId;
                    const Icon = isError ? CircleAlert : TriangleAlert;
                    return (
                        <li key={item.id}>
                            <button
                                type="button"
                                onClick={() => onSelect(item)}
                                aria-current={isActive ? 'true' : undefined}
                                className={cn(
                                    'group flex w-full items-start gap-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                                    isRail ? 'rounded-md px-2.5 py-1.5' : 'px-3 py-2.5 sm:px-4',
                                    isActive ? 'bg-primary/15' : 'hover:bg-primary/5',
                                )}
                            >
                                <Icon
                                    className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', isError ? 'text-destructive' : 'text-amber-600 dark:text-amber-400')}
                                    aria-hidden="true"
                                />
                                <span className="min-w-0 flex-1">
                                    <span className={cn('block leading-snug', isRail ? 'line-clamp-2 text-xs' : 'text-sm font-medium')}>
                                        {item.label}
                                    </span>
                                    {(item.value_read || group) && (
                                        <span className={cn('mt-0.5 block truncate text-muted-foreground', isRail ? 'text-[11px]' : 'text-xs')}>
                                            {group && <span className="font-medium">{group}</span>}
                                            {group && item.value_read && ' · '}
                                            {item.value_read && <>«{item.value_read}»</>}
                                        </span>
                                    )}
                                    {!isRail && item.detail && (
                                        <span className="mt-0.5 block text-xs text-muted-foreground">{item.detail}</span>
                                    )}
                                </span>
                                {hasSource(item) && (
                                    <LocateFixed
                                        className={cn(
                                            'mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground transition-opacity',
                                            isActive ? 'text-primary opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                                        )}
                                        aria-label={t('locate')}
                                    />
                                )}
                            </button>
                        </li>
                    );
                })}
            </ol>
            {!isRail && footer && <div className="border-t px-3 py-2.5 sm:px-4">{footer}</div>}
        </section>
    );
}

export default StudyOrderIssueList;
