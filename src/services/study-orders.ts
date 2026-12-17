import { API_ROUTES } from '@/constants/routes';
import type {
    PatientStudyOrder,
    PublicStudyOrder,
    StudyOrder,
    StudyOrderAssignedFilter,
    StudyOrderAssignee,
    StudyOrderAssignResult,
    StudyOrderBoardColumn,
    StudyOrderBoardSort,
    StudyOrderBoardStatus,
    StudyOrderBookingLink,
    StudyOrderChannelFilter,
    StudyOrderChatter,
    StudyOrderFollower,
    StudyOrderFollowerAction,
    StudyOrderFollowersResult,
    StudyOrderFormOptions,
    StudyOrderImage,
    StudyOrderImageSide,
    StudyOrderMessageKind,
    StudyOrderMessagePostResult,
    StudyOrderRead,
    StudyOrderListItem,
    StudyOrderReviewStatus,
    StudyOrderReviewUpdateResult,
    StudyOrderSubmitResult,
    StudyOrderUpsertPayload,
} from '@/lib/types';
import { api, REQUEST_TIMEOUT_MS } from './api';
import { localizeApiError } from '@/lib/api-error-translation';
import { cachedBlob, peekBlobUrl } from '@/lib/blob-cache';

/**
 * Capa de API de las órdenes de estudio.
 *
 * Todos los endpoints nuevos responden con un único sobre:
 *
 *     { code: 200, message: 'OK', data: <payload>, meta?: { total, page, limit } }
 *
 * Es el único de los tres formatos que conviven en el backend que lleva canal de
 * error *y* paginación. `unwrap()` lo desarma en un solo lugar para que ningún
 * componente tenga que repetir la comprobación defensiva; igual tolera que n8n
 * devuelva el objeto suelto o envuelto en un array, que es como responden los
 * flujos viejos.
 */

interface Envelope<T> {
    code?: number;
    message?: string;
    error?: string | boolean;
    data?: T;
    meta?: { total?: number; page?: number; limit?: number };
}

function unwrap<T>(raw: unknown): { data: T; total: number } {
    const body = (Array.isArray(raw) ? raw[0] : raw) as Envelope<T> | null | undefined;

    if (!body) {
        throw new Error('El servidor no devolvió respuesta');
    }

    // n8n puede responder 200 con el error adentro; hay que mirar el cuerpo.
    if (body.error || (typeof body.code === 'number' && body.code >= 400)) {
        throw new Error(localizeApiError(
            body,
            body.message || (typeof body.error === 'string' ? body.error : 'Error del servidor'),
        ));
    }

    // Un flujo que responde el payload pelado sigue funcionando.
    const data = (body.data !== undefined ? body.data : body) as T;
    return { data, total: body.meta?.total ?? (Array.isArray(data) ? data.length : 0) };
}

export type StudyOrderScope = 'mine' | 'clinic';

/** Filtro de origen de la bandeja. Las derivadas de WhatsApp son las de WhatsApp en borrador. */
export type StudyOrderOrigin = 'portal' | 'whatsapp';

export interface GetStudyOrdersParams {
    /**
     * `mine` filtra por el doctor del token — el `doctor_id` nunca viaja en el
     * query. `clinic` requiere STUDY_ORDERS_VIEW_ALL: sin ese permiso el
     * backend devuelve igual sólo las propias.
     *
     * `patient` (con `patientId`) es el tab Órdenes de la ficha del paciente:
     * quien tiene PATIENTS_VIEW_DETAIL ve todas las órdenes de ese paciente, no
     * sólo las que derivó. Sin el permiso, el backend cae a `mine`.
     */
    scope: StudyOrderScope | 'patient';
    boardStatus?: string;
    /** Origen: portal o whatsapp. Sin valor, todas. */
    source?: StudyOrderOrigin;
    /** Canal por el que llegó el pedido. Sin valor, todos. */
    channel?: StudyOrderChannelFilter;
    search?: string;
    sedeId?: string;
    /** Órdenes de un paciente concreto. Lo usa el selector del diálogo de cita. */
    patientId?: string;
    /**
     * Órdenes de un doctor concreto (tab Órdenes de Config > Doctores). Sólo acota:
     * sin STUDY_ORDERS_VIEW_ALL el backend ya devuelve sólo las propias.
     */
    doctorId?: string;
    dateFrom?: string;
    dateTo?: string;
    /** Horas desde el envío sin agendar a partir de las cuales cuenta como atrasada. */
    slaHours?: number;
    /** Responsable: asignadas a mí o sin asignar. Sin valor (o 'all'), todas. */
    assigned?: StudyOrderAssignedFilter;
    sort?: string;
    page?: number;
    limit?: number;
}

