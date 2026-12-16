import type { StudyOrder } from '@/lib/types';

/** Lo que puede faltarle a un borrador para confirmarse (claves de `submitDialog.missing.*`). */
export type StudyOrderMissing = 'patient' | 'sede' | 'channel' | 'front' | 'back' | 'items';

/**
 * Qué le falta a un borrador guardado para confirmarse. Espeja la regla de POST /study-orders/submit,
 * que la vuelve a validar: lo que cargó el propio odontólogo, y lo del agente o importado, solo
 * necesita estudios. El odontólogo no está acá: se puede confirmar sin él aceptándolo.
 */
export function studyOrderMissing(order: StudyOrder): StudyOrderMissing[] {
    const missing: StudyOrderMissing[] = [];
    const isClinicOrder = order.source !== 'whatsapp' && !order.source_intake_id && !order.created_by_doctor;
    if (isClinicOrder) {
        const hasImage = (side: 'front' | 'back') => (order.images ?? []).some((image) => image.side === side);
        if (!order.patient_id) missing.push('patient');
        if (!order.preferred_sede_id) missing.push('sede');
        if (!order.channel) missing.push('channel');
        if (!hasImage('front')) missing.push('front');
        if (!order.has_no_back && !hasImage('back')) missing.push('back');
    }
    if (!order.items.some((item) => !item.is_cancelled)) missing.push('items');
    return missing;
}
