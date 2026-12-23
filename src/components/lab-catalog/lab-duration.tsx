'use client';

import * as React from 'react';
import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

import { LAB_DURATION_FACTOR, labDurationParts, labDurationUnit, type LabDurationUnit } from '@/lib/lab-catalog';
import { cn } from '@/lib/utils';

/** «8 h 35 min», «3 días». */
export function useLabDurationText() {
  const t = useTranslations('LabCatalogPage.duration');
  return React.useCallback(
    (minutes: number) => labDurationParts(minutes).map((p) => t(`short.${p.unit}`, { count: p.value })).join(' '),
    [t],
  );
}

const ALL_UNITS: readonly LabDurationUnit[] = ['minutes', 'hours', 'days'];

interface LabDurationInputProps {
  /** Minutos; null = sin definir. NaN = lo escrito no es un número. */
  value: number | null;
  onChange: (minutes: number | null) => void;
  label: string;
  units?: readonly LabDurationUnit[];
  /** Lo que vale si queda vacío: se muestra adentro y da la unidad inicial. */
  inherited?: number | null;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  'data-help-id'?: string;
}

/** Cantidad y unidad. La unidad elegida se mantiene mientras se escribe. */
export function LabDurationInput({ value, onChange, label, units = ALL_UNITS, inherited, disabled, invalid, className, 'data-help-id': helpId }: LabDurationInputProps) {
  const t = useTranslations('LabCatalogPage.duration');
  const durationText = useLabDurationText();
  const initial = value || inherited;
  const [unit, setUnit] = React.useState<LabDurationUnit>(() => (initial ? labDurationUnit(initial, units) : units.includes('hours') ? 'hours' : units[0]));
  const [text, setText] = React.useState(() => (value ? String(value / LAB_DURATION_FACTOR[unit]) : ''));

  const emit = (nextText: string, nextUnit: LabDurationUnit) => {
    setText(nextText);
    setUnit(nextUnit);
    onChange(nextText.trim() === '' ? null : Math.round(Number(nextText) * LAB_DURATION_FACTOR[nextUnit]));
  };

  return (
    <div className={cn('flex gap-1.5', className)} data-help-id={helpId}>
      <Input
        type="number"
        inputMode="decimal"
        min={0}
        step="any"
        value={text}
        onChange={(e) => {
          // Con texto a medio escribir («1e») el navegador da '' y avisa por validity.
          if (e.target.validity.badInput) onChange(NaN);
          else emit(e.target.value, unit);
        }}
        placeholder={inherited ? t('inherited', { value: durationText(inherited) }) : t('undefined')}
        aria-label={label}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        className={cn('h-9 min-w-0 flex-1', invalid && 'border-destructive')}
      />
      <Select value={unit} onValueChange={(next) => { if (next) emit(text, next as LabDurationUnit); }} disabled={disabled}>
        <SelectTrigger className="h-9 w-28 shrink-0" aria-label={t('unitOf', { label })}><SelectValue /></SelectTrigger>
        <SelectContent>
          {units.map((u) => <SelectItem key={u} value={u}>{t(`unit.${u}`)}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