export interface StudyOrdersResponse {
    items: StudyOrderListItem[];
    total: number;
}

/** Una página de la lista. Si falla, lanza el error: quien la muestra tiene que distinguirlo de una lista vacía. */
export async function fetchStudyOrders(params: GetStudyOrdersParams, signal?: AbortSignal): Promise<StudyOrdersResponse> {
    const query: Record<string, string> = { scope: params.scope };

    if (params.boardStatus) query.board_status = params.boardStatus;
    if (params.source) query.source = params.source;
    if (params.channel) query.channel = params.channel;
    if (params.search) query.q = params.search;
    if (params.sedeId) query.sede_id = params.sedeId;
    if (params.patientId) query.patient_id = params.patientId;
    if (params.doctorId) query.doctor_id = params.doctorId;
    if (params.dateFrom) query.date_from = params.dateFrom;
    if (params.dateTo) query.date_to = params.dateTo;
    if (params.slaHours !== undefined) query.sla_hours = String(params.slaHours);
    if (params.assigned && params.assigned !== 'all') query.assigned = params.assigned;
    if (params.sort) query.sort = params.sort;
    if (params.page) query.page = String(params.page);
    if (params.limit) query.limit = String(params.limit);

    const raw = await api.get(API_ROUTES.STUDY_ORDERS.LIST, query, undefined, { signal });
    const { data, total } = unwrap<StudyOrderListItem[]>(raw);
    return { items: Array.isArray(data) ? data : [], total };
}

/** Como `fetchStudyOrders`, para listados secundarios (selectores, fichas): si falla, queda vacío. */
export async function getStudyOrders(params: GetStudyOrdersParams): Promise<StudyOrdersResponse> {
    try {
        return await fetchStudyOrders(params);
    } catch (error) {
        console.error('Failed to fetch study orders:', error);
        return { items: [], total: 0 };
    }
}

/** El detalle de una orden. Si falla, lanza el error. */
export async function fetchStudyOrder(id: string): Promise<StudyOrder> {
    const raw = await api.get(API_ROUTES.STUDY_ORDERS.DETAIL, { id });
    const { data } = unwrap<StudyOrder | null>(raw);
    if (!data?.id) throw new Error('El servidor no devolvió la orden');
    return data;
}

/** Como `fetchStudyOrder`, pero null si falla. No usar para llenar un formulario que después se guarda. */
export async function getStudyOrder(id: string): Promise<StudyOrder | null> {
    try {
        return await fetchStudyOrder(id);
    } catch (error) {
        console.error('Failed to fetch study order:', error);
        return null;
    }
}

const EMPTY_FORM_OPTIONS: StudyOrderFormOptions = {
    sections: [], modifiers: [], texts: [], region_groups: [], delivery: [],
};

/**
 * Catálogo del formulario. Cambia sólo cuando la clínica agrega una opción, así
 * que la pantalla lo pide una vez y lo mantiene en memoria. Si falla, lanza el error.
 */
export async function fetchStudyOrderFormOptions(): Promise<StudyOrderFormOptions> {
    const raw = await api.get(API_ROUTES.STUDY_ORDERS.OPTIONS);
    return { ...EMPTY_FORM_OPTIONS, ...unwrap<StudyOrderFormOptions>(raw).data };
}

/** Como `fetchStudyOrderFormOptions`, pero vacío si falla: alcanza para traducir códigos en el detalle. */
export async function getStudyOrderFormOptions(): Promise<StudyOrderFormOptions> {
    try {
        return await fetchStudyOrderFormOptions();
    } catch (error) {
        console.error('Failed to fetch study order form options:', error);
        return EMPTY_FORM_OPTIONS;
    }
}

/** Crea o actualiza. El backend rechaza con 409 si la orden ya no está en borrador. */
export async function upsertStudyOrder(payload: StudyOrderUpsertPayload): Promise<StudyOrder> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.UPSERT, payload);
    return unwrap<StudyOrder>(raw).data;
}

