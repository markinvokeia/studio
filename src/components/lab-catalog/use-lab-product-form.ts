import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import * as z from 'zod';

import { useLabSaveError, useReportDirty } from './lab-catalog-panel';
import { isOwnSpec, type LabSubproductDraft } from './lab-subproducts-section';

import { useAsyncAction } from '@/hooks/use-async-action';
import { useInvalidSubmitToast } from '@/hooks/use-invalid-submit-toast';
import { useToast } from '@/hooks/use-toast';
import { labConditionLeaves } from '@/lib/lab-billing';
import { labSubproductName, MINUTES_PER_HOUR } from '@/lib/lab-catalog';
import { REQUEST_TIMEOUT_MS } from '@/services/api';
import { saveLabCatalog } from '@/services/lab-requests';

import type { LabCatalog, LabCatalogAttribute, LabCondition, LabFileKind, LabProduct, LabProductArticle, LabProductSavePayload } from '@/lib/types';

/** Partes del producto, en el orden en que se cargan: pestañas del detalle y pasos del alta. */
export const LAB_PRODUCT_SECTIONS = ['data', 'subproducts', 'specifications', 'stages', 'requirements', 'billing'] as const;
export type LabProductSection = (typeof LAB_PRODUCT_SECTIONS)[number];

export const FILE_KINDS: LabFileKind[] = ['stl', 'photo', 'pdf', 'dicom', 'link'];
export const FILE_NEEDS = ['no', 'optional', 'required'] as const;
type FileNeed = (typeof FILE_NEEDS)[number];

type T = ReturnType<typeof useTranslations>;

const durationSchema = (message: string) => z.number({ invalid_type_error: message }).int(message).positive(message).max(525600, message).nullable();

/** A una comparación le falta elegir valores, o su rango está al revés. */
const isIncomplete = (leaf: LabCondition) => (leaf.in ? leaf.in.length === 0 : leaf.between ? !(leaf.between[0] <= leaf.between[1]) : false);

function productSchema(t: T, parentOf: (stageId: number) => number | null) {
  const duration = durationSchema(t('validation.duration'));
  const turnaround = duration.refine((v) => v == null || v % MINUTES_PER_HOUR === 0, t('validation.turnaround'));
  return z.object({
    name: z.string().trim().min(1, t('validation.name')).max(160, t('validation.nameLong')),
    family_id: z.string().min(1, t('validation.family')),
    description: z.string(),
    turnaround_minutes: turnaround,
    turnaround_business_hours: z.boolean(),
    allows_teeth: z.boolean(),
    teeth_required: z.boolean(),
    files: z.record(z.enum(FILE_NEEDS)),
    is_active: z.boolean(),
    attributes: z.array(z.object({
      attribute_id: z.number(),
      is_required: z.boolean(),
      is_subproduct: z.boolean(),
      /** null = todas. */
      allowed_option_codes: z.array(z.string()).min(1, t('validation.options')).nullable(),
      help_text: z.string(),
    })),
    subproducts: z.array(z.object({
      option_code: z.string(),
      name: z.string().max(200, t('validation.nameLong')),
      is_active: z.boolean(),
      attributes: z.array(z.object({
        attribute_id: z.number(),
        is_hidden: z.boolean(),
        is_required: z.boolean().nullable(),
        allowed_option_codes: z.array(z.string()).min(1, t('validation.options')).nullable(),
      })),
      turnaround_minutes: turnaround,
      stages: z.array(z.object({ stage_id: z.number(), standard_minutes: duration.unwrap() })),
    })),
    stages: z.array(z.object({ stage_id: z.number(), standard_minutes: duration })).superRefine((stages, ctx) => {
      stages.forEach((s, i) => {
        const parent = stages.find((p) => p.stage_id === parentOf(s.stage_id));
        if (s.standard_minutes != null && parent?.standard_minutes != null && s.standard_minutes > parent.standard_minutes) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [i, 'standard_minutes'], message: t('validation.substage') });
        }
      });
    }),
    articles: z.array(z.object({
      /** Solo para la pantalla. */
      key: z.string(),
      /** `base` = el habitual (sin condición); `exception` = cuándo cambia; `extra` = se suma. */
      kind: z.enum(['base', 'exception', 'extra']),
      service_id: z.number().nullable(),
      code: z.string().nullable(),
      name: z.string().nullable(),
      price: z.number().nullable(),
      currency: z.string().nullable(),
      service_is_active: z.boolean(),
      no_charge: z.boolean(),
      condition: z.custom<LabCondition>(),
      priority: z.number(),
      extra_mode: z.enum(['suggested', 'optional', 'required']).nullable(),
      choice_group: z.string().nullable(),
      default_quantity: z.number({ invalid_type_error: t('validation.quantity') }).min(0.001, t('validation.quantity')).max(9999, t('validation.quantity')),
      quantity_by: z.enum(['unit', 'teeth', 'teeth_after_first', 'attribute']),
      quantity_attribute_id: z.number().nullable(),
      notes: z.string().nullable(),
    }).superRefine((rule, ctx) => {
      if (rule.service_id == null && !rule.no_charge) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['service_id'], message: t('validation.article') });
      }
      const leaves = labConditionLeaves(rule.condition);
      if (leaves.some(isIncomplete) || (rule.kind === 'exception' && leaves.length === 0)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['condition'], message: t('validation.condition') });
      }
    })).superRefine((rules, ctx) => {
      const seen = new Set<string>();
      rules.forEach((rule, i) => {
        if (rule.service_id == null && !rule.no_charge) return;
        const key = JSON.stringify([rule.kind === 'extra', rule.service_id, rule.condition]);
        if (seen.has(key)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [i, 'service_id'], message: t('validation.articleDuplicate') });
        seen.add(key);
      });
    }),
  }).superRefine((v, ctx) => {
    if (!v.attributes.some((a) => a.is_subproduct)) return;
    if (!v.subproducts.some((s) => s.is_active)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['subproducts'], message: t('validation.subproducts') });
    }
    v.subproducts.forEach((sub, i) => {
      if (!sub.is_active) return;
      const name = sub.name.trim().toLowerCase();
      if (!name) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['subproducts', i, 'name'], message: t('validation.name') });
      else if (v.subproducts.some((s, j) => j < i && s.is_active && s.name.trim().toLowerCase() === name)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['subproducts', i, 'name'], message: t('validation.nameRepeated') });
      }
      // Con lo que hereda, una subetapa tampoco puede durar más que su etapa.
      const minutesOf = (stageId: number | null) =>
        sub.stages.find((s) => s.stage_id === stageId)?.standard_minutes ?? v.stages.find((s) => s.stage_id === stageId)?.standard_minutes ?? null;
      sub.stages.forEach((s, j) => {
        const parent = minutesOf(parentOf(s.stage_id));
        const isLong = parent != null && s.standard_minutes > parent;
        const isShort = v.stages.some((c) => parentOf(c.stage_id) === s.stage_id && (minutesOf(c.stage_id) ?? 0) > s.standard_minutes);
        if (isLong || isShort) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['subproducts', i, 'stages', j, 'standard_minutes'], message: t(isLong ? 'validation.substage' : 'validation.stageShort') });
        }
      });
    });
  });
}

