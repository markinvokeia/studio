import { normalizeSpeech, parseSpokenDate } from '@/lib/voice/parse';
import {
  CHANNEL_SPOKEN, DELIVERY_SPOKEN, NOTES_SPOKEN, OPTION_SPOKEN, SECTION_SPOKEN, SERVICE_SPOKEN, TEXT_SPOKEN,
} from '@/lib/voice/study-order-spoken-names';

import type { StudyOrderChannel, StudyOrderFormOptions, StudyOrderOption } from '@/lib/types';

/**
 * Dictado de una orden de estudio: una frase dicha → los cambios del formulario que pide. Sin IA y
 * sin React. Trabaja contra el catálogo de la clínica, comparando por cómo suena ("crickets" →
 * Ricketts): el reconocimiento del navegador no conoce los nombres de los estudios.
 *
 * Nada se adivina: lo que puede ser más de una cosa ("ATM" es laminografía, ecografía o resonancia),
 * lo que suena a otra palabra común y lo que aparece en medio de una charla vuelve como pregunta.
 */

export type DictationEdit =
  | { kind: 'service'; serviceId: string; on: boolean }
  | { kind: 'option'; serviceId: string; group: string; code: string; on: boolean }
  | { kind: 'sectionOption'; section: string; group: string; code: string; on: boolean }
  /** `set`: solo esas ("solo la 36"). */
  | { kind: 'teeth'; section: string; teeth: string[]; mode: 'add' | 'remove' | 'set' }
  | { kind: 'text'; code: string; value: string }
  | { kind: 'notes'; value: string }
  | { kind: 'delivery'; code: string; on: boolean }
  | { kind: 'channel'; channel: StudyOrderChannel }
  | { kind: 'sede'; sedeId: string }
  /** Elegido en la búsqueda. Null: quitarlo de la orden. */
  | { kind: 'patient'; patient: DictationPatient | null }
  | { kind: 'doctor'; doctor: { id: string; name: string } | null }
  | { kind: 'withoutDoctor' }
  /** No está en la clínica: abre el alta con lo dicho. */
  | { kind: 'register'; role: PersonRole; name: string; document: string; phone: string };

export type PersonRole = 'patient' | 'doctor';
export interface DictationPatient { id: string; name: string; document: string; phone: string; email: string }

/** A quién se nombró. Lo busca la pantalla: el dictado no conoce a las personas. */
export interface SpokenPerson {
  role: PersonRole;
  /** Lo dicho y las otras versiones que propuso el navegador. */
  names: string[];
  document: string;
  phone: string;
}

export interface DictationChoice {
  /** Nombre del catálogo, o `null` si lo arma la pantalla a partir de `edits` (piezas, confirmar). */
  label: string | null;
  detail?: string;
  edits: DictationEdit[];
}

export interface DictationQuestion {
  /**
   * `which`: cuál de estos. `confirm`: una sola opción, sí o no. `teethRange`: "1417", ¿del 14 al 17
   * o solo esas dos? `teethSection`: en qué odontograma van. `emailUse`: "correo", ¿envío o canal?
   */
  kind: 'which' | 'confirm' | 'teethRange' | 'teethSection' | 'emailUse'
    /** Los que se encontraron con ese nombre, o ninguno (ofrece registrarlo). */
    | 'patient' | 'doctor' | 'patientMissing' | 'doctorMissing';
  heard: string;
  choices: DictationChoice[];
  /** Hay más personas con ese nombre que las mostradas. */
  hasMore?: boolean;
}

/** Lo que queda de una frase para la siguiente. */
export interface DictationContext {
  section: string | null;
  /** La sección se nombró ("fotos…"): lo que sigue es de ahí aunque el nombre exista en otra. */
  explicit: boolean;
  serviceId: string | null;
  /** Se dijo solo el nombre de un campo de texto: la próxima frase es su contenido. */
  awaitingText: string | null;
}

export const EMPTY_DICTATION_CONTEXT: DictationContext = { section: null, explicit: false, serviceId: null, awaitingText: null };
/** `awaitingText` de la aclaración de la orden, que no es una opción del catálogo. */
export const NOTES_FIELD = '__notes__';
/** `awaitingText` tras decir solo "paciente", "cédula" o "doctor": la palabra que le falta a la próxima frase. */
export const PERSON_FIELDS = ['paciente', 'cedula', 'doctor'] as const;
export const isPersonField = (field: string | null): field is (typeof PERSON_FIELDS)[number] => PERSON_FIELDS.some((f) => f === field);

export interface DictationResult {
  command: 'undo' | 'stop' | 'save' | null;
  edits: DictationEdit[];
  questions: DictationQuestion[];
  /** Lo dicho que no se reconoció, para mostrarlo. */
  leftover: string;
  /** El paciente o el doctor nombrados, para buscarlos. */
  people: SpokenPerson[];
  /** Habla del paciente o del doctor sin decir quién es ("el paciente tiene dolor"). */
  mentionsPerson: boolean;
  /** Se nombró una sección sin decir qué estudio. */
  bareSection: string | null;
  context: DictationContext;
}

/** Lo que ya está cargado, para saber qué se puede quitar y a qué odontograma va una pieza. */
export interface DictationCurrent {
  serviceIds: { has: (id: string) => boolean };
  teeth: Record<string, string[]>;
}

// ── Cómo suena ───────────────────────────────────────────────────────────────

/** Escribe igual lo que en español suena igual, sin espacios: "MC namara" y "McNamara" quedan iguales. */
export function soundKey(text: string): string {
  return text
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/ck|qu|k|c(?=[^eih]|$)/g, 'k')
    .replace(/c(?=[ei])|z/g, 's')
    .replace(/g(?=[ei])/g, 'j')
    .replace(/ph/g, 'f')
    .replace(/w/g, 'u')
    .replace(/v/g, 'b')
    .replace(/ll|y/g, 'i')
    .replace(/h/g, '')
    .replace(/([a-z])\1+/g, '$1');
}

function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length];
}

/** De 0 a 1, entre dos claves de `soundKey`. */
export const soundSimilarity = (a: string, b: string) => (a === b ? 1 : 1 - distance(a, b) / Math.max(a.length, b.length, 1));

/** Parecido mínimo: los nombres cortos tienen que sonar igual (ATM, VTO, DAM). */
const minScore = (length: number) => (length <= 4 ? 1 : length <= 6 ? 0.83 : 0.8);