/** Envía la orden a la clínica. A partir de acá deja de ser editable. */
export async function submitStudyOrder(id: string, options?: { withoutDoctor?: boolean }): Promise<StudyOrderSubmitResult> {
    const raw = await api.post(
        API_ROUTES.STUDY_ORDERS.SUBMIT,
        { id, ...(options?.withoutDoctor ? { without_doctor: true } : {}) },
        undefined,
        undefined,
        { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
    );
    return unwrap<StudyOrderSubmitResult>(raw).data;
}

export async function cancelStudyOrder(id: string, reason: string): Promise<StudyOrder> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.CANCEL, { id, reason }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.mutation });
    return unwrap<StudyOrder>(raw).data;
}

/** Pasa la orden a mano a otro estado. El backend rechaza los pasos que la matriz no admite. */
export async function updateStudyOrderStatus(id: string, status: 'pending_scheduling' | 'delivered'): Promise<void> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.STATUS, { id, status });
    unwrap<unknown>(raw);
}

/** Marca que la clínica tomó la orden: la saca de "nuevas". No cambia el estado. */
export async function acknowledgeStudyOrder(id: string): Promise<StudyOrder> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.ACKNOWLEDGE, { id });
    return unwrap<StudyOrder>(raw).data;
}

export interface GetStudyOrderBoardParams {
    scope: StudyOrderScope;
    source?: StudyOrderOrigin;
    channel?: StudyOrderChannelFilter;
    search?: string;
    sedeId?: string;
    /** Confirmadas desde / hasta (yyyy-MM-dd). Con fecha, los borradores no salen. */
    dateFrom?: string;
    dateTo?: string;
    assigned?: StudyOrderAssignedFilter;
    /** Orden dentro de cada columna. Sin valor, por prioridad. */
    sort?: StudyOrderBoardSort;
    /** Tarjetas por columna (o de la columna pedida, al cargar más). */
    limit: number;
    /** "Cargar más": solo esa columna, desde `offset`. */
    column?: StudyOrderBoardStatus;
    offset?: number;
    signal?: AbortSignal;
}

/**
 * Tablero por estados: una columna por estado (en el orden en que avanza la orden) con su total
 * y las primeras `limit` tarjetas. A diferencia de la lista, un error se propaga: el tablero
 * muestra el error con "Reintentar" en vez de quedar vacío como si no hubiera órdenes.
 */
export async function getStudyOrderBoard(params: GetStudyOrderBoardParams): Promise<StudyOrderBoardColumn[]> {
    const query: Record<string, string> = { scope: params.scope, limit: String(params.limit) };
    if (params.source) query.source = params.source;
    if (params.channel) query.channel = params.channel;
    if (params.search) query.q = params.search;
    if (params.sedeId) query.sede_id = params.sedeId;
    if (params.dateFrom) query.date_from = params.dateFrom;
    if (params.dateTo) query.date_to = params.dateTo;
    if (params.assigned && params.assigned !== 'all') query.assigned = params.assigned;
    if (params.sort && params.sort !== 'priority') query.sort = params.sort;
    if (params.column) {
        query.column = params.column;
        query.offset = String(params.offset ?? 0);
    }
    const raw = await api.get(API_ROUTES.STUDY_ORDERS.BOARD, query, undefined, { signal: params.signal });
    const { data } = unwrap<StudyOrderBoardColumn[]>(raw);
    return Array.isArray(data) ? data : [];
}

/** Asigna la orden a un responsable de la clínica; `null` la deja sin asignar. */
export async function assignStudyOrder(id: string, userId: string | null): Promise<StudyOrderAssignResult> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.ASSIGN, { id, user_id: userId });
    return unwrap<StudyOrderAssignResult>(raw).data;
}

/** A quién se puede asignar una orden: usuarios activos que ven la bandeja completa. */
export async function getStudyOrderAssignees(signal?: AbortSignal): Promise<StudyOrderAssignee[]> {
    const raw = await api.get(API_ROUTES.STUDY_ORDERS.ASSIGNEES, undefined, undefined, { signal });
    const { data } = unwrap<StudyOrderAssignee[]>(raw);
    return Array.isArray(data) ? data : [];
}

