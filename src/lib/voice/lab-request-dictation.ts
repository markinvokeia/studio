import {
  ALL_TEETH, BASE_FILLERS, contentWords, findSpans, isPersonField, isPersonWord, parseTextField, scanTeeth, soundKey, STOP_PHRASE, STOPWORDS,
  takePeople, textFieldEntry, tokenize, TOOTH_WORDS, UNDO_PHRASE, vocabularyAdder,
  type PersonEdit, type Span, type SpokenPerson, type TextFieldEntry, type Token, type VocabularyEntry,
} from '@/lib/voice/dictation-core';
import {
  ATTRIBUTE_SPOKEN, CHANNEL_SPOKEN, LAB_SEDE_SPOKEN, OPTION_SPOKEN, ORIGIN_SPOKEN, PRODUCT_SPOKEN, TEXT_SPOKEN,
} from '@/lib/voice/lab-request-spoken-names';
import { cleanLabSpecs, findLabProduct, labSpecFields, newLabId } from '@/lib/lab-requests';
import { normalizeSpeech, parseSpokenDate } from '@/lib/voice/parse';

import type {
  LabCatalog, LabCatalogAttribute, LabProduct, LabRequestChannel, LabRequestOrigin, LabSpecifications,
} from '@/lib/types';

/**
 * Dictado de una solicitud de laboratorio: una frase dicha → los cambios del formulario que pide.
 * Sin IA y sin React. Lo que se dice de un trabajo (producto, especificaciones, piezas, cantidad,
 * origen, indicaciones, entrega) va al trabajo que se está viendo; lo del pedido (doctor, paciente,
 * sede, canal, convenio, fecha requerida, notas) va a la solicitud.
 *
 * Las especificaciones dependen del producto y de otras especificaciones ("sistema de implante"
 * aparece recién con "sobre implante"): se aplican de a una, recalculando lo que el catálogo deja
 * elegir, y lo que no corresponde a ese producto no se aplica.
 */

/** Sede que recibe = el laboratorio (como LAB_SEDE del formulario). */
export const LAB_SEDE_VALUE = 'lab';

export type LabDictationEdit =
  | { kind: 'addItem'; itemId: string; productId: number | null }
  | { kind: 'removeItem'; itemId: string }
  | { kind: 'duplicateItem'; itemId: string; newItemId: string }
  | { kind: 'product'; itemId: string; productId: number }
  /** Una opción de una especificación de lista. En las de varias, `on` la suma o la saca. */
  | { kind: 'option'; itemId: string; code: string; option: string; on: boolean }
  /** Número, texto o fecha. null: borrarlo. */
  | { kind: 'specValue'; itemId: string; code: string; value: string | number | null }
  /** `set`: solo esas ("solo la 36"). */
  | { kind: 'teeth'; itemId: string; teeth: string[]; mode: 'add' | 'remove' | 'set' }
  | { kind: 'quantity'; itemId: string; value: number }
  | { kind: 'origin'; itemId: string; origin: LabRequestOrigin }
  | { kind: 'indications'; itemId: string; value: string }
  | { kind: 'dueDate'; itemId: string; value: string }
  | { kind: 'requiredDate'; value: string }
  | { kind: 'sede'; sede: string }
  | { kind: 'channel'; channel: LabRequestChannel }
  /** '' = sin convenio. */
  | { kind: 'agreement'; agreementId: string }
  | { kind: 'notes'; value: string }
  /** El paciente no tiene ficha: queda el nombre y la cédula dichos. */
  | { kind: 'patientFree'; name: string; document: string }
  | PersonEdit;

export type LabDictationCommand =
  | { kind: 'undo' } | { kind: 'stop' } | { kind: 'save' } | { kind: 'next' } | { kind: 'previous' } | { kind: 'missing' }
  | { kind: 'step'; step: 'order' | 'items' | 'review' }
  /** "Trabajo 2": de 1 en adelante. */
  | { kind: 'item'; number: number };

export interface LabDictationChoice {
  /** Nombre del catálogo, o `null` si lo arma la pantalla a partir de `edits`. */
  label: string | null;
  detail?: string;
  edits: LabDictationEdit[];
}

export interface LabDictationQuestion {
  /**
   * `which`: cuál de estos. `confirm`: una sola opción, sí o no. `teethRange`: "1417", ¿del 14 al 17
   * o solo esas dos? `productUse`: otro producto en un trabajo que ya tiene uno, ¿cambiarlo o
   * agregar un trabajo? `removeItem`: ¿quitar el trabajo?
   */
  kind: 'which' | 'confirm' | 'teethRange' | 'productUse' | 'removeItem'
    | 'patient' | 'doctor' | 'patientMissing' | 'doctorMissing';
  heard: string;
  choices: LabDictationChoice[];
  hasMore?: boolean;
}

/** Lo que queda de una frase para la siguiente. */
export interface LabDictationContext {
  /** Se dijo solo el nombre de un campo de texto: la próxima frase es su contenido. */
  awaitingText: string | null;
  /** El trabajo del que se habló, si no se está en uno: ahí va la frase siguiente. */
  itemId: string | null;
}

export const EMPTY_LAB_DICTATION_CONTEXT: LabDictationContext = { awaitingText: null, itemId: null };

export interface LabDictationResult {
  command: LabDictationCommand | null;
  edits: LabDictationEdit[];
  questions: LabDictationQuestion[];
  leftover: string;
  people: SpokenPerson[];
  mentionsPerson: boolean;
  /** Algo de un trabajo, sin saber de cuál (hay varios y no se está en ninguno). */
  noItem: boolean;
  /** Especificaciones dichas que el producto del trabajo no tiene (sus nombres). */
  notApplicable: string[];
  /** Se dijo una especificación de un trabajo que todavía no tiene producto. */
  noProduct: boolean;
  /** Se dijeron piezas y el producto no lleva. */
  teethNotAllowed: boolean;
  /** Se nombró una familia sin decir qué producto. */
  bareFamily: string | null;
  context: LabDictationContext;
}

