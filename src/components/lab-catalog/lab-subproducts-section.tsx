'use client';

import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

import { LAB_CATALOG_SECTION } from './lab-catalog-panel';
import { LabDurationInput } from './lab-duration';
import { LabOptionChips } from './lab-option-chips';

import { cn } from '@/lib/utils';

import type { LabCatalogAttribute, LabCatalogOption, LabProductStage, LabSubproductAttribute } from '@/lib/types';

export interface LabSubproductDraft {
  option_code: string;
  name: string;
  is_active: boolean;
  /** Especificaciones propias; las demás, como en el producto. */
  attributes: LabSubproductAttribute[];
  /** null = el plazo del producto. */
  turnaround_minutes: number | null;
  /** Solo los tiempos distintos a los del producto. */
  stages: { stage_id: number; standard_minutes: number }[];
}

export interface LabSubproductErrors {
  name?: { message?: string };
  attributes?: ({ allowed_option_codes?: { message?: string } } | undefined)[];
  turnaround_minutes?: { message?: string };
  stages?: ({ standard_minutes?: { message?: string } } | undefined)[];
}

/** Una especificación del pedido, como la define el producto. */
interface ProductSpec {
  attribute: LabCatalogAttribute;
  isRequired: boolean;
  allowed: string[] | null;
}

/** ¿Cambia algo respecto del producto? */
export const isOwnSpec = (own: LabSubproductAttribute) => own.is_hidden || own.is_required != null || own.allowed_option_codes != null;

interface LabSubproductsSectionProps {
  /** Opciones activas de la especificación que los define. */
  options: LabCatalogOption[];
  value: LabSubproductDraft[];
  onChange: (value: LabSubproductDraft[]) => void;
  /** Especificaciones que pide el producto, sin la que define los subproductos. */
  specs: ProductSpec[];
  /** Etapas que lleva el producto, en orden, con su tiempo. */
  stages: (LabProductStage & { name: string; isChild: boolean })[];
  turnaroundMinutes: number | null;
  errors?: (LabSubproductErrors | undefined)[];
  message?: string;
  disabled: boolean;
  /** Elige en qué se diferencian. */
  picker: React.ReactNode;
}

/** Subproductos de un producto maestro: cuáles se ofrecen, cómo se llaman y en qué se apartan de él. */
export function LabSubproductsSection({ options, value, onChange, specs, stages, turnaroundMinutes, errors, message, disabled, picker }: LabSubproductsSectionProps) {
  const t = useTranslations('LabCatalogPage.subproduct');
  // En un producto nuevo todavía no hay nada que heredar.
  const canDiffer = specs.length > 0 || stages.length > 0 || turnaroundMinutes != null;
  return (
    <section data-help-id="lab-catalog.products.section.subproducts" className={LAB_CATALOG_SECTION}>
      <div>
        <h3 className="text-sm font-semibold">{t('title')}</h3>
        <p className="text-xs text-muted-foreground">{t('hint')}</p>
      </div>
      {picker}
      {value.length > 0 && <p className="text-xs text-muted-foreground">{t(canDiffer ? 'listHint' : 'listHintNew')}</p>}
      <ul className="space-y-2">
        {value.map((draft, index) => {
          const option = options.find((o) => o.code === draft.option_code);
          if (!option) return null;
          return (
            <SubproductRow
              key={draft.option_code}
              option={option}
              value={draft}
              onChange={(patch) => onChange(value.map((s, i) => (i === index ? { ...s, ...patch } : s)))}
              specs={specs}
              stages={stages}
              turnaroundMinutes={turnaroundMinutes}
              canDiffer={canDiffer}
              errors={errors?.[index]}
              disabled={disabled}
            />
          );
        })}
      </ul>
      {message && <p className="text-xs text-destructive">{message}</p>}
    </section>
  );
}