/** Chatter de la orden: seguidores, mensajes (las notas, solo para la clínica) y bitácora. */
export async function getStudyOrderChatter(orderId: string, signal?: AbortSignal): Promise<StudyOrderChatter> {
    const raw = await api.get(API_ROUTES.STUDY_ORDERS.CHATTER, { id: orderId }, undefined, { signal });
    const { data } = unwrap<StudyOrderChatter>(raw);
    return {
        ...data,
        followers: data.followers ?? [],
        messages: data.messages ?? [],
        events: data.events ?? [],
    };
}

/** Adjuntos de un mensaje del chatter. Los mismos límites que valida el flujo de n8n. */
export const STUDY_ORDER_MESSAGE_LIMITS = {
    maxFiles: 5,
    maxBytes: 10 * 1024 * 1024,
    maxBody: 5000,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
} as const;

/**
 * Envía un mensaje (avisa a los seguidores) o registra una nota interna, con o sin archivos. Quien
 * escribe pasa a seguir la orden. Si algún archivo no se pudo guardar el mensaje queda igual y
 * `failed_attachments` dice cuántos.
 */
export async function postStudyOrderMessage(params: {
    orderId: string;
    kind: StudyOrderMessageKind;
    body: string;
    files?: File[];
}): Promise<StudyOrderMessagePostResult> {
    // Siempre multipart: el flujo lee los campos de texto igual, haya archivos o no.
    const form = new FormData();
    form.append('order_id', params.orderId);
    form.append('kind', params.kind);
    form.append('body', params.body.trim());
    const files = params.files ?? [];
    files.forEach((file, idx) => form.append(`file${idx}`, file, file.name));

    const raw = await api.post(API_ROUTES.STUDY_ORDERS.MESSAGE_POST, form, undefined, undefined, {
        // Subir fotos a Drive tarda más que guardar un texto.
        timeoutMs: files.length > 0 ? REQUEST_TIMEOUT_MS.longRunning : REQUEST_TIMEOUT_MS.mutation,
    });
    const data = unwrap<StudyOrderMessagePostResult>(raw).data;
    return { ...data, attachments: data.attachments ?? [], failed_attachments: Number(data.failed_attachments) || 0 };
}

/** Adjunto de un mensaje del chatter, como blob. El navegador nunca habla con Drive. */
export async function getStudyOrderMessageFile(messageId: string, fileId: string, signal?: AbortSignal): Promise<Blob> {
    // Los adjuntos no cambian: una vez bajados se sirven de la caché.
    return cachedBlob(
        studyOrderMessageFileKey(messageId, fileId),
        (fetchSignal) => api.getBlob(API_ROUTES.STUDY_ORDERS.MESSAGE_FILE, { message_id: messageId, id: fileId }, undefined, { signal: fetchSignal }),
        signal,
    );
}

const studyOrderMessageFileKey = (messageId: string, fileId: string) => `study-order-message:${messageId}:${fileId}`;

/** Cargador de los adjuntos de un mensaje para `OrderFileGallery` (con caché y `peekUrl`). */
export function studyOrderMessageFileLoader(messageId: string) {
    return Object.assign(
        (fileId: string, signal: AbortSignal) => getStudyOrderMessageFile(messageId, fileId, signal),
        { peekUrl: (fileId: string) => peekBlobUrl(studyOrderMessageFileKey(messageId, fileId)) },
    );
}