/** Un trabajo como está ahora. */
export interface LabDictationItem {
  id: string;
  productId: number | null;
  specifications: LabSpecifications;
  teeth: string[];
  origin: LabRequestOrigin;
  quantity: number;
}

export interface LabDictationCurrent {
  items: LabDictationItem[];
  /** El trabajo que se está viendo; null en Pedido o Revisar. */
  activeItemId: string | null;
  agreementCode: string | null;
}

export interface LabDictationCatalog {
  catalog: LabCatalog;
  sedes: { id: string | number; name: string }[];
}

// ── Vocabulario ──────────────────────────────────────────────────────────────

const FILLERS = new Set([...BASE_FILLERS, 'trabajo', 'trabajos', 'producto', 'solicitud', 'pedido', 'laboratorio', 'lleva', 'llevar', 'quiero']);
const SEDE_CUES = new Set(['sede', 'sucursal', 'recibido', 'recibida', 'recibe', 'recibio', 'recibimos', 'dejaron', 'trajeron']);
const CHANNEL_CUES = new Set(['canal', 'llego', 'vino', 'entro', 'pidio', 'pidieron', 'mandaron', 'origen']);
const AGREEMENT_CUES = new Set(['convenio', 'convenios', 'acuerdo']);
const SWAP_CUES = new Set(['cambia', 'cambiar', 'cambiale', 'cambie', 'reemplaza', 'reemplazar', 'sino', 'mejor']);
/** Opciones que solas no dicen nada: van con el nombre de la especificación ("refuerzo metálico sí"). */
const GENERIC_OPTION = /^(si|no|otro|otra|otros|ninguno|unidad|comun)\b/;

type LabMeaning =
  | { kind: 'product'; productId: number }
  | { kind: 'family'; familyId: number }
  /** El nombre de una especificación numérica: el número va después. */
  | { kind: 'attribute'; code: string }
  | { kind: 'option'; code: string; option: string }
  | { kind: 'origin'; origin: LabRequestOrigin }
  /** `partial`: una palabra del nombre ("Carrasco"), vale solo si se dijo "sede". */
  | { kind: 'sede'; sede: string; partial: boolean }
  | { kind: 'channel'; channel: LabRequestChannel }
  | { kind: 'agreement'; agreementId: string };

const ofKind = <K extends LabMeaning['kind']>(meanings: LabMeaning[], kind: K) =>
  meanings.filter((m): m is Extract<LabMeaning, { kind: K }> => m.kind === kind);

/** Texto libre de un trabajo o del pedido. Los de una especificación son `attr:<código>`. */
export type LabTextField = 'indications' | 'notes' | 'requiredDate' | 'dueDate' | `attr:${string}`;

export interface LabDictationIndex {
  catalog: LabCatalog;
  entries: VocabularyEntry<LabMeaning>[];
  texts: TextFieldEntry[];
  /** Cómo suenan productos y opciones: ahí termina el nombre de una persona. */
  boundaryKeys: Set<string>;
  productNames: Map<number, string>;
  familyNames: Map<number, string>;
  familyProducts: Map<number, number[]>;
  attributes: Map<string, LabCatalogAttribute>;
  /** `código:opción` → etiqueta. */
  optionLabels: Map<string, string>;
  /** Especificaciones de lista con valores en milímetros ("0,75 mm"): se dicen con números. */
  numericOptions: { code: string; option: string; value: string }[];
  sedeNames: Map<string, string>;
  agreementNames: Map<string, string>;
}

const keyOf = (text: string) => contentWords(normalizeSpeech(text)).join(' ');

/** Las formas de decir un producto: entero, sin paréntesis, lo de adentro, cada parte de "A / B". */
function productVariants(name: string): string[] {
  const variants = new Set<string>();
  const base = name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  variants.add(base);
  for (const [, inner] of name.matchAll(/\(([^)]+)\)/g)) variants.add(inner.trim());
  if (base.includes('/')) {
    const parts = base.split('/').map((part) => part.trim()).filter(Boolean);
    const lead = parts[0]?.split(' ')[0] ?? '';
    parts.forEach((part, i) => variants.add(i === 0 ? part : `${lead} ${part}`));
  }
  return [...variants].filter(Boolean);
}