// ── Vocabulario ──────────────────────────────────────────────────────────────

/** Palabras que no cambian lo que se pide: no cuentan al comparar nombres. */
const STOPWORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'lo', 'al', 'a', 'en', 'con', 'y', 'e', 'o', 'u', 'por', 'para', 'que', 'se', 'le']);
/** Relleno: no cuenta como "no entendido" ni como charla. */
const FILLERS = new Set([
  'bueno', 'este', 'esta', 'eh', 'em', 'mm', 'ah', 'ahi', 'aca', 'ver', 'dale', 'ok', 'listo', 'si', 'no', 'tambien', 'ademas', 'favor',
  'un', 'una', 'uno', 'unas', 'unos', 'quiero', 'quiere', 'necesita', 'necesito', 'pide', 'piden', 'hacer', 'hacerle', 'tiene', 'orden',
  'estudio', 'estudios', 'radiografia', 'radiografias', 'placa', 'placas', 'pieza', 'piezas', 'diente', 'dientes', 'muela', 'muelas',
  'region', 'zona', 'borde', 'border', 'numero', 'solo', 'solamente', 'milimetro', 'milimetros', 'luego', 'despues', 'entonces', 'perdon',
]);
const TOOTH_WORDS = new Set(['pieza', 'piezas', 'diente', 'dientes', 'muela', 'muelas']);
const PATIENT_WORDS = new Set(['paciente', 'apellido', 'nombre']);
const DOCTOR_WORDS = new Set(['doctor', 'doctora', 'dr', 'dra', 'odontologo', 'odontologa', 'derivante']);
const DOCUMENT_WORDS = new Set(['cedula', 'documento', 'ci']);
const PHONE_WORDS = new Set(['telefono', 'celular']);
const isPersonWord = (word: string) => PATIENT_WORDS.has(word) || DOCTOR_WORDS.has(word) || DOCUMENT_WORDS.has(word) || PHONE_WORDS.has(word);
/** Entre la palabra y el nombre: "la paciente se llama…", "el nombre del paciente es…". */
const NAME_LINKS = new Set(['es', 'son', 'era', 'seria', 'se', 'llama', 'de', 'del', 'por']);
/** Lo que sigue no es un nombre: "el paciente tiene dolor", "la doctora la atiende". */
const NOT_NAMES = new Set([
  'la', 'lo', 'le', 'les', 'nos', 'me', 'te', 'se', 'que', 'ya', 'y', 'o', 'a', 'al', 'en', 'el', 'con', 'por', 'para', 'sin', 'su', 'sus', 'mi',
  'tiene', 'tenia', 'viene', 'vino', 'esta', 'estaba', 'fue', 'va', 'quiere', 'necesita', 'dice', 'dijo', 'pide', 'pidio', 'puede', 'trae', 'trajo',
  'llamo', 'llega', 'llego', 'sale', 'paga', 'sigue', 'manda', 'mando', 'indica', 'indico', 'solicita', 'solicito', 'atiende', 'sabe', 'hace', 'hizo',
  'nuevo', 'nueva', 'hoy', 'ayer', 'manana', 'ahora', 'aca', 'ahi', 'todavia', 'cuando', 'donde', 'como', 'muy', 'mas', 'tal', 'particular', 'anterior',
  'identidad', 'numero',
]);
const OFF_WORDS = new Set(['saca', 'sacale', 'sacar', 'saque', 'sacame', 'quita', 'quitale', 'quitar', 'quite', 'borra', 'borrar', 'borrale', 'elimina', 'eliminar']);
const ON_WORDS = new Set([
  'es', 'son', 'era', 'eran', 'sino', 'agrega', 'agregale', 'agregar', 'agregue', 'pone', 'pon', 'ponle', 'ponele', 'poner',
  'suma', 'sumale', 'anade', 'anadele', 'anadir', 'marcale', 'mejor', 'va', 'van', 'lleva',
]);
/** "No" seguido de una de estas niega lo que viene: "no es el 36". */
const NEGATED = new Set(['es', 'era', 'son', 'eran', 'va', 'van', 'lleva', 'quiero', 'quiere']);
/** "Cambia Ricketts por McNamara". */
const SWAP_WORDS = new Set(['cambia', 'cambiar', 'cambiale', 'cambie', 'reemplaza', 'reemplazar']);
const DELIVERY_CUES = new Set(['entrega', 'entregar', 'entregan', 'entregamos', 'entregado', 'envio', 'envia', 'enviar', 'envian', 'manda', 'mandar', 'mandan', 'mandamos', 'retira']);
const CHANNEL_CUES = new Set(['canal', 'llego', 'vino', 'origen', 'pedido', 'entro']);
const SEDE_CUES = new Set(['sede', 'sucursal', 'local']);

const contentWords = (normalized: string) => normalized.replace(/\//g, ' ').split(' ').filter((w) => w && !STOPWORDS.has(w));

type Meaning =
  | { kind: 'service'; serviceId: string; section: string }
  | { kind: 'section'; section: string }
  | { kind: 'option'; serviceId: string; section: string; option: StudyOrderOption }
  | { kind: 'sectionOption'; section: string; option: StudyOrderOption }
  | { kind: 'delivery'; code: string }
  | { kind: 'channel'; channel: StudyOrderChannel }
  /** `partial`: una palabra del nombre ("Montevideo"), vale solo si se dijo "sede". */
  | { kind: 'sede'; sedeId: string; partial: boolean };

const ofKind = <K extends Meaning['kind']>(meanings: Meaning[], kind: K) =>
  meanings.filter((m): m is Extract<Meaning, { kind: K }> => m.kind === kind);

interface Entry {
  key: string;
  words: number;
  meaning: Meaning;
  /** Suena a una palabra común ("stranger" → Steiner): se pregunta antes de agregarlo. */
  ask: boolean;
}

/** Secciones cuyos estudios llevan el apellido de una persona (Steiner, Roth…): no cortan un nombre. */
const SURNAME_SECTIONS = new Set(['CEFALO']);

interface TextEntry { key: string; words: number; code: string; isDate: boolean }

export interface DictationIndex {
  entries: Entry[];
  texts: TextEntry[];
  /** Cómo suenan los estudios, secciones y opciones: ahí termina el nombre de una persona. */
  studyKeys: Set<string>;
  serviceNames: Map<string, string>;
  serviceSection: Map<string, string>;
  sectionNames: Map<string, string>;
  servicesOf: Map<string, string[]>;
  /** Secciones con odontograma. */
  regionSections: string[];
  /** Espesores ("0.75mm"): se dicen con números, no por nombre. */
  thicknesses: { serviceId: string; option: StudyOrderOption; value: string }[];
  optionLabels: Map<string, string>;
  sedeNames: Map<string, string>;
}

/** Las formas de decir un nombre del catálogo: entero, sin paréntesis, lo de adentro, sin la cantidad. */
function spokenVariants(name: string): string[] {
  const variants = new Set<string>();
  const base = name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  variants.add(base);
  for (const [, inner] of name.matchAll(/\(([^)]+)\)/g)) if (!inner.trim().includes(' ')) variants.add(inner.trim());
  // "Placa neuromiorelajante/DOE" son dos nombres; "3/4 perfil" es uno.
  if (/[^\d\s]\/[^\d\s]/.test(base)) base.split('/').forEach((part) => variants.add(part.trim()));
  for (const variant of [...variants]) {
    const withoutCount = variant.replace(/^\d+\s+(?!a\s)/, '');
    if (withoutCount !== variant) variants.add(withoutCount);
  }
  return [...variants].filter(Boolean);
}

