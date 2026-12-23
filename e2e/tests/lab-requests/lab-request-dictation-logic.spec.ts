import { expect, test } from '@playwright/test';

import {
  buildLabDictationIndex, EMPTY_LAB_DICTATION_CONTEXT, interpretLabRequestPhrase, LAB_SEDE_VALUE,
  type LabDictationContext, type LabDictationEdit, type LabDictationItem, type LabDictationResult,
} from '@/lib/voice/lab-request-dictation';
import { buildLabRequestAiContext, sanitizeLabRequestAiResult, type LabRequestAiState } from '@/lib/voice/lab-request-ai-result';

import type { LabCatalog, LabCatalogAttribute, LabCondition, LabProduct } from '@/lib/types';

/**
 * Dictado de la solicitud de laboratorio, sin navegador: frase → cambios del formulario. El catálogo
 * es una parte del de Imagen Lab en DEV (mismos códigos y condiciones).
 *
 *   pnpm exec playwright test e2e/tests/lab-requests/lab-request-dictation-logic.spec.ts --project=chromium --no-deps
 */

const select = (id: number, code: string, label: string, options: [string, string][]): LabCatalogAttribute => ({
  id, code, label, input_type: 'select', unit: null, min_value: null, max_value: null, is_active: true, updated_at: '',
  options: options.map(([c, l], i) => ({ id: id * 100 + i, code: c, label: l, is_active: true })),
});
const plain = (id: number, code: string, label: string, input_type: 'number' | 'text' | 'date', unit: string | null = null): LabCatalogAttribute => ({
  id, code, label, input_type, unit, min_value: null, max_value: null, is_active: true, updated_at: '', options: [],
});

const attributes: LabCatalogAttribute[] = [
  select(1, 'maxilar', 'Maxilar', [['superior', 'Superior'], ['inferior', 'Inferior'], ['bimaxilar', 'Bimaxilar']]),
  select(2, 'material', 'Material', [
    ['disilicato', 'Disilicato de litio'], ['zirconio', 'Zirconio monolítico'], ['zirconio-estratificado', 'Estratificada sobre zirconio'],
    ['feldespato', 'Feldespato'], ['ceromero', 'Cerómero'], ['pmma', 'PMMA'], ['acrilico', 'Acrílico'],
  ]),
  select(3, 'soporte', 'Soporte', [['diente', 'Sobre diente'], ['implante', 'Sobre implante']]),
  select(4, 'sistema-implante', 'Sistema de implante', [['neodent-gm', 'Neodent GM'], ['straumann', 'Straumann'], ['alpha-bio', 'Alpha Bio'], ['otro', 'Otro (indicarlo)']]),
  select(5, 'grosor', 'Grosor', [['0.4', '0,4 mm'], ['0.75', '0,75 mm'], ['1', '1 mm'], ['1.5', '1,5 mm']]),
  select(6, 'corte', 'Corte', [['recto', 'Recto'], ['festoneado', 'Festoneado']]),
  select(7, 'refuerzo-metalico', 'Refuerzo metálico', [['no', 'No'], ['si', 'Sí']]),
  select(8, 'tipo-doe', 'Tipo de DOE', [['convencional', 'Convencional'], ['aleta', 'Con aleta palatina']]),
  plain(9, 'color', 'Color', 'text'),
  plain(10, 'avance-mm', 'Avance mandibular', 'number', 'mm'),
  plain(11, 'descenso-mm', 'Descenso mandibular', 'number', 'mm'),
  plain(12, 'fecha-cirugia', 'Fecha de cirugía', 'date'),
  select(13, 'escaneo-para', 'Escaneo para', [['doe', 'DOE'], ['dam', 'DAM'], ['otro', 'Otro trabajo']]),
];