/** Seguir / dejar de seguir (uno mismo) o sumar / quitar a otro (`userId`, solo la clínica). */
export async function updateStudyOrderFollowers(params: {
    orderId: string;
    action: StudyOrderFollowerAction;
    userId?: string;
}): Promise<StudyOrderFollowersResult> {
    const raw = await api.post(
        API_ROUTES.STUDY_ORDERS.FOLLOWERS,
        { order_id: params.orderId, action: params.action, user_id: params.userId },
        undefined,
        undefined,
        { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
    );
    const { data } = unwrap<StudyOrderFollowersResult>(raw);
    return { followers: data.followers ?? [], is_following: data.is_following === true };
}

/** A quién se puede sumar como seguidor de la orden (los que todavía no la siguen). */
export async function getStudyOrderFollowerCandidates(orderId: string, signal?: AbortSignal): Promise<StudyOrderFollower[]> {
    const raw = await api.get(API_ROUTES.STUDY_ORDERS.FOLLOWER_CANDIDATES, { id: orderId }, undefined, { signal });
    const { data } = unwrap<StudyOrderFollower[]>(raw);
    return Array.isArray(data) ? data : [];
}

/** Frente y dorso de una orden. Los mismos límites que valida el flujo de n8n. */
export const STUDY_ORDER_IMAGE_LIMITS = {
    maxBytes: 10 * 1024 * 1024,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
} as const;

/** Guarda el frente o el dorso de un borrador (reemplaza al anterior). Devuelve las imágenes de la orden. */
export async function uploadStudyOrderImage(orderId: string, side: StudyOrderImageSide, file: File): Promise<StudyOrderImage[]> {
    const form = new FormData();
    form.append('order_id', orderId);
    form.append('side', side);
    form.append('file', file, file.name);
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.IMAGE_UPLOAD, form, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.longRunning });
    return unwrap<{ images: StudyOrderImage[] }>(raw).data.images ?? [];
}

/** Quita el frente o el dorso de un borrador. Devuelve las imágenes que quedan. */
export async function deleteStudyOrderImage(orderId: string, side: StudyOrderImageSide): Promise<StudyOrderImage[]> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.IMAGE_DELETE, { order_id: orderId, side }, undefined, undefined, { timeoutMs: REQUEST_TIMEOUT_MS.longRunning });
    return unwrap<{ images: StudyOrderImage[] }>(raw).data.images ?? [];
}

const studyOrderImageKey = (orderId: string, fileId: string) => `study-order-image:${orderId}:${fileId}`;

/** Cargador de las imágenes de una orden (con caché: reemplazar una imagen le cambia el id). */
export function studyOrderImageLoader(orderId: string) {
    return Object.assign(
        (fileId: string, signal: AbortSignal) => cachedBlob(
            studyOrderImageKey(orderId, fileId),
            (fetchSignal) => api.getBlob(API_ROUTES.STUDY_ORDERS.IMAGE_FILE, { order_id: orderId, id: fileId }, undefined, { signal: fetchSignal }),
            signal,
        ),
        { peekUrl: (fileId: string) => peekBlobUrl(studyOrderImageKey(orderId, fileId)) },
    );
}

/**
 * Carga asistida (las fotos de "Nueva orden"): lee el frente (y el dorso, si lo hay) de una orden en papel y
 * devuelve los datos para el formulario con una marca por cada dato dudoso o ilegible. No guarda
 * nada; la lectura tarda lo que tarde el modelo (de 20 a 60 s), por eso el plazo largo. Los límites
 * de cada archivo son los del frente y el dorso (`STUDY_ORDER_IMAGE_LIMITS`).
 */
export async function readStudyOrderPhotos(
    files: { front: File; back?: File | null },
    signal?: AbortSignal,
): Promise<StudyOrderRead> {
    const form = new FormData();
    form.append('front', files.front, files.front.name);
    if (files.back) form.append('back', files.back, files.back.name);
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.EXTRACT, form, undefined, undefined, {
        signal, timeoutMs: REQUEST_TIMEOUT_MS.longRunning,
    });
    return unwrap<StudyOrderRead>(raw).data;
}

/** Original (foto o PDF) de una orden de WhatsApp, como blob. El navegador nunca habla con Drive. */
export async function getWhatsappIntakeFile(intakeId: string, fileId: string, signal?: AbortSignal): Promise<Blob> {
    // Los originales no cambian: una vez bajados se sirven de la caché.
    return cachedBlob(
        whatsappIntakeFileKey(intakeId, fileId),
        (fetchSignal) => api.getBlob(API_ROUTES.STUDY_ORDERS.WHATSAPP_INTAKE_FILE, { intake_id: intakeId, id: fileId }, undefined, { signal: fetchSignal }),
        signal,
    );
}

const whatsappIntakeFileKey = (intakeId: string, fileId: string) => `whatsapp-intake:${intakeId}:${fileId}`;

/**
 * Cargador de los originales de una derivación para la galería o el panel de originales: baja
 * cada archivo una sola vez y deja ver al instante los que ya se bajaron (`peekUrl`).
 */