export interface DictationCatalog {
  options: StudyOrderFormOptions;
  sedes: { id: string | number; name: string }[];
  /** Canales que se pueden elegir; vacío si la orden no lo lleva. */
  channels: StudyOrderChannel[];
}

export function buildDictationIndex({ options, sedes, channels }: DictationCatalog): DictationIndex {
  const entries: Entry[] = [];
  const seen = new Set<string>();
  const add = (spoken: string, meaning: Meaning, ask = false) => {
    const words = contentWords(normalizeSpeech(spoken));
    const key = soundKey(words.join(''));
    const id = `${key}|${JSON.stringify(meaning)}`;
    if (!key || seen.has(id)) return;
    seen.add(id);
    entries.push({ key, words: words.length, meaning, ask });
  };

  const serviceNames = new Map<string, string>();
  const serviceSection = new Map<string, string>();
  const sectionNames = new Map<string, string>();
  const servicesOf = new Map<string, string[]>();
  for (const section of options.sections) {
    if (section.services.length === 0) continue;
    const prefixes = SECTION_SPOKEN[section.code] ?? [];
    sectionNames.set(section.code, section.name);
    servicesOf.set(section.code, section.services.map((s) => String(s.id)));
    [...spokenVariants(section.name), ...prefixes].forEach((spoken) => add(spoken, { kind: 'section', section: section.code }));
    for (const service of section.services) {
      const serviceId = String(service.id);
      serviceNames.set(serviceId, service.name);
      serviceSection.set(serviceId, section.code);
      const meaning: Meaning = { kind: 'service', serviceId, section: section.code };
      const extra = SERVICE_SPOKEN[contentWords(normalizeSpeech(service.name.replace(/\([^)]*\)/g, ' '))).join(' ')];
      const variants = [...spokenVariants(service.name), ...(extra?.say ?? [])];
      variants.forEach((spoken) => add(spoken, meaning));
      extra?.ask?.forEach((spoken) => add(spoken, meaning, true));
      // "Ecografía de ATM", "foto de perfil": con su sección adelante deja de ser ambiguo.
      for (const prefix of prefixes) variants.forEach((spoken) => add(`${prefix} ${spoken}`, meaning));
    }
  }

  const thicknesses: DictationIndex['thicknesses'] = [];
  const optionLabels = new Map<string, string>();
  const optionVariants = (label: string) => [label, ...(OPTION_SPOKEN[normalizeSpeech(label)] ?? [])];
  for (const option of options.modifiers) {
    optionLabels.set(option.code, option.label);
    if (option.service_id) {
      const serviceId = String(option.service_id);
      const section = serviceSection.get(serviceId);
      if (!section) continue;
      const thickness = option.label.match(/^\s*(\d+(?:[.,]\d+)?)\s*mm\s*$/i);
      if (thickness) thicknesses.push({ serviceId, option, value: String(Number(thickness[1].replace(',', '.'))) });
      else optionVariants(option.label).forEach((spoken) => add(spoken, { kind: 'option', serviceId, section, option }));
    } else if (option.section_code && sectionNames.has(option.section_code)) {
      const section = option.section_code;
      optionVariants(option.label).forEach((spoken) => add(spoken, { kind: 'sectionOption', section, option }));
    }
  }

  for (const option of options.delivery) {
    optionLabels.set(option.code, option.label);
    [option.label, ...(DELIVERY_SPOKEN[normalizeSpeech(option.label)] ?? [])].forEach((spoken) => add(spoken, { kind: 'delivery', code: option.code }));
  }
  for (const channel of channels) (CHANNEL_SPOKEN[channel] ?? []).forEach((spoken) => add(spoken, { kind: 'channel', channel }));

  const sedeNames = new Map(sedes.map((sede) => [String(sede.id), sede.name] as const));
  const sedeWords = sedes.flatMap((sede) => [...new Set(contentWords(normalizeSpeech(sede.name)))]);
  for (const sede of sedes) {
    const sedeId = String(sede.id);
    add(sede.name, { kind: 'sede', sedeId, partial: false });
    const words = contentWords(normalizeSpeech(sede.name));
    if (words.length < 2) continue;
    words.filter((w) => w.length > 4 && sedeWords.filter((other) => other === w).length === 1)
      .forEach((w) => add(w, { kind: 'sede', sedeId, partial: true }));
  }

  const texts: TextEntry[] = [];
  const addText = (spoken: string, code: string, isDate: boolean) => {
    const words = contentWords(normalizeSpeech(spoken));
    texts.push({ key: soundKey(words.join('')), words: words.length, code, isDate });
  };
  for (const option of options.texts) {
    optionLabels.set(option.code, option.label);
    // Sin sección no tiene un campo en la pantalla.
    if (!option.section_code || !sectionNames.has(option.section_code)) continue;
    [option.label, ...(TEXT_SPOKEN[option.code] ?? [])].forEach((spoken) => addText(spoken, option.code, option.input_type === 'date'));
  }
  NOTES_SPOKEN.forEach((spoken) => addText(spoken, NOTES_FIELD, false));

  return {
    entries, texts,
    studyKeys: new Set(entries
      .filter(({ ask, meaning }) => !ask && ['service', 'section', 'sectionOption', 'delivery'].includes(meaning.kind)
        && !('section' in meaning && SURNAME_SECTIONS.has(meaning.section)))
      .map((entry) => entry.key)),
    serviceNames, serviceSection, sectionNames, servicesOf, thicknesses, optionLabels, sedeNames,
    regionSections: options.region_groups.flatMap((g) => (g.section_code && sectionNames.has(g.section_code) ? [g.section_code] : [])),
  };
}

