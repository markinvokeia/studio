import { z } from 'zod';

import { newLabId } from '@/lib/lab-requests';

import type { LabRequestDetail, LabRequestSavePayload, LabSpecifications, LabStudyOrderReferral } from '@/lib/types';

/** Sede que recibe = el laboratorio (no es una sede de la clínica). */
export const LAB_SEDE = 'lab';

const articleSchema = z.object({
  service_id: z.number(),
  code: z.string(),
  name: z.string(),
  role: z.enum(['main', 'extra']),
  quantity: z.number().positive(),
});

/** Casi nada es obligatorio para guardar: la solicitud se completa después. */
export function labRequestSchema(t: (key: string) => string) {
  return z.object({
    doctor_id: z.string(),
    doctor_name: z.string(),
    patient_id: z.string(),
    patient_name: z.string().max(255),
    patient_document: z.string().max(50),
    sede: z.string(),
    channel: z.string(),
    agreement_id: z.string(),
    required_date: z.string(),
    study_order_id: z.string(),
    internal_notes: z.string(),
    external_links: z.array(z.object({
      url: z.string().regex(/^https?:\/\/\S+$/i, t('linkInvalid')),
      label: z.string(),
      item_id: z.string(),
    })),
    items: z.array(z.object({
      id: z.string(),
      product_id: z.number({ invalid_type_error: t('productRequired') }).nullable().refine((v): boolean => v !== null, t('productRequired')),
      product_name: z.string(),
      specifications: z.record(z.any()),
      origin: z.enum(['new', 'repeat', 'reprint']),
      quantity: z.number({ invalid_type_error: t('quantityInvalid') }).int(t('quantityInvalid')).min(1, t('quantityInvalid')).max(500, t('quantityInvalid')),
      teeth: z.array(z.string()),
      indications: z.string(),
      /** '' = plazo estándar o fecha requerida. */
      due_date: z.string(),
      /** null = los que propone el catálogo. */
      articles: z.array(articleSchema).nullable(),
      /** Línea de la orden de estudio de la que sale; '' = ninguna. */
      study_order_item_id: z.string(),
    })),
  }).superRefine((data, ctx) => {
    // La clínica puede confirmar una orden sin odontólogo con ficha: se completa antes de validar.
    if (!data.doctor_id && !data.study_order_id) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['doctor_id'], message: t('doctorRequired') });
  });
}

export type LabRequestFormValues = z.infer<ReturnType<typeof labRequestSchema>>;
export type LabRequestFormItem = LabRequestFormValues['items'][number];

export function emptyLabItem(): LabRequestFormItem {
  return {
    id: newLabId(), product_id: null, product_name: '', specifications: {}, origin: 'new', quantity: 1, teeth: [],
    indications: '', due_date: '', articles: null, study_order_item_id: '',
  };
}

/** Solicitud nueva con los datos de la orden de estudio que se deriva. */
function labReferralFormValues({ order, items }: LabStudyOrderReferral): LabRequestFormValues {
  return {
    doctor_id: order.doctor_id ?? '',
    doctor_name: order.doctor_name ?? '',
    patient_id: order.patient_id ?? '',
    patient_name: order.patient_name ?? '',
    patient_document: order.patient_document ?? '',
    sede: order.sede_id != null ? String(order.sede_id) : '',
    channel: 'ci_referral',
    agreement_id: '',
    required_date: '',
    study_order_id: order.id,
    internal_notes: '',
    external_links: [],
    items: items.map((i) => ({
      ...emptyLabItem(),
      product_id: i.product_id,
      product_name: i.product_name,
      specifications: i.specifications,
      quantity: i.quantity,
      indications: i.indications ?? '',
      study_order_item_id: i.study_order_item_id,
    })),
  };
}

export function labRequestFormValues(detail: LabRequestDetail | null, referral?: LabStudyOrderReferral | null): LabRequestFormValues {
  if (!detail && referral) return labReferralFormValues(referral);
  if (!detail) {
    return {
      doctor_id: '', doctor_name: '', patient_id: '', patient_name: '', patient_document: '', sede: LAB_SEDE, channel: '',
      agreement_id: '', required_date: '', study_order_id: '', internal_notes: '', external_links: [], items: [emptyLabItem()],
    };
  }
  return {
    doctor_id: detail.doctor_id ?? '',
    // El de una orden sin ficha no está elegido: hay que buscarlo o darlo de alta.
    doctor_name: detail.doctor_id ? detail.doctor.name : '',
    patient_id: detail.patient_id ?? '',
    patient_name: detail.patient?.name ?? detail.patient_name ?? '',
    patient_document: detail.patient_document ?? detail.patient?.document ?? '',
    sede: detail.received_at_lab ? LAB_SEDE : detail.sede_id != null ? String(detail.sede_id) : '',
    channel: detail.channel ?? '',
    agreement_id: detail.agreement ? String(detail.agreement.id) : '',
    required_date: detail.required_date ?? '',
    study_order_id: detail.study_order_id ?? '',
    internal_notes: detail.internal_notes ?? '',
    external_links: detail.external_links.map((l) => ({ url: l.url, label: l.label ?? '', item_id: l.item_id ?? '' })),
    items: detail.items.map((i) => ({
      id: i.id,
      product_id: i.product_id,
      product_name: i.product_name,
      specifications: i.specifications,
      origin: i.origin,
      quantity: i.quantity,
      teeth: i.teeth,
      indications: i.indications ?? '',
      due_date: i.due_date_manual ? i.due_date ?? '' : '',
      articles: i.articles_manual ? i.articles.map((a) => ({ ...a })) : null,
      study_order_item_id: i.study_order_item_id ?? '',
    })),
  };
}

export function labRequestPayload(id: string, version: number | null, values: LabRequestFormValues): LabRequestSavePayload {
  const text = (v: string) => v.trim() || null;
  const atLab = values.sede === LAB_SEDE;
  const itemIds = new Set(values.items.map((i) => i.id));
  return {
    id,
    ...(version != null ? { version } : {}),
    doctor_id: values.doctor_id || null,
    patient_id: values.patient_id || null,
    patient_name: text(values.patient_name),
    patient_document: text(values.patient_document),
    received_at_lab: atLab,
    sede_id: !atLab && values.sede ? Number(values.sede) : null,
    channel: (values.channel || null) as LabRequestSavePayload['channel'],
    study_order_id: values.study_order_id || null,
    agreement_id: values.agreement_id ? Number(values.agreement_id) : null,
    required_date: values.required_date || null,
    internal_notes: text(values.internal_notes),
    external_links: values.external_links.map((l) => ({
      url: l.url.trim(),
      ...(l.label.trim() ? { label: l.label.trim() } : {}),
      // Un link de un trabajo que se quitó pasa a ser de toda la solicitud.
      ...(l.item_id && itemIds.has(l.item_id) ? { item_id: l.item_id } : {}),
    })),
    items: values.items.map((i) => ({
      id: i.id,
      product_id: i.product_id as number,
      specifications: i.specifications as LabSpecifications,
      origin: i.origin,
      quantity: i.quantity,
      teeth: i.teeth,
      indications: text(i.indications),
      due_date: i.due_date || null,
      study_order_item_id: i.study_order_item_id || null,
      articles: i.articles?.map(({ service_id, role, quantity }) => ({ service_id, role, quantity })) ?? null,
    })),
  };
}
