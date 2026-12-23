'use client';

import * as React from 'react';
import { Check, ChevronsUpDown, Circle, Loader2, Plus, RotateCcw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormContext } from 'react-hook-form';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { DatePickerInput } from '@/components/ui/date-picker';
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

import { ToothGridPicker } from '@/components/study-orders/tooth-grid-picker';

import { LabRequestFilePicker } from './lab-request-files';
import type { LabRequestFormItem, LabRequestFormValues } from './lab-request-schema';
import { LabRequiredMark } from './lab-request-wizard';

import { useDebounce } from '@/hooks/use-debounce';
import { getErrorMessage } from '@/lib/error-utils';
import {
  cleanLabSpecs, findLabProduct, isSpecEmpty, labAutoArticles, labSpecFields, labStandardDueDate, type LabFileSource, type LabSpecField,
} from '@/lib/lab-requests';
import { cn, formatDisplayDate } from '@/lib/utils';
import { isAbortError } from '@/services/api';
import { resolveLabArticles, searchLabArticles, type LabCatalogLine } from '@/services/lab-requests';

import type {
  LabArticleOption, LabArticleProposal, LabCatalog, LabFileKind, LabRequestArticle, LabRequestAttachment, LabSpecifications, LabSpecValue,
} from '@/lib/types';

/** Hasta esta cantidad de opciones se ven todas como botones; más, en una lista. */
const MAX_BUTTON_OPTIONS = 4;
const NONE = '__none__';

export interface LabRequestItemEditorProps {
  index: number;
  item: LabRequestFormItem;
  catalog: LabCatalog;
  agreementCode: string | null;
  /** Desde cuándo corre el plazo estándar. */
  receivedAt: Date;
  files: File[];
  existingFiles: LabRequestAttachment[];
  onFilesChange: (files: File[]) => void;
  /** Con qué está cubierto cada archivo que pide el producto. */
  fileSource: (kind: LabFileKind) => LabFileSource | null;
  /** Campos sin completar que ya hay que marcar. */
  missingFields: ReadonlySet<string>;
  disabled?: boolean;
  /** El dictado usa el micrófono: los campos no ofrecen el suyo (el navegador permite uno). */
  isDictating?: boolean;
}

/**
 * Un trabajo de la solicitud, en una sola columna y en el orden en que se completa: lo que se pide
 * (producto, especificaciones en cascada, piezas, indicaciones), sus archivos y, al final, la entrega
 * y con qué se factura.
 */