export function buildLabDictationIndex({ catalog, sedes }: LabDictationCatalog): LabDictationIndex {
  const entries: VocabularyEntry<LabMeaning>[] = [];
  const add = vocabularyAdder(entries, normalizeSpeech);

  const productNames = new Map<number, string>();
  const familyNames = new Map<number, string>();
  const familyProducts = new Map<number, number[]>();
  for (const family of catalog.families) {
    familyNames.set(family.id, family.name);
    familyProducts.set(family.id, family.products.map((p) => p.id));
    add(family.name, { kind: 'family', familyId: family.id });
    for (const product of family.products) {
      productNames.set(product.id, product.name);
      const meaning: LabMeaning = { kind: 'product', productId: product.id };
      [...productVariants(product.name), ...(PRODUCT_SPOKEN[keyOf(product.name.replace(/\([^)]*\)/g, ' '))] ?? [])]
        .forEach((spoken) => add(spoken, meaning));
    }
  }
  const productKeys = new Set(entries.map((e) => e.key));

  const attributes = new Map(catalog.attributes.map((a) => [a.code, a] as const));
  const optionLabels = new Map<string, string>();
  const numericOptions: LabDictationIndex['numericOptions'] = [];
  const texts: TextFieldEntry[] = [];
  const addText = (spoken: string, code: LabTextField, isDate: boolean) => texts.push(textFieldEntry(spoken, code, isDate, normalizeSpeech));
  for (const attribute of catalog.attributes) {
    const names = [attribute.label, ...(ATTRIBUTE_SPOKEN[attribute.code] ?? [])];
    if (attribute.input_type === 'text' || attribute.input_type === 'date') {
      names.forEach((spoken) => addText(spoken, `attr:${attribute.code}`, attribute.input_type === 'date'));
      continue;
    }
    if (attribute.input_type === 'number') {
      names.forEach((spoken) => add(spoken, { kind: 'attribute', code: attribute.code }));
      continue;
    }
    for (const option of attribute.options) {
      optionLabels.set(`${attribute.code}:${option.code}`, option.label);
      const meaning: LabMeaning = { kind: 'option', code: attribute.code, option: option.code };
      const mm = option.label.match(/^\s*(\d+(?:[.,]\d+)?)\s*mm\s*$/i);
      if (mm) numericOptions.push({ code: attribute.code, option: option.code, value: String(Number(mm[1].replace(',', '.'))) });
      const label = option.label.replace(/\([^)]*\)/g, ' ').trim();
      const spoken = [label, ...(OPTION_SPOKEN[`${attribute.code}:${keyOf(option.label)}`] ?? [])];
      // "Maxilar superior", "refuerzo metálico sí": con el nombre adelante no hay dudas. Salvo que el
      // nombre sea el de un producto ("Escaneo para"): "escaneo para DOE" es el producto y su opción.
      names.filter((name) => !productKeys.has(soundKey(contentWords(normalizeSpeech(name)).join(''))))
        .forEach((name) => spoken.forEach((s) => add(`${name} ${s}`, meaning)));
      if (mm || GENERIC_OPTION.test(normalizeSpeech(label))) continue;
      spoken.forEach((s) => add(s, meaning));
    }
  }

  (Object.entries(ORIGIN_SPOKEN) as [LabRequestOrigin, string[]][])
    .forEach(([origin, list]) => list.forEach((spoken) => add(spoken, { kind: 'origin', origin })));
  (Object.entries(CHANNEL_SPOKEN) as [LabRequestChannel, string[]][])
    .forEach(([channel, list]) => list.forEach((spoken) => add(spoken, { kind: 'channel', channel })));

  const sedeNames = new Map(sedes.map((sede) => [String(sede.id), sede.name] as const));
  LAB_SEDE_SPOKEN.forEach((spoken) => add(spoken, { kind: 'sede', sede: LAB_SEDE_VALUE, partial: false }));
  const sedeWords = sedes.flatMap((sede) => [...new Set(contentWords(normalizeSpeech(sede.name)))]);
  for (const sede of sedes) {
    const id = String(sede.id);
    add(sede.name, { kind: 'sede', sede: id, partial: false });
    contentWords(normalizeSpeech(sede.name))
      .filter((w) => w.length > 4 && sedeWords.filter((other) => other === w).length === 1)
      .forEach((w) => add(w, { kind: 'sede', sede: id, partial: true }));
  }

  const agreementNames = new Map(catalog.agreements.map((a) => [String(a.id), a.name] as const));
  catalog.agreements.forEach((a) => add(a.name, { kind: 'agreement', agreementId: String(a.id) }));

  (Object.entries(TEXT_SPOKEN) as [LabTextField, readonly string[]][])
    .forEach(([field, list]) => list.forEach((spoken) => addText(spoken, field, field === 'requiredDate' || field === 'dueDate')));

  return {
    catalog, entries, texts,
    boundaryKeys: new Set(entries.filter((e) => e.meaning.kind === 'product' || e.meaning.kind === 'option' || e.meaning.kind === 'family').map((e) => e.key)),
    productNames, familyNames, familyProducts, attributes, optionLabels, numericOptions, sedeNames, agreementNames,
  };
}

// ── Comandos ─────────────────────────────────────────────────────────────────

const SAVE = /^(guarda|guardar|guardalo|guardala|valida|validar|validala|enviar|envia)( la| el)?( solicitud| pedido)?$/;
const NEXT = /^(siguiente|proximo|avanzar|avanza|continuar|continua|seguir|segui)( paso| trabajo)?$/;
const PREVIOUS = /^(anterior|volver|volve|atras|retroceder)( paso| trabajo)?$/;
const STEP_ORDER = /^((ir|anda|volver|volve|vamos|pasar|pasa) (al|a) )?(el )?(pedido|datos del pedido|paso pedido)$/;
const STEP_REVIEW = /^((ir|anda|vamos|pasar|pasa) (a|al) )?(revisar|revision|resumen)$/;
const STEP_ITEMS = /^((ir|anda|vamos|pasar|pasa) a )?(los )?trabajos$/;
const ITEM = /^((ir|anda|vamos|volver|volve|abri|abre|pasa|pasar) (al|a) )?(el )?trabajo (\d{1,2})$/;
const MISSING = /^(que (falta|le falta|me falta|queda|queda por completar)|falta algo|que falta completar)$/;
const NEW_ITEM = /^(?:(?:agrega|agregar|agregale|agregue|suma|sumar|sumale|anade|anadir|crea|crear|hace|hacer)(?: un| otro| un nuevo| el)? trabajo|(?:un )?(?:nuevo|otro) trabajo|trabajo nuevo)(?: (?:de|con|para))?(?: (.*))?$/;
const DUPLICATE = /^(duplica|duplicar|duplicalo|copia|copiar|copialo)( este| el)?( trabajo)?$/;
const REMOVE = /^(borra|borrar|quita|quitar|saca|sacar|elimina|eliminar)( este| el)? trabajo(?: (\d{1,2}))?$/;
const NO_AGREEMENT = /\bsin convenio\b/;