export function whatsappIntakeFileLoader(intakeId: string) {
    return Object.assign(
        (fileId: string, signal: AbortSignal) => getWhatsappIntakeFile(intakeId, fileId, signal),
        { peekUrl: (fileId: string) => peekBlobUrl(whatsappIntakeFileKey(intakeId, fileId)) },
    );
}

/**
 * Marca uno o varios puntos a revisar de la orden con el mismo estado (y la misma nota), en una sola
 * operación. Solo cambian los que siguen en el estado de partida (pendientes al resolver, resueltos
 * al reabrir): `item_ids` trae los que efectivamente cambiaron. Devuelve cuántos bloqueantes quedan
 * pendientes: con 0, el borrador de una derivación ya se puede enviar.
 */
export async function updateStudyOrderReviewItems(params: {
    orderId: string;
    itemIds: string[];
    status: StudyOrderReviewStatus;
    note?: string;
}): Promise<StudyOrderReviewUpdateResult> {
    const raw = await api.post(
        API_ROUTES.STUDY_ORDERS.REVIEW_ITEM_UPDATE,
        { order_id: params.orderId, item_ids: params.itemIds, status: params.status, note: params.note?.trim() || undefined },
        undefined,
        undefined,
        { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
    );
    const { data } = unwrap<{
        order_id: string;
        status: StudyOrderReviewStatus;
        item_ids: string[] | null;
        updated: number | string;
        pending_blocking: number | string;
    }>(raw);
    return {
        ...data,
        item_ids: data.item_ids ?? [],
        updated: Number(data.updated ?? 0),
        pending_blocking: Number(data.pending_blocking ?? 0),
    };
}

/** Sólo borradores. */
export async function deleteStudyOrder(id: string): Promise<void> {
    const raw = await api.delete(API_ROUTES.STUDY_ORDERS.DELETE, { id });
    unwrap<unknown>(raw);
}

export async function linkStudyOrderPatient(id: string, patientId: string): Promise<StudyOrder> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.LINK_PATIENT, { id, patient_id: patientId });
    return unwrap<StudyOrder>(raw).data;
}

/**
 * Qué le pasó a la orden, cuando el recálculo por sí solo no puede deducirlo.
 *
 * `session_saved` es log-only: queda en el historial pero no dispara aviso al
 * derivador — de las sesiones intermedias de una orden de varios estudios no
 * tiene nada que enterarse. Se entera cuando la última la cierra, y eso lo
 * detecta el recálculo por su cuenta.
 *
 * `appointment_cancelled` avisa al derivador aunque el estado no cambie (queda otra cita en pie).
 */
export type StudyOrderChangeHint = 'appointment_cancelled' | 'session_saved';

/**
 * Recalcula el estado de la orden contra sus citas y, si ya está todo atendido,
 * la cierra y avisa al derivador. Es idempotente: se puede llamar de más.
 *
 * Se invoca al guardar una sesión clínica y al cancelar una cita. Como esas
 * cosas pasan desde varios lugares, un cron de reconciliación hace de red de
 * seguridad por si algún camino no llama acá.
 *
 * Sin `change`, sólo notifica si el recálculo produjo una transición real
 * (cerró la orden, o la reabrió). Es lo que evita que guardar una sesión de una
 * orden con varios estudios pendientes le mande un aviso al doctor cada vez.
 */
export async function recomputeStudyOrder(
    id: string,
    change?: StudyOrderChangeHint,
    /** Sobre qué cita, para que la bitácora pueda decir cuál se cayó. */
    appointmentId?: string,
): Promise<void> {
    try {
        const raw = await api.post(API_ROUTES.STUDY_ORDERS.RECOMPUTE, {
            id,
            ...(change ? { change } : {}),
            ...(appointmentId ? { appointment_id: appointmentId } : {}),
        });
        unwrap<unknown>(raw);
    } catch (error) {
        // Fire-and-forget, igual que billing-links: el cron lo va a corregir.
        console.warn('Failed to recompute study order status:', error);
    }
}

/**
 * Se editó una cita: si pertenece a una orden, queda anotado en su historial.
 *
 * Pregunta primero a qué orden pertenece porque ese dato no viaja con la cita, y
 * porque la enorme mayoría de las citas no vienen de una orden: la respuesta es
 * `null` y esto termina en nada. Reusa /link-appointment, que es idempotente —
 * el vínculo no cambia, lo único que cambia es el renglón de la bitácora y el
 * aviso al derivador, que es justamente lo que se busca.
 */
