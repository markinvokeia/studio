import { API_ROUTES } from '@/constants/routes';
import type {
  LabArticleOption, LabArticleProposal, LabCatalog, LabRequestArticle, LabRequestAttachment, LabRequestDetail, LabRequestFilters,
  LabRequestItem, LabRequestMissing, LabRequestSavePayload, LabRequestSearchResult, LabRequestStatus, LabSpecifications,
} from '@/lib/types';
import { api, type ApiRequestOptions } from '@/services/api';

/**
 * Imagen Lab: solicitudes de pedido (flujo n8n "Lab Requests", script 196) y catálogo de
 * productos (flujo "Lab Catalog", script 194). Los dos responden { code, message, data }; los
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
    attachments: list(raw.attachments).map(toAttachment),
  };
}

function toDetail(raw: any): LabRequestDetail {
  if (!raw?.id) throw new Error('Lab request: empty response');
  return {
    ...raw,
    version: Number(raw.version) || 1,
    sede_id: raw.sede_id != null ? Number(raw.sede_id) : null,
    doctor: raw.doctor ?? { id: raw.doctor_id, name: '', phone: null, email: null, segment: null },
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

export async function fetchLabCatalog(options?: ApiRequestOptions): Promise<LabCatalog> {
  const data = dataOf(await api.get(API_ROUTES.LAB_CATALOG.TREE, undefined, undefined, options));
  return {
    families: list(data?.families).filter((f) => list(f.products).length > 0),
    attributes: list(data?.attributes),
    agreements: list(data?.agreements),
  };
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
  const data = dataOf(await api.post(API_ROUTES.LAB_CATALOG.RESOLVE, { product_id: productId, line }, undefined, undefined, options));
  return {
    main: data?.main ?? null,
    ambiguous: data?.ambiguous === true,
    candidates: list(data?.candidates),
    extras: list(data?.extras),
  };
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

/** Si el error es LAB_REQUEST_INCOMPLETE, qué falta. */
export function missingFromError(error: unknown): LabRequestMissing[] | null {
  const body = (error as { data?: any })?.data;
  return body?.error_code === 'LAB_REQUEST_INCOMPLETE' ? list(body.data?.missing) : null;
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