function SubproductRow({
  option, value, onChange, specs, stages, turnaroundMinutes, canDiffer, errors, disabled,
}: Pick<LabSubproductsSectionProps, 'specs' | 'stages' | 'turnaroundMinutes' | 'disabled'> & {
  option: LabCatalogOption;
  value: LabSubproductDraft;
  onChange: (patch: Partial<LabSubproductDraft>) => void;
  canDiffer: boolean;
  errors?: LabSubproductErrors;
}) {
  const t = useTranslations('LabCatalogPage.subproduct');
  const tPage = useTranslations('LabCatalogPage');
  const [isOpen, setIsOpen] = React.useState(false);
  const id = React.useId();

  const changes = value.attributes.filter(isOwnSpec).length + value.stages.length + (value.turnaround_minutes != null ? 1 : 0);
  const hasDetailError = !!errors?.turnaround_minutes || !!errors?.stages?.some(Boolean) || !!errors?.attributes?.some(Boolean);
  // Un error adentro no puede quedar escondido.
  const expanded = value.is_active && (isOpen || hasDetailError);

  const setStage = (stageId: number, minutes: number | null) => {
    const index = value.stages.findIndex((s) => s.stage_id === stageId);
    if (minutes == null) onChange({ stages: value.stages.filter((s) => s.stage_id !== stageId) });
    else if (index < 0) onChange({ stages: [...value.stages, { stage_id: stageId, standard_minutes: minutes }] });
    else onChange({ stages: value.stages.map((s, i) => (i === index ? { ...s, standard_minutes: minutes } : s)) });
  };

  return (
    <li className="rounded-lg border p-3">
      <div className="flex items-center gap-3">
        <span className="w-24 shrink-0 break-words text-sm text-muted-foreground">{option.label}</span>
        {value.is_active ? (
          <Input
            value={value.name}
            onChange={(e) => onChange({ name: e.target.value })}
            aria-label={t('nameOf', { option: option.label })}
            aria-invalid={!!errors?.name || undefined}
            maxLength={200}
            disabled={disabled}
            className={cn('h-9 min-w-0 flex-1', errors?.name && 'border-destructive')}
          />
        ) : <span className="min-w-0 flex-1 text-sm text-muted-foreground">{t('off')}</span>}
        <Switch checked={value.is_active} onCheckedChange={(on) => onChange({ is_active: on })} aria-label={tPage('activeNamed', { name: option.label })} disabled={disabled} />
      </div>
      {errors?.name?.message && <p className="mt-1 text-xs text-destructive">{errors.name.message}</p>}
      {value.is_active && (canDiffer || changes > 0) && (
        <Button type="button" variant="ghost" size="sm" className="mt-1.5 h-8 gap-1.5 px-2 text-muted-foreground" aria-expanded={expanded} aria-controls={id} onClick={() => setIsOpen(!expanded)}>
          <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} aria-hidden="true" />
          {changes > 0 ? t('changes', { count: changes }) : t('sameAsProduct')}
        </Button>
      )}
      {expanded && (
        <div id={id} className="mt-1 space-y-2 border-t pt-3">
          <p className="text-xs text-muted-foreground">{t('ownHint')}</p>
          {specs.length > 0 && <h4 className="pt-1 text-sm font-medium">{tPage('levels.specifications')}</h4>}
          {specs.map((spec) => {
            const index = value.attributes.findIndex((a) => a.attribute_id === spec.attribute.id);
            return (
              <OwnSpec
                key={spec.attribute.id}
                name={value.name}
                spec={spec}
                own={index >= 0 ? value.attributes[index] : null}
                onChange={(own) => onChange({
                  attributes: !own ? value.attributes.filter((_, i) => i !== index)
                    : index < 0 ? [...value.attributes, own] : value.attributes.map((a, i) => (i === index ? own : a)),
                })}
                error={index >= 0 ? errors?.attributes?.[index]?.allowed_option_codes?.message : undefined}
                disabled={disabled}
              />
            );
          })}
          <h4 className="pt-2 text-sm font-medium">{t('times')}</h4>
          {stages.map((stage) => {
            const index = value.stages.findIndex((s) => s.stage_id === stage.stage_id);
            return (
              <OwnDuration key={stage.stage_id} label={stage.name} isChild={stage.isChild} error={index >= 0 ? errors?.stages?.[index]?.standard_minutes?.message : undefined}>
                {(invalid) => (
                  <LabDurationInput
                    value={index >= 0 ? value.stages[index].standard_minutes : null}
                    onChange={(minutes) => setStage(stage.stage_id, minutes)}
                    label={`${value.name}: ${stage.name}`}
                    inherited={stage.standard_minutes}
                    invalid={invalid}
                    disabled={disabled}
                  />
                )}
              </OwnDuration>
            );
          })}
          <OwnDuration label={t('turnaround')} error={errors?.turnaround_minutes?.message}>
            {(invalid) => (
              <LabDurationInput
                value={value.turnaround_minutes}
                onChange={(minutes) => onChange({ turnaround_minutes: minutes })}
                label={`${value.name}: ${t('turnaround')}`}
                inherited={turnaroundMinutes}
                units={['hours', 'days']}
                invalid={invalid}
                disabled={disabled}
              />
            )}
          </OwnDuration>
        </div>
      )}
    </li>
  );
}