export async function logStudyOrderAppointmentUpdated(appointmentId: string): Promise<void> {
    try {
        const order = await getStudyOrderByAppointment(appointmentId);
        if (!order) return;
        await linkAppointmentToStudyOrder(order.id, appointmentId, 'appointment_updated');
    } catch (error) {
        console.warn('[study-orders] No se pudo registrar la edición de la cita', { appointmentId, error });
    }
}

/**
 * Se guardó la sesión clínica de una cita: si venía de una orden, se recalcula.
 *
 * Sin hint a propósito. Una orden de cinco estudios se atiende en varias
 * sesiones, y de las cuatro primeras el derivador no tiene nada que saber. El
 * recálculo sólo notifica cuando la última cierra la orden — ahí sí, con
 * `change='completed'`, que es el "sus estudios están listos".
 *
 * Va después de que la cita quede en 'completed': es ese estado el que la vista
 * mira para contar la línea como atendida.
 */
export async function recomputeStudyOrderForAppointment(appointmentId: string): Promise<void> {
    try {
        const order = await getStudyOrderByAppointment(appointmentId);
        if (!order) return;
        await recomputeStudyOrder(order.id, 'session_saved', appointmentId);
    } catch (error) {
        console.warn('[study-orders] No se pudo recalcular la orden de la cita atendida', { appointmentId, error });
    }
}

/**
 * Una cita dejó de estar vigente (cancelada, borrada o no-show): si venía de una
 * orden, se recalcula la orden y se le avisa al derivador.
 *
 * Los tres estados van juntos porque son exactamente los que
 * `v_study_orders_board` descuenta al calcular si una línea está agendada: para
 * la orden, un no-show y una cancelación son lo mismo — el estudio no se hizo y
 * hay que volver a agendarlo.
 *
 * Empieza por preguntar a qué orden pertenece la cita porque ese dato no viaja
 * con los datos de la cita. La inmensa mayoría no viene de una orden y la
 * respuesta es `null`, así que esto termina en nada casi siempre.
 *
 * Fire-and-forget: cancelar una cita no puede fallar porque el aviso a la orden
 * falle.
 */
export async function notifyStudyOrderAppointmentDropped(appointmentId: string): Promise<void> {
    try {
        const order = await getStudyOrderByAppointment(appointmentId);
        if (!order) return;
        await recomputeStudyOrder(order.id, 'appointment_cancelled', appointmentId);
    } catch (error) {
        console.warn('[study-orders] No se pudo avisar a la orden de la cita cancelada', { appointmentId, error });
    }
}

/**
 * Las órdenes del paciente logueado, para "Mis órdenes" del portal.
 *
 * No recibe el id del paciente a propósito: el workflow lo saca del token, así
 * que no hay forma de pedir las de otro. A diferencia de los listados del staff
 * acá sí se propaga el error: el tab distingue "no tenés órdenes" de "no se
 * pudieron cargar".
 */
export async function getPatientStudyOrders(): Promise<PatientStudyOrder[]> {
    const raw = await api.get(API_ROUTES.STUDY_ORDERS.PATIENT);
    const { data } = unwrap<PatientStudyOrder[]>(raw);
    return Array.isArray(data) ? data : [];
}

/** Lo mínimo para mostrar la orden de una cita ya existente. */
export interface StudyOrderRef {
    id: string;
    order_number: string;
    patient_id?: string | null;
    patient_name: string;
    doctor_id?: string | null;
    doctor_name?: string | null;
    board_status: string;
}

/**
 * A qué orden pertenece una cita.
 *
 * Se consulta aparte porque `study_order_id` no viaja con los datos de la cita:
 * `Get_Appointments` es parte del monolito de la agenda y no se toca para esto.
 * Devuelve `null` cuando la cita no nació de una orden, que es lo habitual.
 */
export async function getStudyOrderByAppointment(appointmentId: string): Promise<StudyOrderRef | null> {
    try {
        const raw = await api.get(API_ROUTES.STUDY_ORDERS.BY_APPOINTMENT, { appointment_id: appointmentId });
        return unwrap<StudyOrderRef | null>(raw).data ?? null;
    } catch (error) {
        console.warn('[study-orders] No se pudo resolver la orden de la cita', { appointmentId, error });
        return null;
    }
}

