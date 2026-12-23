import { API_ROUTES } from '@/constants/routes';
import type {
  LabArticleOption, LabArticleProposal, LabAttributeSavePayload, LabCatalog, LabCustomerSegment, LabFamilySavePayload, LabProductArticle, LabProductSavePayload,
  LabRequestArticle, LabRequestAttachment, LabRequestDetail, LabRequestFilters, LabRequestItem, LabRequestMissing, LabRequestSavePayload, LabRequestSearchResult, LabRequestStatus, LabSpecifications,
  LabStagesSavePayload, LabStudyOrderReferral, LabWorkOrder, LabWorkOrderDetail, LabWorkOrderFilters, LabWorkOrderResponsible,
  LabWorkOrderSearchResult,
} from '@/lib/types';
import { api, type ApiRequestOptions } from '@/services/api';

/**
 * Imagen Lab: solicitudes de pedido (flujo n8n "Lab Requests", script 196) y catálogo de
 * productos (flujo "Lab Catalog", scripts 194 y 209). Los dos responden { code, message, data }; los
 * errores traen `error_code` y la capa de API ya los traduce.
 */

function dataOf(response: any): any {
  const body = Array.isArray(response) ? response[0] : response;
  return body?.data;
}

/** Los timestamps llegan dentro de jsonb ("+00:00"): se pasan a ISO con Z, lo que espera formatUtcDateTime. */
function toUtcIso(value: unknown): string {
  if (typeof value !== 'string' || !value) return '';
  // Las columnas sin zona (attachments.created_at) guardan UTC.
  const d = new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

const list = (value: unknown): any[] => (Array.isArray(value) ? value : []);

function toAttachment(raw: any): LabRequestAttachment {
  return {
    id: Number(raw.id),
    file_name: raw.file_name ?? '',
    mime_type: raw.mime_type ?? null,
    created_at: toUtcIso(raw.created_at),
  };
}

function toArticle(raw: any): LabRequestArticle {
  return {
    service_id: Number(raw.service_id),
    code: raw.code ?? '',
    name: raw.name ?? '',
    role: raw.role === 'extra' ? 'extra' : 'main',
    quantity: Number(raw.quantity) || 1,
  };
}

function toProposal(raw: any): LabArticleProposal {
  return {
    main: raw?.main ?? null,
    no_charge: raw?.no_charge === true,
    inactive: list(raw?.inactive),
    ambiguous: raw?.ambiguous === true,
    candidates: list(raw?.candidates),
    extras: list(raw?.extras),
  };
}

function toProductArticle(raw: any): LabProductArticle {
  return {
    service_id: raw.service_id != null ? Number(raw.service_id) : null,
    code: raw.code ?? null,
    name: raw.name ?? null,
    price: raw.price != null ? Number(raw.price) : null,
    currency: raw.currency ?? null,
    service_is_active: raw.service_id == null || raw.service_is_active !== false,
    role: raw.role === 'extra' ? 'extra' : 'main',
    condition: raw.condition ?? {},
    priority: Number(raw.priority) || 0,
    extra_mode: raw.extra_mode ?? null,
    choice_group: raw.choice_group ?? null,
    default_quantity: Number(raw.default_quantity) || 1,
    quantity_by: raw.quantity_by ?? 'unit',
    quantity_attribute_id: raw.quantity_attribute_id ?? null,
    notes: raw.notes ?? null,
  };
}

function toWorkOrder(raw: any): LabWorkOrder | null {
  if (!raw?.id) return null;
  return {
    id: String(raw.id),
    number: raw.number ?? '',
    status: raw.status ?? 'assigned',
    responsible_id: raw.responsible_id ?? '',
    responsible_name: raw.responsible_name ?? '',
    assigned_at: toUtcIso(raw.assigned_at),
    assigned_by_name: raw.assigned_by_name ?? null,
  };
}

function toItem(raw: any): LabRequestItem {
  return {
    id: String(raw.id),
    product_id: Number(raw.product_id),
    product_name: raw.product_name ?? '',
    family_name: raw.family_name ?? '',
    specifications: (raw.specifications ?? {}) as LabSpecifications,
    specifications_text: raw.specifications_text || null,
    origin: raw.origin ?? 'new',
    quantity: Number(raw.quantity) || 1,
    teeth: list(raw.teeth).map(String),
    indications: raw.indications || null,
    due_date: raw.due_date ?? null,
    due_date_manual: raw.due_date_manual === true,
    articles_manual: raw.articles_manual === true,
    articles: list(raw.articles).map(toArticle),
    proposal: toProposal(raw.proposal),
    attachments: list(raw.attachments).map(toAttachment),
    study_order_item_id: raw.study_order_item_id ?? null,
    work_order: toWorkOrder(raw.work_order),
  };
}

function toDetail(raw: any): LabRequestDetail {
  if (!raw?.id) throw new Error('Lab request: empty response');
  return {
    ...raw,
    version: Number(raw.version) || 1,
    sede_id: raw.sede_id != null ? Number(raw.sede_id) : null,
    doctor: raw.doctor ?? { id: null, name: raw.study_order_doctor_name ?? '', phone: null, email: null, segment: null },
    patient: raw.patient ?? null,
    agreement: raw.agreement ?? null,
    received_at: toUtcIso(raw.received_at),
    clarification_since: toUtcIso(raw.clarification_since) || null,
    external_links: list(raw.external_links),
    items: list(raw.items).map(toItem),
    attachments: list(raw.attachments).map(toAttachment),
    events: list(raw.events).map((e) => ({ ...e, id: Number(e.id), metadata: e.metadata ?? {}, created_at: toUtcIso(e.created_at) })),
    missing: list(raw.missing),
  };
}

function toCatalog(data: any): LabCatalog {
  return {
    families: list(data?.families).map((f) => ({
      ...f,
      products: list(f.products).map((p) => ({
        ...p,
        attributes: list(p.attributes),
        stages: list(p.stages),
        subproducts: list(p.subproducts),
        articles: list(p.articles).filter((a) => a.is_active !== false).map(toProductArticle),
      })),
    })),
    attributes: list(data?.attributes),
    agreements: list(data?.agreements),
    production_stages: list(data?.production_stages),
  };
}

/** Lo que se puede pedir: sólo lo activo. */
export async function fetchLabCatalog(options?: ApiRequestOptions): Promise<LabCatalog> {
  const catalog = toCatalog(dataOf(await api.get(API_ROUTES.LAB_CATALOG.TREE, undefined, undefined, options)));
  return { ...catalog, families: catalog.families.filter((f) => f.products.length > 0) };
}

/** Todo el catálogo, también lo desactivado, para administrarlo (LAB_CATALOG_MANAGE). */
export async function fetchLabCatalogAdmin(options?: ApiRequestOptions): Promise<LabCatalog> {
  return toCatalog(dataOf(await api.get(API_ROUTES.LAB_CATALOG.TREE, { include_inactive: 'true' }, undefined, options)));
}

interface LabCatalogEntities {
  family: LabFamilySavePayload;
  product: LabProductSavePayload;
  attribute: LabAttributeSavePayload;
  stages: LabStagesSavePayload;
}

/** Guarda una parte del catálogo; devuelve el id (null en `stages`, que se guardan todas juntas). */
export async function saveLabCatalog<E extends keyof LabCatalogEntities>(entity: E, data: LabCatalogEntities[E], options?: ApiRequestOptions): Promise<number | null> {
  const saved = dataOf(await api.post(API_ROUTES.LAB_CATALOG.SAVE, { entity, data }, undefined, undefined, options));
  return saved?.id != null ? Number(saved.id) : null;
}

/** Línea con la forma que usan las reglas del catálogo. */
export interface LabCatalogLine {
  specifications: LabSpecifications;
  origin: string;
  agreement: string | null;
  teeth_count: number;
  quantity: number;
}

export async function resolveLabArticles(productId: number, line: LabCatalogLine, options?: ApiRequestOptions): Promise<LabArticleProposal> {
  return toProposal(dataOf(await api.post(API_ROUTES.LAB_CATALOG.RESOLVE, { product_id: productId, line }, undefined, undefined, options)));
}

export async function searchLabArticles(search: string, options?: ApiRequestOptions): Promise<LabArticleOption[]> {
  return list(dataOf(await api.get(API_ROUTES.LAB_CATALOG.ARTICLES, { search }, undefined, options)));
}

export async function searchLabRequests(filters: LabRequestFilters, options?: ApiRequestOptions): Promise<LabRequestSearchResult> {
  const data = dataOf(await api.post(API_ROUTES.LAB_REQUESTS.SEARCH, filters, undefined, undefined, options));
  return {
    total: Number(data?.total) || 0,
    status_counts: data?.status_counts ?? {},
    items: list(data?.items).map((row) => ({ ...row, items: list(row.items), received_at: toUtcIso(row.received_at) })),
  };
}

export async function fetchLabRequest(id: string, options?: ApiRequestOptions): Promise<LabRequestDetail> {
  return toDetail(dataOf(await api.get(API_ROUTES.LAB_REQUESTS.DETAIL, { id }, undefined, options)));
}

/** Alta y edición. El id lo pone el cliente: reintentar un alta no la duplica. */
export async function saveLabRequest(payload: LabRequestSavePayload, options?: ApiRequestOptions): Promise<LabRequestDetail> {
  return toDetail(dataOf(await api.post(API_ROUTES.LAB_REQUESTS.SAVE, payload, undefined, undefined, options)));
}

/** `reason`: motivo de la aclaración. `note`: detalle (obligatorio al cancelar). */
export async function changeLabRequestStatus(
  id: string,
  status: LabRequestStatus,
  extra?: { reason?: string; note?: string },
  options?: ApiRequestOptions,
): Promise<LabRequestDetail> {
  return toDetail(dataOf(await api.post(API_ROUTES.LAB_REQUESTS.STATUS, { id, status, ...extra }, undefined, undefined, options)));
}

export async function fetchLabResponsibles(options?: ApiRequestOptions): Promise<LabWorkOrderResponsible[]> {
  return list(dataOf(await api.get(API_ROUTES.LAB_REQUESTS.RESPONSIBLES, undefined, undefined, options)));
}

/**
 * Asigna una solicitud validada a producción: crea una orden de trabajo por trabajo. Repetirla no
 * crea otras: devuelve la solicitud con las que ya tiene.
 */
export async function assignLabRequest(
  id: string,
  version: number,
  assignments: { item_id: string; responsible_id: string }[],
  options?: ApiRequestOptions,
): Promise<LabRequestDetail> {
  return toDetail(dataOf(await api.post(API_ROUTES.LAB_REQUESTS.ASSIGN, { id, version, assignments }, undefined, undefined, options)));
}

export async function searchLabWorkOrders(filters: LabWorkOrderFilters, options?: ApiRequestOptions): Promise<LabWorkOrderSearchResult> {
  const data = dataOf(await api.post(API_ROUTES.LAB_WORK_ORDERS.SEARCH, filters, undefined, undefined, options));
  return {
    total: Number(data?.total) || 0,
    responsibles: list(data?.responsibles),
    items: list(data?.items).map((row) => ({ ...row, assigned_at: toUtcIso(row.assigned_at) })),
  };
}

export async function fetchLabWorkOrder(id: string, options?: ApiRequestOptions): Promise<LabWorkOrderDetail> {
  const raw = dataOf(await api.get(API_ROUTES.LAB_WORK_ORDERS.DETAIL, { id }, undefined, options));
  if (!raw?.id) throw new Error('Lab work order: empty response');
  return {
    ...raw,
    assigned_at: toUtcIso(raw.assigned_at),
    teeth: list(raw.teeth).map(String),
    external_links: list(raw.external_links),
    attachments: list(raw.attachments).map(toAttachment),
  };
}

/** Qué se derivó (o se puede derivar) al laboratorio de una orden de estudio. */
export async function fetchLabReferral(studyOrderId: string, options?: ApiRequestOptions): Promise<LabStudyOrderReferral> {
  const data = dataOf(await api.get(API_ROUTES.LAB_REQUESTS.REFERRAL, { study_order_id: studyOrderId }, undefined, options));
  if (!data?.order?.id) throw new Error('Lab referral: empty response');
  return {
    order: data.order,
    request: data.request ?? null,
    can_refer: data.can_refer === true,
    items: list(data.items).map((i) => ({ ...i, product_id: Number(i.product_id), quantity: Number(i.quantity) || 1, specifications: i.specifications ?? {} })),
  };
}

export async function fetchLabDoctorSegment(doctorId: string, options?: ApiRequestOptions): Promise<LabCustomerSegment | null> {
  const data = dataOf(await api.get(API_ROUTES.LAB_REQUESTS.DOCTOR_SEGMENT, { doctor_id: doctorId }, undefined, options));
  return data?.segment ?? null;
}

export async function saveLabDoctorSegment(doctorId: string, segment: LabCustomerSegment | null, options?: ApiRequestOptions): Promise<LabCustomerSegment | null> {
  const data = dataOf(await api.post(API_ROUTES.LAB_REQUESTS.DOCTOR_SEGMENT_SAVE, { doctor_id: doctorId, segment }, undefined, undefined, options));
  return data?.segment ?? null;
}

/** Si el error es porque la solicitud está incompleta (al validar o al asignar), qué falta. */
export function missingFromError(error: unknown): LabRequestMissing[] | null {
  const body = (error as { data?: any })?.data;
  return ['LAB_REQUEST_INCOMPLETE', 'LAB_REQUEST_ASSIGN_INCOMPLETE'].includes(body?.error_code) ? list(body.data?.missing) : null;
}

/** `itemId`: el archivo es de ese trabajo; sin él, de toda la solicitud. */
export async function uploadLabRequestFile(requestId: string, file: File, itemId: string | null, options?: ApiRequestOptions): Promise<LabRequestDetail> {
  const form = new FormData();
  form.append('request_id', requestId);
  if (itemId) form.append('item_id', itemId);
  form.append('file', file, file.name);
  return toDetail(dataOf(await api.post(API_ROUTES.LAB_REQUESTS.ATTACHMENTS_UPLOAD, form, undefined, undefined, options)));
}

export async function deleteLabRequestFile(requestId: string, attachmentId: number, options?: ApiRequestOptions): Promise<LabRequestDetail> {
  return toDetail(dataOf(await api.post(API_ROUTES.LAB_REQUESTS.ATTACHMENTS_DELETE, { request_id: requestId, id: attachmentId }, undefined, undefined, options)));
}

export async function fetchLabRequestFile(requestId: string, attachmentId: number, options?: ApiRequestOptions): Promise<Blob> {
  return api.getBlob(API_ROUTES.LAB_REQUESTS.ATTACHMENT, { request_id: requestId, id: String(attachmentId) }, undefined, options);
}