// ── Piezas (FDI) ─────────────────────────────────────────────────────────────

const ARCHES = [
  [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
  [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
  [55, 54, 53, 52, 51, 61, 62, 63, 64, 65],
  [85, 84, 83, 82, 81, 71, 72, 73, 74, 75],
].map((arch) => arch.map(String));
const ALL_TEETH = new Set(ARCHES.flat());

/** De una pieza a otra siguiendo la arcada; null si están en arcadas distintas. */
export function teethBetween(from: string, to: string): string[] | null {
  const arch = ARCHES.find((a) => a.includes(from) && a.includes(to));
  if (!arch) return null;
  const [start, end] = [arch.indexOf(from), arch.indexOf(to)].sort((a, b) => a - b);
  return arch.slice(start, end + 1);
}

// ── Interpretar una frase ────────────────────────────────────────────────────

interface Token {
  text: string;
  /** Palabra que pasa de agregar a quitar, o al revés: separa nombres. */
  isSwitch: boolean;
  on: boolean;
  used: boolean;
}

interface Span { from: number; to: number; meanings: Meaning[]; ask: boolean; on: boolean }

function tokenize(normalized: string): Token[] {
  const words = normalized.split(' ').filter(Boolean);
  let on = true;
  let swapping = false;
  return words.map((word, i) => {
    let isSwitch = true;
    if (word === 'no' && NEGATED.has(words[i + 1])) on = false;
    else if (words[i - 1] === 'no' && NEGATED.has(word)) on = false;
    else if (OFF_WORDS.has(word)) on = false;
    else if (SWAP_WORDS.has(word)) { on = false; swapping = true; }
    else if (swapping && word === 'por') { on = true; swapping = false; }
    else if (ON_WORDS.has(word)) on = true;
    else isSwitch = false;
    return { text: word, isSwitch, on, used: false };
  });
}

/** Los nombres del vocabulario dentro de la frase: gana el más largo y parecido, sin superponerse. */
function findSpans(tokens: Token[], entries: Entry[]): Span[] {
  const content = tokens.map((token, i) => ({ token, i })).filter(({ token }) => token.isSwitch || !STOPWORDS.has(token.text));
  const maxWords = entries.reduce((max, e) => Math.max(max, e.words), 0) + 2;
  const candidates: { from: number; to: number; best: number; hits: { entry: Entry; value: number }[] }[] = [];
  for (let start = 0; start < content.length; start++) {
    if (content[start].token.used) continue;
    let text = '';
    for (let size = 1; size <= maxWords && start + size <= content.length; size++) {
      const { token, i: to } = content[start + size - 1];
      if (token.isSwitch || token.used) break;
      text += token.text;
      const key = soundKey(text);
      const digits = key.replace(/\D/g, '');
      const hits: { entry: Entry; value: number }[] = [];
      for (const entry of entries) {
        if (!key || Math.abs(size - entry.words) > 2) continue;
        const longest = Math.max(key.length, entry.key.length);
        if (Math.abs(key.length - entry.key.length) > longest * 0.2) continue;
        // Los números no se parecen entre sí: "2 oclusales" no es "3 oclusales".
        if (digits !== entry.key.replace(/\D/g, '')) continue;
        const score = soundSimilarity(key, entry.key);
        if (score < minScore(entry.key.length)) continue;
        // Cuánto explica de la frase, castigando lo que no coincide.
        hits.push({ entry, value: longest * (score - (1 - score) * 3) });
      }
      if (hits.length > 0) candidates.push({ from: content[start].i, to, best: Math.max(...hits.map((hit) => hit.value)), hits });
    }
  }
  const spans: Span[] = [];
  for (const { from, to, best, hits } of candidates.sort((a, b) => b.best - a.best)) {
    if (tokens.slice(from, to + 1).some((token) => token.used)) continue;
    const top = hits.filter((hit) => hit.value >= best - 0.01);
    for (let i = from; i <= to; i++) tokens[i].used = true;
    spans.push({ from, to, meanings: top.map((hit) => hit.entry.meaning), ask: top.every((hit) => hit.entry.ask), on: tokens[from].on });
  }
  return spans.sort((a, b) => a.from - b.from);
}

/**
 * El paciente y el doctor nombrados en la frase. Marca esas palabras como usadas, para que un
 * apellido no se tome por un estudio ni la cédula por piezas. El nombre termina donde empieza un
 * estudio u otra cosa conocida: "doctora Yanina Betancourt panorámica".
 */
function takePeople(tokens: Token[], isStudy: (text: string) => boolean): { people: SpokenPerson[]; removed: PersonRole[]; withoutDoctor: boolean; asked: string | null } {
  const found = new Map<PersonRole, { names: string[]; document: string; phone: string }>();
  const removed: PersonRole[] = [];
  let withoutDoctor = false;
  const personOf = (role: PersonRole) => {
    const person = found.get(role) ?? { names: [], document: '', phone: '' };
    found.set(role, person);
    return person;
  };
  const markUsed = (from: number, to: number) => { for (let i = from; i < to; i++) tokens[i].used = true; };

  for (let i = 0; i < tokens.length; i++) {
    const word = tokens[i].text;
    if (tokens[i].used || !isPersonWord(word)) continue;
    const role: PersonRole = DOCTOR_WORDS.has(word) ? 'doctor' : 'patient';
    if (role === 'doctor' && tokens[i - 1]?.text === 'sin') { markUsed(i - 1, i + 1); withoutDoctor = true; continue; }

    // ── Un número: cédula o teléfono ──
    let at = i + 1;
    while (at < tokens.length && (NAME_LINKS.has(tokens[at].text) || ['identidad', 'numero', 'la', 'el'].includes(tokens[at].text))) at++;
    let end = at;
    let digits = '';
    while (end < tokens.length && (/^\d+$/.test(tokens[end].text) || (digits && tokens[end].text === 'guion'))) {
      digits += tokens[end].text.replace(/\D/g, '');
      end++;
    }
    if (role === 'patient' && (PHONE_WORDS.has(word) ? digits.length >= 8 : digits.length >= 6 && digits.length <= 9)) {
      if (PHONE_WORDS.has(word)) personOf('patient').phone = digits;
      else personOf('patient').document = digits;
      markUsed(i, end);
      continue;
    }
    if (DOCUMENT_WORDS.has(word) || PHONE_WORDS.has(word)) continue;

    // ── Un nombre ──
    let start = i + 1;
    while (start < tokens.length && (NAME_LINKS.has(tokens[start].text) || isPersonWord(tokens[start].text))) start++;
    const name: string[] = [];
    let stop = start;
    for (; stop < tokens.length && name.length < 7; stop++) {
      const { text, isSwitch } = tokens[stop];
      const next = tokens[stop + 1]?.text;
      // "Dos Santos" llega como "2 santos".
      if (text === '2' && next && /^[a-z]/.test(next)) { name.push('dos'); continue; }
      if (['de', 'del', 'la', 'las', 'los'].includes(text) && (text.startsWith('de') || name.length > 0)) { name.push(text); continue; }
      if (isSwitch || NOT_NAMES.has(text) || FILLERS.has(text) || isPersonWord(text) || !/^[a-z]+$/.test(text)
        || DELIVERY_CUES.has(text) || CHANNEL_CUES.has(text) || SEDE_CUES.has(text)) break;
      if (isStudy(text) || (next && isStudy(text + next))) break;
      name.push(text);
    }
    while (name.length > 0 && ['de', 'del', 'la', 'las', 'los', 'dos'].includes(name[name.length - 1])) { name.pop(); stop--; }
    if (name.length === 0) {
      // "Sacá el doctor".
      if (tokens.some((t, j) => j < i && OFF_WORDS.has(t.text)) && !tokens[i].on) { tokens[i].used = true; removed.push(role); }
      continue;
    }
    markUsed(i, stop);
    // "No es el doctor Pérez, es el doctor Gómez": el negado se saltea.
    if (tokens[start].on) personOf(role).names.push(name.join(' '));
    i = stop - 1;
  }

  const spoken = tokens.filter((t) => !STOPWORDS.has(t.text) && !t.isSwitch).map((t) => t.text);
  const only = spoken.length === 1 && isPersonWord(spoken[0]) ? spoken[0] : null;
  return {
    people: [...found].map(([role, { names, document, phone }]) => ({ role, names: names.length > 0 ? [names.join(' ')] : [], document, phone })),
    removed: removed.filter((role) => !found.has(role)),
    withoutDoctor,
    asked: !only || found.size > 0 || removed.length > 0 || withoutDoctor || PHONE_WORDS.has(only) ? null
      : DOCTOR_WORDS.has(only) ? 'doctor' : DOCUMENT_WORDS.has(only) ? 'cedula' : 'paciente',
  };
}

const UNDO = /^(deshacer|deshace|deshaz|deshacelo|deshazlo|(volver|volve|vuelve) atras|(borra|saca|quita) (eso|lo ultimo|el ultimo|la ultima))$/;
const STOP = /^(parar|para|detener|detene|deten|terminar|termina|apagar|apaga|fin)( el| del)? (dictado|microfono)$/;
const SAVE = /^(guarda|guardar|guardalo|guardala|confirma|confirmar)( la| el)?( orden| borrador)?$/;

/** "Aclaración, traer estudios previos" → el campo y lo que sigue, tal como se dijo. */
function parseTextField(text: string, index: DictationIndex): { entry: TextEntry; value: string } | null {
  const raw = text.trim().split(/\s+/);
  const words = raw.map((word) => normalizeSpeech(word));
  let start = 0;
  while (start < words.length && (STOPWORDS.has(words[start]) || FILLERS.has(words[start]) || ON_WORDS.has(words[start]))) start++;
  let best: { entry: TextEntry; end: number } | null = null;
  let said = '';
  let count = 0;
  for (let i = start; i < words.length && count < 7; i++) {
    if (!words[i] || STOPWORDS.has(words[i])) continue;
    said += words[i];
    count++;
    const key = soundKey(said);
    for (const entry of index.texts) {
      if (count !== entry.words) continue;
      const score = soundSimilarity(key, entry.key);
      if (score >= 0.85 && (!best || entry.words > best.entry.words)) best = { entry, end: i + 1 };
    }
  }
  if (!best) return null;
  // "La marca del implante es Straumann": el "es" no es parte del dato.
  const from = words[best.end] === 'es' ? best.end + 1 : best.end;
  return { entry: best.entry, value: raw.slice(from).join(' ').replace(/^[\s:,.-]+/, '').trim() };
}

export function parseStudyOrderPhrase(text: string, index: DictationIndex, current: DictationCurrent, context: DictationContext): DictationResult {
  const normalized = normalizeSpeech(text);
  const result: DictationResult = {
    command: null, edits: [], questions: [], leftover: '', people: [], mentionsPerson: false, bareSection: null, context: { ...context, awaitingText: null },
  };
  if (!normalized) return { ...result, context };

  if (UNDO.test(normalized)) return { ...result, command: 'undo' };
  if (STOP.test(normalized)) return { ...result, command: 'stop' };
  if (SAVE.test(normalized)) return { ...result, command: 'save' };

  // ── Campos de texto ──
  const writeText = (code: string, value: string, isDate: boolean) => {
    if (code === NOTES_FIELD) { result.edits.push({ kind: 'notes', value }); return; }
    const written = isDate ? parseSpokenDate(normalizeSpeech(value), 'future') : value;
    if (written) result.edits.push({ kind: 'text', code, value: written });
    else result.leftover = text.trim();
  };
  const field = parseTextField(text, index);
  if (field) {
    if (field.value) writeText(field.entry.code, field.value, field.entry.isDate);
    else result.context.awaitingText = field.entry.code;
    return result;
  }
  if (isPersonField(context.awaitingText)) {
    // "Paciente" … "Ximena Pérez". Si mientras tanto se siguió con otra cosa, vale eso.
    const before = { ...context, awaitingText: null };
    const asPerson = () => parseStudyOrderPhrase(`${context.awaitingText} ${text}`, index, current, before);
    if (normalized.replace(/\D/g, '').length >= 6) return asPerson();
    const other = parseStudyOrderPhrase(text, index, current, before);
    return understoodNothing(other) ? asPerson() : other;
  }
  if (context.awaitingText) {
    const isDate = index.texts.some((entry) => entry.code === context.awaitingText && entry.isDate);
    writeText(context.awaitingText, text.trim(), isDate);
    return result;
  }

  const tokens = tokenize(normalized);
  const has = (words: Set<string>) => tokens.some((token) => words.has(token.text));
  const { people, removed, withoutDoctor, asked } = takePeople(tokens, (word) => index.studyKeys.has(soundKey(word)));
  result.people = people;
  if (asked) { result.context.awaitingText = asked; return result; }
  // Nombrado sin decir quién es: los números de la frase no son piezas ("cédula 12…", "tiene 36 años").
  result.mentionsPerson = tokens.some((t) => !t.used && isPersonWord(t.text) && (t.text !== 'telefono' || /\d{3}/.test(normalized)));
  const hasSedeCue = has(SEDE_CUES);
  /** "Llegó por WhatsApp y se entrega impreso": manda la palabra más cercana hacia atrás. */
  const cueAt = (at: number): 'delivery' | 'channel' | null => {
    const cue = (token: Token) => (DELIVERY_CUES.has(token.text) ? 'delivery' : CHANNEL_CUES.has(token.text) ? 'channel' : null);
    for (let i = at - 1; i >= 0; i--) { const found = cue(tokens[i]); if (found) return found; }
    for (let i = at + 1; i < tokens.length; i++) { const found = cue(tokens[i]); if (found) return found; }
    return null;
  };

  const spans = findSpans(tokens, index.entries);
  const heardOf = (span: Span) => tokens.slice(span.from, span.to + 1).map((t) => t.text).join(' ');
  const contentCount = (list: Token[]) => list.filter((t) => !t.isSwitch && !STOPWORDS.has(t.text) && !FILLERS.has(t.text)).length;

  // ── Primera pasada: en qué sección se está en cada parte de la frase ──
  const anchors: { at: number; section: string; serviceId: string | null }[] = [];
  for (const span of spans) {
    const sections = ofKind(span.meanings, 'section');
    const services = ofKind(span.meanings, 'service');
    if (sections.length > 0) anchors.push({ at: span.from, section: sections[0].section, serviceId: null });
    else if (services.length === 1 && span.meanings.length === 1) anchors.push({ at: span.from, section: services[0].section, serviceId: services[0].serviceId });
  }
  /** Lo último nombrado antes de `at`; si no hay, lo primero después. */
  const nearest = (at: number, accepts: (anchor: (typeof anchors)[number]) => boolean = () => true) =>
    [...anchors].reverse().find((anchor) => anchor.at < at && accepts(anchor)) ?? anchors.find((anchor) => anchor.at > at && accepts(anchor));

  const edits: DictationEdit[] = removed.map((role) => (role === 'patient' ? { kind: role, patient: null } : { kind: role, doctor: null }));
  if (withoutDoctor) edits.push({ kind: 'withoutDoctor' });
  let entities = edits.length + people.length;
  let lastSection: string | null = null;
  let lastService: string | null = null;
  let namedSection: string | null = null;

  const choiceOf = (meaning: Meaning, on: boolean): DictationChoice => {
    switch (meaning.kind) {
      case 'service':
        return {
          label: index.serviceNames.get(meaning.serviceId) ?? '', detail: index.sectionNames.get(meaning.section),
          edits: [{ kind: 'service', serviceId: meaning.serviceId, on }],
        };
      case 'option':
        return {
          label: meaning.option.label, detail: index.serviceNames.get(meaning.serviceId),
          edits: [{ kind: 'option', serviceId: meaning.serviceId, group: meaning.option.group_code ?? '', code: meaning.option.code, on }],
        };
      case 'sectionOption':
        return {
          label: meaning.option.label, detail: index.sectionNames.get(meaning.section),
          edits: [{ kind: 'sectionOption', section: meaning.section, group: meaning.option.group_code ?? '', code: meaning.option.code, on }],
        };
      case 'delivery': return { label: null, edits: [{ kind: 'delivery', code: meaning.code, on }] };
      case 'channel': return { label: null, edits: [{ kind: 'channel', channel: meaning.channel }] };
      case 'sede': return { label: index.sedeNames.get(meaning.sedeId) ?? '', edits: [{ kind: 'sede', sedeId: meaning.sedeId }] };
      case 'section': return { label: index.sectionNames.get(meaning.section) ?? '', edits: [] };
    }
  };

  /** Solo se marcan opciones de estudios ya elegidos o nombrados en esta misma frase. */
  const spokenServices = new Set(anchors.flatMap((anchor) => (anchor.serviceId ? [anchor.serviceId] : [])));
  const pickOption = <T extends { serviceId: string }>(options: T[], at: number): T[] => {
    const usable = options.filter((o) => spokenServices.has(o.serviceId) || current.serviceIds.has(o.serviceId));
    if (usable.length <= 1) return usable;
    const near = nearest(at, (anchor) => usable.some((o) => o.serviceId === anchor.serviceId))?.serviceId
      ?? usable.find((o) => o.serviceId === context.serviceId)?.serviceId;
    return near ? usable.filter((o) => o.serviceId === near) : usable;
  };

  // "Panorámica no": el "no" del final niega lo único que se nombró.
  const trailingNo = spans.length === 1 && tokens.length > 1 && tokens[tokens.length - 1].text === 'no';

  for (const span of spans) {
    let on = trailingNo ? false : span.on;
    let meanings = [...new Map(span.meanings.map((m) => [JSON.stringify(m), m])).values()];
    const section = nearest(span.from)?.section ?? (context.explicit ? context.section : null);

    // Una opción de la sección en curso le gana a un estudio de otra ("implante", "ATM" en Cone Beam).
    const sectionOptions = ofKind(meanings, 'sectionOption').filter((m) => m.section === (section ?? context.section));
    meanings = sectionOptions.length > 0 ? sectionOptions : [
      ...meanings.filter((m) => m.kind !== 'option' && m.kind !== 'sectionOption'),
      ...pickOption(ofKind(meanings, 'option'), span.from),
    ];

    // Envío, canal y sede comparten palabras: deciden "se entrega por" y "llegó por".
    const isWholePhrase = contentCount(tokens.slice(span.from, span.to + 1)) >= contentCount(tokens);
    const cue = cueAt(span.from);
    const hasDelivery = meanings.some((m) => m.kind === 'delivery');
    meanings = meanings.filter((m) => {
      if (m.kind === 'sede') return hasSedeCue || (!m.partial && isWholePhrase);
      if (m.kind === 'channel') return cue === 'channel' || (cue === null && isWholePhrase);
      return true;
    });
    if (hasDelivery && cue === 'channel' && meanings.some((m) => m.kind === 'channel')) meanings = ofKind(meanings, 'channel');

    const services = ofKind(meanings, 'service');
    const sections = ofKind(meanings, 'section');
    if (sections.length > 0) {
      // "Tomografía" es la sección, salvo que se esté en la que tiene un estudio con ese nombre.
      const own = services.find((m) => m.section === (nearest(span.from)?.section ?? context.section));
      if (!own) {
        namedSection = sections[0].section;
        lastSection = namedSection;
        continue;
      }
      meanings = [own];
    } else if (services.length > 1) {
      const chosen = services.filter((m) => current.serviceIds.has(m.serviceId));
      const here = services.filter((m) => m.section === section);
      if (!on && chosen.length > 0) meanings = chosen;
      else if (here.length > 0) meanings = here;
    }
    if (meanings.length === 0) {
      for (let i = span.from; i <= span.to; i++) tokens[i].used = false;
      continue;
    }

    entities++;
    if (meanings.length > 1) {
      const isEmail = meanings.every((m) => m.kind === 'delivery' || m.kind === 'channel');
      result.questions.push({ kind: isEmail ? 'emailUse' : 'which', heard: heardOf(span), choices: meanings.map((m) => choiceOf(m, on)) });
      continue;
    }
    const [only] = meanings;
    if (only.kind === 'service' || only.kind === 'option' || only.kind === 'sectionOption') {
      lastSection = only.section;
      if (only.kind !== 'sectionOption') lastService = only.serviceId;
      // "No, Ricketts" y "no Ricketts" llegan igual: si ya estaba, es para sacarlo.
      // "Frontal sin análisis".
      if (only.kind !== 'service' && tokens[span.from - 1]?.text === 'sin') { on = false; tokens[span.from - 1].used = true; }
      if (on && only.kind === 'service' && tokens[span.from - 1]?.text === 'no' && current.serviceIds.has(only.serviceId)) on = false;
    }
    const choice = choiceOf(only, on);
    if (span.ask) result.questions.push({ kind: 'confirm', heard: heardOf(span), choices: [choice] });
    else edits.push(...choice.edits);
  }

  // ── Espesores: "0,75" llega como "0 75", "075" o "0 coma 75" ──
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].used) continue;
    const rest = tokens.slice(i, i + 4).map((t) => (t.used ? '|' : t.text)).join(' ');
    const decimal = rest.match(/^0 ?(?:coma |punto )?(\d{1,2})(?: ?(?:mm|milimetros?))?(?= |$)/);
    const oneAndHalf = rest.match(/^(?:1|uno) (?:(?:coma |punto )?5|y medio)(?: ?(?:mm|milimetros?))?(?= |$)/);
    const match = decimal ?? oneAndHalf ?? rest.match(/^(?:1|uno?) ?(?:mm|milimetros?)(?= |$)/);
    if (!match) continue;
    const value = decimal ? String(Number(`0.${decimal[1]}`)) : oneAndHalf ? '1.5' : '1';
    const [found] = pickOption(index.thicknesses.filter((th) => th.value === value), i);
    if (!found) continue;
    const size = match[0].split(' ').length;
    for (let j = i; j < i + size; j++) tokens[j].used = true;
    entities++;
    edits.push({ kind: 'option', serviceId: found.serviceId, group: found.option.group_code ?? '', code: found.option.code, on: tokens[i].on });
    lastService = found.serviceId;
    lastSection = index.serviceSection.get(found.serviceId) ?? lastSection;
  }

  // ── Piezas: solo si se habla de piezas, de un estudio con odontograma, o si no hay nada más ──
  const hasToothWord = has(TOOTH_WORDS);
  const onlyNumbers = tokens.every((t) => t.used || t.isSwitch || STOPWORDS.has(t.text) || FILLERS.has(t.text) || /^\d+$/.test(t.text) || t.text === 'hasta');
  const hasRegion = anchors.some((anchor) => index.regionSections.includes(anchor.section));
  if (!result.mentionsPerson && (hasToothWord || onlyNumbers || hasRegion)) {
    /** El odontograma de una pieza quitada: "no es el 36, es el 46" va al mismo. */
    let corrected: string | null = null;
    const sectionsFor = (at: number, teeth: string[], on: boolean): string[] => {
      const named = nearest(at, (anchor) => index.regionSections.includes(anchor.section))?.section;
      if (named) return [named];
      if (!on) {
        const marked = index.regionSections.filter((s) => teeth.some((tooth) => current.teeth[s]?.includes(tooth)));
        if (marked.length > 0) return marked;
      }
      if (corrected) return [corrected];
      if (context.section && index.regionSections.includes(context.section)) return [context.section];
      const started = index.regionSections.filter((s) => (current.teeth[s] ?? []).length > 0
        || (index.servicesOf.get(s) ?? []).some((id) => current.serviceIds.has(id)));
      return started.length === 1 ? started : index.regionSections;
    };
    const addTeeth = (at: number, on: boolean, variants: string[][], heard: string, isOnly: boolean) => {
      const sections = sectionsFor(at, variants[0], on);
      if (sections.length === 0) return;
      entities++;
      if (!on) corrected = sections[0];
      if (sections.length === 1) lastSection = sections[0];
      const mode = !on ? 'remove' as const : isOnly ? 'set' as const : 'add' as const;
      const choices = sections.flatMap((section) => variants.map((teeth): DictationChoice => ({
        label: null,
        detail: sections.length > 1 ? index.sectionNames.get(section) : undefined,
        edits: [{ kind: 'teeth', section, teeth, mode }],
      })));
      if (variants.length > 1) result.questions.push({ kind: 'teethRange', heard, choices });
      else if (choices.length === 1 || !on) edits.push(...choices.flatMap((choice) => choice.edits));
      else {
        // "36 y 37" sin saber dónde van es una sola pregunta.
        const open = result.questions.find((q) => q.kind === 'teethSection');
        if (!open) result.questions.push({ kind: 'teethSection', heard, choices });
        else {
          open.heard += `, ${heard}`;
          open.choices.forEach((choice, i) => { choice.edits = mergeTeeth([...choice.edits, ...choices[i].edits]); });
        }
      }
    };

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.used) continue;
      const isArticle = ['el', 'la', 'las', 'los'].includes(tokens[i - 1]?.text);
      const before = tokens[isArticle ? i - 2 : i - 1]?.text;
      const on = before === 'no' ? false : token.on;
      const isOnly = before === 'solo' || before === 'solamente';
      const next = tokens[i + 1];
      // "Pieza 3 6": dígito por dígito.
      if (hasToothWord && next && !next.used && /^\d$/.test(token.text) && /^\d$/.test(next.text) && ALL_TEETH.has(token.text + next.text)) {
        token.used = next.used = true;
        addTeeth(i, on, [[token.text + next.text]], `${token.text}${next.text}`, isOnly);
        continue;
      }
      if (ALL_TEETH.has(token.text)) {
        token.used = true;
        const link = next && ['a', 'al', 'hasta'].includes(next.text) ? (['el', 'la'].includes(tokens[i + 2]?.text) ? 3 : 2) : 0;
        const end = link ? tokens[i + link] : undefined;
        const range = end && !end.used && ALL_TEETH.has(end.text) ? teethBetween(token.text, end.text) : null;
        if (end && range) end.used = true;
        addTeeth(i, on, [range ?? [token.text]], end && range ? `${token.text} ${next.text} ${end.text}` : token.text, isOnly);
        continue;
      }
      // "1417", "3637": el navegador pega los números.
      const glued = /^(\d\d){2,}$/.test(token.text) ? token.text.match(/\d\d/g) ?? [] : [];
      if (glued.length > 0 && glued.every((tooth) => ALL_TEETH.has(tooth))) {
        token.used = true;
        const range = glued.length === 2 ? teethBetween(glued[0], glued[1]) : null;
        addTeeth(i, on, range && range.length > 2 ? [range, glued] : [glued], token.text, isOnly);
      }
    }
  }

  // ── Lo que quedó sin entender ──
  const loose = tokens.filter((t) => !t.used && !t.isSwitch && !STOPWORDS.has(t.text) && !FILLERS.has(t.text)
    && !DELIVERY_CUES.has(t.text) && !CHANNEL_CUES.has(t.text) && !SEDE_CUES.has(t.text));
  result.leftover = loose.map((t) => t.text).join(' ');
  const known = contentCount(tokens.filter((t) => t.used));

  // Un solo nombre suelto en medio de una charla: se pregunta en vez de agregarlo.
  const merged = mergeTeeth(edits);
  if (entities === 1 && merged.length > 0 && loose.length > 2 && known / (known + loose.length) < 0.4) {
    result.questions.push({ kind: 'confirm', heard: text.trim(), choices: [{ label: null, edits: merged }] });
  } else {
    result.edits = merged;
  }

  if (namedSection && entities === 0) {
    if (loose.length > 2) return result;
    result.bareSection = namedSection;
    const ids = index.servicesOf.get(namedSection) ?? [];
    if (ids.length > 1 && ids.length <= 6) {
      result.questions.push({
        kind: 'which', heard: index.sectionNames.get(namedSection) ?? '',
        choices: ids.map((serviceId) => ({ label: index.serviceNames.get(serviceId) ?? '', edits: [{ kind: 'service', serviceId, on: true }] })),
      });
    }
  }
  if (lastSection) {
    result.context = {
      section: lastSection,
      explicit: namedSection === lastSection || (context.explicit && context.section === lastSection),
      serviceId: lastService ?? (lastSection === context.section ? context.serviceId : null),
      awaitingText: null,
    };
  }
  return result;
}