/**
 * Ata una cita recién creada a su orden.
 *
 * Va DESPUÉS de `/appointments/upsert` y no adentro: ese endpoint es un monolito
 * compartido por todo el módulo de citas, con sync a Google Calendar y
 * notificaciones, y agregarle una columna para esto arriesgaría la agenda
 * entera. Es el mismo patrón que `linkInvoiceToAppointment` en billing-links.
 *
 * Fire-and-forget: si falla, la cita queda creada igual y se puede atar después
 * desde la orden. Nunca debe romper el guardado de una cita.
 */
export async function linkAppointmentToStudyOrder(
    orderId: string,
    appointmentId: string,
    /**
     * Qué contar en la bitácora. `scheduled` cuando la cita nace atada a la
     * orden; `appointment_updated` cuando se editó una que ya lo estaba. El
     * endpoint es idempotente, así que la segunda llamada no cambia el vínculo:
     * lo único que cambia es el renglón del historial y a quién se le avisa.
     */
    eventType: 'scheduled' | 'appointment_updated' = 'scheduled',
): Promise<boolean> {
    try {
        const raw = await api.post(API_ROUTES.STUDY_ORDERS.LINK_APPOINTMENT, {
            order_id: orderId,
            appointment_id: appointmentId,
            event_type: eventType,
        });
        unwrap<unknown>(raw);
        return true;
    } catch (error) {
        console.warn('[study-orders] No se pudo atar la cita a la orden', { orderId, appointmentId, error });
        return false;
    }
}

/**
 * Mueve una cita de la orden: cambia sólo fecha y hora, sobre la misma fila.
 *
 * No pasa por `/appointments/reschedule` a propósito: ese flujo crea una cita
 * nueva y cancela la vieja sin copiar `study_order_id`, con lo cual la orden
 * quedaría sin cita. Ojo: este camino tampoco empuja el cambio a Google Calendar.
 */
export async function rescheduleStudyOrderAppointment(params: {
    orderId: string;
    appointmentId: string;
    start: string;
    end: string;
}): Promise<void> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.RESCHEDULE, {
        order_id: params.orderId,
        appointment_id: params.appointmentId,
        start: params.start,
        end: params.end,
    });
    unwrap<unknown>(raw);
}

/** Genera el link del paciente. El token en claro sólo se ve en esta respuesta. */
export async function createStudyOrderBookingLink(
    id: string,
    options: { expiresInDays?: number; maxUses?: number } = {},
): Promise<StudyOrderBookingLink> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.BOOKING_TOKEN, {
        order_id: id,
        days_valid: options.expiresInDays,
        max_uses: options.maxUses,
    });
    return unwrap<StudyOrderBookingLink>(raw).data;
}

/**
 * Lo que ve el paciente al abrir el link, sin tener cuenta.
 *
 * El backend devuelve deliberadamente poco: primer nombre, número de orden,
 * estudios pendientes y sede sugerida. Cualquiera con el link ve esto, así que
 * no viajan documento, teléfono, mail ni las notas clínicas del derivador.
 *
 * Un link vencido, revocado, agotado o inventado devuelve `null` — el backend
 * no distingue entre esos casos a propósito, para no confirmarle a un curioso
 * que el token existió.
 */
export async function getPublicStudyOrder(token: string): Promise<PublicStudyOrder | null> {
    try {
        const raw = await api.get(API_ROUTES.STUDY_ORDERS.PUBLIC_DETAIL, { token });
        return unwrap<PublicStudyOrder>(raw).data ?? null;
    } catch {
        return null;
    }
}

/** El paciente confirma el horario. Devuelve el id de la cita creada. */
export async function bookPublicStudyOrder(params: {
    token: string;
    calendarSourceId: string;
    start: string;
    end: string;
    summary?: string;
}): Promise<{ appointment_id: string; order_number: string }> {
    const raw = await api.post(API_ROUTES.STUDY_ORDERS.PUBLIC_BOOK, {
        token: params.token,
        calendar_source_id: params.calendarSourceId,
        start: params.start,
        end: params.end,
        summary: params.summary,
    });
    return unwrap<{ appointment_id: string; order_number: string }>(raw).data;
}