function commandOf(normalized: string): LabDictationCommand | null {
  if (UNDO_PHRASE.test(normalized)) return { kind: 'undo' };
  if (STOP_PHRASE.test(normalized)) return { kind: 'stop' };
  if (SAVE.test(normalized)) return { kind: 'save' };
  if (MISSING.test(normalized)) return { kind: 'missing' };
  if (NEXT.test(normalized)) return { kind: 'next' };
  if (PREVIOUS.test(normalized)) return { kind: 'previous' };
  if (STEP_ORDER.test(normalized)) return { kind: 'step', step: 'order' };
  if (STEP_REVIEW.test(normalized)) return { kind: 'step', step: 'review' };
  if (STEP_ITEMS.test(normalized)) return { kind: 'step', step: 'items' };
  const item = normalized.match(ITEM);
  if (item) return { kind: 'item', number: Number(item[5]) };
  return null;
}

// ── Interpretar una frase ────────────────────────────────────────────────────

interface SimItem { id: string; productId: number | null; specs: LabSpecifications; teeth: string[]; origin: LabRequestOrigin; quantity: number; isNew: boolean }

const lineOf = (item: SimItem, agreement: string | null) => ({
  specifications: item.specs, origin: item.origin, agreement, teeth_count: item.teeth.length, quantity: item.quantity || 1,
});

function emptyResult(context: LabDictationContext): LabDictationResult {
  return {
    command: null, edits: [], questions: [], leftover: '', people: [], mentionsPerson: false, noItem: false, notApplicable: [], noProduct: false,
    teethNotAllowed: false, bareFamily: null,
    context: { ...context, awaitingText: null },
  };
}

/** Número dicho después de un lugar: "5", "2 coma 5", "2 y medio", con "mm" opcional. */
function numberAfter(tokens: Token[], at: number): { value: number; size: number } | null {
  let i = at;
  while (tokens[i] && ['de', 'en', 'es', 'a'].includes(tokens[i].text)) i++;
  const first = tokens[i]?.text;
  if (!first || !/^\d+$/.test(first)) return null;
  let size = i - at + 1;
  let value = Number(first);
  const next = tokens[i + 1]?.text;
  if ((next === 'coma' || next === 'punto') && /^\d+$/.test(tokens[i + 2]?.text ?? '')) { value = Number(`${first}.${tokens[i + 2].text}`); size += 2; }
  else if (next === 'y' && tokens[i + 2]?.text === 'medio') { value += 0.5; size += 2; }
  const unit = tokens[at + size]?.text;
  if (unit && /^(mm|milimetros?)$/.test(unit)) size += 1;
  return { value, size };
}

