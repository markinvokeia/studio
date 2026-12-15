'use client';

import * as React from 'react';
import { UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { LazyBoard, type LazyBoardColumn } from '@/components/board/lazy-board';
import { LabSegmentBadge } from '@/components/lab-requests/lab-request-shared';
import { LabWorkOrderDueNote } from './lab-work-order-detail-panel';

import { searchLabWorkOrders } from '@/services/lab-requests';

import type { LabWorkOrderDue, LabWorkOrderFilters, LabWorkOrderListItem } from '@/lib/types';

/**
 * Por entrega mientras no existan las etapas del taller: hoy todas las órdenes están «Asignada».
 * Cada orden cae en una sola columna (migración 200).
 */
type DueColumn = Exclude<LabWorkOrderDue, 'week'>;
const COLUMNS: { id: DueColumn; accent: string; countFill: string }[] = [
  { id: 'overdue', accent: 'bg-destructive', countFill: 'bg-red-200' },
  { id: 'today', accent: 'bg-amber-500', countFill: 'bg-amber-200' },
  { id: 'next', accent: 'bg-sky-500', countFill: 'bg-sky-200' },
  { id: 'later', accent: 'bg-emerald-500', countFill: 'bg-emerald-200' },
  { id: 'none', accent: 'bg-slate-400', countFill: 'bg-slate-200' },
];

interface LabWorkOrderBoardProps {
  /** Los de la lista, sin la entrega: acá son las columnas. */
  filters: Omit<LabWorkOrderFilters, 'due' | 'page' | 'limit'>;
  reloadKey: number;
  selectedId: string | null;
  onOpen: (id: string) => void;
  onLoadingChange: (loading: boolean) => void;
}

/** Órdenes de trabajo en columnas por entrega. Solo para mirar: la fecha no se cambia arrastrando. */
export function LabWorkOrderBoard({ filters, reloadKey, selectedId, onOpen, onLoadingChange }: LabWorkOrderBoardProps) {
  const t = useTranslations('LabWorkOrdersPage');
  const columns = React.useMemo<LazyBoardColumn<DueColumn>[]>(
    () => COLUMNS.map((column) => ({ ...column, label: t(`due.${column.id}`) })),
    [t],
  );
  return (
    <LazyBoard<LabWorkOrderListItem, DueColumn>
      data-help-id="lab-work-orders.section.board"
      label={t('board.label')}
      columns={columns}
      storageKey="lab-work-orders-board-collapsed"
      viewKey={JSON.stringify(filters)}
      reloadKey={reloadKey}
      fetchPage={(due, page, limit, signal) => searchLabWorkOrders({ ...filters, due, page, limit }, { signal })}
      renderCard={(item) => <WorkOrderCard item={item} />}
      itemLabel={(item) => `${item.work_order_number} · ${item.product_name} · ${item.patient_name || t('noPatient')}`}
      selectedId={selectedId}
      onOpen={(item) => onOpen(item.id)}
      onLoadingChange={onLoadingChange}
    />
  );
}

function WorkOrderCard({ item }: { item: LabWorkOrderListItem }) {
  const t = useTranslations('LabWorkOrdersPage');
  return (
    <article className="space-y-1.5 rounded-md border bg-card p-2.5 text-sm shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span className="min-w-0 flex-1 truncate font-mono tabular-nums">{item.work_order_number}</span>
        <LabWorkOrderDueNote date={item.due_date} isOverdue={item.is_overdue} />
      </div>
      <div>
        <p className="line-clamp-2 font-medium leading-snug">{item.product_name}{item.quantity > 1 && <span className="font-normal text-muted-foreground"> ×{item.quantity}</span>}</p>
        {item.specifications_text && <p className="line-clamp-2 text-xs text-muted-foreground">{item.specifications_text}</p>}
      </div>
      <div className="text-xs">
        <p className="truncate">{item.patient_name || <span className="text-muted-foreground">{t('noPatient')}</span>}</p>
        <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">{item.doctor_name} <LabSegmentBadge segment={item.customer_segment} /></div>
      </div>
      <p className="flex min-w-0 items-center gap-1.5 border-t pt-1.5 text-[11px]">
        <UserRound className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
        <span className="truncate" title={t('columns.responsible')}>{item.responsible_name}</span>
      </p>
    </article>
  );
}
