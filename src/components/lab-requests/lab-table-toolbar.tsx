'use client';

import * as React from 'react';
import type { RowSelectionState } from '@tanstack/react-table';
import { ArrowUpDown, SlidersHorizontal, X, type LucideIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useDataTableToolbarCompact } from '@/components/ui/data-table-toolbar-context';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { cn } from '@/lib/utils';

/**
 * Controles propios de las listas de Imagen Lab (Solicitudes y Órdenes de trabajo) para el
 * `extraButtons` de `DataTable`. En una barra angosta quedan solo con el ícono, como los demás.
 */

interface LabQuickFilterProps {
  icon: LucideIcon;
  label: string;
  /** Cuántas hay; con 0 o sin dato no se muestra. */
  count?: number;
  active: boolean;
  onToggle: () => void;
  /** `destructive` para avisos (atrasadas). */
  activeVariant?: 'secondary' | 'destructive';
  'data-help-id'?: string;
}

/** Filtro de un toque con su cantidad. */
export function LabQuickFilter({ icon: Icon, label, count, active, onToggle, activeVariant = 'secondary', 'data-help-id': helpId }: LabQuickFilterProps) {
  const compact = useDataTableToolbarCompact();
  return (
    <Button
      type="button"
      data-help-id={helpId}
      variant={active ? activeVariant : 'outline'}
      size="sm"
      className={cn('h-9 shrink-0 gap-1.5', compact && 'min-w-9 px-2')}
      aria-pressed={active}
      aria-label={count ? `${label} (${count})` : label}
      title={label}
      onClick={onToggle}
    >
      <Icon className="h-4 w-4" aria-hidden="true" />
      {!compact && <span>{label}</span>}
      {!!count && (
        <span className={cn('grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-semibold tabular-nums', active ? 'bg-background/25 text-current' : 'bg-muted text-foreground')}>
          {count}
        </span>
      )}
    </Button>
  );
}

interface LabToolbarSelectProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  /** Por defecto, el de "Ordenar por". */
  icon?: LucideIcon;
  'data-help-id'?: string;
}

/** Selector de la barra: "Ordenar por", responsable… */
export function LabToolbarSelect({ label, value, options, onChange, icon: Icon = ArrowUpDown, 'data-help-id': helpId }: LabToolbarSelectProps) {
  const compact = useDataTableToolbarCompact();
  return (
    <Select value={value} onValueChange={(next) => { if (next) onChange(next); }}>
      <SelectTrigger
        data-help-id={helpId}
        className={compact ? 'h-9 w-9 justify-center px-0 [&>svg:last-child]:hidden' : 'h-9 w-auto max-w-[15rem] gap-2'}
        aria-label={label}
        title={label}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className={cn('truncate', compact && 'sr-only')}><SelectValue /></span>
      </SelectTrigger>
      <SelectContent align="end">
        {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

interface LabMoreFiltersProps {
  label: string;
  clearLabel: string;
  /** Filtros puestos dentro de la ventana. */
  count: number;
  onClear: () => void;
  children: React.ReactNode;
  'data-help-id'?: string;
}

/** El resto de los filtros, en una ventana. */
export function LabMoreFilters({ label, clearLabel, count, onClear, children, 'data-help-id': helpId }: LabMoreFiltersProps) {
  const compact = useDataTableToolbarCompact();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button data-help-id={helpId} variant="outline" size="sm" className={cn('h-9 shrink-0 gap-1.5', compact && 'min-w-9 px-2')} aria-label={label} title={label}>
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {!compact && <span>{label}</span>}
          {count > 0 && <span className="grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{count}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(30rem,calc(100vw-2rem))] p-4">
        {children}
        {count > 0 && (
          <div className="mt-3 flex justify-end border-t pt-3">
            <Button variant="ghost" size="sm" className="gap-1.5" onClick={onClear}>
              <X className="h-3.5 w-3.5" />
              {clearLabel}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Fila elegida = detalle abierto. Adapta el id a la selección única de `DataTable`. */
export function useSelectedRow() {
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const rowSelection = React.useMemo<RowSelectionState>(() => (selectedId ? { [selectedId]: true } : {}), [selectedId]);
  const setRowSelection = React.useCallback((updater: React.SetStateAction<RowSelectionState>) => {
    setSelectedId((prev) => {
      const next = typeof updater === 'function' ? updater(prev ? { [prev]: true } : {}) : updater;
      return Object.keys(next).find((id) => next[id]) ?? null;
    });
  }, []);
  return { selectedId, setSelectedId, rowSelection, setRowSelection };
}
