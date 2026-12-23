'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

import {
  LAB_CATALOG_SECTION, LabCatalogPanel, LabMoveButtons, LabSaveErrorAlert, moveItem, useLabSaveError, useReportDirty, type LabCatalogEditorProps,
} from './lab-catalog-panel';
import { SwitchRow } from './lab-product-fields';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { saveLabCatalog } from '@/services/lab-requests';

import type { LabAttributeInputType, LabAttributeSavePayload, LabCatalogAttribute, LabProduct } from '@/lib/types';

const INPUT_TYPES = ['select', 'multiselect', 'number', 'text', 'date'] as const satisfies readonly LabAttributeInputType[];
const hasOptions = (type: LabAttributeInputType) => type === 'select' || type === 'multiselect';

type T = ReturnType<typeof useTranslations>;

const attributeSchema = (t: T) => {
  const limit = z.string().refine((v) => v.trim() === '' || Number.isFinite(Number(v)), t('validation.number'));
  return z.object({
    label: z.string().trim().min(1, t('validation.name')).max(120, t('validation.nameLong')),
    input_type: z.enum(INPUT_TYPES),
    unit: z.string().trim().max(10, t('validation.unit')),
    min_value: limit,
    max_value: limit,
    is_active: z.boolean(),
    options: z.array(z.object({
      /** Identifica la fila también antes de guardarla. */
      key: z.string(),
      id: z.number().optional(),
      label: z.string().trim().min(1, t('validation.option')).max(120, t('validation.nameLong')),
      is_active: z.boolean(),
    })),
  }).superRefine((v, ctx) => {
    if (hasOptions(v.input_type) && !v.options.some((o) => o.is_active)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['options'], message: t('validation.options') });
    }
    if (v.input_type === 'number' && v.min_value.trim() && v.max_value.trim() && Number(v.min_value) > Number(v.max_value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['max_value'], message: t('validation.range') });
    }
  });
};

type AttributeFormValues = z.infer<ReturnType<typeof attributeSchema>>;

const toForm = (attribute: LabCatalogAttribute | null): AttributeFormValues => ({
  label: attribute?.label ?? '',
  input_type: attribute?.input_type ?? 'select',
  unit: attribute?.unit ?? '',
  min_value: attribute?.min_value != null ? String(attribute.min_value) : '',
  max_value: attribute?.max_value != null ? String(attribute.max_value) : '',
  is_active: attribute?.is_active ?? true,
  options: (attribute?.options ?? []).map((o) => ({ key: `id-${o.id}`, id: o.id, label: o.label, is_active: o.is_active })),
});

const toPayload = (v: AttributeFormValues, attribute: LabCatalogAttribute | null): LabAttributeSavePayload => ({
  ...(attribute ? { id: attribute.id, updated_at: attribute.updated_at } : {}),
  label: v.label.trim(),
  input_type: v.input_type,
  unit: v.unit.trim() || null,
  min_value: v.min_value.trim() ? Number(v.min_value) : null,
  max_value: v.max_value.trim() ? Number(v.max_value) : null,
  is_active: v.is_active,
  options: hasOptions(v.input_type) ? v.options.map(({ id, label, is_active }) => ({ ...(id != null ? { id } : {}), label: label.trim(), is_active })) : [],
});

interface LabAttributeEditorProps extends LabCatalogEditorProps {
  /** null = especificación nueva. */
  attribute: LabCatalogAttribute | null;
  usedBy: LabProduct[];
}

