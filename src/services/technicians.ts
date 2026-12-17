import { API_ROUTES } from '@/constants/routes';
import { api } from './api';

interface Envelope<T> {
    code?: number;
    message?: string;
    error?: string | boolean;
    data?: T;
}

function unwrap<T>(raw: unknown): T {
    const body = (Array.isArray(raw) ? raw[0] : raw) as Envelope<T> | null | undefined;
    if (!body) throw new Error('El servidor no devolvió respuesta');
    if (body.error || (typeof body.code === 'number' && body.code >= 400)) {
        throw new Error(body.message || 'Error del servidor');
    }
    return (body.data !== undefined ? body.data : body) as T;
}

export interface TechnicianTask {
    appointment_id: string;
    patient_id?: string | null;
    patient_name?: string | null;
    patient_email?: string | null;
    patient_phone?: string | null;
    doctor_id?: string | null;
    doctor_name?: string | null;
    doctor_email?: string | null;
    technician_id?: string | null;
    technician_name?: string | null;
    summary?: string | null;
    description?: string | null;
    notes?: string | null;
    status?: string | null;
    start_time: string;
    end_time?: string | null;
    created_at?: string | null;
    google_event_id?: string | null;
    calendar_source_id?: string | null;
    calendar_name?: string | null;
    google_calendar_id?: string | null;
    color?: string | null;
    quote_id?: string | null;
    /** De qué orden de estudio nació la cita, si nació de una. */
    study_order_id?: string | null;
    study_order_number?: string | null;
    services?: Array<{ id: string; name: string; price?: number | null }>;
}

/**
 * Las citas de un calendario en un rango, para el panel de Tareas.
 *
 * El flujo también sabe devolver las citas asignadas a un técnico (sin `calendar_source_id`), pero
 * la app ya no asigna técnicos: `appointments.technician_id` y sus flujos siguen en el backend.
 *
 * Devuelve `[]` ante cualquier fallo: un panel vacío es mejor que una pantalla rota.
 */
export async function fetchTechnicianTasks(params: {
    from: string;
    to: string;
    calendarSourceId: string;
}): Promise<TechnicianTask[]> {
    try {
        const raw = await api.get(API_ROUTES.APPOINTMENTS_TECHNICIAN_TASKS, {
            from: params.from,
            to: params.to,
            calendar_source_id: params.calendarSourceId,
        });
        const data = unwrap<TechnicianTask[]>(raw);
        return Array.isArray(data) ? data : [];
    } catch (error) {
        console.error('Failed to fetch technician tasks:', error);
        return [];
    }
}