let nextId = 1;
const product = (name: string, allowsTeeth: boolean, attrs: (string | [string, { allowed?: string[]; when?: LabCondition }])[]): LabProduct => ({
  id: nextId++, code: name, name, description: null, standard_turnaround_hours: 72, turnaround_business_hours: true, file_requirements: [],
  allows_teeth: allowsTeeth, teeth_required: allowsTeeth, is_active: true, updated_at: '', stages: [], subproducts: [], articles: [],
  attributes: attrs.map((a, i) => {
    const [code, opts] = typeof a === 'string' ? [a, {}] : a;
    return { id: i, attribute_id: i, code, is_required: true, is_subproduct: false, allowed_option_codes: opts.allowed ?? null, visible_when: opts.when ?? {}, option_rules: [], help_text: null };
  }),
});

const CORONA = product('Corona', true, [
  ['material', { allowed: ['disilicato', 'zirconio', 'zirconio-estratificado', 'feldespato', 'ceromero'] }], 'color', 'soporte',
  ['sistema-implante', { when: { attr: 'soporte', eq: 'implante' } }],
]);
const CARILLA = product('Carilla', true, [['material', { allowed: ['disilicato', 'feldespato', 'ceromero'] }], 'color']);
const DOE = product('DOE (dispositivo ortopédico estabilizador)', false, ['maxilar', 'tipo-doe']);
const CONTENCION = product('Contención', false, ['maxilar', 'grosor', 'corte']);
const DAM = product('DAM (dispositivo de avance mandibular)', false, ['maxilar', 'avance-mm', 'descenso-mm']);
const PROTESIS = product('Prótesis completa', false, ['maxilar', 'refuerzo-metalico', 'color']);
const GUIA = product('Guía de precisión', true, ['sistema-implante', 'fecha-cirugia']);
const ESCANEO = product('Escaneo', false, ['escaneo-para']);
const GUIA_PILOTO = product('Guía iniciadora / piloto', true, ['sistema-implante']);

const catalog: LabCatalog = {
  families: [
    { id: 1, code: 'placas', name: 'Placas oclusales', is_active: true, updated_at: '', products: [DOE] },
    { id: 2, code: 'orto', name: 'Ortodoncia', is_active: true, updated_at: '', products: [CONTENCION, DAM] },
    { id: 3, code: 'guias', name: 'Guías quirúrgicas', is_active: true, updated_at: '', products: [GUIA, GUIA_PILOTO] },
    { id: 4, code: 'modelos', name: 'Modelos', is_active: true, updated_at: '', products: [ESCANEO] },
    { id: 5, code: 'rehab', name: 'Rehabilitación y diseño', is_active: true, updated_at: '', products: [CORONA, CARILLA] },
    { id: 6, code: 'protesis', name: 'Prótesis removible', is_active: true, updated_at: '', products: [PROTESIS] },
  ],
  attributes,
  production_stages: [],
  agreements: [{ id: 7, code: 'CI', name: 'Clínica Imagen' }, { id: 8, code: 'MUT', name: 'Mutualista Sur' }],
};
const dictationCatalog = { catalog, sedes: [{ id: 1, name: 'Sede Carrasco' }, { id: 2, name: 'Pocitos' }] };
const index = buildLabDictationIndex(dictationCatalog);

const item = (id: string, productId: number | null = null, extra: Partial<LabDictationItem> = {}): LabDictationItem => ({
  id, productId, specifications: {}, teeth: [], origin: 'new', quantity: 1, ...extra,
});

function say(text: string, items: LabDictationItem[] = [item('A')], active: string | null = 'A', context: LabDictationContext = EMPTY_LAB_DICTATION_CONTEXT): LabDictationResult {
  return interpretLabRequestPhrase(text, [], index, { items, activeItemId: active, agreementCode: null }, context);
}
/** Los cambios sin los ids nuevos (los genera el dictado). */
const edits = (result: LabDictationResult) => result.edits.map((e) => {
  if (e.kind === 'addItem') return { ...e, itemId: 'NEW' };
  if ('itemId' in e && e.itemId.length > 5) return { ...e, itemId: 'NEW' };
  return e;
});
const option = (code: string, value: string, itemId = 'A', on = true): LabDictationEdit => ({ kind: 'option', itemId, code, option: value, on });

