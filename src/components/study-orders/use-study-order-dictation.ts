'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';

import {
    applyDictation, dictationTargetId, revertDictation,
    type DictationChange, type DictationFormState,
} from './study-order-dictation-form';

import { useLiveDictation } from '@/hooks/use-live-dictation';
import { isAbortError } from '@/services/api';
import { findSpokenDoctor, findSpokenPatient } from '@/services/voice-people-search';
import { normalizeSpeech, parseChoice, parseYesNo } from '@/lib/voice/parse';
import { pickByName } from '@/lib/voice/person-name-match';
import {
    buildDictationIndex, EMPTY_DICTATION_CONTEXT, interpretStudyOrderPhrase, isPersonField, NOTES_FIELD,
    type DictationCatalog, type DictationChoice, type DictationContext, type DictationEdit, type DictationQuestion, type DictationResult,
    type PersonRole, type SpokenPerson,
} from '@/lib/voice/study-order-dictation';

/** Versiones de cada frase que se le piden al navegador: los nombres raros suelen venir en la 3.ª o 4.ª. */
const ALTERNATIVES = 8;
/** Deshacer alcanza para una orden entera, sin guardar todo lo dictado. */
const MAX_UNDO = 50;
/** Parecidos que se muestran: con más, se pide la cédula o el nombre completo. */
const MAX_PEOPLE = 5;

/** Qué pasó con la última frase, para mostrarlo en la barra. */
export interface DictationFeedback {
    heard: string;
    changes: DictationChange[];
    leftover: string;
    note: 'searchFailed' | 'noDoctorField' | 'save' | 'undone' | 'nothingToUndo' | 'awaitingText' | 'bareSection' | null;
    /** El campo que se espera o la sección que se nombró. */
    subject: string;
}

const isPersonQuestion = ({ kind }: DictationQuestion) => kind === 'patient' || kind === 'doctor' || kind === 'patientMissing' || kind === 'doctorMissing';
const roleOf = ({ kind }: DictationQuestion): PersonRole => (kind === 'doctor' || kind === 'doctorMissing' ? 'doctor' : 'patient');

const isNone = (normalized: string) => /^(no|ninguno|ninguna|nada|cancelar|cancela)( gracias)?$/.test(normalized);
const isAll = (normalized: string, count: number) => /^(todos|todas|ambos|ambas)$/.test(normalized) || (count === 2 && /^l[ao]s 2$/.test(normalized));

/** En qué sección quedan unos cambios, para la frase siguiente. */
function contextOf(edits: DictationEdit[], sectionOf: (serviceId: string) => string | undefined, previous: DictationContext): DictationContext {
    for (const edit of [...edits].reverse()) {
        if (edit.kind === 'service' || edit.kind === 'option') {
            const section = sectionOf(edit.serviceId) ?? null;
            return { section, explicit: previous.explicit && previous.section === section, serviceId: edit.serviceId, awaitingText: null };
        }
        if (edit.kind === 'teeth' || edit.kind === 'sectionOption') return { ...previous, section: edit.section, awaitingText: null };
    }
    return previous;
}

export interface UseStudyOrderDictationOptions {
    /** Con el formulario a la vista y sin guardar. Al pasar a false se apaga el micrófono. */
    enabled: boolean;
    /** null hasta tener el catálogo. */
    catalog: DictationCatalog | null;
    /** El formulario como está ahora. */
    state: DictationFormState;
    onChange: (next: DictationFormState) => void;
    /** Lleva la vista hasta un campo, por su id en la pantalla. */
    onReveal: (targetId: string) => void;
    /** El doctor de la orden se elige en el formulario (las órdenes cargadas por la clínica). */
    canPickDoctor: boolean;
    /** Puede dar de alta a quien no se encontró. */
    canRegister: Record<PersonRole, boolean>;
    onRegister: (role: PersonRole, data: { name: string; document: string; phone: string }) => void;
}

