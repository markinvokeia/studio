/**
 * Lo que comparten los dictados de formularios (orden de estudio, solicitud de laboratorio): cómo
 * suena una palabra, cómo se parte una frase, cómo se encuentran nombres del catálogo dentro de ella,
 * las piezas (FDI) y a qué persona se nombró. Sin React y sin catálogo: cada formulario arma su
 * vocabulario y decide qué hacer con lo encontrado.
 */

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
export const minScore = (length: number) => (length <= 4 ? 1 : length <= 6 ? 0.83 : 0.8);

// ── Vocabulario común ────────────────────────────────────────────────────────

/** Palabras que no cambian lo que se pide: no cuentan al comparar nombres. */
export const STOPWORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'lo', 'al', 'a', 'en', 'con', 'y', 'e', 'o', 'u', 'por', 'para', 'que', 'se', 'le']);
/** Relleno de cualquier dictado: no cuenta como "no entendido" ni como charla. Cada formulario suma los suyos. */
export const BASE_FILLERS = [
  'bueno', 'este', 'esta', 'eh', 'em', 'mm', 'ah', 'ahi', 'aca', 'ver', 'dale', 'ok', 'listo', 'si', 'no', 'tambien', 'ademas', 'favor',
  'un', 'una', 'uno', 'unas', 'unos', 'quiero', 'quiere', 'necesita', 'necesito', 'pide', 'piden', 'hacer', 'hacerle', 'tiene',
  'pieza', 'piezas', 'diente', 'dientes', 'muela', 'muelas', 'numero', 'solo', 'solamente', 'milimetro', 'milimetros', 'luego', 'despues',
  'entonces', 'perdon',
] as const;
export const TOOTH_WORDS = new Set(['pieza', 'piezas', 'diente', 'dientes', 'muela', 'muelas']);
export const PATIENT_WORDS = new Set(['paciente', 'apellido', 'nombre']);
export const DOCTOR_WORDS = new Set(['doctor', 'doctora', 'dr', 'dra', 'odontologo', 'odontologa', 'derivante']);
export const DOCUMENT_WORDS = new Set(['cedula', 'documento', 'ci']);
export const PHONE_WORDS = new Set(['telefono', 'celular']);
export const isPersonWord = (word: string) => PATIENT_WORDS.has(word) || DOCTOR_WORDS.has(word) || DOCUMENT_WORDS.has(word) || PHONE_WORDS.has(word);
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
export const OFF_WORDS = new Set(['saca', 'sacale', 'sacar', 'saque', 'sacame', 'quita', 'quitale', 'quitar', 'quite', 'borra', 'borrar', 'borrale', 'elimina', 'eliminar']);
export const ON_WORDS = new Set([
  'es', 'son', 'era', 'eran', 'sino', 'agrega', 'agregale', 'agregar', 'agregue', 'pone', 'pon', 'ponle', 'ponele', 'poner',
  'suma', 'sumale', 'anade', 'anadele', 'anadir', 'marcale', 'mejor', 'va', 'van', 'lleva',
]);
/** "No" seguido de una de estas niega lo que viene: "no es el 36". */
const NEGATED = new Set(['es', 'era', 'son', 'eran', 'va', 'van', 'lleva', 'quiero', 'quiere']);
/** "Cambia Ricketts por McNamara". */
const SWAP_WORDS = new Set(['cambia', 'cambiar', 'cambiale', 'cambie', 'reemplaza', 'reemplazar']);