test.describe('Solicitud de laboratorio: dictado (lógica)', () => {
  test('producto, especificaciones en cascada y piezas en una frase', () => {
    expect(edits(say('corona de zirconio sobre implante straumann en la 36'))).toEqual([
      { kind: 'product', itemId: 'A', productId: CORONA.id },
      option('material', 'zirconio'),
      option('soporte', 'implante'),
      option('sistema-implante', 'straumann'),
      { kind: 'teeth', itemId: 'A', teeth: ['36'], mode: 'add' },
    ]);
    // El sistema antes que el soporte: aparece recién al aplicar "sobre implante".
    expect(edits(say('straumann sobre implante', [item('A', CORONA.id)]))).toEqual([option('soporte', 'implante'), option('sistema-implante', 'straumann')]);
    expect(edits(say('piezas del 14 al 16', [item('A', CORONA.id)]))).toEqual([{ kind: 'teeth', itemId: 'A', teeth: ['16', '15', '14'], mode: 'add' }]);
  });

  test('opciones solo del producto del trabajo', () => {
    const contencion = [item('A', CONTENCION.id)];
    expect(edits(say('maxilar superior festoneado', contencion))).toEqual([option('maxilar', 'superior'), option('corte', 'festoneado')]);
    expect(edits(say('grosor 0 75', contencion))).toEqual([option('grosor', '0.75')]);
    expect(edits(say('1 milímetro', contencion))).toEqual([option('grosor', '1')]);
    expect(edits(say('arriba y abajo', contencion))).toEqual([option('maxilar', 'bimaxilar')]);
    // La carilla no admite zirconio.
    const carilla = say('zirconio', [item('A', CARILLA.id)]);
    expect(carilla.edits).toEqual([]);
    expect(carilla.notApplicable).toEqual(['Zirconio monolítico']);
    // Sin producto todavía.
    expect(say('maxilar superior').noProduct).toBe(true);
  });

  test('las opciones de sí o no van con su nombre', () => {
    const protesis = [item('A', PROTESIS.id)];
    expect(edits(say('refuerzo metálico sí', protesis))).toEqual([option('refuerzo-metalico', 'si')]);
    expect(say('sí', protesis).edits).toEqual([]);
  });

  test('números, texto y fechas de un trabajo', () => {
    expect(edits(say('avance mandibular 5 milímetros y descenso 2', [item('A', DAM.id)]))).toEqual([
      { kind: 'specValue', itemId: 'A', code: 'avance-mm', value: 5 },
      { kind: 'specValue', itemId: 'A', code: 'descenso-mm', value: 2 },
    ]);
    expect(edits(say('color A2', [item('A', CORONA.id)]))).toEqual([{ kind: 'specValue', itemId: 'A', code: 'color', value: 'A2' }]);
    const surgery = say('fecha de cirugía el 20 de enero', [item('A', GUIA.id)]);
    expect(surgery.edits[0]).toMatchObject({ kind: 'specValue', code: 'fecha-cirugia' });
    expect(edits(say('indicaciones: tallado con hombro, color natural', [item('A', CORONA.id)]))).toEqual([
      { kind: 'indications', itemId: 'A', value: 'tallado con hombro, color natural' },
    ]);
    expect(say('entrega el viernes', [item('A', CORONA.id)]).edits[0]).toMatchObject({ kind: 'dueDate', itemId: 'A' });
    expect(edits(say('2 coronas', [item('A')]))).toEqual([{ kind: 'product', itemId: 'A', productId: CORONA.id }, { kind: 'quantity', itemId: 'A', value: 2 }]);
    expect(edits(say('es una repetición', [item('A', CORONA.id)]))).toEqual([{ kind: 'origin', itemId: 'A', origin: 'repeat' }]);
    // Sin el nombre del campo, el dato queda para la frase siguiente.
    const asked = say('indicaciones', [item('A', CORONA.id)]);
    expect(asked.context.awaitingText).toBe('indications');
    expect(edits(say('sin ajuste oclusal', [item('A', CORONA.id)], 'A', asked.context))).toEqual([{ kind: 'indications', itemId: 'A', value: 'sin ajuste oclusal' }]);
  });

  test('piezas en un producto que no lleva', () => {
    const result = say('pieza 36', [item('A', CONTENCION.id)]);
    expect(result.edits).toEqual([]);
    expect(result.teethNotAllowed).toBe(true);
  });

  test('varios trabajos: agregar, cambiar y preguntar', () => {
    // Otro producto en un trabajo que ya tiene uno: se pregunta.
    const other = say('carilla', [item('A', CORONA.id)]);
    expect(other.questions.map((q) => q.kind)).toEqual(['productUse']);
    // "Cambiá a carilla": se reemplaza.
    expect(edits(say('cambiá a carilla', [item('A', CORONA.id)]))).toEqual([{ kind: 'product', itemId: 'A', productId: CARILLA.id }]);
    expect(edits(say('cambiá la corona por una carilla', [item('A', CORONA.id)]))).toEqual([{ kind: 'product', itemId: 'A', productId: CARILLA.id }]);
    expect(say('sacá la corona', [item('A', CORONA.id)]).questions[0]).toMatchObject({ kind: 'removeItem' });
    // "Nuevo trabajo …": va a un trabajo nuevo, con sus piezas.
    expect(edits(say('nuevo trabajo carilla en la 11', [item('A', CORONA.id)]))).toEqual([
      { kind: 'addItem', itemId: 'NEW', productId: CARILLA.id },
      { kind: 'teeth', itemId: 'NEW', teeth: ['11'], mode: 'add' },
    ]);
    expect(edits(say('otro trabajo', [item('A', CORONA.id)]))).toEqual([{ kind: 'addItem', itemId: 'NEW', productId: null }]);
    // Dos productos: el segundo es otro trabajo, y lo que sigue a cada uno es suyo.
    expect(edits(say('corona de disilicato en la 21 y contención superior'))).toEqual([
      { kind: 'product', itemId: 'A', productId: CORONA.id },
      { kind: 'addItem', itemId: 'NEW', productId: CONTENCION.id },
      option('material', 'disilicato'),
      option('maxilar', 'superior', 'NEW'),
      { kind: 'teeth', itemId: 'A', teeth: ['21'], mode: 'add' },
    ]);
    // Sin estar en un trabajo y con varios: hay que decir cuál.
    expect(say('maxilar superior', [item('A', CONTENCION.id), item('B', DOE.id)], null).noItem).toBe(true);
    // En Pedido, un producto con trabajos ya cargados es un trabajo más.
    expect(edits(say('escaneo para doe', [item('A', CORONA.id), item('B', DOE.id)], null))).toEqual([
      { kind: 'addItem', itemId: 'NEW', productId: ESCANEO.id },
      option('escaneo-para', 'doe', 'NEW'),
    ]);
    expect(edits(say('guía piloto', [item('A')]))).toEqual([{ kind: 'product', itemId: 'A', productId: GUIA_PILOTO.id }]);
    // Quitar un trabajo siempre se confirma.
    expect(say('quitá el trabajo 2', [item('A'), item('B')]).questions[0]).toMatchObject({ kind: 'removeItem', choices: [{ edits: [{ kind: 'removeItem', itemId: 'B' }] }] });
  });

  test('datos del pedido', () => {
    expect(edits(say('llegó por whatsapp'))).toEqual([{ kind: 'channel', channel: 'whatsapp' }]);
    expect(edits(say('recibido en el laboratorio'))).toEqual([{ kind: 'sede', sede: LAB_SEDE_VALUE }]);
    expect(edits(say('sede Carrasco'))).toEqual([{ kind: 'sede', sede: '1' }]);
    expect(edits(say('convenio Mutualista Sur'))).toEqual([{ kind: 'agreement', agreementId: '8' }]);
    expect(edits(say('sin convenio'))).toEqual([{ kind: 'agreement', agreementId: '' }]);
    expect(edits(say('notas internas: llamar antes de entregar'))).toEqual([{ kind: 'notes', value: 'llamar antes de entregar' }]);
    expect(say('fecha requerida el viernes').edits[0]).toMatchObject({ kind: 'requiredDate' });
    expect(say('doctora Yanina Betancourt corona').people).toEqual([{ role: 'doctor', names: ['yanina betancourt'], document: '', phone: '' }]);
    expect(say('paciente cédula 1 2 3 4 5 6 7 8').people).toEqual([{ role: 'patient', names: [], document: '12345678', phone: '' }]);
  });

  test('comandos', () => {
    expect(say('siguiente').command).toEqual({ kind: 'next' });
    expect(say('anterior').command).toEqual({ kind: 'previous' });
    expect(say('ir a revisar').command).toEqual({ kind: 'step', step: 'review' });
    expect(say('ir al pedido').command).toEqual({ kind: 'step', step: 'order' });
    expect(say('trabajo 2').command).toEqual({ kind: 'item', number: 2 });
    expect(say('qué falta').command).toEqual({ kind: 'missing' });
    expect(say('deshacer').command).toEqual({ kind: 'undo' });
    expect(say('parar dictado').command).toEqual({ kind: 'stop' });
    expect(say('guardar la solicitud').command).toEqual({ kind: 'save' });
    expect(say('duplicar este trabajo').edits[0]).toMatchObject({ kind: 'duplicateItem', itemId: 'A' });
  });

  test('la charla no carga nada', () => {
    for (const phrase of ['bueno el paciente tiene dolor hace días', 'ahora vemos qué hacemos con eso', 'dale perfecto gracias']) {
      const result = say(phrase, [item('A', CORONA.id)]);
      expect(result.edits, phrase).toEqual([]);
    }
  });
});

