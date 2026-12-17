
'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useHelpScope } from '@/components/help/help-scope';
import { composeHelpId } from '@/lib/help/help-id';
import { cn } from '@/lib/utils';
import { Table } from '@tanstack/react-table';
import { Filter, PlusCircle, RefreshCw, Search, SlidersHorizontal, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import * as React from 'react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';
import { DataTableToolbarCompactProvider, useCompactWidth } from './data-table-toolbar-context';

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  filterColumnId?: string;
  filterPlaceholder?: string;
  /** When true the search input filters across all columns instead of a single column */
  useGlobalFilter?: boolean;
  onCreate?: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  columnTranslations?: { [key: string]: string };
  extraButtons?: React.ReactNode;
  createButtonLabel?: string;
  filterOptions?: { label: string; value: string }[];
  onFilterChange?: (value: string) => void;
  filterValue?: string;
  createButtonIconOnly?: boolean;
  /** Rendered at the end of the secondary action group (e.g. pagination); wraps with it when narrow */
  endSlot?: React.ReactNode;
  /** Action buttons rendered on the primary line (next to search) so they don't wrap */
  primaryActions?: React.ReactNode;
  /** View controls (e.g. a view-mode toggle) rendered after pagination, alongside refresh/columns */
  viewControls?: React.ReactNode;
  /** Toolbar width below which its controls go icon-only. Raise it on pages with many filters. */
  compactBelow?: number;
  /** `data-help-id` of the toolbar's filter group. */
  filtersHelpId?: string;
}

