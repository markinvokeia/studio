'use client';

import * as React from 'react';
import { PlusCircle, RefreshCw, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { DataTableToolbarCompactProvider, useCompactWidth } from '@/components/ui/data-table-toolbar-context';
import { Input } from '@/components/ui/input';

import { cn } from '@/lib/utils';

export interface BoardToolbarProps {
    search: string;
    onSearchChange: (value: string) => void;
    searchPlaceholder: string;
    /** Por qué datos se busca; por defecto, el placeholder. */
    searchHelp?: string;
    onRefresh: () => void;
    isRefreshing: boolean;
    onCreate?: () => void;
    createLabel?: string;
    /** Acciones junto a la de crear. */
    createActions?: React.ReactNode;
    /** Filtros y orden de la página. */
    children?: React.ReactNode;
    /** `data-help-id` del grupo de filtros. */
    filtersHelpId?: string;
    /** Pantalla a la que pertenece: los mismos help ids que la barra de su lista. */
    helpScope?: string;
}

/**
 * Barra de un tablero: búsqueda, filtros, orden y actualizar. Como la de la lista, mide su propio
 * ancho: si no entra pasa a la línea siguiente y, muy angosta, queda solo con íconos.
 */
export function BoardToolbar({
    search, onSearchChange, searchPlaceholder, searchHelp = searchPlaceholder, onRefresh, isRefreshing,
    onCreate, createLabel, createActions, children, helpScope, filtersHelpId,
}: BoardToolbarProps) {
    const tToolbar = useTranslations('DataTableToolbar');
    const rootRef = React.useRef<HTMLDivElement>(null);
    const compact = useCompactWidth(rootRef);
    const helpId = (id: string) => (helpScope ? `${helpScope}.${id}` : undefined);
    return (
        <DataTableToolbarCompactProvider value={compact}>
            <div ref={rootRef} className="flex flex-wrap items-center gap-2">
                <div className="flex min-w-[12rem] flex-1 items-center gap-2">
                    <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                        <Input
                            data-help-id={helpId('filter.search')}
                            value={search}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder={searchPlaceholder}
                            title={searchHelp}
                            className="h-9 w-full pl-9 pr-9"
                            aria-label={searchHelp}
                        />
                        {search && (
                            <Button variant="ghost" onClick={() => onSearchChange('')}
                                className="absolute right-1 top-1/2 h-7 w-7 -translate-y-1/2 p-0 text-muted-foreground hover:bg-transparent hover:text-foreground">
                                <X className="h-4 w-4" />
                                <span className="sr-only">{tToolbar('clear')}</span>
                            </Button>
                        )}
                    </div>
                    {onCreate && (
                        <Button data-help-id={helpId('btn.new')} className={cn('h-9 shrink-0', compact ? 'w-9 px-0' : 'gap-1.5 px-3')} onClick={onCreate}
                            aria-label={createLabel} title={createLabel}>
                            <PlusCircle className="h-4 w-4" aria-hidden="true" />
                            {!compact && <span>{createLabel}</span>}
                        </Button>
                    )}
                    {createActions}
                </div>
                <div data-help-id={filtersHelpId} className="flex max-w-full flex-wrap items-center gap-2">
                    {children}
                    <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={onRefresh} disabled={isRefreshing}
                        aria-label={tToolbar('refresh')} title={tToolbar('refresh')}>
                        <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
                    </Button>
                </div>
            </div>
        </DataTableToolbarCompactProvider>
    );
}
