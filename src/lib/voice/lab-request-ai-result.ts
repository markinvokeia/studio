import { findLabProduct, labOfferedOptionCodes, newLabId } from '@/lib/lab-requests';
import { LAB_SEDE_VALUE, type LabDictationCatalog, type LabDictationCommand, type LabDictationEdit, type LabDictationItem } from '@/lib/voice/lab-request-dictation';

import type { SpokenPerson } from '@/lib/voice/dictation-core';
import type { LabProduct, LabRequestChannel, LabRequestOrigin } from '@/lib/types';

/**
 * Lo que viaja al agente del dictado de la solicitud de laboratorio y la validación de lo que vuelve
 * (sin red: lo usa `lab-request-ai.ts` y se prueba solo).
 *
 * Lo que el intérprete local no entendió va a POST voice/interpret (dominio `lab_request`) con el
 * catálogo de Imagen Lab, los trabajos cargados (producto, especificaciones y piezas, que no son
 * datos del paciente) y las preguntas sin contestar. Nunca viajan el paciente, el odontólogo, las
 * indicaciones ni las notas.
 *
 * La respuesta se revalida acá contra el mismo catálogo; lo que no cierra se descarta. Los cambios
 * no se aplican solos: el dictado los propone como pregunta para confirmar.
 */

export const LAB_REQUEST_VOICE_DOMAIN = 'lab_request';

const CHANNELS: readonly LabRequestChannel[] = ['whatsapp', 'phone', 'email', 'in_person', 'ci_referral'];
const ORIGINS: readonly LabRequestOrigin[] = ['new', 'repeat', 'reprint'];
const TOOTH = /^(1[1-8]|2[1-8]|3[1-8]|4[1-8]|5[1-5]|6[1-5]|7[1-5]|8[1-5])$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Los comandos que puede pedir el agente: moverse y preguntar qué falta (nunca guardar ni quitar). */
export type LabRequestAiCommand = Extract<LabDictationCommand, { kind: 'next' | 'previous' | 'missing' | 'step' | 'item' }>;

export interface LabRequestAiResult {
  edits: LabDictationEdit[];
  people: SpokenPerson[];
  /** Respuestas a las preguntas pendientes (por posición); `choice` null = descartarla. */
  answers: { question: number; choice: number | null }[];
  commands: LabRequestAiCommand[];
}

/** Lo que el agente necesita saber de la pantalla, además del catálogo. */
export interface LabRequestAiState {
  items: LabDictationItem[];
  activeItemId: string | null;
  /** Preguntas sin contestar (sin las de personas), con el texto de cada opción. */
  questions: { heard: string; choices: string[] }[];
  /** Cómo se llama la sede "laboratorio" en la pantalla. */
  laboratoryLabel: string;
}

type Raw = Record<string, unknown>;
const asObject = (v: unknown): Raw => (v && typeof v === 'object' ? v as Raw : {});
const asList = (v: unknown, max: number): unknown[] => (Array.isArray(v) ? v.slice(0, max) : []);
const str = (v: unknown, max: number) => (v === null || v === undefined ? '' : String(v)).trim().slice(0, max);

/** El contexto que viaja al agente (sin datos de pacientes). */
export function buildLabRequestAiContext({ catalog, sedes }: LabDictationCatalog, state: LabRequestAiState): Record<string, unknown> {
  const activeIndex = state.items.findIndex((i) => i.id === state.activeItemId);
  return {
    products: catalog.families.flatMap((family) => family.products.map((p) => ({
      id: p.id, name: p.name, family: family.name, teeth: p.allows_teeth,
      attributes: p.attributes.map((a) => ({ code: a.code, allowed: labOfferedOptionCodes(p, a) })),
    }))),
    attributes: catalog.attributes.map((a) => ({
      code: a.code, label: a.label, type: a.input_type, unit: a.unit,
      options: a.options.map((o) => ({ code: o.code, label: o.label })),
    })),
    items: state.items.map((item, i) => ({
      number: i + 1, product_id: item.productId, specs: item.specifications, teeth: item.teeth, origin: item.origin, quantity: item.quantity,
    })),
    active_item: activeIndex >= 0 ? activeIndex + 1 : null,
    sedes: [{ id: LAB_SEDE_VALUE, name: state.laboratoryLabel }, ...sedes.map((s) => ({ id: String(s.id), name: s.name }))],
    channels: CHANNELS,
    agreements: catalog.agreements.map((a) => ({ id: String(a.id), name: a.name })),
    questions: state.questions,
  };
}

