import { expect, test } from '@playwright/test';

import {
  buildDictationIndex, EMPTY_DICTATION_CONTEXT, interpretStudyOrderPhrase, teethBetween,
  type DictationContext, type DictationEdit, type DictationResult,
} from '@/lib/voice/study-order-dictation';

import { nameSearchRounds, pickByName, rankByName } from '@/lib/voice/person-name-match';
import { buildStudyOrderAiContext, sanitizeStudyOrderAiResult } from '@/lib/voice/study-order-ai-result';

import type { StudyOrderFormOptions, StudyOrderOption, StudyOrderOptionInput, StudyOrderOptionKind } from '@/lib/types';

/**
 * Dictado de la orden de estudio, sin navegador: frase → cambios del formulario. El catálogo es el de
 * Clínica Imagen; el id de cada estudio es `SECCIÓN:nombre`.
 *
 *   pnpm exec playwright test e2e/tests/study-orders/study-order-dictation-logic.spec.ts --project=chromium --no-deps
 */

const CATALOG: Record<string, [string, string[]]> = {
  'RX-INTRA': ['Radiografías intrabucales', ['Bitewing', 'Con conductimetría', 'Oclusal', 'Periapical', 'Relevamiento periapical completo']],
  'EST-EXTRA': ['Otros estudios extraorales', ['ATM (Boca abierta y cerrada) (LAMINOGRAFÍA)', 'Mano y puño (Carpal)', 'Sub mentón Vertex']],
  'RX-EXTRA': ['Radiografías extraorales', ['Panorámica (OPT)', 'Telerradiografía Frontal', 'Telerradiografía Perfil']],
  CEFALO: ['Estudios cefalométricos computarizados', ['Bjork Jarabak', 'Fundación Gnathos', 'Mcnamara', 'Ricketts', 'Ricketts Resumido', 'Roth Jarabak', 'Steiner Tweed', 'Trevis', 'VTO']],
  FOTO: ['Fotografías', ['1 anterior en inoclusión', '1 oclusión frente', '2 llaves de oclusión', '2 oclusales', '2 overjet/overbite', '3/4 perfil', 'con contacto oclusales', 'foto en dinámica', 'Perfil', 'Rostro frente', 'Rostro sonrisa', 'Todas las fotografías']],
  'MOD-DIG': ['Modelos digitales', ['Diagnóstico bolton', 'Diagnóstico Medidas dentarias', 'Diagnóstico Moyers', 'Duplicado en yeso', 'Impresión de modelos de trabajo', 'Impresión de modelos zocalados', 'Modelo digital', 'Modelo digital con informe', 'Modelos articulados con bisagra posterior', 'Ortodoncia', 'Ortopedia']],
  ALINEA: ['Ortodoncia invisible (alineadores)', ['Bimaxilar', 'Mandíbula', 'Maxilar']],
  CONEBEAM: ['Tomografía computarizada volumétrica Cone Beam', ['1 a 3 piezas', 'Cráneo completo', 'Hemiarco', 'Mandíbula completa', 'Maxilar completo']],
  'CIR-GUIA': ['Cirugía guiada para implantes', ['Escaneo', 'Guía de fresa iniciadora', 'Guía de precisión', 'Planeamiento', 'Tomografía']],
  M3DMIX: ['Realidad virtual M3DMIX', ['Maxilares e implantes', 'Nervio mandibular', 'Patología', 'Tercer molar']],
  ECO: ['Ecografías', ['ATM', 'Partes blandas']],
  'RESO-MAG': ['Resonancias magnéticas', ['Resonancia magnética ATM', 'Resonancia magnética partes blandas']],
  'IMP-3D': ['Impresión 3D (biomodelos)', ['Biomodelo cráneo completo', 'Biomodelo mandíbula', 'Biomodelo maxilar superior', 'Biomodelo región de interés']],
  'OTROS-SRV': ['Otros servicios', ['Diseño sonrisa e impresión en resina mockup', 'Dispositivo avance mandibular (DAM)', 'Endoguide', 'Escaneo final de ortodoncia + placas de contención', 'Perioguide para cirugía gingival', 'Placa neuromiorelajante/DOE', 'Placas de blanqueamiento', 'Planeamiento cirugía ortognática', 'Protector bucal', 'Sólo escaneo']],
};

