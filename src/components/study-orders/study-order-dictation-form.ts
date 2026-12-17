import { mergeRead, pick, type ReadableFormValues } from './study-order-form-values';

import type { DictationEdit } from '@/lib/voice/study-order-dictation';
import type { StudyOrderChannel, StudyOrderFormOptions } from '@/lib/types';

/** Cómo pasan los cambios dictados al formulario de la orden, y cómo se deshacen. Sin React. */

/** Todo lo que el dictado puede cambiar, como está en el formulario. */
export interface DictationFormState {
    values: ReadableFormValues;
    sedeId: string;
    channel: StudyOrderChannel | '';
    clinicalNotes: string;
    /** Datos de contacto que puso la ficha del paciente y no una persona: se reemplazan al elegir otro. */
    autoContact: Record<'document' | 'phone' | 'email', boolean>;
}

export interface DictationChange {
    edit: DictationEdit;
    /** `same`: ya estaba así. `absent`: se pidió quitar algo que no estaba. */
    outcome: 'added' | 'removed' | 'set' | 'same' | 'absent';
}

function toggled(list: string[] | undefined, code: string, on: boolean): { list: string[]; outcome: DictationChange['outcome'] } {
    const current = list ?? [];
    if (current.includes(code) === on) return { list: current, outcome: on ? 'same' : 'absent' };
    return { list: on ? [...current, code] : current.filter((c) => c !== code), outcome: on ? 'added' : 'removed' };
}

export function applyDictation(state: DictationFormState, edits: DictationEdit[], options: StudyOrderFormOptions): { next: DictationFormState; changes: DictationChange[] } {
    const changes: DictationChange[] = [];
    let { sedeId, channel, clinicalNotes, autoContact } = state;
    let { patient, doctor, deliveryMethods, texts, selection } = state.values;

    for (const edit of edits) {
        let outcome: DictationChange['outcome'] = 'set';
        switch (edit.kind) {
            case 'service': {
                const isChosen = selection.services.has(edit.serviceId);
                if (isChosen === edit.on) { outcome = edit.on ? 'same' : 'absent'; break; }
                const services = new Map(selection.services);
                if (edit.on) {
                    const service = options.sections.flatMap((s) => s.services).find((s) => String(s.id) === edit.serviceId);
                    if (!service) continue;
                    services.set(service.id, service);
                    selection = { ...selection, services };
                    outcome = 'added';
                    break;
                }
                services.delete(edit.serviceId);
                const { [edit.serviceId]: _options, ...itemModifiers } = selection.itemModifiers;
                const { [edit.serviceId]: _note, ...itemNotes } = selection.itemNotes;
                selection = { ...selection, services, itemModifiers, itemNotes };
                outcome = 'removed';
                break;
            }
            case 'option': {
                // Las opciones cuelgan de su estudio: sin él no se ven.
                if (!selection.services.has(edit.serviceId)) { outcome = 'absent'; break; }
                const groups = selection.itemModifiers[edit.serviceId] ?? {};
                const result = toggled(groups[edit.group], edit.code, edit.on);
                selection = { ...selection, itemModifiers: { ...selection.itemModifiers, [edit.serviceId]: { ...groups, [edit.group]: result.list } } };
                outcome = result.outcome;
                break;
            }
            case 'sectionOption': {
                const groups = selection.sectionModifiers[edit.section] ?? {};
                const result = toggled(groups[edit.group], edit.code, edit.on);
                selection = { ...selection, sectionModifiers: { ...selection.sectionModifiers, [edit.section]: { ...groups, [edit.group]: result.list } } };
                outcome = result.outcome;
                break;
            }
            case 'teeth': {
                const before = selection.teeth[edit.section] ?? [];
                const after = edit.mode === 'set' ? edit.teeth
                    : edit.mode === 'add' ? [...new Set([...before, ...edit.teeth])]
                        : before.filter((tooth) => !edit.teeth.includes(tooth));
                const sorted = [...after].sort();
                if (sorted.join() === [...before].sort().join()) { outcome = edit.mode === 'remove' ? 'absent' : 'same'; break; }
                selection = { ...selection, teeth: { ...selection.teeth, [edit.section]: sorted } };
                outcome = edit.mode === 'remove' ? 'removed' : edit.mode === 'set' ? 'set' : 'added';
                break;
            }
            case 'text':
                if ((texts[edit.code] ?? '') === edit.value) outcome = 'same';
                texts = { ...texts, [edit.code]: edit.value };
                break;
            case 'notes':
                // La aclaración se va sumando: dictarla en dos frases no borra la primera.
                clinicalNotes = [clinicalNotes.trim(), edit.value].filter(Boolean).join('\n');
                outcome = 'added';
                break;
            case 'delivery': {
                const result = toggled(deliveryMethods, edit.code, edit.on);
                deliveryMethods = result.list;
                outcome = result.outcome;
                break;
            }
            case 'channel':
                if (channel === edit.channel) outcome = 'same';
                channel = edit.channel;
                break;
            case 'sede':
                if (sedeId === edit.sedeId) outcome = 'same';
                sedeId = edit.sedeId;
                break;
            case 'patient': {
                if (!edit.patient && !patient.id && !patient.name) { outcome = 'absent'; break; }
                if (edit.patient && edit.patient.id === patient.id) { outcome = 'same'; break; }
                const record = edit.patient ?? { id: '', name: '', document: '', phone: '', email: '' };
                // Como al elegirlo a mano: lo que puso el paciente anterior se reemplaza, lo escrito se respeta.
                const keeps = (field: keyof typeof autoContact) => !autoContact[field] && !!patient[field].trim();
                const contact = (field: keyof typeof autoContact) => (keeps(field) ? patient[field] : record[field]);
                const auto = (field: keyof typeof autoContact) => !keeps(field) && !!record[field];
                // Antes de cambiar al paciente: `keeps` mira los datos del actual.
                const nextAuto = { document: auto('document'), phone: auto('phone'), email: auto('email') };
                patient = { id: record.id, name: record.name, document: contact('document'), phone: contact('phone'), email: contact('email') };
                autoContact = nextAuto;
                outcome = edit.patient ? 'set' : 'removed';
                break;
            }
            case 'doctor':
                if (!edit.doctor && !doctor.id && !doctor.name) { outcome = 'absent'; break; }
                if (edit.doctor && edit.doctor.id === doctor.id) { outcome = 'same'; break; }
                doctor = { ...doctor, id: edit.doctor?.id ?? '', name: edit.doctor?.name ?? '', without: false };
                outcome = edit.doctor ? 'set' : 'removed';
                break;
            case 'withoutDoctor':
                if (doctor.without) { outcome = 'same'; break; }
                doctor = { ...doctor, id: '', name: '', without: true };
                break;
            case 'register':
                // No cambia la orden: abre el alta.
                continue;
        }
        changes.push({ edit, outcome });
    }
    return { next: { values: { patient, doctor, deliveryMethods, texts, selection }, sedeId, channel, clinicalNotes, autoContact }, changes };
}