type SpecMode = 'same' | 'own' | 'hidden';

/** Una especificación en el subproducto: igual que en el producto, con sus propias opciones, o no se pide. */
function OwnSpec({ name, spec, own, onChange, error, disabled }: {
  name: string;
  spec: ProductSpec;
  own: LabSubproductAttribute | null;
  onChange: (own: LabSubproductAttribute | null) => void;
  error?: string;
  disabled: boolean;
}) {
  const t = useTranslations('LabCatalogPage.subproduct');
  const tProduct = useTranslations('LabCatalogPage.product');
  const id = React.useId();
  const { attribute } = spec;
  const mode: SpecMode = !own ? 'same' : own.is_hidden ? 'hidden' : 'own';
  const hasOptions = attribute.input_type === 'select' || attribute.input_type === 'multiselect';

  const setMode = (next: SpecMode) => {
    if (next === 'same') onChange(null);
    else onChange({ attribute_id: attribute.id, is_hidden: next === 'hidden', is_required: null, allowed_option_codes: null });
  };
  const setAllowed = (codes: string[] | null) => {
    if (!own) return;
    // Si queda como en el producto, no es una diferencia.
    const all = attribute.options.map((o) => o.code);
    const next = codes ?? all;
    const base = spec.allowed ?? all;
    const isSame = next.length === base.length && next.every((c) => base.includes(c));
    onChange({ ...own, allowed_option_codes: isSame ? null : next });
  };

  return (
    <div className="space-y-2">
      <div className="grid items-center gap-x-2 gap-y-1 [@container_(min-width:30rem)]:grid-cols-[minmax(0,1fr)_17rem]">
        <span className="min-w-0 break-words text-sm">{attribute.label}</span>
        <Select value={mode} onValueChange={(v) => { if (v && v !== mode) setMode(v as SpecMode); }} disabled={disabled}>
          <SelectTrigger className="h-9" aria-label={`${name}: ${attribute.label}`}><SelectValue /></SelectTrigger>
          <SelectContent>
            {(['same', 'own', 'hidden'] as const).map((m) => <SelectItem key={m} value={m}>{t(`spec.${m}`)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {own && mode === 'own' && (
        <div className="space-y-2 rounded-lg bg-muted/40 p-3">
          {hasOptions && (
            <LabOptionChips
              attribute={attribute}
              value={own.allowed_option_codes ?? spec.allowed}
              onChange={setAllowed}
              label={`${name}: ${attribute.label}: ${tProduct('allowedOptions')}`}
              disabled={disabled}
            />
          )}
          {error && <p className="text-xs text-destructive">{error}</p>}
          <div className="flex items-center gap-2">
            <Checkbox
              id={id}
              checked={own.is_required ?? spec.isRequired}
              onCheckedChange={(v) => onChange({ ...own, is_required: (v === true) === spec.isRequired ? null : v === true })}
              disabled={disabled}
            />
            <Label htmlFor={id} className="cursor-pointer font-normal">{tProduct('required')}</Label>
          </div>
        </div>
      )}
    </div>
  );
}

function OwnDuration({ label, isChild, error, children }: { label: string; isChild?: boolean; error?: string; children: (invalid: boolean) => React.ReactNode }) {
  return (
    <div className="grid items-center gap-x-2 gap-y-1 [@container_(min-width:30rem)]:grid-cols-[minmax(0,1fr)_17rem]">
      <span className={cn('min-w-0 break-words text-sm', isChild && 'pl-5')}>{label}</span>
      {children(!!error)}
      {error && <p className="text-xs text-destructive [@container_(min-width:30rem)]:col-span-2">{error}</p>}
    </div>
  );
}