const option = (kind: StudyOrderOptionKind, code: string, label: string, section: string | null, service: string | null, group: string | null, input: StudyOrderOptionInput = 'checkbox'): StudyOrderOption => ({
  id: code, option_kind: kind, code, label, section_code: section, service_id: service ? `${section}:${service}` : null, group_code: group, input_type: input, sort_order: 0,
});
const RETAINER = 'Escaneo final de ortodoncia + placas de contención';

const options: StudyOrderFormOptions = {
  sections: Object.entries(CATALOG).map(([code, [name, services]], i) => ({
    code, name, sort_order: i, services: services.map((service) => ({ id: `${code}:${service}`, name: service, section_code: code })),
  })),
  modifiers: [
    option('modifier', 'frankfort', 'Plano de Frankfort', 'RX-EXTRA', 'Telerradiografía Perfil', 'tecnica'),
    option('modifier', 'labios-reposo', 'Labios en reposo', 'RX-EXTRA', 'Telerradiografía Perfil', 'tecnica'),
    option('modifier', 'frontal-analisis', 'Con análisis', 'RX-EXTRA', 'Telerradiografía Frontal', null),
    option('modifier', 'cont-superior', 'SUPERIOR', 'OTROS-SRV', RETAINER, 'arcada'),
    option('modifier', 'cont-075', '0.75mm', 'OTROS-SRV', RETAINER, 'espesor'),
    option('modifier', 'cont-1', '1mm', 'OTROS-SRV', RETAINER, 'espesor'),
    option('modifier', 'cont-15', '1.5mm', 'OTROS-SRV', RETAINER, 'espesor'),
    option('modifier', 'cont-040', '0.40mm', 'OTROS-SRV', RETAINER, 'espesor'),
    option('modifier', 'cont-festoneado', 'FESTONEADO', 'OTROS-SRV', RETAINER, 'borde'),
    option('modifier', 'blanq-superior', 'SUPERIOR', 'OTROS-SRV', 'Placas de blanqueamiento', 'arcada'),
    option('modifier', 'doe-superior', 'SUPERIOR', 'OTROS-SRV', 'Placa neuromiorelajante/DOE', 'arcada'),
    option('modifier', 'doe-inferior', 'INFERIOR', 'OTROS-SRV', 'Placa neuromiorelajante/DOE', 'arcada'),
    option('modifier', 'sonrisa-superior', 'SUPERIOR', 'OTROS-SRV', 'Diseño sonrisa e impresión en resina mockup', 'arcada'),
    option('modifier', 'sonrisa-inferior', 'INFERIOR', 'OTROS-SRV', 'Diseño sonrisa e impresión en resina mockup', 'arcada'),
    option('modifier', 'modelos-trabajo-superior', 'SUPERIOR', 'MOD-DIG', 'Impresión de modelos de trabajo', 'arcada'),
    option('modifier', 'modelos-trabajo-inferior', 'INFERIOR', 'MOD-DIG', 'Impresión de modelos de trabajo', 'arcada'),
    option('modifier', 'est-implante', 'Implante', 'CONEBEAM', null, 'indicacion_clinica'),
    option('modifier', 'est-ortodoncia', 'Ortodoncia', 'CONEBEAM', null, 'indicacion_clinica'),
    option('modifier', 'est-atm', 'ATM', 'CONEBEAM', null, 'indicacion_clinica'),
    option('modifier', 'tomo-sin', 'Sin separación de tejidos blandos', 'CONEBEAM', null, null),
  ],
  texts: [
    option('text', 'implante-marca', 'Marca del implante', 'CIR-GUIA', null, null, 'text'),
    option('text', 'implante-fecha-cirugia', 'Fecha probable de cirugía', 'CIR-GUIA', null, null, 'date'),
    option('text', 'color-protector', 'Color del protector bucal', 'OTROS-SRV', null, null, 'text'),
  ],
  region_groups: [option('region_group', 'g1', 'Región', 'RX-INTRA', null, null), option('region_group', 'g2', 'Región', 'CONEBEAM', null, null)],
  delivery: [option('delivery', 'impreso', 'Impreso', null, null, null), option('delivery', 'imagencloud', 'Imagen Cloud', null, null, null), option('delivery', 'mail', 'Mail', null, null, null)],
};

