import { API_ROUTES } from '@/constants/routes';
import type { WhatsAppConversationMessage } from '@/lib/types';
import { localizeApiError } from '@/lib/api-error-translation';
import { api } from './api';

export interface GetWhatsAppMessagesParams {
    /** Historial del paciente (requiere PATIENTS_VIEW_DETAIL_MESSAGES). */
    patientId?: string;
    /** Historial de una orden de estudio (requiere STUDY_ORDERS_VIEW_ALL). */
    studyOrderId?: string;
    signal?: AbortSignal;
}

interface Envelope<T> {
    code?: number;
    message?: string;
    error?: unknown;
    data?: T;
}

/**
 * Historial de mensajes de WhatsApp con su estado de entrega, del más viejo al más nuevo.
 * Lanza el error si la carga falla: la vista debe mostrar error + reintentar y no una lista vacía.
 */
export async function fetchWhatsAppMessages(params: GetWhatsAppMessagesParams): Promise<WhatsAppConversationMessage[]> {
    const query: Record<string, string> = {};
    if (params.patientId) query.patient_id = params.patientId;
    if (params.studyOrderId) query.study_order_id = params.studyOrderId;

    const raw = await api.get(
        API_ROUTES.PATIENTS_WHATSAPP_MESSAGES,
        query,
        undefined,
        params.signal ? { signal: params.signal } : undefined,
    );
    const body = (Array.isArray(raw) ? raw[0] : raw) as Envelope<WhatsAppConversationMessage[]> | null;

    if (!body) throw new Error('El servidor no devolvió respuesta');
    if (body.error || (typeof body.code === 'number' && body.code >= 400)) {
        throw new Error(localizeApiError(body, body.message || 'No se pudieron cargar los mensajes de WhatsApp'));
    }
    return Array.isArray(body.data) ? body.data : [];
}