/**
 * Dictado de la orden: un clic enciende el micrófono y otro lo apaga. Cada frase cambia el formulario
 * al terminar de decirse y se puede deshacer. Lo dudoso queda como pregunta, que se contesta hablando
 * o con un botón; si se sigue con otra cosa, la pregunta se descarta sin cambiar nada. Nunca guarda.
 */
export function useStudyOrderDictation({ enabled, catalog, state, onChange, onReveal, canPickDoctor, canRegister, onRegister }: UseStudyOrderDictationOptions) {
    const t = useTranslations('StudyOrdersPage.dictation');
    const tChannel = useTranslations('StudyOrdersPage.channel');
    const locale = useLocale();
    const index = React.useMemo(() => (catalog ? buildDictationIndex(catalog) : null), [catalog]);

    const [isOpen, setIsOpen] = React.useState(false);
    const [feedback, setFeedback] = React.useState<DictationFeedback | null>(null);
    const [questions, setQuestionsState] = React.useState<DictationQuestion[]>([]);
    const [undoCount, setUndoCount] = React.useState(0);

    // Pueden llegar varias frases antes de que React vuelva a dibujar: lo último vive en refs.
    const latestRef = React.useRef({ enabled, state, onChange, onReveal, onRegister });
    React.useLayoutEffect(() => { latestRef.current = { enabled, state, onChange, onReveal, onRegister }; });
    const questionsRef = React.useRef<DictationQuestion[]>([]);
    const setQuestions = (next: DictationQuestion[]) => { questionsRef.current = next; setQuestionsState(next); };
    const undoRef = React.useRef<{ before: DictationFormState; after: DictationFormState }[]>([]);
    /** Las búsquedas en curso: una nueva del mismo rol reemplaza a la anterior. */
    const searchesRef = React.useRef<Partial<Record<PersonRole, AbortController>>>({});
    const [searching, setSearching] = React.useState<Partial<Record<PersonRole, string>>>({});
    const contextRef = React.useRef<DictationContext>(EMPTY_DICTATION_CONTEXT);

    const teethText = (teeth: string[]) => teeth.join(', ');
    /** Un cambio, en palabras: "Periapical", "Piezas 36, 37", "Sede: Carrasco". */
    const describeEdit = (edit: DictationEdit): string => {
        if (!index) return '';
        switch (edit.kind) {
            case 'service': return index.serviceNames.get(edit.serviceId) ?? '';
            case 'option': case 'sectionOption': return index.optionLabels.get(edit.code) ?? '';
            case 'teeth': return t('teeth', { count: edit.teeth.length, teeth: teethText(edit.teeth) });
            case 'text': return `${index.optionLabels.get(edit.code) ?? ''}: ${edit.value}`;
            case 'notes': return `${t('notes')}: ${edit.value}`;
            case 'delivery': return t('delivery', { name: index.optionLabels.get(edit.code) ?? '' });
            case 'channel': return t('channel', { name: tChannel(edit.channel) });
            case 'sede': return t('sede', { name: index.sedeNames.get(edit.sedeId) ?? '' });
            case 'patient': return t('patient', { name: edit.patient?.name ?? '—' });
            case 'doctor': return t('doctor', { name: edit.doctor?.name ?? '—' });
            case 'withoutDoctor': return t('withoutDoctor');
            case 'register': return t(`register.${edit.role}`);
        }
    };
    const describeChoice = (question: DictationQuestion, choice: DictationChoice): string => {
        const [edit] = choice.edits;
        if (question.kind === 'teethRange' && edit?.kind === 'teeth') {
            return edit.teeth.length > 2
                ? t('range', { from: question.heard.slice(0, 2), to: question.heard.slice(2, 4) })
                : t('onlyThese', { teeth: teethText(edit.teeth) });
        }
        return choice.label ?? choice.edits.map(describeEdit).join(', ');
    };

    const apply = (edits: DictationEdit[]): DictationChange[] => {
        const { state: before, onChange: change, onReveal: reveal } = latestRef.current;
        if (!catalog || edits.length === 0) return [];
        for (const edit of edits) if (edit.kind === 'register') latestRef.current.onRegister(edit.role, edit);
        const { next, changes } = applyDictation(before, edits, catalog.options);
        if (changes.some((c) => c.outcome !== 'same' && c.outcome !== 'absent')) {
            undoRef.current = [...undoRef.current, { before, after: next }].slice(-MAX_UNDO);
            setUndoCount(undoRef.current.length);
            latestRef.current = { ...latestRef.current, state: next };
            change(next);
        }
        const shown = [...changes].reverse().find((c) => c.outcome !== 'absent');
        if (shown) reveal(dictationTargetId(shown.edit));
        return changes;
    };

    const undo = () => {
        const step = undoRef.current[undoRef.current.length - 1];
        if (!step) { setFeedback({ heard: '', changes: [], leftover: '', note: 'nothingToUndo', subject: '' }); return; }
        undoRef.current = undoRef.current.slice(0, -1);
        setUndoCount(undoRef.current.length);
        const next = revertDictation(latestRef.current.state, step.after, step.before);
        latestRef.current = { ...latestRef.current, state: next };
        latestRef.current.onChange(next);
        setQuestions([]);
        setFeedback({ heard: '', changes: [], leftover: '', note: 'undone', subject: '' });
    };

    const sectionOf = (serviceId: string) => index?.serviceSection.get(serviceId);

    /** Contesta la pregunta abierta con esas opciones (ninguna = descartarla) y pasa a la siguiente. */
    const answer = (choices: DictationChoice[], heard = '', extra: DictationEdit[] = []) => {
        const edits = [...extra, ...choices.flatMap((choice) => choice.edits)];
        setQuestions(questionsRef.current.slice(1));
        contextRef.current = contextOf(edits, (id) => sectionOf(id), contextRef.current);
        setFeedback({ heard, changes: apply(edits), leftover: '', note: null, subject: '' });
    };

    /** Si la frase contesta la pregunta abierta, la aplica y devuelve true. */
    const tryAnswer = (text: string, normalized: string, result: DictationResult): boolean => {
        const question = questionsRef.current[0];
        if (!question) return false;
        const { choices } = question;
        // Nombrar a otro reemplaza la búsqueda.
        if (isPersonQuestion(question) && result.people.length > 0) return false;
        const isShort = normalized.split(' ').length <= 6;
        if (isNone(normalized)) { answer([], text); return true; }
        if (question.kind === 'confirm' || (isPersonQuestion(question) && choices.length === 1)) {
            if (normalized.split(' ').length <= 3 && parseYesNo(normalized) === 'yes') { answer(choices, text); return true; }
            return false;
        }
        if (question.kind === 'which' && isAll(normalized, choices.length)) { answer(choices, text); return true; }

        // "Del 14 al 17", "14 y 17": una de las dos lecturas, dicha entera.
        const said = [...result.edits, ...result.questions.flatMap((q) => q.choices[0]?.edits ?? [])].find((e) => e.kind === 'teeth');
        if (question.kind === 'teethRange' && said?.kind === 'teeth') {
            const key = [...said.teeth].sort().join();
            const match = choices.find((c) => c.edits.some((e) => e.kind === 'teeth' && [...e.teeth].sort().join() === key));
            if (match) { answer([match], text); return true; }
        }
        // "La ecografía": la opción de esa sección.
        const inSection = (section: string | null | undefined) => choices.filter((c) => c.edits.some((e) => (
            e.kind === 'service' ? sectionOf(e.serviceId) : e.kind === 'teeth' || e.kind === 'sectionOption' ? e.section : null) === section));
        if (result.bareSection && inSection(result.bareSection).length === 1) { answer(inSection(result.bareSection), text); return true; }
        // "¿En qué odontograma?" · "periapical": se agrega el estudio y van ahí.
        const named = result.edits.find((e) => e.kind === 'service' && e.on);
        if (question.kind === 'teethSection' && named?.kind === 'service' && inSection(sectionOf(named.serviceId)).length === 1) {
            answer(inSection(sectionOf(named.serviceId)), text, result.edits);
            return true;
        }
        if (result.edits.length > 0 || result.command || !isShort) return false;
        if (isPersonQuestion(question)) {
            // Con un nombre a medias no se elige a nadie: tiene que ser claramente uno.
            const person = parseChoice(normalized, choices.length) ?? pickByName(text, choices.map((c) => c.label ?? ''));
            if (person === null) return false;
            answer([choices[person]], text);
            return true;
        }
        const chosen = parseChoice(normalized, choices.length, choices.map((c) => `${describeChoice(question, c)} ${c.detail ?? ''}`));
        if (chosen === null) return false;
        answer([choices[chosen]], text);
        return true;
    };

    const search = async (person: SpokenPerson, isRetry = false) => {
        const { role } = person;
        const said = person.document || person.phone || person.names[0];
        searchesRef.current[role]?.abort();
        const controller = new AbortController();
        searchesRef.current[role] = controller;
        setSearching((prev) => ({ ...prev, [role]: said }));
        const choiceOf = (edit: DictationEdit, label: string, detail?: string): DictationChoice => ({ label, detail, edits: [edit] });
        try {
            let choices: DictationChoice[];
            let exact: DictationChoice[];
            if (role === 'patient') {
                const found = await findSpokenPatient(person, controller.signal);
                const toChoice = (patient: (typeof found.people)[number]) => choiceOf({ kind: 'patient', patient }, patient.name, patient.document || patient.phone);
                choices = found.people.map(toChoice);
                // Por nombre siempre se pregunta: hay muchos homónimos. La cédula es de uno solo.
                exact = person.document ? found.exact.map(toChoice) : [];
            } else {
                const found = await findSpokenDoctor(person, controller.signal);
                const toChoice = (doctor: (typeof found.people)[number]) => choiceOf({ kind: 'doctor', doctor: { id: doctor.id, name: doctor.name } }, doctor.name, doctor.detail);
                choices = found.people.map(toChoice);
                // Nombre y apellido que suenan igual y no hay otro así.
                exact = said.includes(' ') ? found.exact.map(toChoice) : [];
            }
            if (controller.signal.aborted) return;
            // Con cédula y nombre, si la cédula no está puede haberse oído mal: queda el nombre.
            if (choices.length === 0 && person.document && person.names.length > 0 && !isRetry) {
                await search({ ...person, document: '', phone: '' }, true);
                return;
            }
            if (exact.length === 1) {
                setFeedback({ heard: said, changes: apply(exact[0].edits), leftover: '', note: null, subject: '' });
                return;
            }
            const register = canRegister[role]
                ? [choiceOf({ kind: 'register', role, name: person.names[0] ?? '', document: person.document, phone: person.phone }, t(`register.${role}`))]
                : [];
            const question: DictationQuestion = choices.length > 0
                ? { kind: role, heard: said, choices: choices.slice(0, MAX_PEOPLE), hasMore: choices.length > MAX_PEOPLE }
                : { kind: role === 'patient' ? 'patientMissing' : 'doctorMissing', heard: said, choices: register };
            setQuestions([...questionsRef.current, question]);
        } catch (error) {
            if (controller.signal.aborted || isAbortError(error)) return;
            setFeedback({ heard: '', changes: [], leftover: '', note: 'searchFailed', subject: said });
        } finally {
            if (searchesRef.current[role] === controller) {
                delete searchesRef.current[role];
                setSearching(({ [role]: _done, ...rest }) => rest);
            }
        }
    };
    const abortSearches = React.useCallback(() => {
        Object.values(searchesRef.current).forEach((controller) => controller?.abort());
    }, []);

    const stopRef = React.useRef<() => void>(() => undefined);
    const handlePhrase = (text: string, alternatives: string[]) => {
        if (!latestRef.current.enabled || !index) return;
        const { selection } = latestRef.current.state.values;
        const result = interpretStudyOrderPhrase(text, alternatives, index, { serviceIds: selection.services, teeth: selection.teeth }, contextRef.current);
        if (tryAnswer(text, normalizeSpeech(text), result)) return;
        if (result.command === 'undo') { undo(); return; }
        if (result.command === 'stop') { stopRef.current(); return; }

        const { awaitingText } = result.context;
        contextRef.current = result.context;
        const people = result.people.filter(({ role }) => role === 'patient' || canPickDoctor);
        const isDoctorEdit = (edit: DictationEdit) => edit.kind === 'doctor' || edit.kind === 'withoutDoctor';
        const changes = apply(canPickDoctor ? result.edits : result.edits.filter((edit) => !isDoctorEdit(edit)));
        // Lo que no se entendió no descarta la pregunta: puede ser ruido. Las del paciente y el doctor
        // esperan aunque se siga con los estudios: la búsqueda tarda.
        if (result.questions.length > 0 || changes.length > 0 || people.length > 0) {
            setQuestions([
                ...result.questions,
                ...questionsRef.current.filter((q) => isPersonQuestion(q) && !people.some(({ role }) => role === roleOf(q))),
            ]);
        }
        people.forEach((person) => { void search(person); });
        const ignoredDoctor = !canPickDoctor && (people.length < result.people.length || result.edits.some(isDoctorEdit));
        setFeedback({
            heard: text,
            changes,
            leftover: result.leftover,
            note: result.command === 'save' ? 'save'
                : awaitingText ? 'awaitingText'
                    : ignoredDoctor ? 'noDoctorField'
                        : result.bareSection && result.questions.length === 0 ? 'bareSection' : null,
            subject: awaitingText
                ? (isPersonField(awaitingText) ? t(`awaiting.${awaitingText}`) : awaitingText === NOTES_FIELD ? t('notes') : index.optionLabels.get(awaitingText) ?? '')
                : result.bareSection ? index.sectionNames.get(result.bareSection) ?? '' : '',
        });
    };

    // El catálogo está en español aunque la pantalla esté en inglés.
    const dictation = useLiveDictation(locale === 'en' ? 'es' : locale, handlePhrase, { maxAlternatives: ALTERNATIVES });
    const { start, stop, isListening } = dictation;
    React.useEffect(() => { stopRef.current = stop; }, [stop]);

    // Al guardar o cerrar se apaga solo.
    React.useEffect(() => {
        if (enabled) return;
        stop();
        abortSearches();
    }, [enabled, stop, abortSearches]);
    React.useEffect(() => abortSearches, [abortSearches]);

    /** Para una orden nueva: sin barra, ni preguntas, ni nada que deshacer. */
    const reset = React.useCallback(() => {
        abortSearches();
        questionsRef.current = [];
        undoRef.current = [];
        contextRef.current = EMPTY_DICTATION_CONTEXT;
        setQuestionsState([]);
        setUndoCount(0);
        setFeedback(null);
        setIsOpen(false);
    }, [abortSearches]);

    const question = questions[0] ?? null;
    return {
        isSupported: dictation.isSupported,
        isListening,
        interim: dictation.interim,
        error: dictation.error,
        isOpen,
        feedback,
        question: question && {
            kind: question.kind,
            heard: question.heard,
            hasMore: question.hasMore === true,
            choices: question.choices.map((choice) => ({ label: describeChoice(question, choice), detail: choice.detail || undefined })),
        },
        /** Lo que se está buscando ahora, tal como se dijo. */
        searching: Object.values(searching).filter(Boolean),
        canUndo: undoCount > 0,
        describeEdit,
        toggle: () => {
            if (isListening) { stop(); return; }
            setIsOpen(true);
            setFeedback(null);
            start();
        },
        close: () => setIsOpen(false),
        undo,
        answer: (choice: number | null) => {
            const open = questionsRef.current[0];
            if (open) answer(choice === null ? [] : [open.choices[choice]]);
        },
        reset,
    };
}

export type StudyOrderDictation = ReturnType<typeof useStudyOrderDictation>;