export function DataTableToolbar<TData>({
  table,
  filterColumnId,
  filterPlaceholder,
  useGlobalFilter = false,
  onCreate,
  onRefresh,
  isRefreshing,
  columnTranslations = {},
  extraButtons,
  createButtonLabel,
  filterOptions,
  onFilterChange,
  filterValue,
  createButtonIconOnly,
  endSlot,
  primaryActions,
  viewControls,
  compactBelow,
  filtersHelpId,
}: DataTableToolbarProps<TData>) {
  const t = useTranslations('DataTableToolbar');
  const rootRef = React.useRef<HTMLDivElement>(null);
  /** Too narrow for labels (mobile or a compressed panel): every control goes icon-only. */
  const compact = useCompactWidth(rootRef, compactBelow);
  const createIconOnly = createButtonIconOnly || compact;
  const filterActive = !!filterValue && filterValue !== 'all';
  const helpScope = useHelpScope();
  return (
    <DataTableToolbarCompactProvider value={compact}>
    <div ref={rootRef} className="flex flex-col gap-2">
      {/* When it doesn't fit, the secondary group (filter/extra/pagination/refresh/columns) wraps
          below, keeping search + create on the first line; inside, it wraps again as needed. */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Primary group: search + create — grows; the search keeps a usable min width */}
        <div className="flex items-center gap-2 flex-1">
          <div className="relative flex items-center flex-1 min-w-[12rem]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              data-help-id={composeHelpId(helpScope, 'filter', 'search')}
              placeholder={filterPlaceholder}
              value={
                useGlobalFilter
                  ? ((table.getState().globalFilter as string) ?? '')
                  : ((table.getColumn(filterColumnId ?? '')?.getFilterValue() as string) ?? '')
              }
              onChange={(event) => {
                if (useGlobalFilter) {
                  table.setGlobalFilter(event.target.value);
                } else {
                  const column = table.getColumn(filterColumnId ?? '');
                  if (column) column.setFilterValue(event.target.value);
                }
              }}
              className="h-9 w-full pl-9 pr-9"
            />
            {(useGlobalFilter
              ? ((table.getState().globalFilter as string) ?? '').length > 0
              : ((table.getColumn(filterColumnId ?? '')?.getFilterValue() as string) ?? '').length > 0
            ) && (
              <Button
                variant="ghost"
                onClick={() => {
                  if (useGlobalFilter) {
                    table.setGlobalFilter('');
                  } else {
                    const column = table.getColumn(filterColumnId ?? '');
                    if (column) column.setFilterValue('');
                  }
                }}
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 p-0 hover:bg-transparent text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
                <span className="sr-only">Clear</span>
              </Button>
            )}
          </div>
          {onCreate && (
            <div className="shrink-0">
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="default"
                      size="icon"
                      className={cn(
                        "h-9 w-9 shrink-0",
                        !createIconOnly && "w-auto px-3 gap-1.5"
                      )}
                      onClick={onCreate}
                      data-help-id={composeHelpId(helpScope, 'btn', 'new')}
                      aria-label={createButtonLabel || t('create')}
                    >
                      <PlusCircle className="h-4 w-4" />
                      {createIconOnly ? (
                        <span className="sr-only">{createButtonLabel || t('create')}</span>
                      ) : (
                        <span>{createButtonLabel || t('create')}</span>
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>{createButtonLabel || t('create')}</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
          )}
          {/* Primary action buttons — stay on the first line next to search */}
          {primaryActions && <div className="shrink-0 flex items-center gap-2">{primaryActions}</div>}
        </div>
        {/* Secondary group: filter + extra + endSlot + refresh + columns — wraps below when it
            doesn't fit next to the search, and wraps internally if the row is still too narrow. */}
        <div data-help-id={filtersHelpId} className="flex max-w-full flex-wrap items-center gap-2">
          {/* Filter select — icon-only when compact (a dot marks an active filter) */}
          {filterOptions && onFilterChange && (
            <div className="flex">
              <Select value={filterValue || 'all'} onValueChange={onFilterChange}>
                {compact ? (
                  <SelectTrigger
                    className="relative h-9 w-9 justify-center px-0 [&>svg:last-child]:hidden"
                    aria-label={t('filter')}
                    title={t('filter')}
                  >
                    <Filter className="h-4 w-4" />
                    <span className="sr-only"><SelectValue placeholder={t('filter')} /></span>
                    {filterActive && (
                      <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
                    )}
                  </SelectTrigger>
                ) : (
                  <SelectTrigger className="h-9 w-[150px]">
                    <div className="flex items-center">
                      <Filter className="mr-2 h-4 w-4" />
                      <SelectValue placeholder={t('filter')} />
                    </div>
                  </SelectTrigger>
                )}
                <SelectContent>
                  <SelectItem value="all">{t('all')}</SelectItem>
                  {filterOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {/* Page action buttons — before pagination; they can read the compact mode from context.
              Icon-only they flow with the other controls instead of wrapping as a block. */}
          {extraButtons && <div className={compact ? 'contents' : 'flex flex-wrap items-center gap-2'}>{extraButtons}</div>}
          {/* Pagination — after the action buttons, before the control buttons */}
          {endSlot}
          {onRefresh && (
            <Button
              variant="outline"
              size="icon"
              className="h-9 w-9 shrink-0"
              onClick={onRefresh}
              data-help-id={composeHelpId(helpScope, 'btn', 'refresh')}
              disabled={isRefreshing}
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="sr-only">{t('refresh')}</span>
            </Button>
          )}
          {/* View controls (e.g. view-mode toggle) — desktop only */}
          {viewControls && <div className="hidden sm:flex items-center gap-2">{viewControls}</div>}
          {/* Column toggle — desktop only */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="hidden sm:flex h-9 w-9 shrink-0">
                <SlidersHorizontal className="h-4 w-4" />
                <span className="sr-only">{t('view')}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{t('toggleColumns')}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {table
                .getAllColumns()
                .filter(
                  (column) =>
                    typeof column.accessorFn !== 'undefined' && column.getCanHide()
                )
                .map((column) => {
                  // Prefer explicit translation → column header string → raw accessor id
                  const headerStr = typeof column.columnDef.header === 'string' ? column.columnDef.header : undefined;
                  const translatedHeader = columnTranslations[column.id] || headerStr || column.id;
                  return (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      className="capitalize"
                      checked={column.getIsVisible()}
                      onCheckedChange={(value) => column.toggleVisibility(!!value)}
                    >
                      {translatedHeader}
                    </DropdownMenuCheckboxItem>
                  );
                })}
              </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
    </DataTableToolbarCompactProvider>
  );
}
