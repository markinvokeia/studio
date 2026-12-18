import type { DictationCatalog, DictationEdit, SpokenPerson } from '@/lib/voice/study-order-dictation';

import type { StudyOrderChannel } from '@/lib/types';

/**
 * Lo que viaja al agente del dictado de órdenes y la validación de lo que vuelve (sin red: lo usa
 * `study-order-ai.ts` y se prueba solo).
 *
 * El agente del dictado de órdenes: lo que el intérprete local no entendió va a POST voice/interpret
 * (dominio `study_order`, OpenAI) con el catálogo del formulario, las preguntas sin contestar y los
 * problemas de la lectura. Nunca viajan datos del paciente: solo el catálogo, ids y rótulos.
 *
 * La respuesta se revalida acá contra el mismo catálogo; lo que no cierra se descarta. Los cambios
 * no se aplican solos: el dictado los propone como pregunta para confirmar.
 */

export const STUDY_ORDER_VOICE_DOMAIN = 'study_order';

export type StudyOrderReviewAction = 'next' | 'previous' | 'confirm' | 'discard' | 'locate' | 'summary';

export interface StudyOrderReviewCommand {
    action: StudyOrderReviewAction;
    /** El problema nombrado, o null: el que se está mirando. */
    issueId: string | null;
}

export interface StudyOrderAiResult {
    edits: DictationEdit[];
    people: SpokenPerson[];
    /** Respuestas a las preguntas pendientes (por posición); `choice` null = descartarla. */
    answers: { question: number; choice: number | null }[];
    review: StudyOrderReviewCommand[];
}

/** Lo que el agente necesita saber de la pantalla, además del catálogo. */
export interface StudyOrderAiState {
    selectedServiceIds: string[];
    currentSection: string | null;
    /** Preguntas sin contestar (sin las de personas), con el texto de cada opción. */
    questions: { heard: string; choices: string[] }[];
    /** Problemas a corregir: id y qué es (sin lo leído, que puede ser un dato del paciente). */
    issues: { id: string; label: string }[];
    focusedIssueId: string | null;
}

const REVIEW_ACTIONS: readonly StudyOrderReviewAction[] = ['next', 'previous', 'confirm', 'discard', 'locate', 'summary'];
const TOOTH = /^(1[1-8]|2[1-8]|3[1-8]|4[1-8]|5[1-5]|6[1-5]|7[1-5]|8[1-5])$/;

type Raw = Record<string, unknown>;
const asObject = (v: unknown): Raw => (v && typeof v === 'object' ? v as Raw : {});
const asList = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const str = (v: unknown, max: number) => (v === null || v === undefined ? '' : String(v)).trim().slice(0, max);

/** El contexto que viaja al agente (sin datos de pacientes). */
export function buildStudyOrderAiContext(catalog: DictationCatalog, state: StudyOrderAiState): Record<string, unknown> {
    const { options, sedes, channels } = catalog;
    const teethSections = new Set(options.region_groups.flatMap((g) => (g.section_code ? [g.section_code] : [])));
    return {
        sections: options.sections.map((s) => ({ code: s.code, name: s.name, teeth: teethSections.has(s.code) })),
        services: options.sections.flatMap((s) => s.services.map((service) => ({ id: String(service.id), name: service.name, section: s.code }))),
        options: options.modifiers.map((o) => ({ code: o.code, label: o.label, service_id: o.service_id ? String(o.service_id) : '', section: o.section_code ?? '' })),
        texts: options.texts.map((o) => ({ code: o.code, label: o.label })),
        delivery: options.delivery.map((o) => ({ code: o.code, label: o.label })),
        sedes: sedes.map((s) => ({ id: String(s.id), name: s.name })),
        channels,
        selected: state.selectedServiceIds,
        current_section: state.currentSection,
        questions: state.questions,
        issues: state.issues,
        focused_issue: state.focusedIssueId,
    };
}

/**
 * Revalida la respuesta contra el catálogo (el mismo que se mandó). Lo que no está en el catálogo,
 * fuera de rango o con una acción desconocida queda afuera.
 */