export type ProductFormValues = z.infer<ReturnType<typeof productSchema>>;
export type LabArticleDraft = ProductFormValues['articles'][number];

/** Las reglas del formulario como las usa el catálogo. */
export const toArticleRules = (drafts: LabArticleDraft[]): LabProductArticle[] =>
  drafts.map(({ key: _key, kind, no_charge: _noCharge, ...rule }) => ({ ...rule, role: kind === 'extra' ? 'extra' : 'main' }));

/** Un renglón por opción de la especificación: los que ya existen y, apagados, los que faltan. */
export function subproductDrafts(attribute: LabCatalogAttribute | undefined, product: LabProduct | null, productName: string, isOn: (code: string) => boolean): LabSubproductDraft[] {
  return (attribute?.options ?? []).flatMap((o) => {
    const saved = product?.subproducts.find((s) => s.option_code === o.code);
    if (!saved && !o.is_active) return [];
    return [{
      option_code: o.code,
      name: saved?.name ?? labSubproductName(productName, o.label),
      is_active: isOn(o.code),
      attributes: (saved?.attributes ?? []).map((a) => ({ ...a })),
      turnaround_minutes: saved?.standard_turnaround_hours != null ? saved.standard_turnaround_hours * MINUTES_PER_HOUR : null,
      stages: (saved?.stages ?? []).flatMap((s) => (s.standard_minutes != null ? [{ stage_id: s.stage_id, standard_minutes: s.standard_minutes }] : [])),
    }];
  });
}

function toForm(product: LabProduct | null, familyId: number | null, attributes: LabCatalogAttribute[]): ProductFormValues {
  const definingId = product?.attributes.find((a) => a.is_subproduct)?.attribute_id;
  return {
    name: product?.name ?? '',
    family_id: familyId != null ? String(familyId) : '',
    description: product?.description ?? '',
    turnaround_minutes: product?.standard_turnaround_hours != null ? product.standard_turnaround_hours * MINUTES_PER_HOUR : null,
    turnaround_business_hours: product?.turnaround_business_hours ?? false,
    allows_teeth: product?.allows_teeth ?? false,
    teeth_required: product?.teeth_required ?? false,
    files: Object.fromEntries(FILE_KINDS.map((kind) => {
      const requirement = product?.file_requirements.find((r) => r.kind === kind);
      return [kind, !requirement ? 'no' : requirement.required ? 'required' : 'optional'];
    })) as Record<string, FileNeed>,
    is_active: product?.is_active ?? true,
    attributes: (product?.attributes ?? []).map((a) => ({
      attribute_id: a.attribute_id,
      is_required: a.is_required,
      is_subproduct: a.is_subproduct,
      allowed_option_codes: a.allowed_option_codes,
      help_text: a.help_text ?? '',
    })),
    subproducts: subproductDrafts(
      attributes.find((a) => a.id === definingId), product, product?.name ?? '',
      (code) => product?.subproducts.some((s) => s.option_code === code && s.is_active) ?? false,
    ),
    stages: (product?.stages ?? []).map((s) => ({ stage_id: s.stage_id, standard_minutes: s.standard_minutes })),
    articles: (product?.articles ?? []).map(({ role, ...rule }, i) => ({
      ...rule,
      key: `saved-${i}`,
      kind: role === 'extra' ? 'extra' : Object.keys(rule.condition).length > 0 ? 'exception' : 'base',
      no_charge: rule.service_id == null,
    })),
  };
}