export function LabRequestItemEditor({
  index, item, catalog, agreementCode, receivedAt, files, existingFiles, onFilesChange, fileSource, missingFields, disabled, isDictating,
}: LabRequestItemEditorProps) {
  const t = useTranslations('LabRequestsPage.item');
  const tOrigin = useTranslations('LabRequestsPage.origin');
  const tKind = useTranslations('LabRequestsPage.fileKind');
  const form = useFormContext<LabRequestFormValues>();
  const requiredDate = form.watch('required_date');

  const product = findLabProduct(catalog, item.product_id);
  const line = React.useMemo<LabCatalogLine>(() => ({
    specifications: item.specifications as LabSpecifications,
    origin: item.origin,
    agreement: agreementCode,
    teeth_count: item.teeth.length,
    quantity: item.quantity || 1,
  }), [item.specifications, item.origin, agreementCode, item.teeth.length, item.quantity]);
  // El subproducto va primero y con su nombre; el resto, en el orden del catálogo.
  const fields = (product ? labSpecFields(catalog, product, line) : [])
    .map((f) => (f.config.is_subproduct ? {
      ...f,
      options: f.options.map((o) => ({ ...o, label: product?.subproducts.find((s) => s.option_code === o.code)?.name ?? o.label })),
    } : f))
    .sort((a, b) => Number(b.config.is_subproduct) - Number(a.config.is_subproduct));

  const path = `items.${index}` as const;

  /** Deja sólo las especificaciones compatibles con el resto de la línea. */
  const setSpecs = (specs: LabSpecifications, nextProduct = product) => {
    const clean = nextProduct ? cleanLabSpecs(catalog, nextProduct, { ...line, specifications: specs }) : specs;
    form.setValue(`${path}.specifications`, clean, { shouldDirty: true });
  };

  // Lo que deja afuera un cambio de origen, piezas, cantidad o convenio lo limpia el formulario
  // (useLabSpecCleanup), también en los trabajos que no están a la vista.

  const pickProduct = (id: number) => {
    const next = findLabProduct(catalog, id);
    if (!next || id === item.product_id) return;
    form.setValue(`${path}.product_id`, id, { shouldDirty: true, shouldValidate: true });
    form.setValue(`${path}.product_name`, next.name);
    form.setValue(`${path}.articles`, null);
    if (!next.allows_teeth) form.setValue(`${path}.teeth`, []);
    // Lo que el producto nuevo también pide (p. ej. el maxilar) se conserva.
    setSpecs(item.specifications as LabSpecifications, next);
  };

  const automaticDue = requiredDate || (product ? labStandardDueDate(product, item.specifications as LabSpecifications, receivedAt) : null);
  const title = product?.name ?? (item.product_name || t('noProduct'));

  return (
    <section data-help-id="lab-requests.section.item" className="min-w-0 space-y-5">
      <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-4 [@container_(min-width:36rem)]:grid-cols-[minmax(0,1fr)_10rem_6rem]">
        <FormField
          control={form.control}
          name={`${path}.product_id`}
          render={({ fieldState }) => (
            <FormItem data-lab-field="product" className="col-span-2 mb-0 px-0 [@container_(min-width:36rem)]:col-span-1">
              <FormLabel>{t('product')}<LabRequiredMark missing={missingFields.has('product')} /></FormLabel>
              <ProductPicker catalog={catalog} value={item.product_id} label={title} invalid={!!fieldState.error} onPick={pickProduct} disabled={disabled} />
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`${path}.origin`}
          render={({ field }) => (
            <FormItem data-lab-field="origin" className="mb-0 px-0">
              <FormLabel>{t('origin')}</FormLabel>
              <Select value={field.value} onValueChange={(v) => { if (v) field.onChange(v); }} disabled={disabled}>
                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                <SelectContent>
                  {(['new', 'repeat', 'reprint'] as const).map((o) => <SelectItem key={o} value={o}>{tOrigin(o)}</SelectItem>)}
                </SelectContent>
              </Select>
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name={`${path}.quantity`}
          render={({ field }) => (
            <FormItem data-lab-field="quantity" className="mb-0 px-0">
              <FormLabel>{t('quantity')}</FormLabel>
              <FormControl>
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={Number.isNaN(field.value) ? '' : field.value}
                  onChange={(e) => field.onChange(e.target.valueAsNumber)}
                  onBlur={field.onBlur}
                  disabled={disabled}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {product?.description && <p className="col-span-full -mt-2 text-xs text-muted-foreground">{product.description}</p>}
      </div>

      {!product && <p className="text-sm text-muted-foreground">{t(item.product_id != null ? 'inactive' : 'pickProductFirst')}</p>}

      {product && (
        <>
          {fields.length > 0 && (
            <div data-help-id="lab-requests.section.specifications" className="grid gap-4 [@container_(min-width:36rem)]:grid-cols-2">
              {fields.map((f) => (
                <SpecControl
                  key={f.attribute.code}
                  field={f}
                  value={(item.specifications as LabSpecifications)[f.attribute.code]}
                  missing={missingFields.has(`spec:${f.attribute.label}`)}
                  disabled={disabled}
                  onChange={(value) => {
                    const { [f.attribute.code]: _old, ...rest } = item.specifications as LabSpecifications;
                    setSpecs(isSpecEmpty(value) ? rest : { ...rest, [f.attribute.code]: value as LabSpecValue });
                  }}
                />
              ))}
            </div>
          )}

          {product.allows_teeth && (
            <div data-lab-field="teeth" className="space-y-1.5">
              <Label>{t('teeth')}{product.teeth_required && <LabRequiredMark missing={missingFields.has('teeth')} />}</Label>
              <ToothGridPicker value={item.teeth} onChange={(teeth) => form.setValue(`${path}.teeth`, teeth, { shouldDirty: true })} disabled={disabled} />
            </div>
          )}

          <FormField
            control={form.control}
            name={`${path}.indications`}
            render={({ field }) => (
              <FormItem data-lab-field="indications" className="mb-0 px-0">
                <FormLabel>{t('indications')}<LabRequiredMark missing={missingFields.has('indications')} /></FormLabel>
                <FormControl><Textarea rows={3} placeholder={t('indicationsPlaceholder')} disabled={disabled} disableSpeechInput={isDictating} {...field} /></FormControl>
              </FormItem>
            )}
          />

          <div data-lab-field="files" className="min-w-0 space-y-2 border-t pt-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <Label>{t('files')}</Label>
              {product.file_requirements.map((r) => {
                const source = fileSource(r.kind);
                const pending = !source && missingFields.has(`file:${r.kind}`);
                return (
                  <span
                    key={r.kind}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs',
                      source ? 'border-emerald-500/40 bg-emerald-500/10'
                        : pending ? 'border-amber-500/50 bg-amber-500/10' : 'border-border',
                    )}
                  >
                    {source
                      ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                      : <Circle className={cn('h-3.5 w-3.5 shrink-0', pending ? 'text-amber-600' : 'text-muted-foreground/50')} aria-hidden="true" />}
                    <span className="font-medium">{r.label || tKind(r.kind)}</span>
                    <span className={cn(pending ? 'text-amber-700 dark:text-amber-400' : 'text-muted-foreground')}>
                      · {source ? t(`fileSource.${source}`) : t(r.required ? 'required' : 'optional')}
                    </span>
                  </span>
                );
              })}
            </div>
            <LabRequestFilePicker helpId="lab-requests.btn.add-item-file" files={files} existing={existingFiles} onChange={onFilesChange} disabled={disabled} />
          </div>

          <div className="grid gap-x-6 gap-y-5 border-t pt-5 [@container_(min-width:36rem)]:grid-cols-2">
            <div data-lab-field="due_date" className="space-y-1.5">
              <Label>{t('dueDate')}</Label>
              <DatePickerInput value={item.due_date} onChange={(v) => form.setValue(`${path}.due_date`, v ?? '', { shouldDirty: true })} disabled={disabled} />
              <p className="text-xs text-muted-foreground">
                {item.due_date ? t('dueManual')
                  : automaticDue ? t(requiredDate ? 'dueRequired' : 'dueStandard', { date: formatDisplayDate(automaticDue) })
                    : t('dueNone')}
              </p>
            </div>

            <ArticlesEditor
              key={product.id}
              productId={product.id}
              line={line}
              value={item.articles}
              onChange={(articles) => form.setValue(`${path}.articles`, articles, { shouldDirty: true })}
              disabled={disabled}
            />
          </div>
        </>
      )}
    </section>
  );
}

function ProductPicker({
  catalog, value, label, invalid, onPick, disabled,
}: { catalog: LabCatalog; value: number | null; label: string; invalid: boolean; onPick: (id: number) => void; disabled?: boolean }) {
  const t = useTranslations('LabRequestsPage.item');
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          data-help-id="lab-requests.field.product"
          className={cn('w-full justify-between font-normal', value == null && 'text-muted-foreground', invalid && 'border-destructive')}
          disabled={disabled}
        >
          <span className="truncate">{value == null ? t('productPick') : label}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(26rem,calc(100vw-2rem))] p-0" align="start">
        <Command>
          <CommandInput placeholder={t('productSearch')} />
          <CommandList>
            <CommandEmpty>{t('productEmpty')}</CommandEmpty>
            {catalog.families.map((family) => (
              <CommandGroup key={family.id} heading={family.name}>
                {family.products.map((p) => (
                  <CommandItem key={p.id} value={`${p.name} ${family.name} ${p.code}`} onSelect={() => { onPick(p.id); setOpen(false); }}>
                    <Check className={cn('mr-2 h-4 w-4', p.id === value ? 'opacity-100' : 'opacity-0')} />
                    {p.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function SpecControl({
  field, value, missing, onChange, disabled,
}: { field: LabSpecField; value: LabSpecValue | undefined; missing: boolean; onChange: (value: LabSpecValue | undefined) => void; disabled?: boolean }) {
  const t = useTranslations('LabRequestsPage.item');
  const { attribute, config, options } = field;
  const id = React.useId();
  const isMulti = attribute.input_type === 'multiselect';
  const isChoice = isMulti || attribute.input_type === 'select';
  const selected = Array.isArray(value) ? value : value != null ? [String(value)] : [];

  return (
    <div data-lab-field={`spec:${attribute.label}`} className={cn('space-y-1.5', config.is_subproduct && 'col-span-full')}>
      <Label htmlFor={id} id={`${id}-label`}>
        {config.is_subproduct && <>{t('subproduct')} · </>}{attribute.label}{attribute.unit && <span className="font-normal text-muted-foreground"> ({attribute.unit})</span>}
        {config.is_required && <LabRequiredMark missing={missing} />}
      </Label>
      {isChoice && (isMulti || options.length <= MAX_BUTTON_OPTIONS) && (
        <div role="group" aria-labelledby={`${id}-label`} className="flex flex-wrap gap-1.5">
          {options.map((o) => {
            const active = selected.includes(o.code);
            return (
              <Button
                key={o.id}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                className="h-8"
                aria-pressed={active}
                disabled={disabled}
                onClick={() => {
                  if (isMulti) onChange(active ? selected.filter((c) => c !== o.code) : [...selected, o.code]);
                  else onChange(active ? undefined : o.code);
                }}
              >
                {o.label}
              </Button>
            );
          })}
        </div>
      )}
      {isChoice && !isMulti && options.length > MAX_BUTTON_OPTIONS && (
        // Radix avisa con '' cuando el valor no está entre las opciones: no es una elección.
        <Select value={selected[0] ?? NONE} onValueChange={(v) => { if (v) onChange(v === NONE ? undefined : v); }} disabled={disabled}>
          <SelectTrigger id={id}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>{t('specPick')}</SelectItem>
            {options.map((o) => <SelectItem key={o.id} value={o.code}>{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
      {attribute.input_type === 'number' && (
        <Input
          id={id}
          type="number"
          step="any"
          min={attribute.min_value ?? undefined}
          max={attribute.max_value ?? undefined}
          value={value != null ? String(value) : ''}
          onChange={(e) => onChange(Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber)}
          disabled={disabled}
        />
      )}
      {attribute.input_type === 'text' && (
        <Input id={id} value={value != null ? String(value) : ''} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
      )}
      {attribute.input_type === 'date' && (
        <DatePickerInput value={value != null ? String(value) : ''} onChange={(v) => onChange(v || undefined)} disabled={disabled} />
      )}
      {config.help_text && <p className="text-xs text-muted-foreground">{config.help_text}</p>}
    </div>
  );
}

/** Con qué artículos se factura. Por defecto, los que propone el catálogo; tocarlos los deja fijos. */
function ArticlesEditor({
  productId, line, value, onChange, disabled,
}: {
  productId: number;
  line: LabCatalogLine;
  value: LabRequestArticle[] | null;
  onChange: (value: LabRequestArticle[] | null) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('LabRequestsPage.articles');
  const [proposal, setProposal] = React.useState<LabArticleProposal | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const request = useDebounce(JSON.stringify({ productId, line }), 400);

  React.useEffect(() => {
    const controller = new AbortController();
    const args = JSON.parse(request) as { productId: number; line: LabCatalogLine };
    setIsLoading(true);
    setError(null);
    resolveLabArticles(args.productId, args.line, { signal: controller.signal })
      .then(setProposal)
      .catch((e) => { if (!isAbortError(e)) { setProposal(null); setError(getErrorMessage(e)); } })
      .finally(() => { if (!controller.signal.aborted) setIsLoading(false); });
    return () => controller.abort();
  }, [request]);

  const automatic = proposal ? labAutoArticles(proposal, line.quantity) : [];
  const current = value ?? automatic;
  const hasMain = current.some((a) => a.role === 'main');

  /** El principal es uno solo: elegir otro lo reemplaza. */
  const add = (a: { service_id: number; code: string; name: string; quantity: number }, role: 'main' | 'extra') => {
    const rest = current.filter((x) => x.service_id !== a.service_id && !(role === 'main' && x.role === 'main'));
    onChange(role === 'main' ? [{ ...a, role }, ...rest] : [...rest, { ...a, role }]);
  };

  const suggestions = (proposal?.extras ?? []).filter((e) => !current.some((a) => a.service_id === e.service_id));

  return (
    <div data-help-id="lab-requests.section.articles" className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Label>{t('title')}</Label>
        {value !== null && <Badge variant="outline" className="text-[10px]">{t('manual')}</Badge>}
        {isLoading && <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" aria-hidden="true" />}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {value === null && proposal?.ambiguous && (
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{t('ambiguous')}</p>
          <div className="flex flex-wrap gap-1.5">
            {proposal.candidates.map((c) => (
              <Button key={c.service_id} type="button" size="sm" variant="outline" className="h-auto whitespace-normal py-1 text-left text-xs" disabled={disabled} onClick={() => add({ ...c, quantity: Number(c.default_quantity) * line.quantity }, 'main')}>
                {c.code} · {c.name}
              </Button>
            ))}
          </div>
        </div>
      )}
      {!hasMain && !isLoading && !error && !proposal?.ambiguous && <p className="text-xs text-muted-foreground">{t('none')}</p>}
      {current.length > 0 && (
        <ul className="space-y-1">
          {current.map((a) => (
            <li key={a.service_id} className="flex items-center gap-1.5 rounded-md bg-muted/40 px-2 py-1 text-xs">
              <span className="min-w-0 flex-1 break-words">
                <span className="font-mono">{a.code}</span> {a.name}
                {a.role === 'extra' && <span className="text-muted-foreground"> · {t('extra')}</span>}
              </span>
              {a.quantity !== 1 && <span className="tabular-nums text-muted-foreground">×{a.quantity}</span>}
              <button
                type="button"
                className="grid h-5 w-5 shrink-0 place-items-center rounded text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label={t('remove', { name: a.name })}
                onClick={() => onChange(current.filter((x) => x.service_id !== a.service_id))}
                disabled={disabled}
              >
                <X className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {suggestions.map((e) => (
            <Button key={e.rule_id} type="button" variant="ghost" size="sm" className="h-auto gap-1 whitespace-normal border border-dashed border-border px-2 py-0.5 text-left text-[11px] font-normal" disabled={disabled} onClick={() => add({ ...e, quantity: Number(e.default_quantity) * line.quantity }, 'extra')}>
              <Plus className="h-3 w-3 shrink-0" />{e.name}
            </Button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <ArticleSearch
          label={hasMain ? t('addOther') : t('pick')}
          disabled={disabled}
          onPick={(a) => add({ service_id: a.id, code: a.code, name: a.name, quantity: line.quantity }, hasMain ? 'extra' : 'main')}
        />
        {value !== null && (
          <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs" onClick={() => onChange(null)} disabled={disabled}>
            <RotateCcw className="h-3 w-3" />
            {t('reset')}
          </Button>
        )}
      </div>
    </div>
  );
}

function ArticleSearch({ label, onPick, disabled }: { label: string; onPick: (a: LabArticleOption) => void; disabled?: boolean }) {
  const t = useTranslations('LabRequestsPage.articles');
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [results, setResults] = React.useState<LabArticleOption[]>([]);
  const [state, setState] = React.useState<'loading' | 'ready' | 'error'>('loading');
  const debounced = useDebounce(search, 300);

  React.useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setState('loading');
    searchLabArticles(debounced.trim(), { signal: controller.signal })
      .then((rows) => { setResults(rows); setState('ready'); })
      .catch((e) => { if (!isAbortError(e)) setState('error'); });
    return () => controller.abort();
  }, [open, debounced]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="h-7 gap-1 text-xs" disabled={disabled}>
          <Plus className="h-3 w-3" />
          {label}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(26rem,calc(100vw-2rem))] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput value={search} onValueChange={setSearch} placeholder={t('search')} />
          <CommandList>
            {state === 'loading' && results.length === 0 && <p className="p-3 text-center text-sm text-muted-foreground">{t('loading')}</p>}
            {state === 'error' && <p className="p-3 text-center text-sm text-destructive">{t('searchError')}</p>}
            {state === 'ready' && results.length === 0 && <p className="p-3 text-center text-sm text-muted-foreground">{t('empty')}</p>}
            {state !== 'error' && (
              <CommandGroup>
                {results.map((a) => (
                  <CommandItem key={a.id} value={String(a.id)} onSelect={() => { onPick(a); setOpen(false); setSearch(''); }}>
                    <span className="min-w-0 flex-1"><span className="font-mono text-xs">{a.code}</span> {a.name}</span>
                    {a.is_lab && <Badge variant="secondary" className="ml-2 text-[10px]">{t('lab')}</Badge>}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
