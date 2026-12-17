import { resolveReviewTarget } from './review-targets';

import type {
    StudyOrderCatalogService,
    StudyOrderFormOptions,
    StudyOrderRead,
    StudyOrderReviewItem,
} from '@/lib/types';

/**
 * Los datos del formulario que puede completar la lectura de las fotos, y cómo se combinan con lo
 * que la persona ya cargó: la lectura corre en segundo plano y nunca pisa lo escrito a mano.
 */

export interface SelectionState {
    services: Map<string, StudyOrderCatalogService>;
    itemModifiers: Record<string, Record<string, string[]>>;
    itemNotes: Record<string, string>;
    sectionModifiers: Record<string, Record<string, string[]>>;
    teeth: Record<string, string[]>;
}

export const EMPTY_SELECTION: SelectionState = {
    services: new Map(),
    itemModifiers: {},
    itemNotes: {},
    sectionModifiers: {},
    teeth: {},
};

export interface ReadableFormValues {
    patient: { id: string; name: string; document: string; phone: string; email: string };
    doctor: { id: string; name: string; without: boolean; referringName: string };
    deliveryMethods: string[];
    texts: Record<string, string>;
    selection: SelectionState;
}

export const EMPTY_FORM_VALUES: ReadableFormValues = {
    patient: { id: '', name: '', document: '', phone: '', email: '' },
    doctor: { id: '', name: '', without: false, referringName: '' },
    deliveryMethods: [],
    texts: {},
    selection: EMPTY_SELECTION,
};

/** Lo leído en la forma del formulario. Los estudios que no están en el catálogo se descartan. */
export function valuesFromRead({ prefill }: StudyOrderRead, options: StudyOrderFormOptions): ReadableFormValues {
    const catalog = new Map<string, StudyOrderCatalogService>();
    for (const section of options.sections) {
        for (const service of section.services) catalog.set(String(service.id), service);
    }
    const services = new Map<string, StudyOrderCatalogService>();
    const itemNotes: Record<string, string> = {};
    for (const item of prefill.items) {
        const service = catalog.get(String(item.service_id));
        if (!service) continue;
        services.set(service.id, service);
        if (item.notes) itemNotes[service.id] = item.notes;
    }
    const p = prefill.patient;
    return {
        patient: { id: p.id ?? '', name: p.name ?? '', document: p.document ?? '', phone: p.phone ?? '', email: p.email ?? '' },
        // El doctor se vincula si la lectura encontró uno solo; si no, queda sin elegir con su marca
        // (no se guarda como texto lo que dice el papel).
        doctor: { id: prefill.doctor?.id ?? '', name: prefill.doctor?.name ?? '', without: false, referringName: '' },
        deliveryMethods: prefill.delivery_methods ?? [],
        texts: prefill.texts ?? {},
        selection: {
            services,
            itemNotes,
            itemModifiers: prefill.item_modifiers ?? {},
            sectionModifiers: prefill.section_modifiers ?? {},
            teeth: prefill.regions ?? {},
        },
    };
}

/** Forma comparable de un valor: sin importar el orden de las listas, y con lo vacío igual a lo ausente. */
function canonical(value: unknown): string {
    if (value === undefined || value === null || value === false) return '';
    if (typeof value === 'string') return value.trim();
    if (Array.isArray(value)) return value.length > 0 ? JSON.stringify([...value].map(String).sort()) : '';
    if (typeof value === 'object') {
        const entries = Object.entries(value)
            .map(([key, inner]) => [key, canonical(inner)] as const)
            .filter(([, inner]) => inner !== '')
            .sort(([a], [b]) => a.localeCompare(b));
        return entries.length > 0 ? JSON.stringify(entries) : '';
    }
    return String(value);
}

/** `current` si alguien lo cambió desde `auto` (lo último que puso la lectura); si no, lo nuevo. */
export const pick = <T>(current: T, auto: T, incoming: T): T => (canonical(current) === canonical(auto) ? incoming : current);

function pickRecord<T>(current: Record<string, T>, auto: Record<string, T>, incoming: Record<string, T>): Record<string, T> {
    const merged: Record<string, T> = {};
    for (const key of new Set([...Object.keys(current), ...Object.keys(incoming)])) {
        const value = pick<T | undefined>(current[key], auto[key], incoming[key]);
        if (value !== undefined) merged[key] = value;
    }
    // Lo que se borró a mano no está en `current`, pero `pick` ya lo dejó vacío.
    return merged;
}