/**
 * Revalida la respuesta contra el catálogo y los trabajos (los mismos que se mandaron). Los trabajos
 * se nombran por número (1, 2…; los que agrega la misma respuesta siguen la numeración); las
 * especificaciones tienen que ser del producto de ese trabajo.
 */
export function sanitizeLabRequestAiResult(raw: unknown, catalog: LabDictationCatalog | null, state?: LabRequestAiState): LabRequestAiResult {
  const r = asObject(raw);
  const empty: LabRequestAiResult = { edits: [], people: [], answers: [], commands: [] };
  if (!catalog || !state) return empty;
  const lab = catalog.catalog;
  const items = state.items;
  /** El producto de cada trabajo, también los agregados por la respuesta. */
  const productOf = new Map<string, number | null>(items.map((i) => [i.id, i.productId]));
  /** Los trabajos que agrega la misma respuesta: siguen la numeración de los cargados. */
  const added: string[] = [];
  const fallback = state.activeItemId && productOf.has(state.activeItemId) ? state.activeItemId : items.length === 1 ? items[0].id : null;

  const itemRef = (value: unknown): string | null => {
    if (value === 'new') return added[added.length - 1] ?? null;
    if (value === undefined || value === null || value === '') return fallback;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1) return null;
    return n <= items.length ? items[n - 1].id : added[n - items.length - 1] ?? null;
  };
  const productFor = (itemId: string): LabProduct | undefined => findLabProduct(lab, productOf.get(itemId) ?? null);
  const attributeOf = (product: LabProduct | undefined, code: string) => {
    const config = product?.attributes.find((a) => a.code === code);
    const attribute = lab.attributes.find((a) => a.code === code);
    return product && config && attribute ? { allowed: labOfferedOptionCodes(product, config), attribute } : null;
  };

  const edit = (value: unknown): LabDictationEdit | null => {
    const e = asObject(value);
    switch (e.kind) {
      case 'add_item': {
        const product = e.product_id == null ? null : findLabProduct(lab, Number(e.product_id));
        if (e.product_id != null && !product) return null;
        const itemId = newLabId();
        productOf.set(itemId, product?.id ?? null);
        added.push(itemId);
        return { kind: 'addItem', itemId, productId: product?.id ?? null };
      }
      case 'product': {
        const itemId = itemRef(e.item);
        const product = findLabProduct(lab, Number(e.product_id));
        if (!itemId || !product) return null;
        productOf.set(itemId, product.id);
        return { kind: 'product', itemId, productId: product.id };
      }
      case 'option': {
        const itemId = itemRef(e.item);
        const found = itemId ? attributeOf(productFor(itemId), str(e.code, 60)) : null;
        const option = str(e.option, 60);
        if (!itemId || !found || (found.attribute.input_type !== 'select' && found.attribute.input_type !== 'multiselect')) return null;
        if (!found.attribute.options.some((o) => o.code === option)) return null;
        if (found.allowed && !found.allowed.includes(option)) return null;
        return { kind: 'option', itemId, code: found.attribute.code, option, on: e.on !== false };
      }
      case 'spec_value': {
        const itemId = itemRef(e.item);
        const found = itemId ? attributeOf(productFor(itemId), str(e.code, 60)) : null;
        if (!itemId || !found) return null;
        const { attribute } = found;
        if (attribute.input_type === 'number') {
          const n = Number(e.value);
          if (!Number.isFinite(n) || (attribute.min_value != null && n < attribute.min_value) || (attribute.max_value != null && n > attribute.max_value)) return null;
          return { kind: 'specValue', itemId, code: attribute.code, value: n };
        }
        const text = str(e.value, 200);
        if (attribute.input_type === 'date') return DATE.test(text) ? { kind: 'specValue', itemId, code: attribute.code, value: text } : null;
        return attribute.input_type === 'text' && text ? { kind: 'specValue', itemId, code: attribute.code, value: text } : null;
      }
      case 'teeth': {
        const itemId = itemRef(e.item);
        if (!itemId || !productFor(itemId)?.allows_teeth) return null;
        const teeth = Array.from(new Set(asList(e.teeth, 52).map((t) => str(t, 4).replace(/\D/g, '')).filter((t) => TOOTH.test(t))));
        const mode = e.mode === 'remove' || e.mode === 'set' ? e.mode : 'add';
        return teeth.length > 0 ? { kind: 'teeth', itemId, teeth, mode } : null;
      }
      case 'quantity': {
        const itemId = itemRef(e.item);
        const n = Number(e.value);
        return itemId && Number.isInteger(n) && n >= 1 && n <= 500 ? { kind: 'quantity', itemId, value: n } : null;
      }
      case 'origin': {
        const itemId = itemRef(e.item);
        const origin = ORIGINS.find((o) => o === e.origin);
        return itemId && origin ? { kind: 'origin', itemId, origin } : null;
      }
      case 'indications': {
        const itemId = itemRef(e.item);
        const text = str(e.value, 1000);
        return itemId && text ? { kind: 'indications', itemId, value: text } : null;
      }
      case 'due_date': {
        const itemId = itemRef(e.item);
        const date = str(e.value, 10);
        return itemId && DATE.test(date) ? { kind: 'dueDate', itemId, value: date } : null;
      }
      case 'required_date': {
        const date = str(e.value, 10);
        return DATE.test(date) ? { kind: 'requiredDate', value: date } : null;
      }
      case 'sede': {
        const sede = str(e.sede, 40);
        return sede === LAB_SEDE_VALUE || catalog.sedes.some((s) => String(s.id) === sede) ? { kind: 'sede', sede } : null;
      }
      case 'channel': {
        const channel = CHANNELS.find((c) => c === e.channel);
        return channel ? { kind: 'channel', channel } : null;
      }
      case 'agreement': {
        const id = str(e.agreement_id, 40);
        return id === '' || lab.agreements.some((a) => String(a.id) === id) ? { kind: 'agreement', agreementId: id } : null;
      }
      case 'notes': {
        const text = str(e.value, 1000);
        return text ? { kind: 'notes', value: text } : null;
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
  const questionSizes = state.questions.map((q) => q.choices.length);
  const answer = (value: unknown): LabRequestAiResult['answers'][number] | null => {
    const a = asObject(value);
    const question = Number(a.question);
    if (!Number.isInteger(question) || question < 0 || question >= questionSizes.length) return null;
    if (a.choice === null) return { question, choice: null };
    const choice = Number(a.choice);
    return Number.isInteger(choice) && choice >= 0 && choice < questionSizes[question] ? { question, choice } : null;
  };
  const command = (value: unknown): LabRequestAiCommand | null => {
    const c = asObject(value);
    if (c.kind === 'next' || c.kind === 'previous' || c.kind === 'missing') return { kind: c.kind };
    if (c.kind === 'step' && (c.step === 'order' || c.step === 'items' || c.step === 'review')) return { kind: 'step', step: c.step };
    const n = Number(c.number);
    return c.kind === 'item' && Number.isInteger(n) && n >= 1 && n <= items.length ? { kind: 'item', number: n } : null;
  };
  const pick = <T>(list: unknown, max: number, fn: (v: unknown) => T | null) => asList(list, max).map(fn).filter((v): v is T => v !== null);
  return {
    edits: pick(r.edits, 30, edit),
    people: pick(r.people, 2, person),
    answers: pick(r.answers, 8, answer),
    commands: pick(r.commands, 2, command),
  };
}