export function parseLabRequestPhrase(text: string, index: LabDictationIndex, current: LabDictationCurrent, context: LabDictationContext): LabDictationResult {
  let normalized = normalizeSpeech(text);
  const result = emptyResult(context);
  if (!normalized) return { ...result, context };
  const { catalog } = index;

  const command = commandOf(normalized);
  if (command) return { ...result, command, context };

  // ── El trabajo del que se habla ──
  const itemIds = current.items.map((i) => i.id);
  const remembered = context.itemId && itemIds.includes(context.itemId) ? context.itemId : null;
  const activeId = current.activeItemId && itemIds.includes(current.activeItemId) ? current.activeItemId
    : remembered ?? (itemIds.length === 1 ? itemIds[0] : null);
  const sim = new Map<string, SimItem>(current.items.map((i) => [i.id, {
    id: i.id, productId: i.productId, specs: i.specifications, teeth: i.teeth, origin: i.origin, quantity: i.quantity, isNew: false,
  }]));
  const edits: LabDictationEdit[] = [];
  let entities = 0;
  const addNewItem = (productId: number | null): string => {
    const id = newLabId();
    sim.set(id, { id, productId, specs: {}, teeth: [], origin: 'new', quantity: 1, isNew: true });
    edits.push({ kind: 'addItem', itemId: id, productId });
    return id;
  };

  // "Duplicá este trabajo", "quitá el trabajo 2".
  if (DUPLICATE.test(normalized)) {
    if (!activeId) return { ...result, noItem: true };
    return { ...result, edits: [{ kind: 'duplicateItem', itemId: activeId, newItemId: newLabId() }] };
  }
  const remove = normalized.match(REMOVE);
  if (remove) {
    const target = remove[3] ? itemIds[Number(remove[3]) - 1] : activeId;
    if (!target) return { ...result, noItem: true };
    result.questions.push({ kind: 'removeItem', heard: text.trim(), choices: [{ label: null, edits: [{ kind: 'removeItem', itemId: target }] }] });
    return result;
  }

  // "Nuevo trabajo: corona de zirconio en la 36".
  let forceNew = false;
  const newItem = normalized.match(NEW_ITEM);
  if (newItem) {
    forceNew = true;
    normalized = newItem[1] ?? '';
    if (!normalized) {
      const id = addNewItem(null);
      return { ...result, edits, context: { awaitingText: null, itemId: id } };
    }
  }

  // ── Campos de texto ──
  const writeText = (code: string, value: string, isDate: boolean): boolean => {
    const field = code as LabTextField;
    const written = isDate ? parseSpokenDate(normalizeSpeech(value), 'future') : value.trim();
    if (!written) { result.leftover = text.trim(); return false; }
    if (field === 'notes') { edits.push({ kind: 'notes', value: written }); return true; }
    if (field === 'requiredDate') { edits.push({ kind: 'requiredDate', value: written }); return true; }
    const itemId = forceNew ? addNewItem(null) : activeId;
    if (!itemId) { result.noItem = true; return false; }
    if (field === 'indications') edits.push({ kind: 'indications', itemId, value: written });
    else if (field === 'dueDate') edits.push({ kind: 'dueDate', itemId, value: written });
    else {
      const code = field.slice(5);
      const item = sim.get(itemId);
      const product = item ? findLabProduct(catalog, item.productId) : undefined;
      const visible = product && item ? labSpecFields(catalog, product, lineOf(item, current.agreementCode)) : [];
      if (!visible.some((f) => f.attribute.code === code)) { result.notApplicable.push(index.attributes.get(code)?.label ?? code); return false; }
      edits.push({ kind: 'specValue', itemId, code, value: written });
    }
    return true;
  };
  const phraseText = forceNew ? normalized : text;
  const field = parseTextField(phraseText, index.texts, FILLERS, normalizeSpeech);
  if (field) {
    if (field.value) writeText(field.entry.code, field.value, field.entry.isDate);
    else result.context.awaitingText = field.entry.code;
    result.edits = edits;
    if (activeId && !current.activeItemId) result.context.itemId = activeId;
    return result;
  }
  if (isPersonField(context.awaitingText)) {
    // "Paciente" … "Ximena Pérez". Si mientras tanto se siguió con otra cosa, vale eso.
    const before = { ...context, awaitingText: null };
    const asPerson = () => parseLabRequestPhrase(`${context.awaitingText} ${text}`, index, current, before);
    if (normalized.replace(/\D/g, '').length >= 6) return asPerson();
    const other = parseLabRequestPhrase(text, index, current, before);
    return understoodNothing(other) ? asPerson() : other;
  }
  if (context.awaitingText) {
    const isDate = index.texts.some((entry) => entry.code === context.awaitingText && entry.isDate);
    writeText(context.awaitingText, text.trim(), isDate);
    result.edits = edits;
    return result;
  }

  // ── Personas ──
  const tokens = tokenize(normalized);
  const has = (words: Set<string>) => tokens.some((token) => words.has(token.text));
  const isCatalogWord = (word: string) => index.boundaryKeys.has(soundKey(word));
  const { people, removed, asked } = takePeople(tokens, {
    fillers: FILLERS,
    isBoundary: (word, next) => SEDE_CUES.has(word) || CHANNEL_CUES.has(word) || AGREEMENT_CUES.has(word)
      || isCatalogWord(word) || (!!next && isCatalogWord(word + next)),
  });
  result.people = people;
  if (asked) { result.context.awaitingText = asked; return result; }
  result.mentionsPerson = tokens.some((t) => !t.used && isPersonWord(t.text) && (t.text !== 'telefono' || /\d{3}/.test(normalized)));
  removed.forEach((role) => edits.push(role === 'patient' ? { kind: 'patient', patient: null } : { kind: 'doctor', doctor: null }));
  entities += removed.length + people.length;

  if (NO_AGREEMENT.test(normalized)) {
    tokens.forEach((t, i) => { if (t.text === 'convenio' && tokens[i - 1]?.text === 'sin') { t.used = true; tokens[i - 1].used = true; } });
    edits.push({ kind: 'agreement', agreementId: '' });
    entities++;
  }

  const spans = findSpans(tokens, index.entries);
  const heardOf = (span: Span<LabMeaning>) => tokens.slice(span.from, span.to + 1).map((t) => t.text).join(' ');
  const contentCount = (list: Token[]) => list.filter((t) => !t.isSwitch && !STOPWORDS.has(t.text) && !FILLERS.has(t.text)).length;
  const isWholePhrase = (span: Span<LabMeaning>) => contentCount(tokens.slice(span.from, span.to + 1)) >= contentCount(tokens);
  const swapping = has(SWAP_CUES) || /\bno es\b/.test(normalized);

  // ── Productos: a qué trabajo va cada uno ──
  const anchors: { at: number; itemId: string }[] = [];
  let firstProduct = true;
  for (const span of spans) {
    // "Escaneo para DOE": DOE es producto y también opción. Si el producto de antes la admite, es opción.
    const asOption = ofKind(span.meanings, 'option');
    if (asOption.length > 0 && span.meanings.some((m) => m.kind === 'product')) {
      const holder = anchors[anchors.length - 1]?.itemId ?? (forceNew ? null : activeId);
      const item = holder ? sim.get(holder) : undefined;
      const product = item ? findLabProduct(catalog, item.productId) : undefined;
      const visible = item && product ? labSpecFields(catalog, product, lineOf(item, current.agreementCode)) : [];
      if (asOption.some((o) => visible.some((f) => f.attribute.code === o.code && f.options.some((x) => x.code === o.option)))) {
        span.meanings = asOption;
        continue;
      }
      span.meanings = span.meanings.filter((m) => m.kind !== 'option');
    }
    const products = ofKind(span.meanings, 'product');
    const families = ofKind(span.meanings, 'family');
    if (products.length === 0) {
      if (families.length > 0 && span.meanings.length === families.length) {
        const ids = index.familyProducts.get(families[0].familyId) ?? [];
        result.bareFamily = index.familyNames.get(families[0].familyId) ?? null;
        if (ids.length > 1 && ids.length <= 8) {
          result.questions.push({
            kind: 'which', heard: heardOf(span),
            choices: ids.map((productId) => ({ label: index.productNames.get(productId) ?? '', edits: productEdits(productId) })),
          });
        }
        entities++;
      }
      continue;
    }
    entities++;
    const unique = [...new Set(products.map((p) => p.productId))];
    if (unique.length > 1) {
      result.questions.push({ kind: 'which', heard: heardOf(span), choices: unique.map((productId) => ({ label: index.productNames.get(productId) ?? '', edits: productEdits(productId) })) });
      continue;
    }
    const [productId] = unique;
    // "Cambiá a carilla": lo que sigue a "cambiá" sin un "por" es lo nuevo.
    const lead = tokens.slice(0, span.from).filter((t) => !STOPWORDS.has(t.text));
    const on = span.on || (lead.length > 0 && SWAP_CUES.has(lead[lead.length - 1].text) && !tokens.slice(span.to + 1).some((t) => t.text === 'por'));
    // "Sacá la corona": el trabajo que la tiene. "Cambiá la corona por una carilla": no se saca, se cambia.
    const replacedLater = swapping && spans.some((other) => other.from > span.from && other.on && other.meanings.some((m) => m.kind === 'product'));
    if (!on && replacedLater) continue;
    if (!on) {
      const holder = activeId && sim.get(activeId)?.productId === productId ? activeId : current.items.find((i) => i.productId === productId)?.id;
      if (holder) result.questions.push({ kind: 'removeItem', heard: heardOf(span), choices: [{ label: null, edits: [{ kind: 'removeItem', itemId: holder }] }] });
      continue;
    }
    if (!firstProduct || forceNew) {
      anchors.push({ at: span.from, itemId: addNewItem(productId) });
      firstProduct = false;
      continue;
    }
    firstProduct = false;
    const empty = current.items.find((i) => i.productId == null);
    const target = activeId ?? (itemIds.length === 0 ? null : empty?.id ?? null);
    if (!target) { anchors.push({ at: span.from, itemId: addNewItem(productId) }); continue; }
    const item = sim.get(target)!;
    if (item.productId == null || item.productId === productId || swapping) {
      setProduct(item, productId);
      edits.push({ kind: 'product', itemId: target, productId });
      anchors.push({ at: span.from, itemId: target });
      continue;
    }
    // Otro producto en un trabajo que ya tiene uno: ¿cambiarlo o es un trabajo más?
    result.questions.push({
      kind: 'productUse', heard: heardOf(span),
      choices: [
        { label: null, edits: [{ kind: 'product', itemId: target, productId }] },
        { label: null, edits: productEdits(productId) },
      ],
    });
  }

  function productEdits(productId: number): LabDictationEdit[] {
    const target = activeId ?? null;
    const item = target ? sim.get(target) : undefined;
    if (item && item.productId == null && !forceNew) return [{ kind: 'product', itemId: item.id, productId }];
    return [{ kind: 'addItem', itemId: newLabId(), productId }];
  }
  function setProduct(item: SimItem, productId: number) {
    const product = findLabProduct(catalog, productId);
    item.productId = productId;
    if (product && !product.allows_teeth) item.teeth = [];
    if (product) item.specs = cleanLabSpecs(catalog, product, { ...lineOf(item, current.agreementCode), specifications: item.specs });
  }

  /** El trabajo de lo dicho en `at`: el del producto nombrado antes (o después); si no, el que se ve. */
  const itemAt = (at: number): string | null => (
    [...anchors].reverse().find((a) => a.at < at)?.itemId ?? anchors.find((a) => a.at > at)?.itemId ?? (forceNew ? null : activeId));
  let newForLoose: string | null = null;
  const itemFor = (at: number): string | null => {
    const id = itemAt(at);
    if (id) return id;
    // "Nuevo trabajo, maxilar superior": el trabajo nuevo, aunque todavía sin producto.
    if (forceNew) { newForLoose ??= addNewItem(null); return newForLoose; }
    return null;
  };
  const productOf = (itemId: string): LabProduct | undefined => findLabProduct(catalog, sim.get(itemId)?.productId ?? null);
  const visibleFields = (itemId: string) => {
    const item = sim.get(itemId);
    const product = productOf(itemId);
    return item && product ? labSpecFields(catalog, product, lineOf(item, current.agreementCode)) : [];
  };
  const reclean = (itemId: string) => {
    const item = sim.get(itemId);
    const product = productOf(itemId);
    if (item && product) item.specs = cleanLabSpecs(catalog, product, lineOf(item, current.agreementCode));
  };
  const markNoItem = () => { result.noItem = true; };

  // ── Lo demás: opciones, números, origen, sede, canal, convenio ──
  const cueAt = (at: number): 'channel' | 'sede' | null => {
    const cue = (token: Token) => (CHANNEL_CUES.has(token.text) ? 'channel' : SEDE_CUES.has(token.text) ? 'sede' : null);
    for (let i = at - 1; i >= 0; i--) { const found = cue(tokens[i]); if (found) return found; }
    for (let i = at + 1; i < tokens.length; i++) { const found = cue(tokens[i]); if (found) return found; }
    return null;
  };
  const pendingOptions: { span: Span<LabMeaning>; itemId: string; options: { code: string; option: string }[]; on: boolean }[] = [];

  for (const span of spans) {
    if (span.meanings.some((m) => m.kind === 'product' || m.kind === 'family')) continue;
    let meanings = span.meanings;
    const cue = cueAt(span.from);
    meanings = meanings.filter((m) => {
      if (m.kind === 'sede') return cue === 'sede' || (!m.partial && isWholePhrase(span));
      if (m.kind === 'channel') return cue === 'channel' || (cue === null && isWholePhrase(span)) || tokens[span.from - 1]?.text === 'por';
      if (m.kind === 'agreement') return has(AGREEMENT_CUES);
      return true;
    });
    if (meanings.length === 0) {
      for (let i = span.from; i <= span.to; i++) tokens[i].used = false;
      continue;
    }

    const options = ofKind(meanings, 'option');
    if (options.length > 0) {
      const itemId = itemFor(span.from);
      entities++;
      if (!itemId) { markNoItem(); continue; }
      let on = span.on;
      if (tokens[span.from - 1]?.text === 'sin') { on = false; tokens[span.from - 1].used = true; }
      pendingOptions.push({ span, itemId, options: options.map(({ code, option }) => ({ code, option })), on });
      continue;
    }
    const attributes = ofKind(meanings, 'attribute');
    if (attributes.length > 0) {
      const number = numberAfter(tokens, span.to + 1);
      if (!number) { for (let i = span.from; i <= span.to; i++) tokens[i].used = false; continue; }
      for (let i = span.to + 1; i < span.to + 1 + number.size; i++) tokens[i].used = true;
      entities++;
      const itemId = itemFor(span.from);
      if (!itemId) { markNoItem(); continue; }
      const code = attributes.find((a) => visibleFields(itemId).some((f) => f.attribute.code === a.code))?.code;
      if (!code) { result.notApplicable.push(index.attributes.get(attributes[0].code)?.label ?? attributes[0].code); continue; }
      edits.push({ kind: 'specValue', itemId, code, value: number.value });
      const item = sim.get(itemId)!;
      item.specs = { ...item.specs, [code]: number.value };
      reclean(itemId);
      continue;
    }
    entities++;
    if (meanings.length > 1 && new Set(meanings.map((m) => m.kind)).size === 1 && meanings[0].kind !== 'origin') {
      result.questions.push({ kind: 'which', heard: heardOf(span), choices: meanings.map((m) => ({ label: null, edits: requestEdits(m) })) });
      continue;
    }
    const [only] = meanings;
    if (only.kind === 'origin') {
      const itemId = itemFor(span.from);
      if (!itemId) { markNoItem(); continue; }
      edits.push({ kind: 'origin', itemId, origin: only.origin });
      const item = sim.get(itemId)!;
      item.origin = only.origin;
      reclean(itemId);
      continue;
    }
    edits.push(...requestEdits(only));
  }

  function requestEdits(meaning: LabMeaning): LabDictationEdit[] {
    switch (meaning.kind) {
      case 'sede': return [{ kind: 'sede', sede: meaning.sede }];
      case 'channel': return [{ kind: 'channel', channel: meaning.channel }];
      case 'agreement': return [{ kind: 'agreement', agreementId: meaning.agreementId }];
      default: return [];
    }
  }

  // Las opciones de a una: aplicar una puede hacer aparecer la especificación de otra.
  let progress = true;
  while (progress && pendingOptions.length > 0) {
    progress = false;
    for (const pending of [...pendingOptions]) {
      const visible = visibleFields(pending.itemId);
      const fits = pending.options.filter((o) => visible.some((f) => f.attribute.code === o.code && f.options.some((x) => x.code === o.option)));
      if (fits.length !== 1) continue;
      const [{ code, option }] = fits;
      pendingOptions.splice(pendingOptions.indexOf(pending), 1);
      progress = true;
      edits.push({ kind: 'option', itemId: pending.itemId, code, option, on: pending.on });
      const item = sim.get(pending.itemId)!;
      item.specs = toggleOption(item.specs, index.attributes.get(code), option, pending.on);
      reclean(pending.itemId);
    }
  }
  for (const pending of pendingOptions) {
    const visible = visibleFields(pending.itemId);
    const fits = pending.options.filter((o) => visible.some((f) => f.attribute.code === o.code && f.options.some((x) => x.code === o.option)));
    if (fits.length > 1) {
      result.questions.push({
        kind: 'which', heard: heardOf(pending.span),
        choices: fits.map(({ code, option }) => ({
          label: index.optionLabels.get(`${code}:${option}`) ?? option, detail: index.attributes.get(code)?.label,
          edits: [{ kind: 'option', itemId: pending.itemId, code, option, on: pending.on }],
        })),
      });
    } else if (!productOf(pending.itemId)) {
      result.noProduct = true;
    } else {
      const [{ code, option }] = pending.options;
      result.notApplicable.push(index.optionLabels.get(`${code}:${option}`) ?? option);
    }
  }

  // ── Milímetros de una lista ("grosor 0,75"): "0 75", "075", "0 coma 75", "1 mm" ──
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].used) continue;
    const rest = tokens.slice(i, i + 4).map((t) => (t.used ? '|' : t.text)).join(' ');
    const decimal = rest.match(/^0 ?(?:coma |punto )?(\d{1,2})(?: ?(?:mm|milimetros?))?(?= |$)/);
    const andHalf = rest.match(/^(\d) (?:(?:coma |punto )5|y medio)(?: ?(?:mm|milimetros?))?(?= |$)/);
    const whole = rest.match(/^(\d) ?(?:mm|milimetros?)(?= |$)/);
    const match = decimal ?? andHalf ?? whole;
    if (!match) continue;
    const value = decimal ? String(Number(`0.${decimal[1]}`)) : andHalf ? String(Number(andHalf[1]) + 0.5) : String(Number(whole![1]));
    const itemId = itemFor(i);
    if (!itemId) continue;
    const visible = visibleFields(itemId);
    const found = index.numericOptions.find((o) => o.value === value && visible.some((f) => f.attribute.code === o.code && f.options.some((x) => x.code === o.option)));
    if (!found) continue;
    const size = match[0].split(' ').length;
    for (let j = i; j < i + size; j++) tokens[j].used = true;
    entities++;
    edits.push({ kind: 'option', itemId, code: found.code, option: found.option, on: true });
    const item = sim.get(itemId)!;
    item.specs = toggleOption(item.specs, index.attributes.get(found.code), found.option, true);
    reclean(itemId);
  }

  // ── Cantidad: "cantidad 3", "3 unidades", "2 coronas" ──
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.used || !/^\d{1,3}$/.test(token.text)) continue;
    const value = Number(token.text);
    const said = tokens[i - 1]?.text === 'cantidad' ? i - 1 : -1;
    const unit = /^(unidades|unidad|juegos|juego)$/.test(tokens[i + 1]?.text ?? '');
    const beforeProduct = value <= 10 && anchors.some((a) => a.at === i + 1);
    if (said < 0 && !unit && !beforeProduct) continue;
    if (value < 1 || value > 500) continue;
    const itemId = itemFor(i + 1);
    if (!itemId) { markNoItem(); continue; }
    token.used = true;
    if (said >= 0) tokens[said].used = true;
    if (unit) tokens[i + 1].used = true;
    entities++;
    edits.push({ kind: 'quantity', itemId, value });
    sim.get(itemId)!.quantity = value;
    reclean(itemId);
  }

  // ── Piezas ──
  const hasToothWord = has(TOOTH_WORDS);
  const ignoredTeeth: string[] = [];
  if (!result.mentionsPerson) {
    scanTeeth(tokens, hasToothWord, ({ at, on, variants, heard, isOnly }) => {
      const itemId = itemFor(at);
      const product = itemId ? productOf(itemId) : undefined;
      // Números sueltos con un producto sin piezas: no se toman por piezas.
      if (!hasToothWord && !product?.allows_teeth) { ignoredTeeth.push(heard); return; }
      entities++;
      if (!itemId) { markNoItem(); return; }
      if (!product) { result.noProduct = true; return; }
      if (!product.allows_teeth) { result.teethNotAllowed = true; return; }
      const mode = !on ? 'remove' as const : isOnly ? 'set' as const : 'add' as const;
      const choices = variants.map((teeth): LabDictationChoice => ({ label: null, edits: [{ kind: 'teeth', itemId, teeth, mode }] }));
      if (choices.length > 1) { result.questions.push({ kind: 'teethRange', heard, choices }); return; }
      edits.push(...choices[0].edits);
      const item = sim.get(itemId)!;
      item.teeth = mode === 'set' ? variants[0] : mode === 'remove' ? item.teeth.filter((t) => !variants[0].includes(t)) : [...new Set([...item.teeth, ...variants[0]])];
      reclean(itemId);
    });
  }

  // ── Lo que quedó sin entender ──
  const loose = tokens.filter((t) => !t.used && !t.isSwitch && !STOPWORDS.has(t.text) && !FILLERS.has(t.text)
    && !SEDE_CUES.has(t.text) && !CHANNEL_CUES.has(t.text) && !AGREEMENT_CUES.has(t.text) && !SWAP_CUES.has(t.text)
    && !(/^\d+$/.test(t.text) && ALL_TEETH.has(t.text) && hasToothWord));
  result.leftover = [...loose.map((t) => t.text), ...ignoredTeeth].join(' ');
  const known = contentCount(tokens.filter((t) => t.used));

  const merged = mergeEdits(edits);
  // Un solo dato suelto en medio de una charla: se pregunta en vez de cargarlo.
  if (entities === 1 && merged.length > 0 && loose.length > 2 && known / (known + loose.length) < 0.4 && !merged.some((e) => e.kind === 'addItem')) {
    result.questions.push({ kind: 'confirm', heard: text.trim(), choices: [{ label: null, edits: merged }] });
  } else {
    result.edits = merged;
  }

  // El trabajo del que se habló queda para la frase siguiente, si no se está viendo uno.
  const touched = [...result.edits].reverse().find((e): e is Extract<LabDictationEdit, { itemId: string }> => 'itemId' in e && e.kind !== 'removeItem');
  result.context.itemId = touched ? (touched.kind === 'duplicateItem' ? touched.newItemId : touched.itemId) : remembered;
  return result;
}