export function sanitizeStudyOrderAiResult(raw: unknown, catalog: DictationCatalog | null, state?: Pick<StudyOrderAiState, 'questions' | 'issues'>): StudyOrderAiResult {
    const r = asObject(raw);
    const empty: StudyOrderAiResult = { edits: [], people: [], answers: [], review: [] };
    if (!catalog) return empty;
    const { options, sedes, channels } = catalog;
    const serviceSection = new Map<string, string>();
    for (const section of options.sections) for (const service of section.services) serviceSection.set(String(service.id), section.code);
    const teethSections = new Set(options.region_groups.flatMap((g) => (g.section_code ? [g.section_code] : [])));

    const edit = (value: unknown): DictationEdit | null => {
        const e = asObject(value);
        const on = e.on !== false;
        switch (e.kind) {
            case 'service': {
                const serviceId = str(e.service_id, 40);
                return serviceSection.has(serviceId) ? { kind: 'service', serviceId, on } : null;
            }
            case 'option': {
                const serviceId = str(e.service_id, 40);
                const option = options.modifiers.find((o) => o.code === str(e.code, 60) && !!o.service_id && String(o.service_id) === serviceId);
                return option ? { kind: 'option', serviceId, group: option.group_code ?? '', code: option.code, on } : null;
            }
            case 'section_option': {
                const section = str(e.section, 40);
                const option = options.modifiers.find((o) => o.code === str(e.code, 60) && !o.service_id && o.section_code === section);
                return option ? { kind: 'sectionOption', section, group: option.group_code ?? '', code: option.code, on } : null;
            }
            case 'teeth': {
                const section = str(e.section, 40);
                if (!teethSections.has(section)) return null;
                const teeth = Array.from(new Set(asList(e.teeth, 52).map((t) => str(t, 4).replace(/\D/g, '')).filter((t) => TOOTH.test(t))));
                const mode = e.mode === 'remove' || e.mode === 'set' ? e.mode : 'add';
                return teeth.length > 0 ? { kind: 'teeth', section, teeth, mode } : null;
            }
            case 'text': {
                const code = str(e.code, 60);
                const text = str(e.value, 500);
                return text && options.texts.some((o) => o.code === code) ? { kind: 'text', code, value: text } : null;
            }
            case 'notes': {
                const text = str(e.value, 1000);
                return text ? { kind: 'notes', value: text } : null;
            }
            case 'delivery': {
                const code = str(e.code, 40);
                return options.delivery.some((o) => o.code === code) ? { kind: 'delivery', code, on } : null;
            }
            case 'channel': {
                const channel = str(e.channel, 30) as StudyOrderChannel;
                return channels.includes(channel) ? { kind: 'channel', channel } : null;
            }
            case 'sede': {
                const sedeId = str(e.sede_id, 40);
                return sedes.some((s) => String(s.id) === sedeId) ? { kind: 'sede', sedeId } : null;
            }
            default:
                return null;
        }
    };
    const person = (value: unknown): SpokenPerson | null => {
        const p = asObject(value);
        if (p.role !== 'patient' && p.role !== 'doctor') return null;
        const name = str(p.name, 120);
        const document = str(p.document, 20).replace(/[^0-9A-Za-z]/g, '');
        const phone = str(p.phone, 20).replace(/\D/g, '');
        return name || document || phone ? { role: p.role, names: name ? [name] : [], document, phone } : null;
    };
    const questionSizes = state?.questions.map((q) => q.choices.length) ?? [];
    const answer = (value: unknown): StudyOrderAiResult['answers'][number] | null => {
        const a = asObject(value);
        const question = Number(a.question);
        if (!Number.isInteger(question) || question < 0 || question >= questionSizes.length) return null;
        if (a.choice === null) return { question, choice: null };
        const choice = Number(a.choice);
        return Number.isInteger(choice) && choice >= 0 && choice < questionSizes[question] ? { question, choice } : null;
    };
    const issueIds = new Set(state?.issues.map((i) => i.id) ?? []);
    const review = (value: unknown): StudyOrderReviewCommand | null => {
        const c = asObject(value);
        const action = REVIEW_ACTIONS.find((a) => a === c.action);
        if (!action) return null;
        const issueId = str(c.issue_id, 60);
        return { action, issueId: issueId && issueIds.has(issueId) ? issueId : null };
    };
    const pick = <T>(list: unknown, max: number, fn: (v: unknown) => T | null) => asList(list, max).map(fn).filter((v): v is T => v !== null);
    return {
        edits: pick(r.edits, 30, edit),
        people: pick(r.people, 2, person),
        answers: pick(r.answers, 8, answer),
        review: pick(r.review, 3, review),
    };
}