function toPayload(values: ProductFormValues, product: LabProduct | null): LabProductSavePayload {
  return {
    ...(product ? { id: product.id, updated_at: product.updated_at } : {}),
    family_id: Number(values.family_id),
    name: values.name.trim(),
    description: values.description.trim() || null,
    standard_turnaround_hours: values.turnaround_minutes != null ? values.turnaround_minutes / MINUTES_PER_HOUR : null,
    turnaround_business_hours: values.turnaround_business_hours,
    allows_teeth: values.allows_teeth,
    teeth_required: values.allows_teeth && values.teeth_required,
    file_requirements: FILE_KINDS.filter((kind) => values.files[kind] !== 'no').map((kind) => ({
      // El nombre propio del archivo («Escaneo de ambas arcadas») no se edita acá: se conserva.
      ...product?.file_requirements.find((r) => r.kind === kind),
      kind,
      required: values.files[kind] === 'required',
    })),
    is_active: values.is_active,
    attributes: values.attributes.map((a) => ({ ...a, help_text: a.help_text.trim() || null })),
    subproducts: values.subproducts.map((s) => ({
      option_code: s.option_code,
      name: s.name.trim(),
      is_active: s.is_active,
      standard_turnaround_hours: s.turnaround_minutes != null ? s.turnaround_minutes / MINUTES_PER_HOUR : null,
      // Lo propio solo vale para lo que el producto sigue llevando.
      attributes: s.attributes.filter((own) => isOwnSpec(own) && values.attributes.some((a) => a.attribute_id === own.attribute_id && !a.is_subproduct)),
      stages: s.stages.filter((own) => values.stages.some((x) => x.stage_id === own.stage_id)),
    })),
    stages: values.stages,
    articles: toArticleRules(values.articles).map(({ code: _code, name: _name, price: _price, currency: _currency, service_is_active: _active, ...rule }) => rule),
  };
}

/** Qué campos se cargan en cada parte. */
export const LAB_PRODUCT_FIELDS: Record<LabProductSection, (keyof ProductFormValues)[]> = {
  data: ['name', 'family_id', 'description', 'is_active'],
  specifications: ['attributes'],
  stages: ['stages', 'turnaround_minutes', 'turnaround_business_hours'],
  subproducts: ['subproducts'],
  requirements: ['allows_teeth', 'teeth_required', 'files'],
  billing: ['articles'],
};

interface LabProductFormOptions {
  catalog: LabCatalog;
  /** null = producto nuevo. */
  product: LabProduct | null;
  familyId: number | null;
  onSaved: (id: number) => Promise<void>;
  onDirtyChange: (dirty: boolean) => void;
  /** Al guardar con errores: la primera parte que tiene uno, para mostrarla. */
  onInvalidSection: (section: LabProductSection) => void;
}

/** Formulario de un producto maestro, el mismo para el alta por pasos y para el detalle. */
export function useLabProductForm({ catalog, product, familyId, onSaved, onDirtyChange, onInvalidSection }: LabProductFormOptions) {
  const t = useTranslations('LabCatalogPage.product');
  const { toast } = useToast();
  const showInvalid = useInvalidSubmitToast();
  const { error, report, clear } = useLabSaveError();

  const schema = React.useMemo(
    () => productSchema(t, (id) => catalog.production_stages.find((s) => s.id === id)?.parent_id ?? null),
    [t, catalog.production_stages],
  );
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(schema),
    defaultValues: toForm(product, familyId, catalog.attributes),
    // En el alta cada paso se valida al avanzar, antes de guardar: lo corregido se actualiza al escribir.
    mode: product ? 'onSubmit' : 'onChange',
  });
  const { errors, isDirty } = form.formState;
  useReportDirty(isDirty, onDirtyChange);

  const save = useAsyncAction(
    (values: ProductFormValues) => {
      clear();
      return saveLabCatalog('product', toPayload(values, product), { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    },
    {
      onSuccess: async (id) => {
        toast({ title: t(product ? 'saved' : 'created') });
        if (id != null) await onSaved(id);
      },
      onError: report,
      showErrorToast: false,
    },
  );

  const sectionsWith = (failed: object) => LAB_PRODUCT_SECTIONS.filter((section) => LAB_PRODUCT_FIELDS[section].some((field) => field in failed));
  const submit = form.handleSubmit((values) => save.run(values), (failed) => {
    const [first] = sectionsWith(failed);
    if (first) onInvalidSection(first);
    showInvalid(failed);
  });

  return { form, submit, busy: save.isPending, isDirty, error, clearError: clear, invalidSections: sectionsWith(errors) };
}
