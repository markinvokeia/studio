'use client';

import * as React from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { applyLabDictation, labDictationTarget, revertLabDictation, type LabDictationChange } from './lab-request-dictation-form';
import type { LabRequestFormValues } from './lab-request-schema';
import type { LabFormTarget } from './lab-request-wizard';

import { useLiveDictation } from '@/hooks/use-live-dictation';
import { isAbortError } from '@/services/api';
import { searchSpokenPerson } from '@/services/voice-people-search';
import { findLabProduct } from '@/lib/lab-requests';
import { isPersonField, type PersonRole, type SpokenPerson } from '@/lib/voice/dictation-core';
import {
  buildLabDictationIndex, EMPTY_LAB_DICTATION_CONTEXT, interpretLabRequestPhrase,
  type LabDictationCatalog, type LabDictationChoice, type LabDictationCommand, type LabDictationContext, type LabDictationEdit,
  type LabDictationQuestion, type LabDictationResult,
} from '@/lib/voice/lab-request-dictation';
import { normalizeSpeech, parseChoice, parseYesNo } from '@/lib/voice/parse';
import { pickByName } from '@/lib/voice/person-name-match';
import { askLabRequestAgent, type LabRequestAiState } from '@/lib/voice/lab-request-ai';
import { formatDisplayDate } from '@/lib/utils';

import type { LabSpecifications } from '@/lib/types';

/** Versiones de cada frase que se le piden al navegador: los nombres raros suelen venir en la 3.ª o 4.ª. */
const ALTERNATIVES = 8;
const MAX_UNDO = 50;
/** Parecidos que se muestran: con más, se pide la cédula o el nombre completo. */
const MAX_PEOPLE = 5;
/** Preguntas que se acumulan sin contestar: las más viejas se descartan. */
const MAX_QUESTIONS = 6;
/** Por debajo, lo que devolvió el agente no se usa ("no entendí"). */
const AGENT_MIN_CONFIDENCE = 0.5;
/** Desde acá se toman sus respuestas a preguntas y sus comandos sin preguntar. */
const AGENT_ACT_CONFIDENCE = 0.7;

export interface LabDictationFeedback {
  heard: string;
  changes: LabDictationChange[];
  leftover: string;
  note: 'searchFailed' | 'save' | 'undone' | 'nothingToUndo' | 'awaitingText' | 'noItem' | 'noProduct' | 'notApplicable'
    | 'teethNotAllowed' | 'bareFamily' | 'fixedPerson' | 'missing' | 'complete' | 'navigated' | 'noStep'
    | 'thinking' | 'agentProposal' | 'agentFailed' | 'agentNothing' | null;
  subject: string;
}

const isPersonQuestion = ({ kind }: LabDictationQuestion) => kind === 'patient' || kind === 'doctor' || kind === 'patientMissing' || kind === 'doctorMissing';
const roleOf = ({ kind }: LabDictationQuestion): PersonRole => (kind === 'doctor' || kind === 'doctorMissing' ? 'doctor' : 'patient');
const isNone = (normalized: string) => /^(no|ninguno|ninguna|nada|cancelar|cancela)( gracias)?$/.test(normalized);
const isAll = (normalized: string, count: number) => /^(todos|todas|ambos|ambas)$/.test(normalized) || (count === 2 && /^l[ao]s 2$/.test(normalized));

export interface UseLabRequestDictationOptions {
  /** Con el formulario abierto y sin guardar. Al pasar a false se apaga el micrófono. */
  enabled: boolean;
  /** null hasta tener el catálogo. */
  catalog: LabDictationCatalog | null;
  getValues: () => LabRequestFormValues;
  setValues: (next: LabRequestFormValues) => void;
  agreementCode: string | null;
  /** El trabajo que se está viendo (null en Pedido o Revisar). */
  activeItemId: string | null;
  /** Lleva la vista a un paso y un campo. */
  onNavigate: (target: LabFormTarget) => void;
  /** Siguiente, anterior, ir a un paso o a un trabajo. False si no hay a dónde ir. */
  onCommand: (command: Extract<LabDictationCommand, { kind: 'next' | 'previous' | 'step' | 'item' }>) => boolean;
  /** Lo que falta para validar, en palabras ("" si no falta nada). */
  describeMissing: () => string;
  /** Al derivar una orden, el doctor y el paciente vienen de la orden. */
  fixedPeople: Record<PersonRole, boolean>;
  keepStudyOrder: boolean;
  canRegister: Record<PersonRole, boolean>;
  onRegister: (role: PersonRole, name: string) => void;
}