const index = buildDictationIndex({
  options,
  sedes: [{ id: 3, name: 'Montevideo Shopping' }, { id: 7, name: 'Carrasco' }, { id: 9, name: 'Punta del Este' }, { id: 11, name: 'Colonia' }],
  channels: ['phone', 'in_person', 'whatsapp', 'email'],
});

interface Given { chosen?: string[]; teeth?: Record<string, string[]>; context?: DictationContext }
/** `frase | alternativa / alternativa`, como lo copia la prueba de reconocimiento. */
function say(heard: string, { chosen = [], teeth = {}, context = EMPTY_DICTATION_CONTEXT }: Given = {}): DictationResult {
  const [text, others = ''] = heard.split(' | ');
  return interpretStudyOrderPhrase(text, others.split(' / ').filter(Boolean), index, { serviceIds: new Set(chosen), teeth }, context);
}
const short = (edit: DictationEdit): string => {
  switch (edit.kind) {
    case 'service': return `${edit.on ? '+' : '-'}${edit.serviceId}`;
    case 'option': case 'sectionOption': case 'delivery': return `${edit.on ? '+' : '-'}${edit.code}`;
    case 'teeth': return `${{ add: '+', remove: '-', set: '=' }[edit.mode]}${edit.section}[${edit.teeth.join(' ')}]`;
    case 'text': return `${edit.code}=${edit.value}`;
    case 'notes': return `notes=${edit.value}`;
    case 'channel': return `channel=${edit.channel}`;
    case 'sede': return `sede=${edit.sedeId}`;
    case 'patient': return `patient=${edit.patient?.id ?? ''}`;
    case 'doctor': return `doctor=${edit.doctor?.id ?? ''}`;
    case 'withoutDoctor': return 'withoutDoctor';
    case 'register': return `register ${edit.role}`;
  }
};
const edits = (result: DictationResult) => result.edits.map(short);
const asks = (result: DictationResult) => result.questions.map((q) => `${q.kind}: ${q.choices.map((c) => c.edits.map(short).join(' ')).join(' | ')}`);

const PERFIL = 'RX-EXTRA:Telerradiografía Perfil';
const FRONTAL = 'RX-EXTRA:Telerradiografía Frontal';