/** Vuelve a como estaba antes de una frase (`before`), sin tocar lo que se cambió a mano después (`after`). */
export function revertDictation(current: DictationFormState, after: DictationFormState, before: DictationFormState): DictationFormState {
    return {
        autoContact: current.values.patient.id === after.values.patient.id ? before.autoContact : current.autoContact,
        values: mergeRead(current.values, after.values, before.values),
        sedeId: pick(current.sedeId, after.sedeId, before.sedeId),
        channel: pick(current.channel, after.channel, before.channel),
        clinicalNotes: pick(current.clinicalNotes, after.clinicalNotes, before.clinicalNotes),
    };
}

/** Id en la pantalla del campo que cambió, para llevar la vista hasta él. */
export function dictationTargetId(edit: DictationEdit): string {
    switch (edit.kind) {
        case 'service': return `svc-${edit.serviceId}`;
        case 'option': return `mod-${edit.serviceId}-${edit.code}`;
        case 'sectionOption': return `secmod-${edit.section}-${edit.code}`;
        case 'teeth': return `teeth-${edit.section}`;
        case 'text': return `text-${edit.code}`;
        case 'notes': return 'so-notes';
        case 'delivery': return `delivery-${edit.code}`;
        case 'channel': return 'so-channel';
        case 'sede': return 'so-sede';
        case 'patient': return 'so-patient';
        case 'doctor': case 'withoutDoctor': return 'so-doctor';
        case 'register': return edit.role === 'patient' ? 'so-patient' : 'so-doctor';
    }
}
