'use client';

import * as React from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ChevronRight, GripVertical } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/components/ui/badge';

import type { LabStageNode } from '@/lib/lab-catalog';
import { cn } from '@/lib/utils';

/** Con lugar, una línea por etapa: nombre, subetapas y productos en columnas. */
const COLUMNS = '[@container_(min-width:44rem)]:grid-cols-[minmax(11rem,1fr)_minmax(0,2fr)_7rem]';

interface LabStageRouteProps {
  stages: LabStageNode[];
  /** Productos que llevan cada etapa, por id. */
  productCount: (stageId: number) => number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** El recorrido en el orden nuevo. */
  onReorder: (stages: LabStageNode[]) => void;
  disabled: boolean;
}

/** Recorrido de un trabajo por el taller: las etapas numeradas, en orden. Se arrastran para cambiarlo. */
export function LabStageRoute({ stages, productCount, selectedId, onSelect, onReorder, disabled }: LabStageRouteProps) {
  const t = useTranslations('LabCatalogPage.stages');
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onReorder(arrayMove(stages, stages.findIndex((s) => s.id === active.id), stages.findIndex((s) => s.id === over.id)));
  };

  if (stages.length === 0) return <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">{t('empty')}</p>;
  return (
    <div data-help-id="lab-catalog.stages.section.stages" className="[container-type:inline-size]">
      <div aria-hidden="true" className={cn('hidden gap-4 pb-2 pl-[6.0625rem] pr-[2.5625rem] text-xs font-medium text-muted-foreground [@container_(min-width:44rem)]:grid', COLUMNS)}>
        <span>{t('columns.stage')}</span>
        <span>{t('substages')}</span>
        <span>{t('columns.products')}</span>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={stages.map((s) => s.id)} strategy={verticalListSortingStrategy} disabled={disabled}>
          <ol className="space-y-3">
            {stages.map((stage, index) => (
              <StageRow
                key={stage.id}
                stage={stage}
                position={index + 1}
                isLast={index === stages.length - 1}
                products={productCount(stage.id)}
                isSelected={selectedId === String(stage.id)}
                onSelect={() => onSelect(String(stage.id))}
                disabled={disabled}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
    </div>
  );
}

interface StageRowProps {
  stage: LabStageNode;
  position: number;
  isLast: boolean;
  products: number;
  isSelected: boolean;
  onSelect: () => void;
  disabled: boolean;
}

function StageRow({ stage, position, isLast, products, isSelected, onSelect, disabled }: StageRowProps) {
  const t = useTranslations('LabCatalogPage.stages');
  const tPage = useTranslations('LabCatalogPage');
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: stage.id });
  const substages = stage.children.filter((c) => c.is_active);
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        'relative flex items-center gap-3 rounded-xl border bg-card px-3 py-3 shadow-sm transition-colors hover:border-primary/40',
        isSelected && 'border-primary/60 bg-primary/5 ring-1 ring-primary/20',
        isDragging && 'z-20 shadow-lg',
      )}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        disabled={disabled}
        aria-label={t('reorder', { name: stage.name })}
        title={t('reorder', { name: stage.name })}
        className="relative z-10 flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <span className={cn('relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold', stage.is_active ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground')}>
        {position}
      </span>
      {/* Une cada etapa con la que sigue. */}
      {!isLast && !isDragging && <span aria-hidden="true" className="absolute -bottom-[0.8125rem] left-[4.0625rem] h-3 w-0.5 bg-primary/25" />}
      <div className={cn('grid min-w-0 flex-1 items-center gap-x-4 gap-y-1', COLUMNS)}>
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {/* Toda la tarjeta abre la etapa. */}
          <button
            type="button"
            onClick={onSelect}
            aria-current={isSelected || undefined}
            className={cn('break-words text-left text-sm font-semibold after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring', !stage.is_active && 'text-muted-foreground')}
          >
            {stage.name}
          </button>
          {!stage.is_active && <Badge variant="outline">{tPage('inactive')}</Badge>}
        </div>
        <div className={cn('flex min-w-0 flex-wrap gap-1.5', substages.length === 0 && 'hidden [@container_(min-width:44rem)]:flex')}>
          {substages.length > 0
            ? substages.map((c) => <span key={c.id} className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-muted-foreground">{c.name}</span>)
            : <span className="text-sm text-muted-foreground">—</span>}
        </div>
        <span className="text-xs text-muted-foreground">{t('usedBy', { count: products })}</span>
      </div>
      <ChevronRight className={cn('h-4 w-4 shrink-0', isSelected ? 'text-primary' : 'text-muted-foreground')} aria-hidden="true" />
    </li>
  );
}