/**
 * Combina una lectura con el formulario. `auto` es lo que puso la lectura anterior (o el formulario
 * vacío): lo que sigue igual a eso no lo tocó nadie y se reemplaza; el resto se conserva.
 */
export function mergeRead(current: ReadableFormValues, auto: ReadableFormValues, incoming: ReadableFormValues): ReadableFormValues {
    let patient: ReadableFormValues['patient'];
    if (current.patient.id !== auto.patient.id) {
        // Alguien eligió (o registró) al paciente: sus datos de contacto son de esa persona.
        patient = current.patient;
    } else {
        const keepsName = canonical(current.patient.name) !== canonical(auto.patient.name);
        patient = {
            id: keepsName ? current.patient.id : incoming.patient.id,
            name: keepsName ? current.patient.name : incoming.patient.name,
            document: pick(current.patient.document, auto.patient.document, incoming.patient.document),
            phone: pick(current.patient.phone, auto.patient.phone, incoming.patient.phone),
            email: pick(current.patient.email, auto.patient.email, incoming.patient.email),
        };
    }

    const services = new Map<string, StudyOrderCatalogService>();
    for (const [id, service] of [...current.selection.services, ...incoming.selection.services]) {
        const isChosen = current.selection.services.has(id);
        const keeps = isChosen === auto.selection.services.has(id) ? incoming.selection.services.has(id) : isChosen;
        if (keeps) services.set(id, service);
    }
    const ofChosen = <T>(record: Record<string, T>) =>
        Object.fromEntries(Object.entries(record).filter(([id]) => services.has(id)));

    return {
        patient,
        doctor: pick(current.doctor, auto.doctor, incoming.doctor),
        deliveryMethods: pick(current.deliveryMethods, auto.deliveryMethods, incoming.deliveryMethods),
        texts: pickRecord(current.texts, auto.texts, incoming.texts),
        selection: {
            services,
            itemModifiers: ofChosen(pickRecord(current.selection.itemModifiers, auto.selection.itemModifiers, incoming.selection.itemModifiers)),
            itemNotes: ofChosen(pickRecord(current.selection.itemNotes, auto.selection.itemNotes, incoming.selection.itemNotes)),
            sectionModifiers: pickRecord(current.selection.sectionModifiers, auto.selection.sectionModifiers, incoming.selection.sectionModifiers),
            teeth: pickRecord(current.selection.teeth, auto.selection.teeth, incoming.selection.teeth),
        },
    };
}

/**
 * Valor del dato de una marca, para saber si se cambió respecto de lo leído. Null si la marca no
 * corresponde a un campo (fecha de la orden, falta el dorso...): esa se revisa a mano.
 */
export function markValueKey(
    item: StudyOrderReviewItem,
    options: StudyOrderFormOptions | null,
    { patient, doctor, deliveryMethods, texts, selection }: ReadableFormValues,
): string | null {
    const { target } = resolveReviewTarget(item, options);
    if (!target) return null;
    const sorted = (values: string[] | undefined) => [...(values ?? [])].sort().join(',');
    switch (target.kind) {
        case 'patient':
            switch (target.field) {
                case 'name': return `${patient.id}|${patient.name.trim()}`;
                case 'document': return patient.document.trim();
                case 'phone': return patient.phone.trim();
                case 'doctor': return `${doctor.id}|${doctor.without}|${doctor.referringName.trim()}`;
                case 'delivery': return sorted(deliveryMethods);
            }
            return null;
        case 'service':
            return `${selection.services.has(target.service.id)}|${selection.itemNotes[target.service.id] ?? ''}`;
        case 'option': {
            const option = target.option;
            if (!option) return null;
            const group = option.group_code ?? '';
            return sorted(option.service_id
                ? selection.itemModifiers[option.service_id]?.[group]
                : selection.sectionModifiers[target.section]?.[group]);
        }
        case 'teeth':
            return sorted(selection.teeth[target.section]);
        case 'text':
            return (texts[target.code] ?? '').trim();
    }
}