export const contentWords = (normalized: string) => normalized.replace(/\//g, ' ').split(' ').filter((w) => w && !STOPWORDS.has(w));

export const UNDO_PHRASE = /^(deshacer|deshace|deshaz|deshacelo|deshazlo|(volver|volve|vuelve) atras|(borra|saca|quita) (eso|lo ultimo|el ultimo|la ultima))$/;
export const STOP_PHRASE = /^(parar|para|detener|detene|deten|terminar|termina|apagar|apaga|fin)( el| del)? (dictado|microfono)$/;

// ── Frases ───────────────────────────────────────────────────────────────────

export interface Token {
  text: string;
  /** Palabra que pasa de agregar a quitar, o al revés: separa nombres. */
  isSwitch: boolean;
  on: boolean;
  used: boolean;
}

export function tokenize(normalized: string): Token[] {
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

/** Un nombre del vocabulario de un formulario, y lo que significa. */
export interface VocabularyEntry<M> {
  key: string;
  words: number;
  meaning: M;
  /** Suena a una palabra común ("stranger" → Steiner): se pregunta antes de agregarlo. */
  ask: boolean;
}

export interface Span<M> { from: number; to: number; meanings: M[]; ask: boolean; on: boolean }

/** Agrega un nombre dicho al vocabulario, sin repetir (clave + significado). */
export function vocabularyAdder<M>(entries: VocabularyEntry<M>[], normalize: (text: string) => string) {
  const seen = new Set<string>();
  return (spoken: string, meaning: M, ask = false) => {
    const words = contentWords(normalize(spoken));
    const key = soundKey(words.join(''));
    const id = `${key}|${JSON.stringify(meaning)}`;
    if (!key || seen.has(id)) return;
    seen.add(id);
    entries.push({ key, words: words.length, meaning, ask });
  };
}

/** Los nombres del vocabulario dentro de la frase: gana el más largo y parecido, sin superponerse. */
export function findSpans<M>(tokens: Token[], entries: VocabularyEntry<M>[]): Span<M>[] {
  const content = tokens.map((token, i) => ({ token, i })).filter(({ token }) => token.isSwitch || !STOPWORDS.has(token.text));
  const maxWords = entries.reduce((max, e) => Math.max(max, e.words), 0) + 2;
  const candidates: { from: number; to: number; best: number; hits: { entry: VocabularyEntry<M>; value: number }[] }[] = [];
  for (let start = 0; start < content.length; start++) {
    if (content[start].token.used) continue;
    let text = '';
    for (let size = 1; size <= maxWords && start + size <= content.length; size++) {
      const { token, i: to } = content[start + size - 1];
      if (token.isSwitch || token.used) break;
      text += token.text;
      const key = soundKey(text);
      const digits = key.replace(/\D/g, '');
      const hits: { entry: VocabularyEntry<M>; value: number }[] = [];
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
  const spans: Span<M>[] = [];
  for (const { from, to, best, hits } of candidates.sort((a, b) => b.best - a.best)) {
    if (tokens.slice(from, to + 1).some((token) => token.used)) continue;
    const top = hits.filter((hit) => hit.value >= best - 0.01);
    for (let i = from; i <= to; i++) tokens[i].used = true;
    spans.push({ from, to, meanings: top.map((hit) => hit.entry.meaning), ask: top.every((hit) => hit.entry.ask), on: tokens[from].on });
  }
  return spans.sort((a, b) => a.from - b.from);
}

// ── Personas ─────────────────────────────────────────────────────────────────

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

/** Los cambios de persona que comparten los formularios. */
export type PersonEdit =
  /** Elegido en la búsqueda. Null: quitarlo. */
  | { kind: 'patient'; patient: DictationPatient | null }
  | { kind: 'doctor'; doctor: { id: string; name: string } | null }
  /** No está en la clínica: abre el alta con lo dicho. */
  | { kind: 'register'; role: PersonRole; name: string; document: string; phone: string };

/** `awaitingText` tras decir solo "paciente", "cédula" o "doctor": la palabra que le falta a la próxima frase. */
export const PERSON_FIELDS = ['paciente', 'cedula', 'doctor'] as const;
export type PersonField = (typeof PERSON_FIELDS)[number];
export const isPersonField = (field: string | null): field is PersonField => PERSON_FIELDS.some((f) => f === field);

export interface PeopleInPhrase {
  people: SpokenPerson[];
  removed: PersonRole[];
  withoutDoctor: boolean;
  /** Se dijo solo "paciente", "cédula" o "doctor". */
  asked: PersonField | null;
}

/**
 * El paciente y el doctor nombrados en la frase. Marca esas palabras como usadas, para que un
 * apellido no se tome por un dato del catálogo ni la cédula por piezas. El nombre termina donde
 * empieza otra cosa conocida (`isBoundary`): "doctora Yanina Betancourt panorámica".
 */
export function takePeople(
  tokens: Token[],
  { fillers, isBoundary }: { fillers: ReadonlySet<string>; isBoundary: (text: string, next: string | undefined) => boolean },
): PeopleInPhrase {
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
      if (isSwitch || NOT_NAMES.has(text) || fillers.has(text) || isPersonWord(text) || !/^[a-z]+$/.test(text)) break;
      if (isBoundary(text, next)) break;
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

// ── Piezas (FDI) ─────────────────────────────────────────────────────────────

const ARCHES = [
  [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
  [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
  [55, 54, 53, 52, 51, 61, 62, 63, 64, 65],
  [85, 84, 83, 82, 81, 71, 72, 73, 74, 75],
].map((arch) => arch.map(String));
export const ALL_TEETH = new Set(ARCHES.flat());

/** De una pieza a otra siguiendo la arcada; null si están en arcadas distintas. */
export function teethBetween(from: string, to: string): string[] | null {
  const arch = ARCHES.find((a) => a.includes(from) && a.includes(to));
  if (!arch) return null;
  const [start, end] = [arch.indexOf(from), arch.indexOf(to)].sort((a, b) => a - b);
  return arch.slice(start, end + 1);
}

/** Piezas dichas en un lugar de la frase. `variants`: más de una lectura posible ("1417"). */
export interface SpokenTeeth {
  at: number;
  on: boolean;
  variants: string[][];
  heard: string;
  /** "Solo la 36". */
  isOnly: boolean;
}

/**
 * Las piezas que quedan sin usar en la frase: sueltas, en rango ("del 14 al 17"), dígito por dígito
 * con "pieza" adelante ("pieza 3 6") o pegadas por el navegador ("3637").
 */
export function scanTeeth(tokens: Token[], hasToothWord: boolean, onTeeth: (teeth: SpokenTeeth) => void) {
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
      onTeeth({ at: i, on, variants: [[token.text + next.text]], heard: `${token.text}${next.text}`, isOnly });
      continue;
    }
    if (ALL_TEETH.has(token.text)) {
      token.used = true;
      const link = next && ['a', 'al', 'hasta'].includes(next.text) ? (['el', 'la'].includes(tokens[i + 2]?.text) ? 3 : 2) : 0;
      const end = link ? tokens[i + link] : undefined;
      const range = end && !end.used && ALL_TEETH.has(end.text) ? teethBetween(token.text, end.text) : null;
      if (end && range) end.used = true;
      onTeeth({ at: i, on, variants: [range ?? [token.text]], heard: end && range ? `${token.text} ${next.text} ${end.text}` : token.text, isOnly });
      continue;
    }
    // "1417", "3637": el navegador pega los números.
    const glued = /^(\d\d){2,}$/.test(token.text) ? token.text.match(/\d\d/g) ?? [] : [];
    if (glued.length > 0 && glued.every((tooth) => ALL_TEETH.has(tooth))) {
      token.used = true;
      const range = glued.length === 2 ? teethBetween(glued[0], glued[1]) : null;
      onTeeth({ at: i, on, variants: range && range.length > 2 ? [range, glued] : [glued], heard: token.text, isOnly });
    }
  }
}

// ── Campos de texto ──────────────────────────────────────────────────────────

/** El nombre de un campo de texto libre dentro del vocabulario de un formulario. */
export interface TextFieldEntry { key: string; words: number; code: string; isDate: boolean }

/** Agrega una forma de nombrar un campo de texto. */
export function textFieldEntry(spoken: string, code: string, isDate: boolean, normalize: (text: string) => string): TextFieldEntry {
  const words = contentWords(normalize(spoken));
  return { key: soundKey(words.join('')), words: words.length, code, isDate };
}

/**
 * "Aclaración, traer estudios previos" → el campo y lo que sigue, tal como se dijo. El nombre del
 * campo tiene que estar al principio (después de relleno).
 */
export function parseTextField(
  text: string, entries: TextFieldEntry[], fillers: ReadonlySet<string>, normalize: (text: string) => string,
): { entry: TextFieldEntry; value: string } | null {
  const raw = text.trim().split(/\s+/);
  const words = raw.map((word) => normalize(word));
  let start = 0;
  while (start < words.length && (STOPWORDS.has(words[start]) || fillers.has(words[start]) || ON_WORDS.has(words[start]))) start++;
  let best: { entry: TextFieldEntry; end: number } | null = null;
  let said = '';
  let count = 0;
  for (let i = start; i < words.length && count < 7; i++) {
    if (!words[i] || STOPWORDS.has(words[i])) continue;
    said += words[i];
    count++;
    const key = soundKey(said);
    for (const entry of entries) {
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
