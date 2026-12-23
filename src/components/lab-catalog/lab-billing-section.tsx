'use client';

import * as React from 'react';
import { ChevronDown, Info, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { UseFormReturn } from 'react-hook-form';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

import { LabArticleSearch } from './lab-article-search';
import { LAB_CATALOG_SECTION } from './lab-catalog-panel';
import { toArticleRules, type LabArticleDraft, type ProductFormValues } from './use-lab-product-form';

import { formatMoney } from '@/lib/currency';
import { resolveLabArticleRules } from '@/lib/lab-billing';
import { labAllowedOptions } from '@/lib/lab-catalog';
import { labAutoArticles } from '@/lib/lab-requests';
import { cn } from '@/lib/utils';

import type { LabCatalog, LabCatalogAttribute, LabCondition, LabRequestOrigin, LabSpecifications } from '@/lib/types';

const ORIGINS: LabRequestOrigin[] = ['new', 'repeat', 'reprint'];
const MODES = ['required', 'suggested', 'optional'] as const;
/** «Vale antes que las demás». */
const PRIORITY = 10;
const NONE = 'none';

/** De qué puede depender una regla. */
interface Dimension {
  key: string;
  target: Pick<LabCondition, 'attr' | 'field'>;
  label: string;
  /** Sin opciones: un rango de números. */
  options: { value: string; label: string }[] | null;
}

const leafKey = (leaf: LabCondition) => (leaf.attr ? `attr:${leaf.attr}` : `field:${leaf.field}`);
const leafValues = (leaf: LabCondition) => (leaf.in ?? (leaf.eq !== undefined ? [leaf.eq] : [])).map(String);
const targetOf = ({ attr, field }: LabCondition): Pick<LabCondition, 'attr' | 'field'> => (attr ? { attr } : { field });

/** Las comparaciones de una regla, si son de las que se editan acá; null = regla especial, se conserva. */
function editableLeaves(condition: LabCondition, dimensions: Dimension[]): LabCondition[] | null {
  const leaves = condition.all ?? (Object.keys(condition).length > 0 ? [condition] : []);
  const isEditable = leaves.every((leaf) => {
    const dimension = dimensions.find((d) => d.key === leafKey(leaf));
    return dimension != null && (dimension.options ? leaf.eq !== undefined || leaf.in !== undefined : leaf.between !== undefined);
  }) && new Set(leaves.map(leafKey)).size === leaves.length;
  return isEditable ? leaves : null;
}

const toCondition = (leaves: LabCondition[]): LabCondition => (leaves.length === 0 ? {} : leaves.length === 1 ? leaves[0] : { all: leaves });

interface LabBillingSectionProps {
  form: UseFormReturn<ProductFormValues>;
  catalog: LabCatalog;
  busy: boolean;
  revalidate: boolean;
}

/** Con qué artículo de FacturApp se factura el producto: el habitual, sus excepciones y los adicionales. */
export function LabBillingSection({ form, catalog, busy, revalidate }: LabBillingSectionProps) {
  const t = useTranslations('LabCatalogPage.billing');
  const tOrigin = useTranslations('LabRequestsPage.origin');
  const { errors } = form.formState;
  const rules = form.watch('articles');
  const attributes = form.watch('attributes');
  const allowsTeeth = form.watch('allows_teeth');
  const [openKeys, setOpenKeys] = React.useState<ReadonlySet<string>>(new Set());
  const nextKey = React.useRef(0);

  const setRules = (next: LabArticleDraft[]) => form.setValue('articles', next, { shouldDirty: true, shouldValidate: revalidate });
  const patch = (key: string, change: Partial<LabArticleDraft>) => setRules(rules.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const remove = (key: string) => setRules(rules.filter((r) => r.key !== key));
  const add = (kind: LabArticleDraft['kind'], change: Partial<LabArticleDraft> = {}) => {
    nextKey.current += 1;
    const key = `new-${nextKey.current}`;
    setRules([...rules, {
      key, kind, service_id: null, code: null, name: null, price: null, currency: null, service_is_active: true, no_charge: false,
      condition: {}, priority: 0, extra_mode: kind === 'extra' ? 'suggested' : null, choice_group: null, default_quantity: 1,
      quantity_by: 'unit', quantity_attribute_id: null, notes: null, ...change,
    }]);
    setOpenKeys((prev) => new Set(prev).add(key));
  };
  const toggle = (key: string) => setOpenKeys((prev) => {
    const next = new Set(prev);
    if (!next.delete(key)) next.add(key);
    return next;
  });

  const productAttributes = attributes.flatMap((config) => {
    const attribute = catalog.attributes.find((a) => a.id === config.attribute_id);
    return attribute ? [{ attribute, config }] : [];
  });
  const dimensions: Dimension[] = [
    ...productAttributes.flatMap(({ attribute, config }) => (attribute.input_type === 'select' || attribute.input_type === 'multiselect' ? [{
      key: `attr:${attribute.code}`,
      target: { attr: attribute.code },
      label: attribute.label,
      options: labAllowedOptions(attribute, config.is_subproduct ? null : config.allowed_option_codes).map((o) => ({ value: o.code, label: o.label })),
    }] : [])),
    { key: 'field:origin', target: { field: 'origin' }, label: t('origin'), options: ORIGINS.map((o) => ({ value: o, label: tOrigin(o) })) },
    ...(catalog.agreements.length > 0 ? [{ key: 'field:agreement', target: { field: 'agreement' }, label: t('agreement'), options: catalog.agreements.map((g) => ({ value: g.code, label: g.name })) }] : []),
    ...(allowsTeeth ? [{ key: 'field:teeth_count', target: { field: 'teeth_count' }, label: t('teethCount'), options: null }] : []),
  ];
  const numbers = productAttributes.filter(({ attribute }) => attribute.input_type === 'number').map(({ attribute }) => attribute);

  const row = (rule: LabArticleDraft) => {
    const index = rules.indexOf(rule);
    const failed = errors.articles?.[index];
    return (
      <RuleRow
        key={rule.key}
        rule={rule}
        dimensions={dimensions}
        numbers={numbers}
        allowsTeeth={allowsTeeth}
        errors={{ article: failed?.service_id?.message, condition: failed?.condition?.message as string | undefined, quantity: failed?.default_quantity?.message }}
        open={rule.kind === 'base' || openKeys.has(rule.key) || !!failed}
        onToggle={() => toggle(rule.key)}
        onChange={(change) => patch(rule.key, change)}
        onRemove={() => remove(rule.key)}
        disabled={busy}
      />
    );
  };

  const base = rules.filter((r) => r.kind === 'base');
  const exceptions = rules.filter((r) => r.kind === 'exception');
  const extras = rules.filter((r) => r.kind === 'extra');

  return (
    <>
      <section data-help-id="lab-catalog.products.section.billing-base" className={LAB_CATALOG_SECTION}>
        <SectionHeader title={t('base')} hint={t('baseHint')} />
        {base.length === 0 && <p className="text-sm text-muted-foreground">{t(exceptions.length > 0 ? 'baseNoneWithExceptions' : 'baseNone')}</p>}
        {base.length > 1 && <Warning>{t('baseMany')}</Warning>}
        <ul className="space-y-2">{base.map(row)}</ul>
        {base.length === 0 && (
          <LabArticleSearch
            label={t('pickArticle')}
            showPrice
            disabled={busy}
            onPick={(a) => add('base', { service_id: a.id, code: a.code, name: a.name, price: a.price, currency: a.currency })}
          />
        )}
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />{t('repeatHint')}</p>
      </section>

      <section data-help-id="lab-catalog.products.section.billing-exceptions" className={LAB_CATALOG_SECTION}>
        <SectionHeader title={t('exceptions')} hint={t('exceptionsHint')} />
        <ul className="space-y-2">{exceptions.map(row)}</ul>
        <Button type="button" variant="outline" size="sm" className="gap-1.5" data-help-id="lab-catalog.products.btn.add-billing-exception" onClick={() => add('exception')} disabled={busy}>
          <Plus className="h-4 w-4" />{t('addException')}
        </Button>
      </section>

      <section data-help-id="lab-catalog.products.section.billing-extras" className={LAB_CATALOG_SECTION}>
        <SectionHeader title={t('extras')} hint={t('extrasHint')} />
        <ul className="space-y-2">{extras.map(row)}</ul>
        <Button type="button" variant="outline" size="sm" className="gap-1.5" data-help-id="lab-catalog.products.btn.add-billing-extra" onClick={() => add('extra')} disabled={busy}>
          <Plus className="h-4 w-4" />{t('addExtra')}
        </Button>
      </section>

      {rules.length > 0 && <BillingTest rules={rules} catalog={catalog} dimensions={dimensions} numbers={numbers} />}
    </>
  );
}

function SectionHeader({ title, hint }: { title: string; hint: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300">
      <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

interface RuleRowProps {
  rule: LabArticleDraft;
  dimensions: Dimension[];
  /** Especificaciones numéricas del producto: pueden dar la cantidad. */
  numbers: LabCatalogAttribute[];
  allowsTeeth: boolean;
  errors: { article?: string; condition?: string; quantity?: string };
  open: boolean;
  onToggle: () => void;
  onChange: (change: Partial<LabArticleDraft>) => void;
  onRemove: () => void;
  disabled: boolean;
}

function RuleRow({ rule, dimensions, numbers, allowsTeeth, errors, open, onToggle, onChange, onRemove, disabled }: RuleRowProps) {
  const t = useTranslations('LabCatalogPage.billing');
  const id = React.useId();
  const leaves = editableLeaves(rule.condition, dimensions);
  const conditionText = leaves == null ? t('special') : leaves.map((leaf) => {
    const dimension = dimensions.find((d) => d.key === leafKey(leaf));
    const value = leaf.between ? t('range', { from: leaf.between[0], to: leaf.between[1] })
      : leafValues(leaf).map((v) => dimension?.options?.find((o) => o.value === v)?.label ?? v).join(t('or'));
    return `${dimension?.label}: ${value || '…'}`;
  }).join(' · ');
  const article = rule.service_id != null ? `${rule.code} · ${rule.name}` : rule.no_charge ? t('noCharge') : t('noArticle');
  const isExtra = rule.kind === 'extra';
  const quantityBy = rule.quantity_by === 'attribute' ? `attribute:${rule.quantity_attribute_id}` : rule.quantity_by;

  const details = (
    <>
      {rule.kind !== 'base' && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">{t(isExtra ? 'whenExtra' : 'when')}</p>
          {leaves ? <ConditionEditor leaves={leaves} dimensions={dimensions} onChange={(next) => onChange({ condition: toCondition(next) })} disabled={disabled} />
            : <p className="text-xs text-muted-foreground">{t('specialHint')}</p>}
          {errors.condition && <p className="text-xs text-destructive" aria-invalid="true">{errors.condition}</p>}
        </div>
      )}

      <div className="space-y-2">
        {rule.kind !== 'base' && <p className="text-xs font-medium text-muted-foreground">{t(isExtra ? 'adds' : 'then')}</p>}
        {rule.service_id != null && (
          <p className="text-sm">
            <span className="font-mono text-xs">{rule.code}</span> {rule.name}
            {rule.price != null && <span className="tabular-nums text-muted-foreground"> · {formatMoney(rule.price, rule.currency)}</span>}
          </p>
        )}
        {!rule.service_is_active && <Warning>{t('inactiveArticle')}</Warning>}
        {!rule.no_charge && (
          <LabArticleSearch
            label={t(rule.service_id != null ? 'changeArticle' : 'pickArticle')}
            showPrice
            disabled={disabled}
            onPick={(a) => onChange({ service_id: a.id, code: a.code, name: a.name, price: a.price, currency: a.currency, service_is_active: true })}
          />
        )}
        {(rule.kind === 'exception' || rule.no_charge) && (
          <div className="flex items-center gap-2">
            <Switch
              id={`${id}-free`}
              checked={rule.no_charge}
              disabled={disabled}
              onCheckedChange={(on) => onChange(on
                ? { no_charge: true, service_id: null, code: null, name: null, price: null, currency: null, service_is_active: true, default_quantity: 1, quantity_by: 'unit', quantity_attribute_id: null }
                : { no_charge: false })}
            />
            <Label htmlFor={`${id}-free`} className="cursor-pointer font-normal">{t('noCharge')}</Label>
          </div>
        )}
        {errors.article && <p className="text-xs text-destructive" aria-invalid="true">{errors.article}</p>}
      </div>

      {!rule.no_charge && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor={`${id}-quantity`} className="font-normal">{t('quantity')}</Label>
            <Input
              id={`${id}-quantity`}
              type="number"
              min={0}
              step="any"
              className="h-9 w-20"
              value={Number.isNaN(rule.default_quantity) ? '' : rule.default_quantity}
              onChange={(e) => onChange({ default_quantity: e.target.value === '' ? NaN : Number(e.target.value) })}
              aria-invalid={!!errors.quantity}
              disabled={disabled}
            />
            <Select
              value={quantityBy}
              onValueChange={(v) => {
                if (!v) return;
                const [by, attributeId] = v.split(':');
                onChange({ quantity_by: by as LabArticleDraft['quantity_by'], quantity_attribute_id: attributeId ? Number(attributeId) : null });
              }}
              disabled={disabled}
            >
              <SelectTrigger className="h-9 w-56" aria-label={t('quantityBy')}><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="unit">{t('by.unit')}</SelectItem>
                {(allowsTeeth || rule.quantity_by === 'teeth') && <SelectItem value="teeth">{t('by.teeth')}</SelectItem>}
                {isExtra && (allowsTeeth || rule.quantity_by === 'teeth_after_first') && <SelectItem value="teeth_after_first">{t('by.teethAfterFirst')}</SelectItem>}
                {numbers.map((a) => <SelectItem key={a.id} value={`attribute:${a.id}`}>{t('by.attribute', { name: a.label })}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {errors.quantity && <p className="text-xs text-destructive">{errors.quantity}</p>}
        </div>
      )}

      {isExtra && (
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor={`${id}-mode`} className="font-normal">{t('mode')}</Label>
          <Select value={rule.extra_mode ?? 'suggested'} onValueChange={(v) => { if (v) onChange({ extra_mode: v as LabArticleDraft['extra_mode'] }); }} disabled={disabled}>
            <SelectTrigger id={`${id}-mode`} className="h-9 w-72"><SelectValue /></SelectTrigger>
            <SelectContent>{MODES.map((m) => <SelectItem key={m} value={m}>{t(`modes.${m}`)}</SelectItem>)}</SelectContent>
          </Select>
          {rule.choice_group && <Badge variant="outline">{t('group', { name: rule.choice_group })}</Badge>}
        </div>
      )}
      {rule.kind === 'exception' && (
        <div className="flex items-center gap-2">
          <Switch id={`${id}-first`} checked={rule.priority > 0} onCheckedChange={(on) => onChange({ priority: on ? PRIORITY : 0 })} disabled={disabled} />
          <Label htmlFor={`${id}-first`} className="cursor-pointer font-normal">{t('first')}</Label>
        </div>
      )}
      {rule.notes && <p className="text-xs text-muted-foreground">{t('note', { text: rule.notes })}</p>}
    </>
  );

  const removeButton = (
    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0 text-destructive hover:text-destructive" aria-label={t('remove', { name: article })} title={t('remove', { name: article })} onClick={onRemove} disabled={disabled}>
      <Trash2 className="h-4 w-4" />
    </Button>
  );

  if (rule.kind === 'base') {
    return (
      <li className="flex items-start gap-2 rounded-lg border p-3">
        <div className="min-w-0 flex-1 space-y-3">{details}</div>
        {removeButton}
      </li>
    );
  }
  return (
    <li className="rounded-lg border">
      <div className="flex items-center gap-1 p-2">
        <button type="button" aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2 rounded-md p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', !open && '-rotate-90')} aria-hidden="true" />
          <span className="min-w-0 flex-1 break-words text-sm">
            <span className="block text-xs text-muted-foreground">{conditionText || t(isExtra ? 'always' : 'newException')}</span>
            <span className="font-medium">{article}</span>
            {rule.default_quantity !== 1 && !Number.isNaN(rule.default_quantity) && <span className="tabular-nums text-muted-foreground"> ×{rule.default_quantity}</span>}
          </span>
          {!rule.service_is_active && <Badge variant="outline" className="shrink-0 border-amber-500/50 text-amber-800 dark:text-amber-300">{t('inactive')}</Badge>}
        </button>
        {removeButton}
      </div>
      <div id={`${id}-body`} hidden={!open} className="space-y-4 border-t p-3">{details}</div>
    </li>
  );
}

interface ConditionEditorProps {
  leaves: LabCondition[];
  dimensions: Dimension[];
  onChange: (leaves: LabCondition[]) => void;
  disabled: boolean;
}

/** Se tienen que cumplir todas; dentro de cada una alcanza con un valor. */
function ConditionEditor({ leaves, dimensions, onChange, disabled }: ConditionEditorProps) {
  const t = useTranslations('LabCatalogPage.billing');
  const available = dimensions.filter((d) => !leaves.some((l) => leafKey(l) === d.key));
  const replace = (index: number, leaf: LabCondition) => onChange(leaves.map((l, i) => (i === index ? leaf : l)));

  return (
    <div className="space-y-2">
      {leaves.map((leaf, index) => {
        const dimension = dimensions.find((d) => d.key === leafKey(leaf));
        if (!dimension) return null;
        const values = leafValues(leaf);
        // Un valor que el producto ya no ofrece se muestra igual, para poder quitarlo.
        const options = [...(dimension.options ?? []), ...values.filter((v) => !dimension.options?.some((o) => o.value === v)).map((v) => ({ value: v, label: v }))];
        const setValues = (next: string[]) => replace(index, { ...targetOf(leaf), ...(next.length === 1 ? { eq: next[0] } : { in: next }) });
        const between = leaf.between ?? [1, 1];
        return (
          <div key={dimension.key} className="flex items-start gap-2 rounded-md bg-muted/40 p-2">
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-sm">{dimension.label}</p>
              {dimension.options ? (
                <div role="group" aria-label={dimension.label} className="flex flex-wrap gap-1.5">
                  {options.map((o) => {
                    const isOn = values.includes(o.value);
                    return (
                      <Button key={o.value} type="button" size="sm" className="h-7 text-xs" variant={isOn ? 'default' : 'outline'} aria-pressed={isOn} onClick={() => setValues(isOn ? values.filter((v) => v !== o.value) : [...values, o.value])} disabled={disabled}>
                        {o.label}
                      </Button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex items-center gap-2 text-sm">
                  {([0, 1] as const).map((side) => (
                    <React.Fragment key={side}>
                      <span>{t(side === 0 ? 'from' : 'to')}</span>
                      <Input
                        type="number"
                        min={0}
                        className="h-8 w-20"
                        aria-label={`${dimension.label}: ${t(side === 0 ? 'from' : 'to')}`}
                        value={Number.isNaN(between[side]) ? '' : between[side]}
                        onChange={(e) => {
                          const n = e.target.value === '' ? NaN : Number(e.target.value);
                          replace(index, { ...targetOf(leaf), between: side === 0 ? [n, between[1]] : [between[0], n] });
                        }}
                        disabled={disabled}
                      />
                    </React.Fragment>
                  ))}
                </div>
              )}
            </div>
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={t('remove', { name: dimension.label })} onClick={() => onChange(leaves.filter((_, i) => i !== index))} disabled={disabled}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        );
      })}
      {available.length > 0 && (
        <Select
          value=""
          onValueChange={(key) => {
            const dimension = dimensions.find((d) => d.key === key);
            if (dimension) onChange([...leaves, { ...dimension.target, ...(dimension.options ? { in: [] } : { between: [1, 1] as [number, number] }) }]);
          }}
          disabled={disabled}
        >
          <SelectTrigger className="h-8 w-60 text-xs"><SelectValue placeholder={t('addCondition')} /></SelectTrigger>
          <SelectContent>{available.map((d) => <SelectItem key={d.key} value={d.key}>{d.label}</SelectItem>)}</SelectContent>
        </Select>
      )}
    </div>
  );
}

interface BillingTestProps {
  rules: LabArticleDraft[];
  catalog: LabCatalog;
  dimensions: Dimension[];
  numbers: LabCatalogAttribute[];
}

/** Qué se facturaría en un pedido, con las reglas como están en pantalla (también sin guardar). */
function BillingTest({ rules, catalog, dimensions, numbers }: BillingTestProps) {
  const t = useTranslations('LabCatalogPage.billing');
  const id = React.useId();
  const [picked, setPicked] = React.useState<Record<string, string>>({ 'field:origin': 'new' });
  const [teeth, setTeeth] = React.useState(1);
  const pick = (key: string, value: string) => setPicked((prev) => ({ ...prev, [key]: value }));

  const specifications: LabSpecifications = {};
  dimensions.forEach((d) => { if (d.target.attr && picked[d.key]) specifications[d.target.attr] = picked[d.key]; });
  numbers.forEach((a) => { if (picked[`attr:${a.code}`]) specifications[a.code] = picked[`attr:${a.code}`]; });
  const hasTeeth = dimensions.some((d) => d.key === 'field:teeth_count');
  const result = resolveLabArticleRules(toArticleRules(rules), {
    specifications, origin: picked['field:origin'] ?? 'new', agreement: picked['field:agreement'] || null, teeth_count: hasTeeth ? teeth : 0, quantity: 1,
  }, catalog.attributes);
  const lines = labAutoArticles(result, 1);
  const priceOf = (serviceId: number) => rules.find((r) => r.service_id === serviceId);

  return (
    <section data-help-id="lab-catalog.products.section.billing-test" className={LAB_CATALOG_SECTION}>
      <SectionHeader title={t('test')} hint={t('testHint')} />
      <div className="grid gap-3 [@container_(min-width:36rem)]:grid-cols-2">
        {dimensions.map((d, i) => (
          <div key={d.key} className="space-y-1">
            <Label htmlFor={`${id}-${i}`} className="text-xs">{d.label}</Label>
            {d.options ? (
              <Select value={picked[d.key] || NONE} onValueChange={(v) => { if (v) pick(d.key, v === NONE ? '' : v); }}>
                <SelectTrigger id={`${id}-${i}`} className="h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {d.key !== 'field:origin' && <SelectItem value={NONE}>{t('unset')}</SelectItem>}
                  {d.options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            ) : <Input id={`${id}-${i}`} type="number" min={0} max={32} className="h-9" value={teeth} onChange={(e) => setTeeth(Math.max(0, Math.trunc(Number(e.target.value))))} />}
          </div>
        ))}
        {numbers.map((a) => (
          <div key={a.id} className="space-y-1">
            <Label htmlFor={`${id}-n${a.id}`} className="text-xs">{a.label}</Label>
            <Input id={`${id}-n${a.id}`} type="number" min={0} step="any" className="h-9" value={picked[`attr:${a.code}`] ?? ''} onChange={(e) => pick(`attr:${a.code}`, e.target.value)} />
          </div>
        ))}
      </div>
      <div aria-live="polite" className="space-y-1.5 rounded-lg bg-muted/40 p-3 text-sm">
        {result.no_charge && <p className="font-medium">{t('noCharge')}</p>}
        {result.inactive.map((a) => <Warning key={a.rule_id}>{t('resultInactive', { article: `${a.code} · ${a.name}` })}</Warning>)}
        {result.ambiguous && <Warning>{t('resultAmbiguous', { articles: result.candidates.map((c) => c.code).join(', ') || '—' })}</Warning>}
        {!result.main && !result.no_charge && !result.ambiguous && result.inactive.length === 0 && <Warning>{t('resultMissing')}</Warning>}
        {lines.map((a) => {
          const source = priceOf(a.service_id);
          return (
            <p key={a.service_id} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0"><span className="font-mono text-xs">{a.code}</span> {a.name}{a.quantity !== 1 && ` ×${a.quantity}`}</span>
              <span className="shrink-0 tabular-nums">{formatMoney((source?.price ?? 0) * a.quantity, source?.currency)}</span>
            </p>
          );
        })}
        {[result.main, ...result.extras].some((a) => a?.quantity_missing) && <Warning>{t('resultQuantity')}</Warning>}
      </div>
    </section>
  );
}