test.describe('Órdenes de estudio: dictado (lógica)', () => {
  test('lo que reconoció el navegador con un micrófono real', () => {
    const cases: [string, string[]][] = [
      ['panorámica', ['+RX-EXTRA:Panorámica (OPT)']],
      ['bywin bike wing byte Queen  by | bytewin / bywing / bytewing / bike win / bike Wind / by Queen / byte Wind / byte win', ['+RX-INTRA:Bitewing']],
      ['periapical del 36 y 37 | periapical de 36 y 37 / periapical del 3637', ['+RX-INTRA:Periapical', '+RX-INTRA[36 37]']],
      ['relevamiento perialpical completo | relevamiento perió el picar completo', ['+RX-INTRA:Relevamiento periapical completo']],
      ['conductimetría | conductometría / conductimetria', ['+RX-INTRA:Con conductimetría']],
      ['radiografía de perfil con plano de Frankfurt | radiografía de perfil con plano de fanfort', [`+${PERFIL}`, '+frankfort']],
      ['crickets resumido rickets resumido', ['+CEFALO:Ricketts Resumido']],
      ['mesita  MC | mesita Mara / MC namara / MC namatter', ['+CEFALO:Mcnamara']],
      ['Rod jarabak | Rod jarabat / Rod jaravac / Rod jaravak', ['+CEFALO:Roth Jarabak']],
      ['peugear jarabac björk jarabak | peugear jarabak / peugear jarabat', ['+CEFALO:Bjork Jarabak']],
      ["plebis Travis Travis | Freddy's / plebes / plebies / travies / traviese / trevis / trebis / Trevi", ['+CEFALO:Trevis']],
      ['fundación natos | fundación Matos / fundación / fundacións', ['+CEFALO:Fundación Gnathos']],
      ['diagnóstico Bolton y Myers | diagnóstico Bolton y moyers', ['+MOD-DIG:Diagnóstico bolton', '+MOD-DIG:Diagnóstico Moyers']],
      ['fotos de overyette y overbite | fotos de overyette y overbike', ['+FOTO:2 overjet/overbite']],
      ['ecografía de ATM | ecografía de tm / ecografiada tm', ['+ECO:ATM']],
      ['placa de contención superior borde festoneado 075 | placa de contención superior Border festoneado 075', [`+OTROS-SRV:${RETAINER}`, '+cont-superior', '+cont-festoneado', '+cont-075']],
      ['endogaite endogaid | endogaid / endogait / endogai', ['+OTROS-SRV:Endoguide']],
      ['periodo  ga | periodogaite / periodogait / periodogais', ['+OTROS-SRV:Perioguide para cirugía gingival']],
      ['dispositivo de avance mandibular', ['+OTROS-SRV:Dispositivo avance mandibular (DAM)']],
      ['panorámica teles radiografía frontal y todas las fotografías se entrega por correo', ['+RX-EXTRA:Panorámica (OPT)', `+${FRONTAL}`, '+FOTO:Todas las fotografías', '+mail']],
    ];
    for (const [heard, expected] of cases) expect.soft(edits(say(heard)), heard).toEqual(expected);

    // Suena a otra cosa: pregunta.
    const steiner = say('stranger things | stranger / stranger Twitch / stranger twist');
    expect(edits(steiner)).toEqual([]);
    expect(asks(steiner)).toEqual(['confirm: +CEFALO:Steiner Tweed']);
    // "14 a 17" llegó pegado.
    const arch = say('en mi arco piezas 1417 en mi arco piezas 1417 | es mi arco piezas 1417');
    expect(edits(arch)).toEqual(['+CONEBEAM:Hemiarco']);
    expect(asks(arch)[0]).toBe('teethRange: +CONEBEAM[17 16 15 14] | +CONEBEAM[14 17]');
  });

  test('correcciones', () => {
    expect(edits(say('no es el 36 es el 46', { teeth: { 'RX-INTRA': ['36'] } }))).toEqual(['-RX-INTRA[36]', '+RX-INTRA[46]']);
    expect(edits(say('saca ricket es mcnamara', { chosen: ['CEFALO:Ricketts'] }))).toEqual(['-CEFALO:Ricketts', '+CEFALO:Mcnamara']);
    expect(edits(say('cambiá Ricketts por McNamara'))).toEqual(['-CEFALO:Ricketts', '+CEFALO:Mcnamara']);
    expect(edits(say('panorámica no'))).toEqual(['-RX-EXTRA:Panorámica (OPT)']);
    expect(edits(say('no, Ricketts', { chosen: ['CEFALO:Ricketts'] }))).toEqual(['-CEFALO:Ricketts']);
    expect(edits(say('no, Ricketts'))).toEqual(['+CEFALO:Ricketts']);
    expect(edits(say('solo el 36', { teeth: { 'RX-INTRA': ['36', '37'] }, chosen: ['RX-INTRA:Periapical'] }))).toEqual(['=RX-INTRA[36]']);
    // "Perfil" a secas es ambiguo, pero para quitarlo manda lo que está elegido.
    expect(edits(say('sacá perfil', { chosen: ['FOTO:Perfil'] }))).toEqual(['-FOTO:Perfil']);
    for (const phrase of ['deshacer', 'Deshacé', 'borrá lo último', 'volvé atrás']) expect(say(phrase).command, phrase).toBe('undo');
    expect(say('parar dictado').command).toBe('stop');
    expect(say('guardar la orden').command).toBe('save');
  });

  test('lo ambiguo pregunta, y la sección lo resuelve', () => {
    expect(asks(say('ATM'))).toEqual(['which: +EST-EXTRA:ATM (Boca abierta y cerrada) (LAMINOGRAFÍA) | +ECO:ATM | +RESO-MAG:Resonancia magnética ATM']);
    expect(edits(say('resonancia de ATM'))).toEqual(['+RESO-MAG:Resonancia magnética ATM']);
    expect(edits(say('laminografía de ATM'))).toEqual(['+EST-EXTRA:ATM (Boca abierta y cerrada) (LAMINOGRAFÍA)']);
    expect(asks(say('perfil'))[0]).toContain('FOTO:Perfil');
    expect(edits(say('foto de perfil'))).toEqual(['+FOTO:Perfil']);
    // La sección nombrada vale para las frases siguientes.
    const photos = say('fotos');
    expect(photos.bareSection).toBe('FOTO');
    expect(edits(say('perfil', { context: photos.context }))).toEqual(['+FOTO:Perfil']);
    // "Tomografía" sola pregunta cuál; no agrega la de cirugía guiada.
    const tomo = say('tomografía');
    expect(edits(tomo)).toEqual([]);
    expect(tomo.questions[0].choices).toHaveLength(5);
    expect(edits(say('tomografía de maxilar completo para implante'))).toEqual(['+CONEBEAM:Maxilar completo', '+est-implante']);
    expect(edits(say('ortodoncia'))).toEqual(['+MOD-DIG:Ortodoncia']);
    expect(edits(say('ortodoncia', { context: tomo.context }))).toEqual(['+est-ortodoncia']);
    expect(edits(say('sin separación de tejidos blandos', { context: tomo.context }))).toEqual(['+tomo-sin']);
  });

  test('piezas: rangos, pegadas y en qué odontograma van', () => {
    expect(teethBetween('14', '17')).toEqual(['17', '16', '15', '14']);
    expect(teethBetween('12', '22')).toEqual(['12', '11', '21', '22']);
    expect(teethBetween('14', '44')).toBeNull();
    expect(edits(say('periapical del 14 al 17'))).toEqual(['+RX-INTRA:Periapical', '+RX-INTRA[17 16 15 14]']);
    expect(edits(say('periapical 3637'))).toEqual(['+RX-INTRA:Periapical', '+RX-INTRA[36 37]']);
    expect(edits(say('periapical del 36 y tomografía de una a tres piezas del 46'))).toEqual(['+RX-INTRA:Periapical', '+CONEBEAM:1 a 3 piezas', '+RX-INTRA[36]', '+CONEBEAM[46]']);
    expect(edits(say('treinta y seis', { chosen: ['RX-INTRA:Periapical'] }))).toEqual(['+RX-INTRA[36]']);
    expect(edits(say('pieza tres seis', { chosen: ['RX-INTRA:Periapical'] }))).toEqual(['+RX-INTRA[36]']);
    expect(asks(say('36 y 37'))).toEqual(['teethSection: +RX-INTRA[36 37] | +CONEBEAM[36 37]']);
    // Un número que no es de una pieza no se toma.
    expect(edits(say('periapical del 19'))).toEqual(['+RX-INTRA:Periapical']);
    expect(say('periapical del 19').leftover).toBe('19');
  });

  test('opciones: solo del estudio elegido o nombrado', () => {
    expect(edits(say('labios en reposo', { chosen: [PERFIL] }))).toEqual(['+labios-reposo']);
    expect(edits(say('labios en reposo'))).toEqual([]);
    expect(edits(say('telerradiografía frontal con análisis'))).toEqual([`+${FRONTAL}`, '+frontal-analisis']);
    expect(edits(say('telerradiografía frontal sin análisis'))).toEqual([`+${FRONTAL}`, '-frontal-analisis']);
    for (const [said, code] of [['cero coma setenta y cinco', 'cont-075'], ['0,75', 'cont-075'], ['0.4', 'cont-040'], ['1,5 mm', 'cont-15'], ['un milímetro', 'cont-1'], ['uno y medio', 'cont-15']]) {
      expect(edits(say(said, { chosen: [`OTROS-SRV:${RETAINER}`] })), said).toEqual([`+${code}`]);
    }
    // Dos estudios con "superior": el último del que se habló o, si no, pregunta.
    const both = [`OTROS-SRV:${RETAINER}`, 'OTROS-SRV:Placas de blanqueamiento'];
    expect(asks(say('superior', { chosen: both }))).toEqual(['which: +cont-superior | +blanq-superior']);
    expect(edits(say('placas de blanqueamiento superior', { chosen: both }))).toEqual(['+OTROS-SRV:Placas de blanqueamiento', '+blanq-superior']);
    expect(edits(say('DOE superior'))).toEqual(['+OTROS-SRV:Placa neuromiorelajante/DOE', '+doe-superior']);
    expect(edits(say('modelos de trabajo inferior'))).toEqual(['+MOD-DIG:Impresión de modelos de trabajo', '+modelos-trabajo-inferior']);
    expect(edits(say('diseño de sonrisa superior e inferior'))).toEqual(['+OTROS-SRV:Diseño sonrisa e impresión en resina mockup', '+sonrisa-superior', '+sonrisa-inferior']);
    // El nombre del estudio ya dice "superior": no es la opción de otro.
    expect(edits(say('biomodelo maxilar superior', { chosen: ['OTROS-SRV:Placa neuromiorelajante/DOE'] }))).toEqual(['+IMP-3D:Biomodelo maxilar superior']);
  });

  test('envío, canal, sede y textos', () => {
    expect(edits(say('se entrega por correo'))).toEqual(['+mail']);
    expect(edits(say('llegó por correo'))).toEqual(['channel=email']);
    expect(asks(say('correo'))).toEqual(['emailUse: +mail | channel=email']);
    expect(edits(say('llegó por WhatsApp y se entrega impreso'))).toEqual(['channel=whatsapp', '+impreso']);
    expect(edits(say('sede Montevideo'))).toEqual(['sede=3']);
    expect(edits(say('en la sede de Punta del Este'))).toEqual(['sede=9']);
    expect(edits(say('Carrasco'))).toEqual(['sede=7']);
    expect(edits(say('la marca del implante es Straumann BLT'))).toEqual(['implante-marca=Straumann BLT']);
    expect(edits(say('aclaración: traer la panorámica anterior'))).toEqual(['notes=traer la panorámica anterior']);
    const cue = say('aclaración');
    expect(edits(cue)).toEqual([]);
    expect(edits(say('viene con dolor en la 36', { context: cue.context }))).toEqual(['notes=viene con dolor en la 36']);
    expect(edits(say('fecha de cirugía el 14 de enero'))[0]).toMatch(/^implante-fecha-cirugia=\d{4}-01-14$/);
  });

  test('paciente y doctor: a quién hay que buscar', () => {
    const people = (heard: string, given?: Given) => say(heard, given).people.map(({ role, names, document, phone }) => [role, names.join('/'), document, phone].filter(Boolean).join(':'));
    const cases: [string, string[]][] = [
      ['la paciente es Ximena echeverry | la paciente es Ximena Etcheverry', ['patient:ximena echeverry/ximena etcheverry']],
      ['La Piedad de la doctora de Yanina Betancourt', ['doctor:yanina betancourt']],
      ['paciente cédula 1 2 3 4 5 6 7 8', ['patient:12345678']],
      ['cédula 4.567.890-1', ['patient:45678901']],
      ['teléfono 099 123 456', ['patient:099123456']],
      ['paciente Ana Carrasco cédula 45678901 doctor Juan Pérez', ['patient:ana carrasco:45678901', 'doctor:juan perez']],
      ['la paciente se llama María de los Santos', ['patient:maria de los santos']],
      ['doctor Dos Santos', ['doctor:dos santos']],
      ['doctor Roth', ['doctor:roth']],
      ['no es el doctor Pérez es el doctor Gómez', ['doctor:gomez']],
      ['cambiá el doctor por Laura Silva', ['doctor:laura silva']],
      ['el paciente tiene dolor', []], ['la doctora la atiende en un momento', []], ['paciente nuevo', []], ['me da su cédula', []],
    ];
    for (const [heard, expected] of cases) expect.soft(people(heard), heard).toEqual(expected);

    // Junto con los estudios: el nombre termina donde empieza el estudio.
    const mixed = say('doctora Yanina Betancourt panorámica y periapical del 36');
    expect(mixed.people[0].names).toEqual(['yanina betancourt']);
    expect(edits(mixed)).toEqual(['+RX-EXTRA:Panorámica (OPT)', '+RX-INTRA:Periapical', '+RX-INTRA[36]']);
    expect(edits(say('sin doctor'))).toEqual(['withoutDoctor']);
    expect(edits(say('sacá el paciente'))).toEqual(['patient=']);

    // Primero la palabra y después el dato, en dos frases.
    const cue = say('paciente').context;
    expect(people('Ximena Pérez', { context: cue })).toEqual(['patient:ximena perez']);
    expect(edits(say('panorámica', { context: cue }))).toEqual(['+RX-EXTRA:Panorámica (OPT)']);
    expect(people('4 5 6 7 8 9 0 1', { context: say('cédula').context })).toEqual(['patient:45678901']);
  });

  test('nombres: se buscan y se ordenan por cómo suenan', () => {
    /** El ILIKE del servidor, para probar los patrones. */
    const ilike = (pattern: string, name: string) => new RegExp(pattern.replace(/%/g, '.*').replace(/_/g, '.'), 'i').test(name);
    const finds = (names: string[], name: string, accents = false) => nameSearchRounds(names, { accents }).some((round) => round.some((p) => ilike(p, name)));
    for (const [said, record] of [
      ['ximena echeverry', 'Ximena Etcheverry'], ['ximena echeverry', 'ECHEVERRI PEREZ XIMENA'], ['yanina betancourt', 'Janina Betancur'],
      ['ernan gonzales', 'Hernan Gonzalez'], ['ana perez lopez', 'Ana Perez'], ['valeria basquez', 'Baleria Vazquez'],
    ]) {
      expect.soft(finds([said], record), `${said} → ${record}`).toBe(true);
      expect.soft(rankByName([said], [{ id: '1', name: record }]), `${said} ~ ${record}`).toHaveLength(1);
    }
    // El buscador de doctores distingue las tildes.
    expect(finds(['martin perez'], 'Martín Pérez', true)).toBe(true);
    const ranked = rankByName(['juan perez'], [{ id: '1', name: 'Juana Peres' }, { id: '2', name: 'Juan Gómez' }, { id: '3', name: 'Pérez Juan' }]);
    expect(ranked.map(({ person }) => person.id)).toEqual(['3', '1']);
    expect(ranked[0].score).toBe(1);
    expect(pickByName('la de gomez', ['Juan Pérez', 'Juan Gómez'])).toBe(1);
    expect(pickByName('juan', ['Juan Pérez', 'Juan Gómez'])).toBeNull();
  });

  test('la charla no carga nada', () => {
    const chatter = [
      'buenos días tome asiento por favor', 'me da su cédula y el teléfono', 'la doctora la atiende en un momento', 'tiene que venir en ayunas o no hace falta',
      'viene por el seguro o es particular', 'el estacionamiento está a la vuelta', 'cuánto sale la placa', 'mire de frente y sonría un poco',
      'le duele cuando mastica de ese lado', 'hace un periodo que no viene', 'el martes a las tres de la tarde', 'perdón se me cortó la llamada',
      'tiene 36 años y vive en la otra cuadra', 'nos vemos el 15 de marzo a las 18', 'la paciente es Ximena Echeverry', 'cédula 1 2 3 4 5 6 7 8', 'teléfono 099 123 456', 'paciente cédula 12345678',
      'este es un extranger que vive acá', 'la semana que viene le mandamos todo por correo',
    ];
    for (const phrase of chatter) expect.soft(edits(say(phrase)), phrase).toEqual([]);
    // Un estudio en medio de la charla se pregunta.
    const loose = say('mi hermana también se hizo una panorámica el año pasado en otro lugar');
    expect(edits(loose)).toEqual([]);
    expect(asks(loose)).toEqual(['confirm: +RX-EXTRA:Panorámica (OPT)']);
    expect(edits(say('bueno, y también ponele una panorámica por favor'))).toEqual(['+RX-EXTRA:Panorámica (OPT)']);
  });
});