/** "36 y 37" son dos menciones y un solo cambio. Lo repetido ("crickets… rickets…") va una vez. */
function mergeTeeth(edits: DictationEdit[]): DictationEdit[] {
  const merged: DictationEdit[] = [];
  for (const edit of edits) {
    const last = merged[merged.length - 1];
    if (edit.kind === 'teeth' && last?.kind === 'teeth' && last.section === edit.section
      && (last.mode === edit.mode || (last.mode === 'set' && edit.mode === 'add'))) {
      merged[merged.length - 1] = { ...last, teeth: [...new Set([...last.teeth, ...edit.teeth])] };
    } else if (!merged.some((other) => JSON.stringify(other) === JSON.stringify(edit))) merged.push(edit);
  }
  return merged;
}

const understoodNothing = (result: DictationResult) => !result.command && result.edits.length === 0 && result.questions.length === 0
  && result.people.length === 0 && !result.mentionsPerson && !result.bareSection && !result.context.awaitingText;

/**
 * Una frase con las otras versiones que propone el navegador: se prueban solo si de la primera no se
 * entendió nada ("mesita MC" | "MC namara"), y tienen que explicar casi toda la frase.
 */
export function interpretStudyOrderPhrase(
  text: string, alternatives: string[], index: DictationIndex, current: DictationCurrent, context: DictationContext,
): DictationResult {
  const first = parseStudyOrderPhrase(text, index, current, context);
  if (first.people.length > 0) {
    // El buscador compara con todas las versiones: "Etcheverry" puede venir en la segunda.
    const others = alternatives.map((alternative) => parseStudyOrderPhrase(alternative, index, current, context).people);
    const people = first.people.map((person) => ({
      ...person,
      names: [...new Set([...person.names, ...others.flatMap((list) => list.find((p) => p.role === person.role)?.names ?? [])])],
    }));
    return { ...first, people };
  }
  if (!understoodNothing(first)) return first;
  for (const alternative of alternatives) {
    const other = parseStudyOrderPhrase(alternative, index, current, context);
    if (!understoodNothing(other) && !other.command && !other.mentionsPerson && other.people.length === 0 && other.leftover.split(' ').filter(Boolean).length <= 1) return other;
  }
  return first;
}
