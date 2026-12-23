'use client';

import * as React from 'react';
import { ChevronRight, Info, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';

import { LabBillingSection } from './lab-billing-section';
import { LAB_CATALOG_SECTION, LabMoveButtons } from './lab-catalog-panel';
import { LabDurationInput, useLabDurationText } from './lab-duration';
import { LabOptionChips } from './lab-option-chips';
import { LabSubproductsSection, type LabSubproductDraft } from './lab-subproducts-section';
import { FILE_KINDS, FILE_NEEDS, subproductDrafts, type LabProductSection, type ProductFormValues } from './use-lab-product-form';

import { labProductLevels, labStageSummary, labStageTree, labSubproductName } from '@/lib/lab-catalog';
import { cn } from '@/lib/utils';

import type { LabCatalog, LabCatalogAttribute, LabProduct } from '@/lib/types';

interface LabProductFieldsProps {
  form: UseFormReturn<ProductFormValues>;
  catalog: LabCatalog;
  /** null = producto nuevo. */
  product: LabProduct | null;
  familyId: number | null;
  busy: boolean;
  /** La parte a la vista. Las demás siguen montadas: conservan lo que se está escribiendo. */
  section: LabProductSection | null;
  onManageFamilies: () => void;
}

/** Los campos de un producto maestro, de a una parte por vez. */
export function LabProductFields({ form, catalog, product, familyId, busy, section, onManageFamilies }: LabProductFieldsProps) {
  const t = useTranslations('LabCatalogPage.product');
  const tPage = useTranslations('LabCatalogPage');
  const tKind = useTranslations('LabRequestsPage.fileKind');
  const durationText = useLabDurationText();
  const { errors, isSubmitted } = form.formState;
  const revalidate = isSubmitted || !product;

  const name = form.watch('name');
  const attributes = form.watch('attributes');
  const subproducts = form.watch('subproducts');
  const stages = form.watch('stages');
  const allowsTeeth = form.watch('allows_teeth');

  const setAttributes = (next: ProductFormValues['attributes']) =>
    form.setValue('attributes', next, { shouldDirty: true, shouldValidate: revalidate });
  const patchAttribute = (index: number, patch: Partial<ProductFormValues['attributes'][number]>) =>
    setAttributes(attributes.map((a, i) => (i === index ? { ...a, ...patch } : a)));
  const setStages = (next: ProductFormValues['stages']) =>
    form.setValue('stages', next, { shouldDirty: true, shouldValidate: revalidate });

  const setSubproducts = (next: LabSubproductDraft[]) =>
    form.setValue('subproducts', next, { shouldDirty: true, shouldValidate: revalidate });

  const defining = catalog.attributes.find((a) => attributes.some((x) => x.is_subproduct && x.attribute_id === a.id));

  /** Las que se agregaron al elegirlas acá: no eran un dato del pedido. */
  const addedAsDefining = React.useRef(new Set<number>());

  /** Qué distingue a los subproductos. Sin elegir (null), el producto no tiene. */
  const setDefining = (attributeId: number | null) => {
    const kept = subproducts.filter((s) => s.is_active).map((s) => s.option_code);
    const rest = attributes.flatMap((a) => {
      if (!a.is_subproduct) return [a];
      if (addedAsDefining.current.has(a.attribute_id)) return [];
      // Ya se preguntaba en los pedidos: vuelve a ser una especificación, con las opciones que se ofrecían.
      return [{ ...a, is_subproduct: false, allowed_option_codes: kept.length > 0 ? kept : a.allowed_option_codes }];
    });
    if (attributeId == null) {
      setAttributes(rest);
      setSubproducts([]);
      return;
    }
    const current = rest.find((a) => a.attribute_id === attributeId);
    const allowed = current?.allowed_option_codes?.length ? current.allowed_option_codes : null;
    // Queda obligatoria: sin ella no se sabe qué fabricar.
    const next = { attribute_id: attributeId, help_text: '', ...current, is_subproduct: true, is_required: true, allowed_option_codes: allowed };
    if (!current) addedAsDefining.current.add(attributeId);
    setAttributes(current ? rest.map((a) => (a === current ? next : a)) : [next, ...rest]);
    setSubproducts(subproductDrafts(
      catalog.attributes.find((a) => a.id === attributeId), product, name.trim() || t('newName'), (code) => !allowed || allowed.includes(code),
    ));
  };

  const definingIndex = attributes.findIndex((a) => a.is_subproduct);
  /** Las que se eligen en cada pedido, con su posición en el formulario. */
  const specs = attributes.flatMap((config, index) => {
    const attribute = catalog.attributes.find((a) => a.id === config.attribute_id);
    return attribute && !config.is_subproduct ? [{ config, index, attribute }] : [];
  });
  /** Cambia de lugar con la vecina que se ve, no con la de los subproductos. */
  const moveSpec = (position: number, offset: -1 | 1) => {
    const [from, to] = [specs[position].index, specs[position + offset].index];
    setAttributes(attributes.map((a, i) => (i === from ? attributes[to] : i === to ? attributes[from] : a)));
  };
  const removeSpec = (attributeId: number) => {
    setAttributes(attributes.filter((a) => a.attribute_id !== attributeId));
    setSubproducts(subproducts.map((s) => ({ ...s, attributes: s.attributes.filter((a) => a.attribute_id !== attributeId) })));
  };
  const savedDefiningId = product?.attributes.find((a) => a.is_subproduct)?.attribute_id;
  const backToSpecs = definingIndex < 0 ? specs.find((x) => x.config.attribute_id === savedDefiningId)?.attribute : undefined;

  /** Los subproductos que todavía llevan el nombre propuesto siguen al del producto. */
  const rename = (next: string) => {
    const options = defining?.options ?? [];
    setSubproducts(subproducts.map((s) => {
      const label = options.find((o) => o.code === s.option_code)?.label ?? '';
      return s.name === labSubproductName(name.trim() || t('newName'), label) ? { ...s, name: labSubproductName(next.trim() || t('newName'), label) } : s;
    }));
  };

  const available = catalog.attributes.filter((a) => a.is_active && !attributes.some((x) => x.attribute_id === a.id));
  const summary = labStageSummary(stages, catalog.production_stages);
  const stageTree = labStageTree(catalog.production_stages.filter((s) => s.is_active));

  const toggleStage = (stageId: number, childIds: number[], on: boolean) => {
    if (on) setStages([...stages, { stage_id: stageId, standard_minutes: null }]);
    else {
      const isOff = (s: { stage_id: number }) => s.stage_id === stageId || childIds.includes(s.stage_id);
      setStages(stages.filter((s) => !isOff(s)));
      if (subproducts.some((x) => x.stages.some(isOff))) setSubproducts(subproducts.map((x) => ({ ...x, stages: x.stages.filter((s) => !isOff(s)) })));
    }
  };

  const stageRow = (stage: { id: number; name: string }, childIds: number[], isChild: boolean) => {
    const index = stages.findIndex((s) => s.stage_id === stage.id);
    const checked = index >= 0;
    const message = checked ? errors.stages?.[index]?.standard_minutes?.message : undefined;
    const id = `lab-stage-${stage.id}`;
    return (
      <div key={stage.id} className={cn('grid items-center gap-2 py-2 [@container_(min-width:30rem)]:grid-cols-[minmax(0,1fr)_15rem]', isChild && 'pl-7')}>
        <div className="flex min-h-9 min-w-0 items-center gap-2">
          <Checkbox id={id} checked={checked} onCheckedChange={(v) => toggleStage(stage.id, childIds, v === true)} disabled={busy} />
          <Label htmlFor={id} className={cn('min-w-0 cursor-pointer break-words', isChild && 'font-normal')}>{stage.name}</Label>
        </div>
        {checked && (
          <LabDurationInput
            value={stages[index].standard_minutes}
            onChange={(minutes) => setStages(stages.map((s, i) => (i === index ? { ...s, standard_minutes: minutes } : s)))}
            label={t('stageTime', { name: stage.name })}
            invalid={!!message}
            disabled={busy}
          />
        )}
        {message && <p className="text-xs text-destructive [@container_(min-width:30rem)]:col-span-2">{message}</p>}
      </div>
    );
  };

  return (
    <>
      <div hidden={section !== 'data'} className="space-y-4">
        {product && <LabProductLevels form={form} catalog={catalog} />}

        <section className={LAB_CATALOG_SECTION}>
          <h3 className="text-sm font-semibold">{t('sectionData')}</h3>
          <div className="grid gap-x-4 gap-y-3 [@container_(min-width:36rem)]:grid-cols-2">
            <FormField control={form.control} name="name" render={({ field }) => (
              <FormItem className="mb-0 px-0">
                <FormLabel>{t('name')}</FormLabel>
                <FormControl><Input {...field} onChange={(e) => { rename(e.target.value); field.onChange(e); }} maxLength={160} disabled={busy} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="family_id" render={({ field }) => (
              <FormItem className="relative mb-0 px-0">
                <FormLabel>{tPage('levels.family')}</FormLabel>
                <Button type="button" variant="link" size="sm" className="absolute right-0 top-0 h-5 p-0 text-xs" onClick={onManageFamilies} disabled={busy}>{t('manageFamilies')}</Button>
                <Select value={field.value} onValueChange={(v) => { if (v) field.onChange(v); }} disabled={busy}>
                  <FormControl><SelectTrigger><SelectValue placeholder={t('familyPick')} /></SelectTrigger></FormControl>
                  <SelectContent>
                    {catalog.families.filter((f) => f.is_active || f.id === familyId).map((f) => <SelectItem key={f.id} value={String(f.id)}>{f.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
          </div>
          <FormField control={form.control} name="description" render={({ field }) => (
            <FormItem className="mb-0 px-0">
              <FormLabel>{t('description')}</FormLabel>
              <FormControl><Textarea rows={2} {...field} disabled={busy} /></FormControl>
            </FormItem>
          )} />
          {product && (
            <FormField control={form.control} name="is_active" render={({ field }) => (
              <SwitchRow label={t('active')} hint={t('activeHint')} checked={field.value} onChange={field.onChange} disabled={busy} />
            )} />
          )}
        </section>
      </div>
      <div hidden={section !== 'specifications'} className="space-y-4">
        <section data-help-id="lab-catalog.products.section.specifications" className={LAB_CATALOG_SECTION}>
          <div>
            <h3 className="text-sm font-semibold">{t('sectionSpecs')}</h3>
            <p className="text-xs text-muted-foreground">{t('specsHint')}</p>
          </div>
          <ul className="space-y-2">
            {specs.map(({ config, index, attribute }, position) => {
              const original = product?.attributes.find((a) => a.attribute_id === config.attribute_id);
              return (
                <AttributeRow
                  key={config.attribute_id}
                  attribute={attribute}
                  config={config}
                  hasRules={!!original && (Object.keys(original.visible_when).length > 0 || original.option_rules.length > 0)}
                  error={errors.attributes?.[index]?.allowed_option_codes?.message}
                  isFirst={position === 0}
                  isLast={position === specs.length - 1}
                  disabled={busy}
                  onMove={(offset) => moveSpec(position, offset)}
                  onRemove={() => removeSpec(config.attribute_id)}
                  onChange={(patch) => patchAttribute(index, patch)}
                />
              );
            })}
          </ul>
          {specs.length === 0 && <p className="text-sm text-muted-foreground">{t('noSpecs')}</p>}
          {available.length > 0 && (
            <Select
              // Vuelve a «Agregar» después de cada elección.
              key={attributes.length}
              onValueChange={(v) => {
                if (v) setAttributes([...attributes, { attribute_id: Number(v), is_required: false, is_subproduct: false, allowed_option_codes: null, help_text: '' }]);
              }}
              disabled={busy}
            >
              <SelectTrigger data-help-id="lab-catalog.products.btn.add-specification" className="h-9 w-full [@container_(min-width:30rem)]:w-72">
                <div className="flex items-center gap-2"><Plus className="h-4 w-4" aria-hidden="true" /><SelectValue placeholder={t('addSpec')} /></div>
              </SelectTrigger>
              <SelectContent>
                {available.map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.label}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </section>
      </div>
      <div hidden={section !== 'stages'} className="space-y-4">
        <section data-help-id="lab-catalog.products.section.product-stages" className={LAB_CATALOG_SECTION}>
          <div>
            <h3 className="text-sm font-semibold">{t('sectionStages')}</h3>
            <p className="text-xs text-muted-foreground">{t('stagesHint')}</p>
          </div>
          <div className="divide-y">
            {stageTree.map((stage) => {
              const isOn = stages.some((s) => s.stage_id === stage.id);
              return (
                <div key={stage.id}>
                  {stageRow(stage, stage.children.map((c) => c.id), false)}
                  {isOn && stage.children.map((child) => stageRow(child, [], true))}
                </div>
              );
            })}
          </div>
          {summary.count > 0 && (
            <p className="text-sm">
              {t('stagesTotal')} <span className="font-semibold">{summary.minutes > 0 ? durationText(summary.minutes) : '—'}</span>
              {summary.undefinedCount > 0 && <span className="text-muted-foreground"> · {tPage('stagesUndefined', { count: summary.undefinedCount })}</span>}
            </p>
          )}
        </section>

        <section data-help-id="lab-catalog.products.section.turnaround" className={LAB_CATALOG_SECTION}>
          <div>
            <h3 className="text-sm font-semibold">{t('sectionTurnaround')}</h3>
            <p className="text-xs text-muted-foreground">{t('turnaroundHint')}</p>
          </div>
          <FormField control={form.control} name="turnaround_minutes" render={({ field, fieldState }) => (
            <div className="space-y-1">
              <LabDurationInput className="max-w-xs" value={field.value} onChange={field.onChange} label={t('sectionTurnaround')} units={['hours', 'days']} invalid={!!fieldState.error} disabled={busy} />
              {fieldState.error && <p className="text-xs text-destructive">{fieldState.error.message}</p>}
            </div>
          )} />
          <FormField control={form.control} name="turnaround_business_hours" render={({ field }) => (
            <SwitchRow label={t('businessHours')} hint={t('businessHoursHint')} checked={field.value} onChange={field.onChange} disabled={busy} />
          )} />
        </section>
      </div>
      <div hidden={section !== 'subproducts'} className="space-y-4">
        <LabSubproductsSection
          options={defining?.options.filter((o) => o.is_active) ?? []}
          value={subproducts}
          onChange={setSubproducts}
          specs={specs.flatMap(({ attribute, config }) => (attribute.is_active ? [{ attribute, isRequired: config.is_required, allowed: config.allowed_option_codes }] : []))}
          stages={stageTree.flatMap((stage) => [stage, ...stage.children].flatMap((s) => {
            const own = stages.find((x) => x.stage_id === s.id);
            return own ? [{ ...own, name: s.name, isChild: s.parent_id != null }] : [];
          }))}
          turnaroundMinutes={form.watch('turnaround_minutes')}
          errors={Array.isArray(errors.subproducts) ? errors.subproducts : undefined}
          message={errors.subproducts?.root?.message ?? errors.subproducts?.message}
          disabled={busy}
          picker={(
            <DefiningPicker
              attributes={catalog.attributes.filter((a) => a.id === defining?.id || (a.is_active && a.input_type === 'select' && a.options.some((o) => o.is_active)))}
              config={attributes[definingIndex]}
              backToSpecs={backToSpecs?.label}
              onPick={setDefining}
              onChange={(patch) => patchAttribute(definingIndex, patch)}
              disabled={busy}
            />
          )}
        />
      </div>
      <div hidden={section !== 'requirements'} className="space-y-4">
        <section data-help-id="lab-catalog.products.section.requirements" className={LAB_CATALOG_SECTION}>
          <h3 className="text-sm font-semibold">{t('sectionRequirements')}</h3>
          <FormField control={form.control} name="allows_teeth" render={({ field }) => (
            <SwitchRow label={t('allowsTeeth')} checked={field.value} onChange={(on) => { field.onChange(on); if (!on) form.setValue('teeth_required', false, { shouldDirty: true }); }} disabled={busy} />
          )} />
          {allowsTeeth && (
            <FormField control={form.control} name="teeth_required" render={({ field }) => (
              <SwitchRow label={t('teethRequired')} checked={field.value} onChange={field.onChange} disabled={busy} />
            )} />
          )}
          <div className="grid gap-3 [@container_(min-width:36rem)]:grid-cols-2">
            {FILE_KINDS.map((kind) => (
              <FormField key={kind} control={form.control} name={`files.${kind}`} render={({ field }) => (
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 text-sm">{tKind(kind)}</span>
                  <Select value={field.value} onValueChange={(v) => { if (v) field.onChange(v); }} disabled={busy}>
                    <SelectTrigger className="h-9 w-36 shrink-0" aria-label={tKind(kind)}><SelectValue /></SelectTrigger>
                    <SelectContent>{FILE_NEEDS.map((need) => <SelectItem key={need} value={need}>{t(`fileNeed.${need}`)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              )} />
            ))}
          </div>
        </section>
      </div>
      <div hidden={section !== 'billing'} className="space-y-4">
        <LabBillingSection form={form} catalog={catalog} busy={busy} revalidate={revalidate} />
      </div>
    </>
  );
}

interface LabProductSummaryProps {
  form: UseFormReturn<ProductFormValues>;
  catalog: LabCatalog;
  /** Además de los niveles: etapas, plazo, piezas y archivos. */
  detailed?: boolean;
}

/** Cómo queda el producto en el catálogo con lo que hay cargado. */
export function LabProductLevels({ form, catalog, detailed = false }: LabProductSummaryProps) {
  const t = useTranslations('LabCatalogPage.product');
  const tPage = useTranslations('LabCatalogPage');
  const tKind = useTranslations('LabRequestsPage.fileKind');
  const durationText = useLabDurationText();
  const values = form.watch();
  const levels = labProductLevels(values.attributes, values.subproducts, catalog.attributes);
  const summary = labStageSummary(values.stages, catalog.production_stages);
  const files = FILE_KINDS.filter((kind) => values.files[kind] !== 'no');

  const stages = summary.count === 0 ? tPage('stagesNone') : [
    summary.minutes > 0 ? durationText(summary.minutes) : null,
    summary.undefinedCount > 0 ? tPage('stagesUndefined', { count: summary.undefinedCount }) : null,
  ].filter(Boolean).join(' · ');
  const turnaround = values.turnaround_minutes ? durationText(values.turnaround_minutes) : null;
  const mains = values.articles.filter((a) => a.kind !== 'extra' && a.service_id != null);

  return (
    <section data-help-id="lab-catalog.products.section.levels" className="rounded-xl bg-muted/40 p-3 text-sm">
      <dl className="space-y-2">
        <Level label={tPage('levels.family')}>{catalog.families.find((f) => String(f.id) === values.family_id)?.name ?? '—'}</Level>
        <Level label={tPage('levels.product')}>{values.name.trim() || '—'}</Level>
        <Level label={tPage('levels.subproducts')}>{levels.subproducts.length > 0 ? levels.subproducts.map((sub, i) => <span key={i} className="block">{sub}</span>) : t('noSubproducts')}</Level>
        <Level label={tPage('levels.specifications')}>{levels.specifications.length > 0 ? levels.specifications.join(', ') : t('noOtherSpecs')}</Level>
        {detailed && (
          <>
            <Level label={tPage('columns.stages')}>{stages}</Level>
            <Level label={t('sectionTurnaround')}>{!turnaround ? tPage('noTurnaround') : values.turnaround_business_hours ? tPage('turnaroundBusiness', { duration: turnaround }) : turnaround}</Level>
            <Level label={t('teeth')}>{t(!values.allows_teeth ? 'fileNeed.no' : values.teeth_required ? 'fileNeed.required' : 'fileNeed.optional')}</Level>
            <Level label={t('files')}>{files.length > 0 ? files.map((kind) => `${tKind(kind)} (${t(`fileNeed.${values.files[kind]}`).toLowerCase()})`).join(', ') : t('noFiles')}</Level>
            <Level label={t('tabs.billing')}>{mains.length > 0 ? mains.map((a) => <span key={a.key} className="block">{a.code} · {a.name}</span>) : tPage('billing.noArticle')}</Level>
          </>
        )}
      </dl>
    </section>
  );
}

function Level({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-x-3 [@container_(min-width:30rem)]:grid-cols-[9rem_minmax(0,1fr)]">
      <dt className="flex items-center gap-1 text-muted-foreground"><ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{label}</dt>
      <dd className="min-w-0 break-words font-medium">{children}</dd>
    </div>
  );
}

export function SwitchRow({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  const id = React.useId();
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <Label htmlFor={id} className="cursor-pointer">{label}</Label>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );
}

interface AttributeRowProps {
  attribute: LabCatalogAttribute;
  config: ProductFormValues['attributes'][number];
  hasRules: boolean;
  error?: string;
  isFirst: boolean;
  isLast: boolean;
  disabled: boolean;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
  onChange: (patch: Partial<ProductFormValues['attributes'][number]>) => void;
}

function AttributeRow({ attribute, config, hasRules, error, isFirst, isLast, disabled, onMove, onRemove, onChange }: AttributeRowProps) {
  const t = useTranslations('LabCatalogPage.product');
  const tPage = useTranslations('LabCatalogPage');
  const id = React.useId();
  const hasOptions = attribute.input_type === 'select' || attribute.input_type === 'multiselect';

  return (
    <li className="space-y-3 rounded-lg border p-3">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <span className="min-w-0 break-words text-sm font-medium">{attribute.label}</span>
          {!attribute.is_active && <Badge variant="outline">{tPage('inactive')}</Badge>}
        </div>
        <LabMoveButtons name={attribute.label} isFirst={isFirst} isLast={isLast} onMove={onMove} disabled={disabled} />
        <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" aria-label={t('removeSpec', { name: attribute.label })} title={t('removeSpec', { name: attribute.label })} onClick={onRemove} disabled={disabled}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      {hasRules && <p className="flex items-start gap-1.5 text-xs text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{t('hasRules')}</p>}
      {hasOptions && (
        <div className="space-y-1.5">
          <p className="text-xs text-muted-foreground">{t('allowedOptions')}</p>
          <LabOptionChips attribute={attribute} value={config.allowed_option_codes} onChange={(codes) => onChange({ allowed_option_codes: codes })} label={`${attribute.label}: ${t('allowedOptions')}`} disabled={disabled} />
          {error && <p className="text-xs text-destructive" aria-invalid="true">{error}</p>}
        </div>
      )}
      <div className="flex items-center gap-2">
        <Checkbox id={`${id}-required`} checked={config.is_required} onCheckedChange={(v) => onChange({ is_required: v === true })} disabled={disabled} />
        <Label htmlFor={`${id}-required`} className="cursor-pointer font-normal">{t('required')}</Label>
      </div>
      <Input value={config.help_text} onChange={(e) => onChange({ help_text: e.target.value })} placeholder={t('helpText')} aria-label={`${attribute.label}: ${t('helpText')}`} disabled={disabled} className="h-9" />
    </li>
  );
}

const NONE = 'none';

interface DefiningPickerProps {
  /** Las de opción única: de cada opción sale un subproducto. */
  attributes: LabCatalogAttribute[];
  /** La elegida. */
  config?: ProductFormValues['attributes'][number];
  /** La que los definía y volvió a ser una especificación del pedido. */
  backToSpecs?: string;
  onPick: (attributeId: number | null) => void;
  onChange: (patch: Partial<ProductFormValues['attributes'][number]>) => void;
  disabled: boolean;
}

/** En qué se diferencian los subproductos, y cómo se piden al cargar un trabajo. */
function DefiningPicker({ attributes, config, backToSpecs, onPick, onChange, disabled }: DefiningPickerProps) {
  const t = useTranslations('LabCatalogPage.subproduct');
  const id = React.useId();
  const value = config ? String(config.attribute_id) : NONE;
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-by`}>{t('differBy')}</Label>
        <Select value={value} onValueChange={(v) => { if (v && v !== value) onPick(v === NONE ? null : Number(v)); }} disabled={disabled}>
          <SelectTrigger id={`${id}-by`} data-help-id="lab-catalog.products.field.subproducts-by" className="h-9 w-full [@container_(min-width:30rem)]:w-72"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>{t('none')}</SelectItem>
            {attributes.map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.label}</SelectItem>)}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">{config ? t('differByHint') : backToSpecs ? t('backToSpecs', { name: backToSpecs }) : t('noneHint')}</p>
      </div>
      {config && (
        <>
          <div className="flex items-center gap-2">
            <Checkbox id={`${id}-required`} checked={config.is_required} onCheckedChange={(v) => onChange({ is_required: v === true })} disabled={disabled} />
            <Label htmlFor={`${id}-required`} className="cursor-pointer font-normal">{t('required')}</Label>
          </div>
          <Input value={config.help_text} onChange={(e) => onChange({ help_text: e.target.value })} placeholder={t('helpText')} aria-label={t('helpText')} disabled={disabled} className="h-9" />
        </>
      )}
    </div>
  );
}