test.describe('Órdenes de estudio: agente del dictado (validación)', () => {
  const catalog = {
    options,
    sedes: [{ id: 3, name: 'Montevideo Shopping' }, { id: 7, name: 'Carrasco' }],
    channels: ['phone', 'whatsapp'] as const satisfies readonly ('phone' | 'whatsapp')[],
  };
  const state = { questions: [{ heard: 'atm', choices: ['ATM (ecografía)', 'ATM (tomografía)'] }], issues: [{ id: 'm1', label: 'No se lee: fecha' }] };

  test('solo pasa lo que está en el catálogo, con el grupo de cada opción', () => {
    const r = sanitizeStudyOrderAiResult({
      edits: [
        { kind: 'service', service_id: 'RX-INTRA:Periapical' },
        { kind: 'service', service_id: 'inventado' },
        { kind: 'option', service_id: 'RX-EXTRA:Telerradiografía Perfil', code: 'frankfort' },
        { kind: 'option', service_id: 'RX-INTRA:Periapical', code: 'frankfort' },
        { kind: 'section_option', section: 'CONEBEAM', code: 'est-atm', on: false },
        { kind: 'teeth', section: 'RX-INTRA', teeth: ['36', '1.6', '99'], mode: 'set' },
        { kind: 'teeth', section: 'RX-EXTRA', teeth: ['36'] },
        { kind: 'sede', sede_id: '7' },
        { kind: 'channel', channel: 'email' },
        { kind: 'notes', value: '  viene con dolor ' },
      ],
      people: [{ role: 'doctor', name: 'Ana Pérez' }, { role: 'otro', name: 'x' }],
      answers: [{ question: 0, choice: 1 }, { question: 0, choice: 7 }, { question: 3, choice: 0 }],
      review: [{ action: 'confirm', issue_id: 'm1' }, { action: 'next', issue_id: 'nope' }, { action: 'submit' }],
    }, { ...catalog, channels: [...catalog.channels] }, state);
    expect(r.edits).toEqual([
      { kind: 'service', serviceId: 'RX-INTRA:Periapical', on: true },
      { kind: 'option', serviceId: 'RX-EXTRA:Telerradiografía Perfil', group: 'tecnica', code: 'frankfort', on: true },
      { kind: 'sectionOption', section: 'CONEBEAM', group: 'indicacion_clinica', code: 'est-atm', on: false },
      { kind: 'teeth', section: 'RX-INTRA', teeth: ['36', '16'], mode: 'set' },
      { kind: 'sede', sedeId: '7' },
      { kind: 'notes', value: 'viene con dolor' },
    ]);
    expect(r.people).toEqual([{ role: 'doctor', names: ['Ana Pérez'], document: '', phone: '' }]);
    expect(r.answers).toEqual([{ question: 0, choice: 1 }]);
    expect(r.review).toEqual([{ action: 'confirm', issueId: 'm1' }, { action: 'next', issueId: null }]);
  });

  test('el contexto no lleva datos de personas', () => {
    const ctx = buildStudyOrderAiContext({ ...catalog, channels: [...catalog.channels] }, {
      ...state, selectedServiceIds: ['RX-INTRA:Periapical'], currentSection: 'RX-INTRA', focusedIssueId: 'm1',
    });
    expect(Object.keys(ctx).sort()).toEqual(['channels', 'current_section', 'delivery', 'focused_issue', 'issues', 'options', 'questions', 'sections', 'sedes', 'selected', 'services', 'texts']);
    expect((ctx.sections as { code: string; teeth: boolean }[]).filter((s) => s.teeth).map((s) => s.code)).toEqual(['RX-INTRA', 'CONEBEAM']);
  });
});