/** Una opción puesta o sacada, según sea de una o de varias. */
function toggleOption(specs: LabSpecifications, attribute: LabCatalogAttribute | undefined, option: string, on: boolean): LabSpecifications {
  const code = attribute?.code;
  if (!code) return specs;
  const { [code]: currentValue, ...rest } = specs;
  if (attribute.input_type === 'multiselect') {
    const list = Array.isArray(currentValue) ? currentValue : currentValue != null ? [String(currentValue)] : [];
    const next = on ? [...new Set([...list, option])] : list.filter((c) => c !== option);
    return next.length > 0 ? { ...rest, [code]: next } : rest;
  }
  if (on) return { ...rest, [code]: option };
  return String(currentValue) === option ? rest : specs;
}

/** "36 y 37" son dos menciones y un solo cambio. Lo repetido va una vez. */
function mergeEdits(edits: LabDictationEdit[]): LabDictationEdit[] {
  const merged: LabDictationEdit[] = [];
  for (const edit of edits) {
    const last = merged[merged.length - 1];
    if (edit.kind === 'teeth' && last?.kind === 'teeth' && last.itemId === edit.itemId
      && (last.mode === edit.mode || (last.mode === 'set' && edit.mode === 'add'))) {
      merged[merged.length - 1] = { ...last, teeth: [...new Set([...last.teeth, ...edit.teeth])] };
    } else if (!merged.some((other) => JSON.stringify(other) === JSON.stringify(edit))) merged.push(edit);
  }
  return merged;
}