test.describe('Solicitud de laboratorio: agente del dictado (validación)', () => {
  const state = (items: LabDictationItem[], active: string | null = items[0]?.id ?? null): LabRequestAiState => ({
    items, activeItemId: active, laboratoryLabel: 'Laboratorio',
    questions: [{ heard: 'atm', choices: ['Corona', 'Carilla'] }],
  });

  test('solo pasa lo del catálogo y del producto de cada trabajo', () => {
    const current = state([item('A', CORONA.id, { teeth: ['36'] }), item('B', CONTENCION.id)]);
    const result = sanitizeLabRequestAiResult({
      edits: [
        { kind: 'option', item: 1, code: 'material', option: 'zirconio' },
        { kind: 'option', item: 1, code: 'material', option: 'pmma' }, // no permitida en Corona
        { kind: 'option', item: 2, code: 'material', option: 'zirconio' }, // Contención no tiene material
        { kind: 'teeth', item: 1, teeth: ['21', '99', 'x'], mode: 'add' },
        { kind: 'teeth', item: 2, teeth: ['11'] }, // Contención no lleva piezas
        { kind: 'spec_value', item: 2, code: 'grosor', value: 'mucho' }, // grosor es una selección
        { kind: 'add_item', product_id: DAM.id },
        { kind: 'spec_value', item: 3, code: 'avance-mm', value: 4 },
        { kind: 'product', item: 9, product_id: DOE.id }, // no hay trabajo 9
        { kind: 'add_item', product_id: 999 },
        { kind: 'quantity', value: 2 }, // sin trabajo: el actual
        { kind: 'origin', item: 1, origin: 'repeat' },
        { kind: 'due_date', item: 1, value: 'el viernes' },
        { kind: 'required_date', value: '2026-12-20' },
        { kind: 'sede', sede: LAB_SEDE_VALUE }, { kind: 'sede', sede: '55' },
        { kind: 'channel', channel: 'whatsapp' }, { kind: 'channel', channel: 'fax' },
        { kind: 'agreement', agreement_id: '8' }, { kind: 'agreement', agreement_id: '' }, { kind: 'agreement', agreement_id: '77' },
        { kind: 'remove_item', item: 1 }, { kind: 'save' },
      ],
      people: [{ role: 'patient', name: 'Ana Pérez', document: '1.234.567-8' }, { role: 'nurse', name: 'x' }],
      answers: [{ question: 0, choice: 1 }, { question: 0, choice: 5 }, { question: 3, choice: 0 }],
      commands: [{ kind: 'item', number: 2 }, { kind: 'save' }],
    }, dictationCatalog, current);

    const shown = result.edits.map((e) => (e.kind === 'addItem' ? { ...e, itemId: 'NEW' } : 'itemId' in e && e.itemId.length > 5 ? { ...e, itemId: 'NEW' } : e));
    expect(shown).toEqual([
      option('material', 'zirconio'),
      { kind: 'teeth', itemId: 'A', teeth: ['21'], mode: 'add' },
      { kind: 'addItem', itemId: 'NEW', productId: DAM.id },
      { kind: 'specValue', itemId: 'NEW', code: 'avance-mm', value: 4 },
      { kind: 'quantity', itemId: 'A', value: 2 },
      { kind: 'origin', itemId: 'A', origin: 'repeat' },
      { kind: 'requiredDate', value: '2026-12-20' },
      { kind: 'sede', sede: LAB_SEDE_VALUE },
      { kind: 'channel', channel: 'whatsapp' },
      { kind: 'agreement', agreementId: '8' },
      { kind: 'agreement', agreementId: '' },
    ]);
    // El trabajo agregado y su especificación apuntan al mismo id.
    const added = result.edits.find((e) => e.kind === 'addItem');
    const spec = result.edits.find((e) => e.kind === 'specValue');
    expect(added && spec && 'itemId' in spec && added.itemId === spec.itemId).toBe(true);
    expect(result.people).toEqual([{ role: 'patient', names: ['Ana Pérez'], document: '12345678', phone: '' }]);
    expect(result.answers).toEqual([{ question: 0, choice: 1 }]);
    expect(result.commands).toEqual([{ kind: 'item', number: 2 }]);
  });

  test('sin trabajo actual, lo de un trabajo sin número se descarta', () => {
    const result = sanitizeLabRequestAiResult({ edits: [{ kind: 'quantity', value: 2 }, { kind: 'notes', value: 'urgente' }] },
      dictationCatalog, state([item('A', CORONA.id), item('B')], null));
    expect(result.edits).toEqual([{ kind: 'notes', value: 'urgente' }]);
  });

  test('el contexto no lleva datos de personas', () => {
    const context = buildLabRequestAiContext(dictationCatalog, state([item('A', CORONA.id, { teeth: ['36'], specifications: { material: 'zirconio' } })]));
    expect(Object.keys(context).sort()).toEqual(['active_item', 'agreements', 'attributes', 'channels', 'items', 'products', 'questions', 'sedes']);
    expect(context.items).toEqual([{ number: 1, product_id: CORONA.id, specs: { material: 'zirconio' }, teeth: ['36'], origin: 'new', quantity: 1 }]);
    expect(context.sedes).toEqual([{ id: LAB_SEDE_VALUE, name: 'Laboratorio' }, { id: '1', name: 'Sede Carrasco' }, { id: '2', name: 'Pocitos' }]);
    expect(JSON.stringify(context)).not.toMatch(/patient|doctor|indications|notes/);
  });
});