/**
 * Dictado de la solicitud: un clic enciende el micrófono y otro lo apaga. Cada frase cambia el
 * formulario al terminar de decirse y se puede deshacer. Lo dudoso queda como pregunta, que se
 * contesta hablando o con un botón. Nunca guarda.
 */
export function useLabRequestDictation(options: UseLabRequestDictationOptions) {
  const { enabled, catalog } = options;
  const t = useTranslations('LabRequestsPage.dictation');
  const tChannel = useTranslations('LabRequestsPage.channel');
  const tOrigin = useTranslations('LabRequestsPage.origin');
  const tPage = useTranslations('LabRequestsPage');
  const locale = useLocale();
  const index = React.useMemo(() => (catalog ? buildLabDictationIndex(catalog) : null), [catalog]);

  const [isOpen, setIsOpen] = React.useState(false);
  const [feedback, setFeedback] = React.useState<LabDictationFeedback | null>(null);
  const [questions, setQuestionsState] = React.useState<LabDictationQuestion[]>([]);
  const [undoCount, setUndoCount] = React.useState(0);

  // Pueden llegar varias frases antes de que React vuelva a dibujar: lo último vive en refs.
  const latestRef = React.useRef(options);
  React.useLayoutEffect(() => { latestRef.current = options; });
  /** El trabajo a la vista, también el que el dictado acaba de abrir y todavía no se dibujó. */
  const activeRef = React.useRef<string | null>(options.activeItemId);
  React.useLayoutEffect(() => { activeRef.current = options.activeItemId; });

  const questionsRef = React.useRef<LabDictationQuestion[]>([]);
  const setQuestions = (next: LabDictationQuestion[]) => {
    const kept = next.slice(-MAX_QUESTIONS);
    questionsRef.current = kept;
    setQuestionsState(kept);
  };
  const undoRef = React.useRef<{ before: LabRequestFormValues; after: LabRequestFormValues }[]>([]);
  const searchesRef = React.useRef<Partial<Record<PersonRole, AbortController>>>({});
  const [searching, setSearching] = React.useState<Partial<Record<PersonRole, string>>>({});
  const contextRef = React.useRef<LabDictationContext>(EMPTY_LAB_DICTATION_CONTEXT);
  /** La consulta al agente en curso: una frase nueva la reemplaza. */
  const agentRef = React.useRef<AbortController | null>(null);
  const [isThinking, setIsThinking] = React.useState(false);

  const productName = (id: number | null) => (catalog ? findLabProduct(catalog.catalog, id)?.name ?? '' : '');
  // Se llama también al dibujar (las opciones de una pregunta): lee el formulario, no las refs.
  const { getValues } = options;
  const itemNumber = (id: string) => getValues().items.findIndex((i) => i.id === id) + 1;
  const attributeLabel = (code: string) => index?.attributes.get(code)?.label ?? code;

  /** Un cambio, en palabras: "Corona", "Material: Zirconio monolítico", "Piezas 36, 37". */
  const describeEdit = (edit: LabDictationEdit): string => {
    if (!index) return '';
    switch (edit.kind) {
      case 'addItem': return edit.productId != null ? t('addItemWith', { name: productName(edit.productId) }) : t('addItem');
      case 'removeItem': return t('removeItem', { number: Math.max(itemNumber(edit.itemId), 1) });
      case 'duplicateItem': return t('duplicateItem');
      case 'product': return productName(edit.productId);
      case 'option': return `${attributeLabel(edit.code)}: ${index.optionLabels.get(`${edit.code}:${edit.option}`) ?? edit.option}`;
      case 'specValue': {
        const attribute = index.attributes.get(edit.code);
        const value = edit.value === null ? '—' : attribute?.input_type === 'date' ? formatDisplayDate(String(edit.value)) : String(edit.value);
        return `${attributeLabel(edit.code)}: ${value}${attribute?.unit && edit.value !== null ? ` ${attribute.unit}` : ''}`;
      }
      case 'teeth': return t('teeth', { count: edit.teeth.length, teeth: edit.teeth.join(', ') });
      case 'quantity': return t('quantity', { value: edit.value });
      case 'origin': return t('origin', { name: tOrigin(edit.origin) });
      case 'indications': return `${t('indications')}: ${edit.value}`;
      case 'dueDate': return t('dueDate', { date: formatDisplayDate(edit.value) });
      case 'requiredDate': return t('requiredDate', { date: formatDisplayDate(edit.value) });
      case 'sede': return t('sede', { name: edit.sede === 'lab' ? tPage('laboratory') : index.sedeNames.get(edit.sede) ?? '' });
      case 'channel': return t('channel', { name: tChannel(edit.channel) });
      case 'agreement': return edit.agreementId ? t('agreement', { name: index.agreementNames.get(edit.agreementId) ?? '' }) : t('noAgreement');
      case 'notes': return `${t('notes')}: ${edit.value}`;
      case 'patient': return t('patient', { name: edit.patient?.name ?? '—' });
      case 'patientFree': return t('patientFree', { name: edit.name || edit.document });
      case 'doctor': return t('doctor', { name: edit.doctor?.name ?? '—' });
      case 'register': return t(`register.${edit.role}`);
    }
  };
  const describeChoice = (question: LabDictationQuestion, choice: LabDictationChoice): string => {
    const [edit] = choice.edits;
    if (question.kind === 'teethRange' && edit?.kind === 'teeth') {
      return edit.teeth.length > 2
        ? t('range', { from: question.heard.slice(0, 2), to: question.heard.slice(2, 4) })
        : t('onlyThese', { teeth: edit.teeth.join(', ') });
    }
    if (question.kind === 'productUse' && edit) {
      return edit.kind === 'product' ? t('productReplace', { name: productName(edit.productId) }) : t('productAdd', { name: productName(edit.kind === 'addItem' ? edit.productId : null) });
    }
    if (question.kind === 'removeItem' && edit?.kind === 'removeItem') {
      const number = itemNumber(edit.itemId);
      const item = getValues().items[number - 1];
      return t('removeItemNamed', { number, name: productName(item?.product_id ?? null) || t('noProduct') });
    }
    return choice.label ?? choice.edits.map(describeEdit).join(', ');
  };

  /** Aplica los cambios al formulario y lleva la vista al último. */
  const apply = (edits: LabDictationEdit[]): LabDictationChange[] => {
    const current = latestRef.current;
    if (!catalog || edits.length === 0) return [];
    for (const edit of edits) if (edit.kind === 'register') current.onRegister(edit.role, edit.name);
    const before = current.getValues();
    const { next, changes } = applyLabDictation(before, edits, { catalog: catalog.catalog, agreementCode: current.agreementCode, keepStudyOrder: current.keepStudyOrder });
    if (changes.some((c) => c.outcome !== 'same' && c.outcome !== 'absent')) {
      undoRef.current = [...undoRef.current, { before, after: next }].slice(-MAX_UNDO);
      setUndoCount(undoRef.current.length);
      current.setValues(next);
    }
    const shown = [...changes].reverse().find((c) => c.outcome !== 'absent' && labDictationTarget(c.edit, catalog.catalog));
    const target = shown ? labDictationTarget(shown.edit, catalog.catalog) : null;
    if (target) {
      if (target.step.startsWith('item:')) activeRef.current = target.step.slice(5);
      current.onNavigate(target);
    }
    // Se quitó el trabajo que se estaba viendo: el formulario pasa a otro.
    const removed = changes.find((c) => c.edit.kind === 'removeItem' && c.outcome === 'removed');
    if (removed && removed.edit.kind === 'removeItem' && removed.edit.itemId === activeRef.current) activeRef.current = null;
    return changes;
  };

  const undo = () => {
    const step = undoRef.current[undoRef.current.length - 1];
    if (!step) { setFeedback({ heard: '', changes: [], leftover: '', note: 'nothingToUndo', subject: '' }); return; }
    undoRef.current = undoRef.current.slice(0, -1);
    setUndoCount(undoRef.current.length);
    latestRef.current.setValues(revertLabDictation(latestRef.current.getValues(), step.after, step.before));
    setQuestions([]);
    setFeedback({ heard: '', changes: [], leftover: '', note: 'undone', subject: '' });
  };

  const note = (heard: string, kind: LabDictationFeedback['note'], subject = '') => setFeedback({ heard, changes: [], leftover: '', note: kind, subject });

  /** Contesta una pregunta (la primera, si no se dice cuál) con esas opciones (ninguna = descartarla). */
  const answer = (choices: LabDictationChoice[], heard = '', question: LabDictationQuestion | undefined = questionsRef.current[0]) => {
    const edits = choices.flatMap((choice) => choice.edits);
    setQuestions(questionsRef.current.filter((q) => q !== question));
    setFeedback({ heard, changes: apply(edits), leftover: '', note: null, subject: '' });
  };

  const tryAnswer = (text: string, normalized: string, result: LabDictationResult): boolean =>
    questionsRef.current.some((question) => tryAnswerOne(question, text, normalized, result));
  const tryAnswerOne = (question: LabDictationQuestion, text: string, normalized: string, result: LabDictationResult): boolean => {
    const answer1 = (picked: LabDictationChoice[]) => answer(picked, text, question);
    const { choices } = question;
    if (isPersonQuestion(question) && result.people.length > 0) return false;
    const isShort = normalized.split(' ').length <= 6;
    if (isNone(normalized)) { answer1([]); return true; }
    if (question.kind === 'confirm' || question.kind === 'removeItem' || (isPersonQuestion(question) && choices.length === 1)) {
      if (normalized.split(' ').length <= 3 && parseYesNo(normalized) === 'yes') { answer1(choices); return true; }
      return false;
    }
    if (question.kind === 'which' && isAll(normalized, choices.length)) { answer1(choices); return true; }
    if (question.kind === 'productUse') {
      if (/\b(cambia|cambiar|cambialo|reemplaza|reemplazar|reemplazalo|este)\b/.test(normalized)) { answer1([choices[0]]); return true; }
      if (/\b(agrega|agregar|agregalo|nuevo|otro|aparte|sumalo|suma)\b/.test(normalized)) { answer1([choices[1]]); return true; }
    }
    const said = [...result.edits, ...result.questions.flatMap((q) => q.choices[0]?.edits ?? [])].find((e) => e.kind === 'teeth');
    if (question.kind === 'teethRange' && said?.kind === 'teeth') {
      const key = [...said.teeth].sort().join();
      const match = choices.find((c) => c.edits.some((e) => e.kind === 'teeth' && [...e.teeth].sort().join() === key));
      if (match) { answer1([match]); return true; }
    }
    if (result.edits.length > 0 || result.command || !isShort) return false;
    if (isPersonQuestion(question)) {
      const person = parseChoice(normalized, choices.length) ?? pickByName(text, choices.map((c) => c.label ?? ''));
      if (person === null) return false;
      answer1([choices[person]]);
      return true;
    }
    const chosen = parseChoice(normalized, choices.length, choices.map((c) => `${describeChoice(question, c)} ${c.detail ?? ''}`));
    if (chosen === null) return false;
    answer1([choices[chosen]]);
    return true;
  };

  const search = async (person: SpokenPerson) => {
    const { role } = person;
    const said = person.document || person.phone || person.names[0];
    searchesRef.current[role]?.abort();
    const controller = new AbortController();
    searchesRef.current[role] = controller;
    setSearching((prev) => ({ ...prev, [role]: said }));
    const choiceOf = (edit: LabDictationEdit, label: string, detail?: string): LabDictationChoice => ({ label, detail, edits: [edit] });
    try {
      const found = await searchSpokenPerson(person, controller.signal);
      if (controller.signal.aborted) return;
      const choices = found.candidates.map((c) => choiceOf(c.edit, c.label, c.detail));
      if (found.exact.length === 1) {
        setFeedback({ heard: said, changes: apply([found.exact[0].edit]), leftover: '', note: null, subject: '' });
        return;
      }
      const name = person.names[0] ?? '';
      const missing: LabDictationChoice[] = [];
      if (latestRef.current.canRegister[role]) {
        missing.push(choiceOf({ kind: 'register', role, name, document: person.document, phone: person.phone }, t(`register.${role}`)));
      }
      // La solicitud admite un paciente sin ficha: quedan el nombre y la cédula dichos.
      if (role === 'patient' && (name || person.document)) {
        missing.push(choiceOf({ kind: 'patientFree', name, document: person.document }, t('useWithoutRecord')));
      }
      const question: LabDictationQuestion = choices.length > 0
        ? { kind: role, heard: said, choices: choices.slice(0, MAX_PEOPLE), hasMore: choices.length > MAX_PEOPLE }
        : { kind: role === 'patient' ? 'patientMissing' : 'doctorMissing', heard: said, choices: missing };
      setQuestions([...questionsRef.current, question]);
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error)) return;
      note('', 'searchFailed', said);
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

  /** Corre un comando (dicho o pedido por el agente). */
  const runCommand = (command: LabDictationCommand, heard: string) => {
    const current = latestRef.current;
    switch (command.kind) {
      case 'undo': undo(); return;
      case 'stop': stopRef.current(); return;
      case 'save': note(heard, 'save'); return;
      case 'missing': {
        const missing = current.describeMissing();
        note(heard, missing ? 'missing' : 'complete', missing);
        return;
      }
      default: {
        const items = current.getValues().items;
        if (command.kind === 'item' && items[command.number - 1]) activeRef.current = items[command.number - 1].id;
        note(heard, current.onCommand(command) ? 'navigated' : 'noStep', heard);
      }
    }
  };

  const currentItems = () => latestRef.current.getValues().items.map((i) => ({
    id: i.id, productId: i.product_id, specifications: i.specifications as LabSpecifications, teeth: i.teeth, origin: i.origin, quantity: i.quantity || 1,
  }));

  /**
   * Lo que el intérprete local no entendió, al agente: con el catálogo, los trabajos y las preguntas
   * pendientes. Sus cambios no se aplican solos (quedan como pregunta para confirmar); sus
   * respuestas a preguntas y comandos, solo con confianza alta.
   */
  const askAgent = async (text: string) => {
    if (!catalog) return;
    agentRef.current?.abort();
    const controller = new AbortController();
    agentRef.current = controller;
    setIsThinking(true);
    note(text, 'thinking');
    const asked = questionsRef.current.filter((q) => !isPersonQuestion(q));
    const state: LabRequestAiState = {
      items: currentItems(),
      activeItemId: activeRef.current,
      questions: asked.map((q) => ({ heard: q.heard, choices: q.choices.map((c) => describeChoice(q, c)) })),
      laboratoryLabel: tPage('laboratory'),
    };
    try {
      const { confidence, result } = await askLabRequestAgent(text, { catalog, state, locale, signal: controller.signal });
      if (controller.signal.aborted) return;
      if (confidence < AGENT_MIN_CONFIDENCE) { note(text, 'agentNothing'); return; }
      const current = latestRef.current;
      let handled = false;
      if (confidence >= AGENT_ACT_CONFIDENCE) {
        for (const reply of result.answers) {
          const question = asked[reply.question];
          if (!question || !questionsRef.current.includes(question)) continue;
          answer(reply.choice === null ? [] : [question.choices[reply.choice]], text, question);
          handled = true;
        }
        const [command] = result.commands;
        if (command && result.edits.length === 0) { runCommand(command, text); handled = true; }
      }
      for (const person of result.people) {
        if (current.fixedPeople[person.role]) continue;
        void search(person);
        handled = true;
      }
      if (result.edits.length > 0) {
        const proposal: LabDictationQuestion = { kind: 'confirm', heard: text, choices: [{ label: null, edits: result.edits }] };
        setQuestions([proposal, ...questionsRef.current]);
        note(text, 'agentProposal');
        return;
      }
      if (!handled) note(text, 'agentNothing');
    } catch (error) {
      if (controller.signal.aborted || isAbortError(error)) return;
      note(text, 'agentFailed');
    } finally {
      if (agentRef.current === controller) {
        agentRef.current = null;
        setIsThinking(false);
      }
    }
  };

  const handlePhrase = (text: string, alternatives: string[]) => {
    const current = latestRef.current;
    if (!current.enabled || !index) return;
    // Una frase nueva deja sin efecto lo que se le había preguntado al agente.
    agentRef.current?.abort();
    const normalized = normalizeSpeech(text);
    const result = interpretLabRequestPhrase(text, alternatives, index, {
      items: currentItems(),
      activeItemId: activeRef.current,
      agreementCode: current.agreementCode,
    }, contextRef.current);
    if (tryAnswer(text, normalized, result)) return;

    if (result.command) { runCommand(result.command, text); return; }

    const { awaitingText } = result.context;
    contextRef.current = result.context;
    const people = result.people.filter(({ role }) => !current.fixedPeople[role]);
    const isFixedEdit = (edit: LabDictationEdit) => (edit.kind === 'doctor' && current.fixedPeople.doctor)
      || ((edit.kind === 'patient' || edit.kind === 'patientFree') && current.fixedPeople.patient);
    const edits = result.edits.filter((edit) => !isFixedEdit(edit));
    const changes = apply(edits);
    if (result.questions.length > 0 || changes.length > 0 || people.length > 0) {
      const applied = new Set(changes.filter((c) => c.outcome !== 'absent').map((c) => JSON.stringify(c.edit)));
      const settled = (q: LabDictationQuestion) => !isPersonQuestion(q) && applied.size > 0
        && q.choices.some((c) => c.edits.length > 0 && c.edits.every((e) => applied.has(JSON.stringify(e))));
      setQuestions([
        ...result.questions,
        ...questionsRef.current.filter((q) => !settled(q) && !(isPersonQuestion(q) && people.some(({ role }) => role === roleOf(q)))),
      ]);
    }
    // Nada de lo dicho se entendió: lo intenta el agente (sin bloquear el dictado).
    const understood = changes.length > 0 || result.questions.length > 0 || result.people.length > 0 || !!awaitingText
      || result.edits.length > 0 || result.noItem || result.noProduct || result.teethNotAllowed || result.notApplicable.length > 0 || !!result.bareFamily;
    if (!understood && normalized.split(' ').length >= 2) {
      void askAgent(text);
      return;
    }
    people.forEach((person) => { void search(person); });
    const ignoredPerson = people.length < result.people.length || edits.length < result.edits.length;
    const awaitingSubject = !awaitingText ? ''
      : isPersonField(awaitingText) ? t(`awaiting.${awaitingText}`)
        : awaitingText.startsWith('attr:') ? attributeLabel(awaitingText.slice(5))
          : t(`field.${awaitingText}`);
    setFeedback({
      heard: text,
      changes,
      leftover: result.leftover,
      note: awaitingText ? 'awaitingText'
        : ignoredPerson ? 'fixedPerson'
          : result.noItem ? 'noItem'
            : result.noProduct ? 'noProduct'
              : result.teethNotAllowed ? 'teethNotAllowed'
                : result.notApplicable.length > 0 ? 'notApplicable'
                  : result.bareFamily && result.questions.length === 0 ? 'bareFamily' : null,
      subject: awaitingSubject || result.notApplicable.join(', ') || result.bareFamily || '',
    });
  };

  // El catálogo está en español aunque la pantalla esté en inglés.
  const dictation = useLiveDictation(locale === 'en' ? 'es' : locale, handlePhrase, { maxAlternatives: ALTERNATIVES });
  const { start, stop, isListening } = dictation;
  React.useEffect(() => { stopRef.current = stop; }, [stop]);

  React.useEffect(() => {
    if (enabled) return;
    stop();
    abortSearches();
    agentRef.current?.abort();
  }, [enabled, stop, abortSearches]);
  React.useEffect(() => () => agentRef.current?.abort(), []);
  React.useEffect(() => abortSearches, [abortSearches]);

  const question = questions[0] ?? null;
  return {
    isSupported: dictation.isSupported,
    isListening,
    interim: dictation.interim,
    error: dictation.error,
    isOpen,
    isThinking,
    feedback,
    question: question && {
      kind: question.kind,
      heard: question.heard,
      hasMore: question.hasMore === true,
      choices: question.choices.map((choice) => ({ label: describeChoice(question, choice), detail: choice.detail || undefined })),
    },
    pendingQuestions: questions.length,
    searching: Object.values(searching).filter((s): s is string => !!s),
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
  };
}

export type LabRequestDictation = ReturnType<typeof useLabRequestDictation>;
