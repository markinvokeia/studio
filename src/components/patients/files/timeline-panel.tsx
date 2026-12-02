'use client';

import * as React from 'react';
import { PenLine } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { cn, formatDisplayDate, formatDisplayDateWithWeekday } from '@/lib/utils';

import type { PatientFile } from '@/lib/types';
import { FileThumb } from './file-thumb';

interface TimelinePanelProps {
  days: Array<{ day: string; files: PatientFile[] }>;
  currentKey: string | null;
  patientId: string;
  onSelect: (key: string) => void;
  className?: string;
  'data-help-id'?: string;
}

/**
 * Línea de tiempo vertical: a la izquierda una barra con una marca por día (se arrastra para
 * saltar de fecha) y a la derecha las miniaturas agrupadas por día, de la más vieja a la más nueva.
 */
export function TimelinePanel({ days, currentKey, patientId, onSelect, className, ...rest }: TimelinePanelProps) {
  const t = useTranslations('PatientFiles.viewer');
  const locale = useLocale();
  const listRef = React.useRef<HTMLDivElement>(null);
  const activeRef = React.useRef<HTMLButtonElement>(null);
  const railDrag = React.useRef(false);
  const currentDay = days.find((d) => d.files.some((f) => f.key === currentKey))?.day ?? null;
  const dayIndex = Math.max(0, days.findIndex((d) => d.day === currentDay));
  const last = days.length - 1;
  const position = (i: number) => (last <= 0 ? 50 : (i / last) * 100);

  React.useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }, [currentKey]);

  const selectDay = (i: number) => {
    const day = days[Math.max(0, Math.min(last, i))];
    if (day) onSelect(day.files[0].key);
  };

  const onRail = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const fraction = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    selectDay(Math.round(fraction * last));
  };

  if (!days.length) return <p className={cn('p-4 text-sm text-muted-foreground', className)}>{t('emptyFiltered')}</p>;

  return (
    <div data-help-id={rest['data-help-id']} className={cn('flex min-h-0', className)}>
      {/* Barra de fechas */}
      <div className="relative w-9 shrink-0 py-4">
        <div
          role="slider"
          tabIndex={0}
          aria-label={t('timeline')}
          aria-orientation="vertical"
          aria-valuemin={1}
          aria-valuemax={days.length}
          aria-valuenow={dayIndex + 1}
          aria-valuetext={currentDay ? formatDisplayDate(currentDay) : undefined}
          className="relative mx-auto h-full w-6 cursor-pointer touch-none rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); railDrag.current = true; onRail(e); }}
          onPointerMove={(e) => { if (railDrag.current) onRail(e); }}
          onPointerUp={() => { railDrag.current = false; }}
          onPointerCancel={() => { railDrag.current = false; }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); selectDay(dayIndex - 1); }
            if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); selectDay(dayIndex + 1); }
          }}
        >
          <div className="absolute bottom-0 left-1/2 top-0 w-1 -translate-x-1/2 rounded-full bg-muted" />
          <div className="absolute left-1/2 top-0 w-1 -translate-x-1/2 rounded-full bg-primary/60 dark:bg-link/60" style={{ height: `${position(dayIndex)}%` }} />
          {days.map((d, i) => (
            <span
              key={d.day}
              title={`${formatDisplayDate(d.day)} · ${t('filesCount', { count: d.files.length })}`}
              className={cn(
                'absolute left-1/2 grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-background text-[9px] font-bold text-white shadow transition-all',
                i === dayIndex ? 'h-5 w-5 bg-primary dark:bg-link' : d.files.length > 1 ? 'h-4 w-4 bg-muted-foreground/70' : 'h-3 w-3 bg-muted-foreground/50',
              )}
              style={{ top: `${position(i)}%` }}
            >
              {d.files.length > 1 && (i === dayIndex || days.length < 30) ? d.files.length : ''}
            </span>
          ))}
        </div>
      </div>

      {/* Miniaturas por día */}
      <div ref={listRef} role="listbox" aria-label={t('thumbnails')} className="min-h-0 flex-1 space-y-3 overflow-y-auto py-3 pr-3 [scrollbar-width:thin]">
        {days.map(({ day, files }) => (
          <section key={day || 'no-date'}>
            <h4 className={cn('sticky top-0 z-[1] mb-1.5 flex items-baseline justify-between gap-2 bg-card/95 py-1 text-[11px] font-semibold backdrop-blur first-letter:uppercase', day === currentDay ? 'text-primary dark:text-link' : 'text-muted-foreground')}>
              <span className="truncate first-letter:uppercase">{day ? formatDisplayDateWithWeekday(day, locale) : t('noDate')}</span>
              <span className="shrink-0 font-normal">{files.length}</span>
            </h4>
            <div className="grid grid-cols-3 gap-1.5">
              {files.map((f) => {
                const active = f.key === currentKey;
                return (
                  <button
                    key={f.key}
                    ref={active ? activeRef : undefined}
                    type="button"
                    role="option"
                    aria-selected={active}
                    title={`${f.name} · ${f.uploadedAt.slice(11, 16)}`}
                    onClick={() => onSelect(f.key)}
                    className={cn(
                      'group relative aspect-square overflow-hidden rounded-md border bg-muted ring-offset-2 ring-offset-card transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'ring-2 ring-primary dark:ring-link' : 'opacity-80 hover:opacity-100',
                    )}
                  >
                    <FileThumb file={f} patientId={patientId} />
                    {f.annotations.length > 0 && (
                      <span className="absolute right-0.5 top-0.5 inline-flex items-center gap-0.5 rounded-full bg-black/60 px-1 text-[9px] font-semibold text-white">
                        <PenLine className="h-2.5 w-2.5" />{f.annotations.length}
                      </span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/70 to-transparent px-1 pb-0.5 pt-3 text-left text-[9px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                      {f.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