const understoodNothing = (result: LabDictationResult) => !result.command && result.edits.length === 0 && result.questions.length === 0
  && result.people.length === 0 && !result.mentionsPerson && !result.bareFamily && !result.context.awaitingText && !result.noItem
  && result.notApplicable.length === 0 && !result.noProduct && !result.teethNotAllowed;

/**
 * Una frase con las otras versiones que propone el navegador: se prueban solo si de la primera no se
 * entendió nada, y tienen que explicar casi toda la frase.
 */
export function interpretLabRequestPhrase(
  text: string, alternatives: string[], index: LabDictationIndex, current: LabDictationCurrent, context: LabDictationContext,
): LabDictationResult {
  const first = parseLabRequestPhrase(text, index, current, context);
  if (first.people.length > 0) {
    const others = alternatives.map((alternative) => parseLabRequestPhrase(alternative, index, current, context).people);
    const people = first.people.map((person) => ({
      ...person,
      names: [...new Set([...person.names, ...others.flatMap((list) => list.find((p) => p.role === person.role)?.names ?? [])])],
    }));
    return { ...first, people };
  }
  if (!understoodNothing(first)) return first;
  for (const alternative of alternatives) {
    const other = parseLabRequestPhrase(alternative, index, current, context);
    if (!understoodNothing(other) && !other.command && !other.mentionsPerson && other.people.length === 0 && other.leftover.split(' ').filter(Boolean).length <= 1) return other;
  }
  return first;
}