/** Alta y edición de una especificación (maxilar, grosor, corte…) y sus opciones. Vale para todos los productos que la piden. */
export function LabAttributeEditor({ attribute, usedBy, onClose, onSaved, onReload, onDirtyChange }: LabAttributeEditorProps) {
  const t = useTranslations('LabCatalogPage.attribute');
  const tPage = useTranslations('LabCatalogPage');
  const { toast } = useToast();
  const onInvalid = useInvalidSubmitToast();
  const { error, report, clear } = useLabSaveError();
  const newKeyRef = React.useRef(0);

  const schema = React.useMemo(() => attributeSchema(t), [t]);
  const form = useForm<AttributeFormValues>({ resolver: zodResolver(schema), defaultValues: toForm(attribute) });
  const { errors, isDirty } = form.formState;
  useReportDirty(isDirty, onDirtyChange);

  const save = useAsyncAction(
    (values: AttributeFormValues) => {
      clear();
      return saveLabCatalog('attribute', toPayload(values, attribute), { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    },
    {
      onSuccess: async (id) => {
        toast({ title: t(attribute ? 'saved' : 'created') });
        if (id != null) await onSaved(id);
      },
      onError: report,
      showErrorToast: false,
    },
  );
  const busy = save.isPending;

  const type = form.watch('input_type');
  const options = form.watch('options');
  const setOptions = (next: AttributeFormValues['options']) =>
    form.setValue('options', next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  const addOption = () => {
    newKeyRef.current += 1;
    setOptions([...options, { key: `new-${newKeyRef.current}`, label: '', is_active: true }]);
  };
  // Según la versión de RHF, el error del arreglo viene en `root` o en el propio nodo.
  const optionsError = errors.options?.root?.message ?? errors.options?.message;

  return (
    <Form {...form}>
      <LabCatalogPanel
        title={attribute?.label ?? t('newTitle')}
        isActive={attribute?.is_active ?? true}
        helpId="lab-catalog.specifications.section.attribute"
        onClose={onClose}
        onSubmit={form.handleSubmit((values) => save.run(values), onInvalid)}
        footer={(
          <>
            <LabSaveErrorAlert error={error} onReload={onReload} />
            <div className="flex justify-end">
              <Button type="submit" data-help-id="lab-catalog.specifications.btn.save-attribute" loading={busy} disabled={!isDirty}>{tPage('save')}</Button>
            </div>
          </>
        )}
      >
        {attribute && (
          <p className="text-sm text-muted-foreground">
            {usedBy.length > 0 ? t('usedBy', { count: usedBy.length, names: usedBy.map((p) => p.name).join(', ') }) : t('unused')}
          </p>
        )}
        <section className={LAB_CATALOG_SECTION}>
          <div className="grid gap-x-4 gap-y-3 [@container_(min-width:36rem)]:grid-cols-2">
            <FormField control={form.control} name="label" render={({ field }) => (
              <FormItem className="mb-0 px-0">
                <FormLabel>{t('name')}</FormLabel>
                <FormControl><Input {...field} maxLength={120} disabled={busy} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="input_type" render={({ field }) => (
              <FormItem className="mb-0 px-0">
                <FormLabel>{t('type')}</FormLabel>
                <Select value={field.value} onValueChange={(v) => { if (v) field.onChange(v); }} disabled={busy || attribute != null}>
                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                  <SelectContent>{INPUT_TYPES.map((v) => <SelectItem key={v} value={v}>{t(`types.${v}`)}</SelectItem>)}</SelectContent>
                </Select>
                {attribute && <p className="text-xs text-muted-foreground">{t('typeFixed')}</p>}
              </FormItem>
            )} />
            {type !== 'date' && type !== 'text' && (
              <FormField control={form.control} name="unit" render={({ field }) => (
                <FormItem className="mb-0 px-0">
                  <FormLabel>{t('unit')}</FormLabel>
                  <FormControl><Input {...field} maxLength={10} placeholder={t('unitPlaceholder')} disabled={busy} /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
            )}
          </div>
          {type === 'number' && (
            <div className="grid grid-cols-2 gap-4">
              {(['min_value', 'max_value'] as const).map((name) => (
                <FormField key={name} control={form.control} name={name} render={({ field }) => (
                  <FormItem className="mb-0 px-0">
                    <FormLabel>{t(name)}</FormLabel>
                    <FormControl><Input type="number" step="any" {...field} disabled={busy} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              ))}
            </div>
          )}
          <FormField control={form.control} name="is_active" render={({ field }) => (
            <SwitchRow label={t('active')} hint={t('activeHint')} checked={field.value} onChange={field.onChange} disabled={busy} />
          )} />
        </section>

        {hasOptions(type) && (
          <section data-help-id="lab-catalog.specifications.section.options" className={LAB_CATALOG_SECTION}>
            <div>
              <h3 className="text-sm font-semibold">{t('options')}</h3>
              <p className="text-xs text-muted-foreground">{t('optionsHint')}</p>
            </div>
            <ul className="space-y-2">
              {options.map((option, index) => {
                const message = errors.options?.[index]?.label?.message;
                const name = option.label || t('optionN', { n: index + 1 });
                return (
                  <li key={option.key}>
                    <div className="flex items-center gap-2">
                      <LabMoveButtons name={name} isFirst={index === 0} isLast={index === options.length - 1} onMove={(offset) => setOptions(moveItem(options, index, offset))} disabled={busy} />
                      <Input
                        value={option.label}
                        onChange={(e) => setOptions(options.map((o, i) => (i === index ? { ...o, label: e.target.value } : o)))}
                        aria-label={t('optionN', { n: index + 1 })}
                        aria-invalid={!!message || undefined}
                        autoFocus={option.id == null && option.label === ''}
                        maxLength={120}
                        disabled={busy}
                        className={cn('h-9 min-w-0 flex-1', !option.is_active && 'text-muted-foreground line-through', message && 'border-destructive')}
                      />
                      {option.id == null ? (
                        <Button type="button" variant="ghost" size="icon" className="h-8 w-11 text-destructive hover:text-destructive" aria-label={t('removeOption', { name })} title={t('removeOption', { name })} onClick={() => setOptions(options.filter((_, i) => i !== index))} disabled={busy}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : (
                        <Switch checked={option.is_active} onCheckedChange={(on) => setOptions(options.map((o, i) => (i === index ? { ...o, is_active: on } : o)))} aria-label={tPage('activeNamed', { name })} disabled={busy} />
                      )}
                    </div>
                    {message && <p className="mt-1 text-xs text-destructive">{message}</p>}
                  </li>
                );
              })}
            </ul>
            {optionsError && <p className="text-xs text-destructive">{optionsError}</p>}
            <Button type="button" variant="outline" size="sm" className="gap-1.5" data-help-id="lab-catalog.specifications.btn.add-option" onClick={addOption} disabled={busy}>
              <Plus className="h-4 w-4" />{t('addOption')}
            </Button>
          </section>
        )}
      </LabCatalogPanel>
    </Form>
  );
}
