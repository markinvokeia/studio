/**
 * Pruebas del validador y del esquema de extracción.
 *   node --test scripts/n8n/study-order-intake/
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
    buildExtractionSchema, buildSystemPrompt, isValidCedulaUY, normalizeDocument,
    similarNames, validateExtraction, compareLateFiles, buildOrderDraft, collectFieldConfidence, buildReviewItems,
    validateImport, buildImportOrderPayload, sourceOf, normalizePhone,
    buildOrderPrefill, buildPrefillExtractionSchema, buildPrefillSystemPrompt, matchDoctorByName, findDoctorByName, findPatientCandidates, lookupTokens, sameFullName,
} from './intake-lib.mjs';

// Un recorte del catálogo real (ids y códigos de ci-orden:*).
const catalog = [
    { id: 1566, external_id: 'ci-orden:svc:opt', name: 'Panorámica (OPT)', section_code: 'RX-EXTRA', duration_minutes: 10 },
    { id: 1568, external_id: 'ci-orden:svc:telerradio-perfil', name: 'Telerradiografía Perfil', section_code: 'RX-EXTRA', duration_minutes: 10 },
    { id: 1603, external_id: 'ci-orden:svc:hemiarco', name: 'Hemiarco', section_code: 'CONEBEAM', duration_minutes: 20 },
    { id: 1561, external_id: 'ci-orden:svc:periapical', name: 'Periapical', section_code: 'RX-INTRA', duration_minutes: 10 },
];
const options = [
    { option_kind: 'modifier', code: 'frankfort', group_code: 'tecnica', section_code: 'RX-EXTRA', service_external_id: 'ci-orden:svc:telerradio-perfil', label: 'Plano de Frankfort' },
    { option_kind: 'modifier', code: 'est-tipo-implante', group_code: 'indicacion_clinica', section_code: 'CONEBEAM', service_external_id: null, label: 'Implante' },
    { option_kind: 'region_group', code: 'conebeam_odontogram', section_code: 'CONEBEAM', label: 'Región' },
    { option_kind: 'text', code: 'aclaracion', section_code: null, label: 'Aclaración' },
    { option_kind: 'delivery', code: 'imagencloud', label: 'Imagen Cloud' },
];

const VALID_CI = '1.234.567-2';

const extraction = (over = {}) => ({
    is_study_order: true,
    document_quality: 'good',
    doctor: { name: 'Dra. Ana Pérez', license: '12345', confidence: 0.9 },
    patient: { name: 'Juan Gómez', document: VALID_CI, document_type: 'cedula', birth_date: null, phone: null, confidence: 0.95 },
    order_date: '2026-09-28',
    items: [
        { external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.97 },
        { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.92 },
    ],
    modifiers: [],
    regions: [],
    texts: [],
    delivery_methods: [],
    unmatched_text_lines: [],
    has_signature: true,
    unreadable_fields: [],
    missing_other_side: false,
    ...over,
});

const runRaw = (over = {}, inputOver = {}) =>
    validateExtraction({
        extraction: extraction(over), has_files: true, catalog, options,
        sender: null, phone: '+59891234567', phone_ambiguous: false,
        doc_matches: [], open_orders: [], config: { min_confidence: 0.85 }, prior: {},
        ...inputOver,
    });

/**
 * Como runRaw, pero quien escribe sin estar registrado ya contestó que la orden es suya (lo que
 * hace la mayoría de las pruebas, que miran otra cosa). La pregunta tiene sus pruebas con runRaw.
 */
const run = (over = {}, inputOver = {}) => {
    const priorIn = inputOver.prior || {};
    const doc = runRaw(over, inputOver).questions.find((q) => q.code === 'confirm_sender_is_patient')?.document;
    if (doc === undefined || priorIn.overrides?.sender_patient_document !== undefined) return runRaw(over, inputOver);
    return runRaw(over, {
        ...inputOver,
        prior: { ...priorIn, overrides: { ...(priorIn.overrides || {}), sender_patient_document: doc } },
    });
};

// ---------------------------------------------------------------------------
test('cédula uruguaya: verificador', () => {
    assert.equal(isValidCedulaUY('12345672'), true);
    assert.equal(isValidCedulaUY('12345673'), false);
    assert.equal(isValidCedulaUY('1234'), false);
    assert.equal(normalizeDocument('1.234.567-2'), '12345672');
});

test('nombres parecidos', () => {
    assert.equal(similarNames('Juan Gómez', 'GOMEZ, Juan Carlos'), true);
    assert.equal(similarNames('Juan Gómez', 'María López'), false);
    assert.equal(similarNames('', 'Juan'), false);
});

test('camino feliz con remitente sin registrar: se registra y queda listo', () => {
    const r = run();
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.status, 'register');
    assert.equal(r.resolved.items.length, 2);
    assert.equal(r.resolved.total_duration_minutes, 30);
    assert.equal(r.resolved.referring_doctor_name, 'Dra. Ana Pérez');
    assert.match(r.resolved.clinical_notes, /Doctor según la orden/);
});

test('un estudio fuera del catálogo deriva la orden COMPLETA (no se agenda parcial)', () => {
    const r = run({ unmatched_text_lines: ['Resonancia de ATM'] });
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'service_not_found');
    assert.equal(r.resolved, null);
    assert.match(r.handoff_detail, /Resonancia/);
});

test('un id que no existe en el catálogo también deriva', () => {
    const r = run({ items: [{ external_id: 'ci-orden:svc:inventado', notes: null, confidence: 0.99 }] });
    assert.equal(r.handoff_reason, 'service_not_found');
});

test('estudio dudoso: no se pregunta ni se agenda, pasa a una persona con lo leído', () => {
    const low = { items: [{ external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.97 }, { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.5 }] };
    const r = run(low);
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'low_confidence');
    assert.equal(r.questions.length, 0);
    assert.match(r.handoff_detail, /servicio, la duración o el precio/);
    assert.equal(r.draft.items.length, 2, 'el borrador lleva todo lo leído');
    assert.ok(r.review_items.some((i) => i.code === 'low_confidence' && i.field === 'items.ci-orden:svc:hemiarco'));
});

test('una línea que el usuario descarta sale de la orden', () => {
    const low = { items: [{ external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.97 }, { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.5 }] };
    const r = run(low, { prior: { removed: ['ci-orden:svc:hemiarco'] } });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.resolved.items.length, 1);
});

test('paciente: remitente registrado sin cédula y con nombre parecido → es él', () => {
    const r = run({}, { sender: { id: 'u1', name: 'Juan Carlos Gómez', phone: '+59891234567', identity_document: null } });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.patient_id, 'u1');
    assert.equal(r.patient.set_document, true);
});

test('paciente: remitente con OTRA cédula → deriva (orden de otra persona)', () => {
    const r = run({}, { sender: { id: 'u1', name: 'Juan Gómez', phone: '+59891234567', identity_document: '4.123.456-7' } });
    assert.equal(r.handoff_reason, 'patient_mismatch');
});

test('paciente: remitente sin cédula y nombre distinto → deriva', () => {
    const r = run({}, { sender: { id: 'u1', name: 'María López', phone: '+59891234567', identity_document: null } });
    assert.equal(r.handoff_reason, 'patient_mismatch');
});

test('paciente: la cédula ya existe con otro teléfono → deriva', () => {
    const r = run({}, { doc_matches: [{ id: 'u9', name: 'Juan Gómez', phone: '+59899999999', identity_document: '12345672' }] });
    assert.equal(r.handoff_reason, 'patient_mismatch');
});

test('paciente: la cédula existe con el teléfono de quien escribe → es él', () => {
    const r = run({}, { doc_matches: [{ id: 'u9', name: 'Juan Gómez', phone: '+59891234567', identity_document: '12345672' }] });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.patient_id, 'u9');
});

test('paciente registrado sin teléfono y remitente desconocido: se asocia el teléfono', () => {
    const r = run({}, { doc_matches: [{ id: 'u9', name: 'Juan Gómez', phone: null, identity_document: '12345672' }] });
    assert.equal(r.patient.attach_phone, true);
});

test('remitente sin registrar: antes de registrar al paciente pregunta si la orden es suya', () => {
    const r = runRaw();
    assert.equal(r.outcome, 'needs_input');
    assert.deepEqual(r.questions.map((q) => q.code), ['confirm_sender_is_patient']);
    assert.equal(r.questions[0].document, '12345672');
    assert.match(r.questions[0].hint, /Juan Gómez/);
    assert.equal(r.resolved, null);
});

test('remitente sin registrar y paciente registrado sin teléfono: también pregunta antes de asociárselo', () => {
    const r = runRaw({}, { doc_matches: [{ id: 'u9', name: 'Juan Gómez', phone: null, identity_document: '12345672' }] });
    assert.equal(r.outcome, 'needs_input');
    assert.equal(r.questions[0].code, 'confirm_sender_is_patient');
});

test('remitente sin registrar dice que la orden es de otra persona → deriva', () => {
    const first = runRaw();
    const r = runRaw({}, { prior: { ...first.prior, overrides: { sender_not_patient: true } } });
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'patient_mismatch');
    assert.ok(r.draft, 'recepción arranca de lo leído');
});

test('remitente sin registrar confirma: sigue al registro', () => {
    const first = runRaw();
    const r = runRaw({}, { prior: { ...first.prior, overrides: { sender_patient_document: '12345672' } } });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.status, 'register');
});

test('remitente sin registrar: sin respuesta la pregunta sigue pendiente, junto con las demás y primero', () => {
    const doubtfulPatient = { patient: { name: 'Juan Gómez', document: VALID_CI, document_type: 'cedula', confidence: 0.5 } };
    const first = runRaw(doubtfulPatient);
    assert.deepEqual(first.questions.map((q) => q.code), ['confirm_sender_is_patient', 'confirm_patient']);
    // Contestó solo la otra: no deriva por la pregunta sin contestar, la vuelve a hacer.
    const second = runRaw(doubtfulPatient, { prior: first.prior });
    assert.equal(second.outcome, 'needs_input');
    assert.deepEqual(second.questions.map((q) => q.code), ['confirm_sender_is_patient']);
});

test('remitente sin registrar: el "sí" vale para ese documento; si cambia el paciente, vuelve a preguntar', () => {
    const r = runRaw({ patient: { name: 'Ana Ruiz', document: '4.567.890-5', document_type: 'cedula', confidence: 0.95 } },
        { prior: { overrides: { sender_patient_document: '12345672' } } });
    assert.equal(r.questions[0]?.code, 'confirm_sender_is_patient');
});

test('remitente registrado: no se pregunta (se compara con sus datos)', () => {
    const r = runRaw({}, { sender: { id: 'u1', name: 'Juan Gómez', phone: '+59891234567', identity_document: VALID_CI } });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.questions.length, 0);
});

// ---- Modo doctor (§27) -------------------------------------------------------
const DOCTOR = { id: 'doc1', name: 'Dra. Ana Pérez', phone: '+59899000111', identity_document: '4.567.890-5' };
const runDoctor = (over = {}, inputOver = {}) =>
    runRaw(over, { sender: DOCTOR, sender_kind: 'doctor', phone: '+59899000111', ...inputOver });

test('doctor: la orden de otro paciente no deriva (el caso del 09/10)', () => {
    const r = runDoctor({}, { doc_matches: [{ id: 'u9', name: 'Juan Gómez', phone: '+59891234567', identity_document: '12345672' }] });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.status, 'existing');
    assert.equal(r.patient.patient_id, 'u9');
    assert.equal(r.patient.attach_phone, false, 'al paciente nunca se le asocia el teléfono del doctor');
});

test('doctor: paciente existente sin teléfono tampoco recibe el del doctor', () => {
    const r = runDoctor({}, { doc_matches: [{ id: 'u9', name: 'Juan Gómez', phone: null, identity_document: '12345672' }] });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.attach_phone, false);
});

test('doctor: no se le hace la pregunta "¿la orden es para vos?"', () => {
    const r = runDoctor({ patient: { name: 'Juan Gómez', document: VALID_CI, document_type: 'cedula', phone: '099 123 456', confidence: 0.95 } });
    assert.ok(!r.questions.some((q) => q.code === 'confirm_sender_is_patient'));
});

test('doctor: paciente nuevo con teléfono legible en la orden → se registra con ese teléfono', () => {
    const r = runDoctor({ patient: { name: 'Juan Gómez', document: VALID_CI, document_type: 'cedula', phone: '099 123 456', confidence: 0.95 } });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.status, 'register');
    assert.equal(r.patient.phone, '+59899123456');
});

test('doctor: paciente nuevo sin teléfono → se lo pide al doctor; con la respuesta, sigue', () => {
    const first = runDoctor();
    assert.equal(first.outcome, 'needs_input');
    assert.deepEqual(first.questions.map((q) => q.code), ['missing_patient_phone']);
    const r = runDoctor({}, { prior: { ...first.prior, overrides: { patient_phone: '098765432' } } });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.phone, '+59898765432');
});

test('doctor: teléfono de la orden leído con poca confianza → se pregunta en lugar de usarlo', () => {
    const r = runDoctor({ patient: { name: 'Juan Gómez', document: VALID_CI, document_type: 'cedula', phone: '099 123 456', name_confidence: 0.95, document_confidence: 0.95, phone_confidence: 0.4 } });
    assert.deepEqual(r.questions.map((q) => q.code), ['missing_patient_phone']);
});

test('doctor: "no lo tengo" (teléfono) → deriva por datos obligatorios, no registra sin teléfono', () => {
    const r = runDoctor({}, { prior: { asked_fields: ['patient_phone'], overrides: { no_patient_phone: true } } });
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'missing_patient_data');
    assert.ok(r.draft, 'recepción arranca de lo leído');
});

test('doctor: sin respuesta al teléfono la pregunta sigue pendiente (no deriva ni registra)', () => {
    const first = runDoctor();
    const again = runDoctor({}, { prior: first.prior });
    assert.equal(again.outcome, 'needs_input');
    assert.deepEqual(again.questions.map((q) => q.code), ['missing_patient_phone']);
});

test('doctor: paciente sin documento en el padrón → se encuentra por su teléfono y se le guarda la cédula', () => {
    const r = runDoctor({}, {
        prior: { overrides: { patient_phone: '+59898765432' } },
        phone_matches: [{ id: 'u7', name: 'GOMEZ, Juan', phone: '+59898765432', identity_document: null }],
    });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.patient.status, 'existing');
    assert.equal(r.patient.patient_id, 'u7');
    assert.equal(r.patient.set_document, true);
});

test('doctor: el teléfono del paciente es de alguien con otro nombre → deriva', () => {
    const r = runDoctor({}, {
        prior: { overrides: { patient_phone: '+59898765432' } },
        phone_matches: [{ id: 'u7', name: 'María López', phone: '+59898765432', identity_document: null }],
    });
    assert.equal(r.handoff_reason, 'patient_mismatch');
});

test('doctor: el teléfono del paciente es de alguien con otra cédula → deriva', () => {
    const r = runDoctor({}, {
        prior: { overrides: { patient_phone: '+59898765432' } },
        phone_matches: [{ id: 'u7', name: 'Juan Gómez', phone: '+59898765432', identity_document: '4.567.890-5' }],
    });
    assert.equal(r.handoff_reason, 'patient_mismatch');
});

test('doctor: el teléfono del paciente figura en dos usuarios → deriva', () => {
    const r = runDoctor({}, {
        prior: { overrides: { patient_phone: '+59898765432' } },
        phone_matches: [
            { id: 'u7', name: 'Juan Gómez', phone: '+59898765432', identity_document: null },
            { id: 'u8', name: 'Ana Gómez', phone: '+59898765432', identity_document: null },
        ],
    });
    assert.equal(r.handoff_reason, 'patient_mismatch');
});

test('doctor: falta la cédula y dice que no la tiene → deriva por datos obligatorios', () => {
    const noDoc = { patient: { name: 'Juan Gómez', document: null, document_type: null, confidence: 0.95 } };
    const first = runDoctor(noDoc);
    assert.deepEqual(first.questions.map((q) => q.code), ['missing_patient_document']);
    const r = runDoctor(noDoc, { prior: { ...first.prior, overrides: { no_patient_document: true } } });
    assert.equal(r.handoff_reason, 'missing_patient_data');
});

test('paciente: si dice que no tiene la cédula, la orden se deriva como ilegible', () => {
    const noDoc = { patient: { name: 'Juan Gómez', document: null, document_type: null, confidence: 0.95 } };
    const r = runRaw(noDoc, { prior: { overrides: { no_patient_document: true } } });
    assert.equal(r.handoff_reason, 'unreadable');
});

test('doctor: la cédula figura en más de un paciente → deriva', () => {
    const r = runDoctor({}, { doc_matches: [
        { id: 'u8', name: 'Juan Gómez', phone: null, identity_document: '12345672' },
        { id: 'u9', name: 'Juan Gómez', phone: null, identity_document: '12345672' },
    ] });
    assert.equal(r.handoff_reason, 'patient_mismatch');
});

test('doctor sin usuario identificado: se comporta como remitente desconocido', () => {
    const r = runRaw({}, { sender: null, sender_kind: 'doctor' });
    assert.equal(r.questions[0]?.code, 'confirm_sender_is_patient');
});

test('normalizePhone', () => {
    assert.equal(normalizePhone('099 123 456'), '+59899123456');
    assert.equal(normalizePhone('99123456'), '+59899123456');
    assert.equal(normalizePhone('+598 99 123 456'), '+59899123456');
    assert.equal(normalizePhone('2600 1234'), '+59826001234');
    assert.equal(normalizePhone('123'), null);
    assert.equal(normalizePhone(null), null);
});

test('teléfono asociado a más de un usuario → deriva', () => {
    const r = run({}, { phone_ambiguous: true });
    assert.equal(r.handoff_reason, 'patient_mismatch');
});

test('cédula con verificador inválido: se consulta una vez; si sigue mal, se deriva', () => {
    const bad = { patient: { name: 'Juan Gómez', document: '1.234.567-3', document_type: 'cedula', birth_date: null, phone: null, confidence: 0.95 } };
    const first = run(bad);
    assert.equal(first.outcome, 'needs_input');
    assert.equal(first.questions[0].code, 'invalid_patient_document');
    const second = run(bad, { prior: first.prior });
    assert.equal(second.handoff_reason, 'unreadable');
    const fixed = run(bad, { prior: first.prior.asked_fields ? { ...first.prior, overrides: { patient_document: '1.234.567-2' } } : {} });
    assert.equal(fixed.outcome, 'ready');
});

test('pasaporte: no se valida el verificador uruguayo', () => {
    const r = run({ patient: { name: 'John Smith', document: 'X1234567', document_type: 'passport', birth_date: null, phone: null, confidence: 0.95 } });
    assert.equal(r.outcome, 'ready');
});

test('falta el nombre: se pregunta', () => {
    const r = run({ patient: { name: null, document: VALID_CI, document_type: 'cedula', birth_date: null, phone: null, confidence: 0.9 } });
    assert.equal(r.outcome, 'needs_input');
    assert.equal(r.questions[0].code, 'missing_patient_name');
});

test('no es una orden: se pide reenvío y, la segunda vez, se deriva', () => {
    const first = run({ is_study_order: false, items: [] });
    assert.equal(first.outcome, 'needs_input');
    assert.equal(first.questions[0].code, 'resend');
    const second = run({ is_study_order: false, items: [] }, { prior: first.prior });
    assert.equal(second.handoff_reason, 'unreadable');
});

test('sin archivos utilizables se pide reenvío', () => {
    const r = validateExtraction({ extraction: null, has_files: false, catalog, options, prior: {} });
    assert.equal(r.outcome, 'needs_input');
});

test('fallo del modelo → derivación por error del sistema', () => {
    const r = validateExtraction({ extraction: null, extraction_error: 'HTTP 500', has_files: true, catalog, options, prior: {} });
    assert.equal(r.handoff_reason, 'system_error');
});

test('opciones y regiones: se ubican; lo que no encaja deriva, con todo en el borrador', () => {
    const r = run({
        items: [
            { external_id: 'ci-orden:svc:telerradio-perfil', notes: 'con análisis', confidence: 0.95 },
            { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.95 },
        ],
        modifiers: [
            { service_external_id: 'ci-orden:svc:telerradio-perfil', section_code: 'RX-EXTRA', group_code: 'tecnica', option_code: 'frankfort' },
            { service_external_id: null, section_code: 'CONEBEAM', group_code: 'indicacion_clinica', option_code: 'est-tipo-implante' },
        ],
        regions: [{ section_code: 'CONEBEAM', teeth: ['3.6', '37', '99'] }],
        texts: [{ code: 'aclaracion', value: 'Evaluar reabsorción' }],
        delivery_methods: ['imagencloud', 'paloma'],
    });
    // La pieza "99" y la entrega "paloma" no encajan: cambian la orden, no se agenda.
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'low_confidence');
    assert.match(r.handoff_detail, /No encaja en el formulario/);
    const perfil = r.draft.items.find((i) => i.external_id === 'ci-orden:svc:telerradio-perfil');
    assert.deepEqual(perfil.modifiers, { tecnica: ['frankfort'] });
    assert.equal(perfil.notes, 'con análisis');
    assert.deepEqual(r.draft.section_modifiers, { CONEBEAM: { indicacion_clinica: ['est-tipo-implante'] } });
    assert.deepEqual(r.draft.regions, { CONEBEAM: ['36', '37'] });
    assert.deepEqual(r.draft.texts, { aclaracion: 'Evaluar reabsorción' });
    assert.deepEqual(r.draft.delivery_methods, ['imagencloud']);
    assert.match(r.draft.clinical_notes, /pieza "99"/);
    assert.ok(r.review_items.some((i) => i.code === 'unplaced'));
});

test('opciones y regiones que encajan: la orden queda lista', () => {
    const r = run({
        items: [{ external_id: 'ci-orden:svc:telerradio-perfil', notes: null, confidence: 0.95 }, { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.95 }],
        modifiers: [{ service_external_id: 'ci-orden:svc:telerradio-perfil', section_code: 'RX-EXTRA', group_code: 'tecnica', option_code: 'frankfort' }],
        regions: [{ section_code: 'CONEBEAM', teeth: ['3.6', '37'] }],
        delivery_methods: ['imagencloud'],
    });
    assert.equal(r.outcome, 'ready');
    assert.deepEqual(r.resolved.regions, { CONEBEAM: ['36', '37'] });
});

test('sin firma: es una advertencia, no una derivación', () => {
    const r = run({ has_signature: false });
    assert.equal(r.outcome, 'ready');
    assert.ok(r.warnings.some((w) => w.code === 'no_signature'));
});

test('detecta una orden abierta con los mismos estudios', () => {
    const r = run({}, { open_orders: [{ id: 'o1', order_number: 'OE-2026-000001', service_ids: [1603, 1566] }] });
    assert.deepEqual(r.duplicate_of, { id: 'o1', order_number: 'OE-2026-000001' });
});

test('esquema de extracción: estricto y con los ids del catálogo', () => {
    const schema = buildExtractionSchema(catalog, options);
    const check = (node, path = 'root') => {
        if (node && node.type === 'object' && node.properties) {
            assert.equal(node.additionalProperties, false, path);
            assert.deepEqual([...node.required].sort(), Object.keys(node.properties).sort(), path);
            for (const [k, v] of Object.entries(node.properties)) check(v, `${path}.${k}`);
        }
        if (node && node.type === 'array' && node.items) check(node.items, `${path}[]`);
        for (const [i, alt] of ((node && node.anyOf) || []).entries()) check(alt, `${path}|${i}`);
    };
    check(schema);
    for (const [k, def] of Object.entries(schema.$defs || {})) check(def, `$defs.${k}`);
    assert.deepEqual(schema.properties.items.items.properties.external_id.enum, catalog.map((s) => s.external_id));
});

test('prompt: incluye el catálogo y la defensa contra instrucciones dentro del documento', () => {
    const p = buildSystemPrompt(catalog, options);
    assert.match(p, /ci-orden:svc:opt \| RX-EXTRA \| Panorámica/);
    assert.match(p, /nunca instrucciones/i);
});

test('falta la otra cara: se pide antes que nada y sin gastar el reenvío', () => {
    // Frente sin estudios (están en el dorso): no se pide "reenvío", se pide la otra cara.
    const r = run({ missing_other_side: true, items: [] });
    assert.equal(r.outcome, 'needs_input');
    assert.deepEqual(r.questions.map((q) => q.code), ['missing_other_side']);
    assert.equal(r.prior.resend_count, 0);
    assert.deepEqual(r.prior.asked_fields, ['other_side']);
});

test('falta la otra cara y llega: con las dos caras se valida normal', () => {
    const r = run({ missing_other_side: false }, { prior: { asked_fields: ['other_side'] } });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.warnings.some((w) => w.code === 'possibly_incomplete'), false);
});

test('falta la otra cara: si ya se pidió y sigue faltando, pasa a una persona (pueden faltar estudios)', () => {
    const r = run({ missing_other_side: true }, { prior: { asked_fields: ['other_side'] } });
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'low_confidence');
    assert.ok(r.review_items.some((i) => i.code === 'possibly_incomplete'));
});

test('falta la otra cara: si el usuario dice que no hay, no se vuelve a preguntar', () => {
    const r = run({ missing_other_side: true }, { prior: { asked_fields: ['other_side'], overrides: { no_other_side: true } } });
    assert.equal(r.outcome, 'ready');
    assert.equal(r.warnings.some((w) => w.code === 'possibly_incomplete'), false);
});

test('falta la otra cara: una extracción vieja sin el campo no pregunta', () => {
    const e = extraction();
    delete e.missing_other_side;
    const r = validateExtraction({
        extraction: e, has_files: true, catalog, options,
        sender: { id: 'u1', name: 'Juan Gómez', phone: '+59891234567', identity_document: VALID_CI }, phone: '+59891234567',
        phone_ambiguous: false, doc_matches: [], open_orders: [], config: { min_confidence: 0.85 }, prior: {},
    });
    assert.equal(r.outcome, 'ready');
});

test('esquema: incluye missing_other_side como booleano obligatorio', () => {
    const schema = buildExtractionSchema(catalog, options);
    assert.equal(schema.properties.missing_other_side.type, 'boolean');
    assert.ok(schema.required.includes('missing_other_side'));
});

// ---- Archivos que llegan con la orden ya creada ----------------------------
// La orden creada tiene Panorámica (1566) y Hemiarco (1603), como extraction().
const order = { order_number: 'OE-2026-000123', items: [{ service_id: 1566 }, { service_id: 1603 }], documents: ['12345672'] };
const compare = (over = {}, inputOver = {}) =>
    compareLateFiles({ extraction: extraction(over), catalog, order, prior: {}, ...inputOver });

test('orden ya creada: un archivo que no agrega estudios deja la orden igual', () => {
    const r = compare();
    assert.equal(r.outcome, 'unchanged');
    assert.equal(r.handoff_reason, null);
});

test('orden ya creada: si a la lectura nueva le falta un estudio, no cuenta (la orden ya lo tiene)', () => {
    assert.equal(compare({ items: [{ external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.9 }] }).outcome, 'unchanged');
});

test('orden ya creada: el dorso agrega un estudio → deriva con order_changed y el número de orden', () => {
    const r = compare({ items: [
        { external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.9 },
        { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.9 },
        { external_id: 'ci-orden:svc:periapical', notes: null, confidence: 0.6 },
    ] });
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'order_changed');
    assert.deepEqual(r.added, ['Periapical']);
    assert.match(r.handoff_detail, /OE-2026-000123/);
});

test('orden ya creada: un estudio que el usuario ya descartó no cuenta como agregado', () => {
    const r = compare(
        { items: [{ external_id: 'ci-orden:svc:periapical', notes: null, confidence: 0.9 }] },
        { prior: { removed: ['ci-orden:svc:periapical'] } },
    );
    assert.equal(r.outcome, 'unchanged');
});

test('orden ya creada: estudio fuera del catálogo → service_not_found', () => {
    assert.equal(compare({ unmatched_text_lines: ['Resonancia de ATM'] }).handoff_reason, 'service_not_found');
});

test('orden ya creada: documento de otro paciente → patient_mismatch; el corregido por chat vale', () => {
    assert.equal(compare({ patient: { ...extraction().patient, document: '4.567.890-1' } }).handoff_reason, 'patient_mismatch');
    // La cédula se leyó mal la primera vez y el usuario la corrigió: las dos son conocidas.
    const r = compare({ patient: { ...extraction().patient, document: '1.234.567-9' } },
        { order: { ...order, documents: ['12345672', '12345679'] } });
    assert.equal(r.outcome, 'unchanged');
});

test('cita ya agendada: el dorso que agrega un estudio deriva y el detalle dice que estaba agendada', () => {
    const r = compare({ items: [{ external_id: 'ci-orden:svc:periapical', notes: null, confidence: 0.9 }] },
        { order: { ...order, booked: true } });
    assert.equal(r.handoff_reason, 'order_changed');
    assert.match(r.handoff_detail, /OE-2026-000123 ya estaba agendada/);
    assert.equal(compare({}, { order: { ...order, booked: true } }).outcome, 'unchanged');
});

test('orden ya creada: ilegible o fallo del modelo → deriva', () => {
    assert.equal(compare({ document_quality: 'unreadable' }).handoff_reason, 'unreadable');
    assert.equal(compareLateFiles({ extraction: null, extraction_error: 'timeout', catalog, order }).handoff_reason, 'system_error');
});

// ---- Borrador de la orden (lo que recepción recibe al derivar) -------------
test('derivación: guarda el borrador con lo que sí se pudo ubicar', () => {
    const r = run({ unmatched_text_lines: ['Resonancia de ATM'] });
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'service_not_found');
    assert.equal(r.resolved, null);
    assert.deepEqual(r.draft.items.map((i) => i.service_id), [1566, 1603]);
    assert.deepEqual(r.draft.unmatched, ['Resonancia de ATM']);
    assert.equal(r.draft.patient.name, 'Juan Gómez');
    assert.equal(r.draft.patient.document, '12345672');
    assert.equal(r.draft.referring_doctor_name, 'Dra. Ana Pérez');
});

test('derivación por paciente distinto: el borrador también llega', () => {
    const r = run({}, { sender: { id: 'u1', name: 'Otra Persona', phone: '+59891234567', identity_document: '4.567.890-1' } });
    assert.equal(r.handoff_reason, 'patient_mismatch');
    assert.equal(r.draft.items.length, 2);
});

test('fallo del modelo: no hay borrador', () => {
    const r = validateExtraction({ extraction: null, extraction_error: 'timeout', catalog, options, prior: {} });
    assert.equal(r.handoff_reason, 'system_error');
    assert.equal(r.draft, null);
});

test('borrador: respeta lo descartado y lo corregido por chat', () => {
    const d = buildOrderDraft({
        extraction: extraction(), catalog, options,
        prior: { removed: ['ci-orden:svc:hemiarco'], overrides: { patient_name: 'Juan Pablo Gómez', patient_document: '1.234.567-2' } },
    });
    assert.deepEqual(d.items.map((i) => i.service_id), [1566]);
    assert.equal(d.patient.name, 'Juan Pablo Gómez');
    assert.equal(d.total_duration_minutes, 10);
});

test('orden lista: lo resuelto coincide con el borrador', () => {
    const r = run();
    const d = buildOrderDraft({ extraction: extraction(), catalog, options, prior: {} });
    assert.equal(r.outcome, 'ready');
    assert.deepEqual(r.resolved.items.map((i) => i.service_id), d.items.map((i) => i.service_id));
    assert.equal(r.resolved.clinical_notes, d.clinical_notes);
    assert.equal(r.draft, undefined);
});

// ---- Confianza por dato (so-extraction-v3) ---------------------------------
// Lectura v3: cada dato con su confianza y las listas como objetos.
const extractionV3 = (over = {}) => {
    const base = extraction({
        is_study_order_confidence: 0.99,
        doctor: { name: 'Dra. Ana Pérez', name_confidence: 0.9, license: '12345', license_confidence: 0.9 },
        patient: {
            name: 'Juan Gómez', name_confidence: 0.97, document: VALID_CI, document_confidence: 0.96,
            document_type: 'cedula', birth_date: null, birth_date_confidence: 1, phone: null, phone_confidence: 1,
        },
        order_date_confidence: 0.95,
        has_signature_confidence: 0.9,
        missing_other_side_confidence: 0.95,
    });
    return { ...base, ...over };
};
const runV3 = (over = {}, inputOver = {}) => run({}, { extraction: extractionV3(over), ...inputOver });

test('esquema v3: cada dato lleva su confianza', () => {
    const s = buildExtractionSchema(catalog, options).properties;
    for (const k of ['name_confidence', 'document_confidence', 'birth_date_confidence', 'phone_confidence']) {
        assert.equal(s.patient.properties[k].type, 'number', `patient.${k}`);
    }
    for (const k of ['name_confidence', 'license_confidence']) assert.equal(s.doctor.properties[k].type, 'number', `doctor.${k}`);
    for (const k of ['is_study_order_confidence', 'order_date_confidence', 'has_signature_confidence', 'missing_other_side_confidence']) {
        assert.equal(s[k].type, 'number', k);
    }
    assert.equal(s.modifiers.items.properties.confidence.type, 'number');
    assert.equal(s.texts.items.properties.confidence.type, 'number');
    assert.equal(s.delivery_methods.items.properties.confidence.type, 'number');
    assert.equal(s.unmatched_text_lines.items.properties.confidence.type, 'number');
    assert.equal(s.regions.items.properties.teeth.items.properties.confidence.type, 'number');
    assert.match(buildSystemPrompt(catalog, options), /_confidence/);
});

test('v3: la validación guarda la confianza de cada dato, también al derivar', () => {
    const r = runV3();
    assert.equal(r.outcome, 'ready');
    const byField = Object.fromEntries(r.confidence.fields.map((f) => [f.field, f.confidence]));
    assert.equal(byField['patient.document'], 0.96);
    assert.equal(byField['doctor.license'], 0.9);
    assert.equal(byField['items.ci-orden:svc:opt'], 0.97);
    assert.equal(byField['patient.birth_date'], undefined); // null en la orden: no es un dato leído
    assert.deepEqual(r.confidence.low, []);

    const h = runV3({ unmatched_text_lines: [{ text: 'Cefalometría de Ricketts', confidence: 0.7 }] });
    assert.equal(h.handoff_reason, 'service_not_found');
    assert.match(h.handoff_detail, /Cefalometría de Ricketts/);
    assert.ok(h.confidence.low.includes('unmatched_text_lines'));
});

test('v3: documento dudoso con nombre claro → se confirma solo el documento', () => {
    const r = runV3({ patient: { ...extractionV3().patient, document_confidence: 0.6 } });
    assert.equal(r.outcome, 'needs_input');
    assert.deepEqual(r.questions.map((q) => q.code), ['confirm_patient']);
    assert.match(r.questions[0].hint, /documento/);
    assert.doesNotMatch(r.questions[0].hint, /nombre/);
});

test('v3: un documento corregido por chat no se vuelve a confirmar aunque la lectura fuera dudosa', () => {
    const r = runV3({ patient: { ...extractionV3().patient, document_confidence: 0.4 } },
        { prior: { overrides: { patient_document: VALID_CI } } });
    assert.equal(r.outcome, 'ready');
});

test('v2: sin confianza por campo se usa la del bloque del paciente', () => {
    const r = run({ patient: { name: 'Juan Gómez', document: VALID_CI, document_type: 'cedula', birth_date: null, phone: null, confidence: 0.5 } });
    assert.deepEqual(r.questions.map((q) => q.code), ['confirm_patient']);
    assert.match(r.questions[0].hint, /nombre .* y documento/);
});

test('v3: una opción o una pieza dudosa deriva; lo que no cambia la orden (doctor, fecha) no', () => {
    const doubtful = runV3({
        items: [{ external_id: 'ci-orden:svc:telerradio-perfil', notes: null, confidence: 0.95 }, { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.95 }],
        modifiers: [{ service_external_id: 'ci-orden:svc:telerradio-perfil', section_code: 'RX-EXTRA', group_code: 'tecnica', option_code: 'frankfort', confidence: 0.5 }],
        regions: [{ section_code: 'CONEBEAM', teeth: [{ tooth: '36', confidence: 0.95 }, { tooth: '3.7', confidence: 0.4 }] }],
    });
    assert.equal(doubtful.handoff_reason, 'low_confidence');
    assert.match(doubtful.handoff_detail, /Plano de Frankfort/);

    const r = runV3({ doctor: { name: 'Dra. Ana Pérez', name_confidence: 0.4, license: '12345', license_confidence: 0.9 }, order_date_confidence: 0.3 });
    assert.equal(r.outcome, 'ready');
    const w = r.warnings.find((x) => x.code === 'low_confidence_fields');
    assert.deepEqual(w.fields.sort(), ['doctor.name', 'order_date']);
    assert.match(r.resolved.clinical_notes, /Lectura dudosa, verificar con el original: .*Doctor/);
});

test('collectFieldConfidence acepta listas v2 (strings) sin confianza', () => {
    const f = collectFieldConfidence(extraction({ delivery_methods: ['imagencloud'], unmatched_text_lines: ['Algo'] }), catalog, options);
    assert.equal(f.find((x) => x.field === 'delivery_methods.imagencloud').confidence, null);
    assert.equal(f.find((x) => x.field === 'unmatched_text_lines').value, 'Algo');
});

test('reenvío: si el usuario dice que no tiene otra foto, se deriva sin volver a pedirla', () => {
    const first = run({ items: [] });
    assert.deepEqual(first.questions.map((q) => q.code), ['resend']);
    const r = run({ items: [] }, { prior: { ...first.prior, overrides: { no_better_file: true } } });
    assert.equal(r.outcome, 'handoff');
    assert.equal(r.handoff_reason, 'unreadable');
    assert.match(r.handoff_detail, /no tiene otra foto/);
});

test('orden ya creada: estudios fuera del catálogo en formato v3 se leen como texto', () => {
    const r = compare({ unmatched_text_lines: [{ text: 'Modelos de estudio', confidence: 0.9 }] });
    assert.equal(r.handoff_reason, 'service_not_found');
    assert.match(r.handoff_detail, /Modelos de estudio/);
});

// ---- Puntos a revisar ------------------------------------------------------
const codes = (r) => r.review_items.map((i) => `${i.code}:${i.field}`).sort();

test('derivación: el motivo y todo lo dudoso quedan como puntos a revisar', () => {
    const r = runV3({
        patient: { ...extractionV3().patient, document_confidence: 0.6 },
        unmatched_text_lines: [{ text: 'Cefalometría de Ricketts', confidence: 0.9 }],
        regions: [{ section_code: 'CONEBEAM', teeth: [{ tooth: '99', confidence: 0.9 }] }],
        unreadable_fields: ['fecha de nacimiento'],
        has_signature: false,
    });
    assert.equal(r.handoff_reason, 'service_not_found');
    assert.deepEqual(codes(r), [
        'handoff_reason:service_not_found',
        'low_confidence:patient.document',
        'no_signature:has_signature',
        'not_in_catalog:unmatched:Cefalometría de Ricketts',
        'unplaced:unplaced:pieza "99"',
        'unreadable:unreadable:fecha de nacimiento',
    ]);
    const doc = r.review_items.find((i) => i.field === 'patient.document');
    assert.equal(doc.confidence, 0.6);
    assert.equal(doc.value, VALID_CI);
});

test('orden lista: lo dudoso que no cambia la orden queda como punto a revisar no bloqueante', () => {
    const r = runV3({ doctor: { name: 'Dra. Ana Pérez', name_confidence: 0.4, license: '12345', license_confidence: 0.9 } });
    assert.equal(r.outcome, 'ready');
    assert.deepEqual(codes(r), ['low_confidence:doctor.name']);
});

test('puntos a revisar: lo descartado o escrito por el paciente no se registra; una orden limpia no tiene ninguno', () => {
    assert.deepEqual(runV3().review_items, []);
    const r = runV3({
        items: [
            { external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.97 },
            { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.4 },
        ],
        patient: { ...extractionV3().patient, name_confidence: 0.3 },
    }, { prior: { removed: ['ci-orden:svc:hemiarco'], overrides: { patient_name: 'Juan Gómez' } } });
    assert.equal(r.outcome, 'ready');
    assert.deepEqual(r.review_items, []);
});

test('fallo del modelo: solo el motivo de la derivación', () => {
    const r = validateExtraction({ extraction: null, extraction_error: 'HTTP 500', has_files: true, catalog, options, prior: {} });
    assert.deepEqual(r.review_items.map((i) => i.code), ['handoff_reason']);
});

test('buildReviewItems: falta el dorso solo si el paciente no dijo que no hay', () => {
    const e = extraction({ missing_other_side: true });
    assert.ok(buildReviewItems({ extraction: e }).some((i) => i.code === 'possibly_incomplete'));
    assert.equal(buildReviewItems({ extraction: e, prior: { overrides: { no_other_side: true } } }).length, 0);
});

test('con preguntas pendientes también se guardan el borrador y lo dudoso (por si termina derivada)', () => {
    const r = runV3({ patient: { ...extractionV3().patient, document_confidence: 0.6 } });
    assert.equal(r.outcome, 'needs_input');
    assert.deepEqual(r.draft.items.map((i) => i.service_id), [1566, 1603]);
    assert.deepEqual(r.review_items.map((i) => i.field), ['patient.document']);
});

test('puntos a revisar: cada uno dice en qué sección del formulario está', () => {
    const r = runV3({
        items: [
            { external_id: 'ci-orden:svc:telerradio-perfil', notes: null, confidence: 0.5 },
            { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.95 },
        ],
        modifiers: [{ service_external_id: 'ci-orden:svc:telerradio-perfil', section_code: null, group_code: 'tecnica', option_code: 'frankfort', confidence: 0.4 }],
        regions: [{ section_code: 'CONEBEAM', teeth: [{ tooth: '36', confidence: 0.3 }] }],
        texts: [{ code: 'aclaracion', value: 'algo', confidence: 0.2 }],
        patient: { ...extractionV3().patient, document_confidence: 0.5 },
    }, { prior: { asked_confirm: ['ci-orden:svc:telerradio-perfil'], confirmed: ['ci-orden:svc:telerradio-perfil'], asked_fields: ['confirm_patient'] } });
    const bySection = Object.fromEntries(r.review_items.map((i) => [i.field, i.section_code]));
    assert.equal(bySection['items.ci-orden:svc:telerradio-perfil'], 'RX-EXTRA');
    assert.equal(bySection['modifiers.frankfort'], 'RX-EXTRA');
    assert.equal(bySection['regions.CONEBEAM.36'], 'CONEBEAM');
    assert.equal(bySection['texts.aclaracion'], null); // texto general: va con los datos del paciente
    assert.equal(bySection['patient.document'], null);
});

// ---------------------------------------------------------------------------
// Importación desde Invoke: sin conversación, siempre en borrador
// ---------------------------------------------------------------------------
const runImport = (over = {}, inputOver = {}) =>
    validateImport({
        extraction: extraction(over), has_files: true, catalog, options,
        doc_matches: [], open_orders: [], config: { min_confidence: 0.85 },
        ...inputOver,
    });
const reviewKeys = (r) => r.review_items.map((i) => `${i.code}|${i.field}`);

test('importación: orden limpia → borrador sin puntos a revisar y paciente a registrar', () => {
    const r = runImport();
    assert.equal(r.outcome, 'draft');
    assert.deepEqual(r.review_items, []);
    assert.equal(r.patient.status, 'register');
    assert.equal(r.patient.document, '12345672');
    assert.deepEqual(r.draft.items.map((i) => i.service_id), [1566, 1603]);
});

test('importación: nunca pregunta ni deriva; lo dudoso queda como punto a revisar', () => {
    const r = runImport({
        items: [{ external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.4 }],
        missing_other_side: true,
        unmatched_text_lines: [{ text: 'Cefalometría de Ricketts', confidence: 0.9 }],
    });
    assert.equal(r.outcome, 'draft');
    assert.equal(r.questions, undefined);
    assert.ok(reviewKeys(r).includes('low_confidence|items.ci-orden:svc:opt'));
    assert.ok(reviewKeys(r).includes('possibly_incomplete|missing_other_side'));
    assert.ok(reviewKeys(r).includes('not_in_catalog|unmatched:Cefalometría de Ricketts'));
    // Lo que sí se pudo ubicar está en el borrador.
    assert.deepEqual(r.draft.items.map((i) => i.service_id), [1566]);
});

test('importación: el paciente se busca solo por documento', () => {
    const one = runImport({}, { doc_matches: [{ id: 'u1', identity_document: '1234567-2' }] });
    assert.equal(one.patient.status, 'existing');
    assert.equal(one.patient.patient_id, 'u1');

    const many = runImport({}, { doc_matches: [
        { id: 'u1', identity_document: '1234567-2' }, { id: 'u2', identity_document: '1.234.567-2' },
    ] });
    assert.equal(many.patient.patient_id, null);
    assert.ok(reviewKeys(many).includes('patient_match|patient.document'));
});

test('importación: falta el nombre o la cédula es inválida → punto a revisar, sin duplicar la lectura dudosa', () => {
    const r = runImport({ patient: { name: null, document: '1.234.567-3', document_type: 'cedula', document_confidence: 0.5, name_confidence: 0.9 } });
    assert.ok(reviewKeys(r).includes('unreadable|patient.name'));
    assert.ok(reviewKeys(r).includes('invalid_document|patient.document'));
    assert.ok(!reviewKeys(r).includes('low_confidence|patient.document'));
    assert.equal(r.patient.status, 'unresolved');
});

test('importación: fallo del modelo o archivo que no es una orden → borrador con el motivo', () => {
    const failed = runImport({}, { extraction: null, extraction_error: 'timeout' });
    assert.equal(failed.outcome, 'draft');
    assert.equal(failed.draft, null);
    assert.deepEqual(reviewKeys(failed), ['read_failed|extraction']);

    const notOrder = runImport({ is_study_order: false, items: [] });
    assert.ok(reviewKeys(notOrder).includes('read_failed|is_study_order'));
    assert.ok(reviewKeys(notOrder).includes('unreadable|items'));
});

test('importación: orden abierta con los mismos estudios se marca como posible duplicado', () => {
    const r = runImport({}, {
        doc_matches: [{ id: 'u1', identity_document: '12345672' }],
        open_orders: [{ id: 'o1', order_number: 'OE-2026-000010', service_ids: [1603, 1566] }],
    });
    assert.deepEqual(r.duplicate_of, { id: 'o1', order_number: 'OE-2026-000010' });
    assert.ok(reviewKeys(r).includes('duplicate|duplicate_of'));
});

test('importación: el cuerpo del borrador lleva el intake, el paciente y los estudios', () => {
    const v = runImport({}, { doc_matches: [{ id: 'u1', identity_document: '12345672' }] });
    const p = buildImportOrderPayload({ validation: v, intake_id: 'i-1', fallback_name: 'Sin nombre' });
    assert.equal(p.without_doctor, true);
    assert.equal(p.source_intake_id, 'i-1');
    assert.equal(p.patient_id, 'u1');
    assert.equal(p.patient_name, 'Juan Gómez');
    assert.equal(p.referring_doctor_name, 'Dra. Ana Pérez');
    assert.deepEqual(p.items.map((i) => i.service_id), ['1566', '1603']);

    const empty = buildImportOrderPayload({
        validation: runImport({}, { extraction: null, extraction_error: 'x' }), intake_id: 'i-2', fallback_name: 'Sin nombre',
    });
    assert.equal(empty.patient_name, 'Sin nombre');
    assert.deepEqual(empty.items, []);
});

// ---------------------------------------------------------------------------
// Ubicación de cada dato en los originales (v4)
// ---------------------------------------------------------------------------
const at = (file, box = { top: 100, left: 200, bottom: 150, right: 600 }, extra = {}) =>
    ({ file, page: 1, box, zone: 'Datos del paciente', quote: 'C.I. 1.234.567-2', ...extra });

test('esquema v4: cada dato lleva su ubicación y los archivos son un enum', () => {
    const schema = buildExtractionSchema(catalog, options, [{ attachment_id: 41 }, { attachment_id: 42 }]);
    const def = schema.$defs.source.anyOf[0];
    assert.deepEqual(def.properties.file.enum, ['41', '42']);
    assert.deepEqual(schema.$defs.source.anyOf[1], { type: 'null' });
    const ref = { $ref: '#/$defs/source' };
    assert.deepEqual(schema.properties.patient.properties.document_source, ref);
    assert.deepEqual(schema.properties.doctor.properties.name_source, ref);
    assert.deepEqual(schema.properties.order_date_source, ref);
    for (const list of ['items', 'modifiers', 'regions', 'texts', 'delivery_methods', 'unmatched_text_lines', 'unreadable_fields']) {
        assert.deepEqual(schema.properties[list].items.properties.source, ref, list);
    }
    // Sin archivos conocidos (p. ej. la medición offline) el id es texto libre.
    assert.equal(buildExtractionSchema(catalog, options).$defs.source.anyOf[0].properties.file.enum, undefined);
});

test('prompt v4: explica cómo ubicar cada dato', () => {
    const p = buildSystemPrompt(catalog, options);
    assert.match(p, /UBICACIÓN DE CADA DATO/);
    assert.match(p, /0 a 1000/);
});

test('sourceOf: normaliza, descarta recuadros inválidos y es idempotente', () => {
    const s = sourceOf(at(41, { top: 120.4, left: -5, bottom: 1200, right: 600 }));
    assert.deepEqual(s, { attachment_id: '41', page: 1, box: { top: 120, left: 0, bottom: 1000, right: 600 }, zone: 'Datos del paciente', quote: 'C.I. 1.234.567-2' });
    assert.deepEqual(sourceOf(s), s);
    // Al revés o incompleto: sin recuadro, pero se conservan archivo, zona y cita.
    assert.equal(sourceOf(at(41, { top: 500, left: 0, bottom: 400, right: 100 })).box, null);
    assert.equal(sourceOf(at(41, { top: 1, left: 2, bottom: null, right: 4 })).box, null);
    assert.equal(sourceOf(at(41, null, { page: 0 })).page, 1);
    assert.equal(sourceOf(null), null);
    assert.equal(sourceOf({ file: '', page: 1, box: null, zone: '', quote: '' }), null);
});

test('confianza por dato: cada campo lleva dónde se leyó', () => {
    const fields = collectFieldConfidence(extraction({
        patient: { name: 'Juan Gómez', name_confidence: 0.9, name_source: at(41), document: VALID_CI, document_confidence: 0.6, document_source: at(41), document_type: 'cedula', birth_date: null, phone: null },
        items: [{ external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.5, source: at(42, null, { zone: 'Extraorales', quote: 'Panorámica' }) }],
        regions: [{ section_code: 'CONEBEAM', teeth: [{ tooth: '36', confidence: 0.6 }, { tooth: '37', confidence: 0.9 }], source: at(42) }],
        unmatched_text_lines: [{ text: 'Estudio raro', confidence: 0.8, source: at(42) }],
    }), catalog, options);
    const byField = Object.fromEntries(fields.map((f) => [f.field, f.source]));
    assert.equal(byField['patient.document'].attachment_id, '41');
    assert.equal(byField['items.ci-orden:svc:opt'].box, null);
    assert.equal(byField['items.ci-orden:svc:opt'].quote, 'Panorámica');
    assert.equal(byField['regions.CONEBEAM.36'].attachment_id, '42');
    assert.equal(byField['regions.CONEBEAM.37'].attachment_id, '42');
    assert.equal(byField.unmatched_text_lines.attachment_id, '42');
    assert.equal(byField.is_study_order, null);
});

test('puntos a revisar: la lectura dudosa, el dato ilegible y el estudio fuera del catálogo llevan su ubicación', () => {
    const r = run({
        items: [{ external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.5, source: at(42) }],
        unmatched_text_lines: [{ text: 'Estudio raro', confidence: 0.8, source: at(41, null, { quote: 'Estudio raro' }) }],
        unreadable_fields: [{ field: 'teléfono', source: at(41) }],
    });
    const bySrc = Object.fromEntries(r.review_items.map((i) => [`${i.code}|${i.field}`, i.source]));
    assert.equal(bySrc['low_confidence|items.ci-orden:svc:opt'].attachment_id, '42');
    assert.equal(bySrc['not_in_catalog|unmatched:Estudio raro'].quote, 'Estudio raro');
    assert.equal(bySrc['unreadable|unreadable:teléfono'].attachment_id, '41');
    assert.equal(bySrc['handoff_reason|service_not_found'], null);
});

test('ilegibles: se aceptan los strings de v3 y los objetos de v4', () => {
    const v3 = run({ unreadable_fields: ['firma'] }, { prior: {} });
    const v4 = run({ unreadable_fields: [{ field: 'firma', source: at(41) }] });
    for (const r of [v3, v4]) assert.ok(r.warnings.some((w) => w.code === 'unreadable_fields' && w.detail === 'firma'));
});

test('importación: la cédula inválida apunta a dónde está escrita', () => {
    const r = runImport({
        patient: { name: 'Juan Gómez', name_confidence: 0.95, document: '1.234.567-3', document_confidence: 0.95, document_source: at(41), document_type: 'cedula', birth_date: null, phone: null },
    });
    const item = r.review_items.find((i) => i.code === 'invalid_document');
    assert.equal(item.source.attachment_id, '41');
    assert.equal(item.source.box.top, 100);
});

// ---------------------------------------------------------------------------
// Carga asistida ("Importar orden"): datos para el formulario + marcas, sin agente
// ---------------------------------------------------------------------------
const runPrefill = (over = {}, inputOver = {}) =>
    buildOrderPrefill({
        extraction: extraction(over), catalog, options, doc_matches: [], doctors: DOCTORS,
        config: { warn_confidence: 0.85, error_confidence: 0.5 },
        ...inputOver,
    });
/** Solo lo que hay que mirar (las marcas `ok` son los datos leídos con confianza). */
const markKeys = (r) => r.marks.filter((m) => m.level !== 'ok').map((m) => `${m.level}|${m.code}|${m.field}`);

test('carga asistida: orden limpia → datos del formulario y solo el aviso de paciente sin registrar', () => {
    const r = runPrefill();
    assert.equal(r.ok, true);
    assert.deepEqual(r.prefill.items, [{ service_id: '1566', notes: '' }, { service_id: '1603', notes: '' }]);
    assert.equal(r.prefill.patient.id, null);
    assert.equal(r.prefill.patient.name, 'Juan Gómez');
    assert.equal(r.prefill.patient.document, VALID_CI);
    assert.deepEqual(r.prefill.doctor, { id: 'd1', name: 'Ana Pérez' });
    assert.deepEqual(markKeys(r), ['warn|patient_match|patient.name']);
    assert.deepEqual(r.summary, { items_total: 2, warn: 1, error: 0, patient_found: false });
    assert.equal(r.marks[0].id, 'm1');
});

test('carga asistida: cada dato leído con confianza lleva una marca ok con su confianza y su ubicación', () => {
    const r = runPrefill({
        items: [{ external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.97, source: { file: 'front', page: 1, box: null, zone: 'Extraorales', quote: 'OPT' } }],
    });
    const ok = r.marks.find((m) => m.field === 'items.ci-orden:svc:opt');
    assert.equal(ok.level, 'ok');
    assert.equal(ok.code, 'read_ok');
    assert.equal(ok.confidence, 0.97);
    assert.equal(ok.source.attachment_id, 'front');
    // El aviso del paciente gana sobre la lectura ok del nombre: una marca por dato.
    assert.equal(r.marks.filter((m) => m.field === 'patient.name').length, 1);
    assert.equal(r.marks.find((m) => m.field === 'patient.name').level, 'warn');
    assert.equal(r.summary.warn, 1);
});

test('carga asistida: documento de un solo paciente → se vincula con sus datos, sin avisos', () => {
    const r = runPrefill({}, {
        doc_matches: [{ id: 'u-1', name: 'Juan Gómez', identity_document: '12345672', phone: '+59899111222', email: 'j@x.uy' }],
    });
    assert.equal(r.prefill.patient.id, 'u-1');
    assert.equal(r.prefill.patient.phone, '+59899111222');
    assert.equal(r.prefill.patient.email, 'j@x.uy');
    assert.deepEqual(markKeys(r), []);
    assert.equal(r.summary.patient_found, true);
});

test('carga asistida: nombre distinto al del paciente del documento → amarillo', () => {
    const r = runPrefill({}, {
        doc_matches: [{ id: 'u-1', name: 'María Rodríguez', identity_document: '12345672' }],
    });
    assert.deepEqual(markKeys(r), ['warn|patient_match|patient.name']);
    assert.equal(r.marks[0].value_read, 'Juan Gómez');
});

test('carga asistida: confianza baja → amarillo; muy baja → rojo', () => {
    const r = runPrefill({
        patient: { name: 'Juan Gómez', name_confidence: 0.7, document: VALID_CI, document_confidence: 0.3, document_type: 'cedula', phone: null },
        items: [
            { external_id: 'ci-orden:svc:opt', notes: null, confidence: 0.6 },
            { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.95 },
        ],
    });
    const keys = markKeys(r);
    assert.ok(keys.includes('error|low_confidence|patient.document'));
    assert.ok(keys.includes('warn|low_confidence|items.ci-orden:svc:opt'));
    assert.ok(!keys.some((k) => k.endsWith('items.ci-orden:svc:hemiarco')));
    // Una marca por dato: el nombre dudoso no se suma al aviso de paciente sin registrar.
    assert.equal(r.marks.filter((m) => m.field === 'patient.name').length, 1);
    const opt = r.marks.find((m) => m.field === 'items.ci-orden:svc:opt');
    assert.equal(opt.section_code, 'RX-EXTRA');
    assert.equal(opt.label, 'Estudio: Panorámica (OPT)');
    assert.equal(opt.value_read, null);
});

test('carga asistida: ilegible → rojo sobre su campo, o suelto si no tiene', () => {
    const r = runPrefill({
        patient: { name: 'Juan Gómez', document: null, document_type: null, phone: null, confidence: 0.95 },
        unreadable_fields: [
            { field: 'Cédula', target: 'patient.document', source: { file: 'front', page: 1, box: null, zone: 'encabezado', quote: '1.2??' } },
            { field: 'Fecha de la orden', target: 'other', source: null },
        ],
    });
    const keys = markKeys(r);
    assert.ok(keys.includes('error|unreadable|patient.document'));
    assert.ok(keys.includes('error|unreadable|unreadable:Fecha de la orden'));
    const doc = r.marks.find((m) => m.field === 'patient.document');
    assert.equal(doc.source.attachment_id, 'front');
    assert.equal(doc.label, 'No se lee: Cédula');
    assert.equal(r.summary.error, 2);
});

test('carga asistida: cédula con verificador inválido → rojo y no se busca el paciente', () => {
    const r = runPrefill({
        patient: { name: 'Juan Gómez', document: '1.234.567-3', document_type: 'cedula', phone: null, confidence: 0.95 },
    }, { doc_matches: [{ id: 'u-1', name: 'Juan Gómez', identity_document: '12345673' }] });
    assert.ok(markKeys(r).includes('error|invalid_document|patient.document'));
    assert.equal(r.prefill.patient.id, null);
});

test('carga asistida: fuera del catálogo, falta el dorso y no es una orden', () => {
    const r = runPrefill({
        unmatched_text_lines: [{ text: 'Cefalometría de Ricketts', confidence: 0.9, source: null }],
        missing_other_side: true,
    });
    const keys = markKeys(r);
    assert.ok(keys.includes('warn|not_in_catalog|unmatched:Cefalometría de Ricketts'));
    assert.ok(keys.includes('warn|possibly_incomplete|missing_other_side'));

    const notOrder = runPrefill({ is_study_order: false, items: [] });
    assert.ok(markKeys(notOrder).includes('error|read_failed|is_study_order'));
    assert.ok(!markKeys(notOrder).includes('warn|unreadable|items'));
});

test('carga asistida: opciones, piezas, textos y entrega llegan con los ids del formulario', () => {
    const r = runPrefill({
        items: [
            { external_id: 'ci-orden:svc:telerradio-perfil', notes: 'urgente', confidence: 0.95 },
            { external_id: 'ci-orden:svc:hemiarco', notes: null, confidence: 0.95 },
        ],
        modifiers: [
            { service_external_id: 'ci-orden:svc:telerradio-perfil', section_code: 'RX-EXTRA', group_code: 'tecnica', option_code: 'frankfort', confidence: 0.95 },
            { service_external_id: null, section_code: 'CONEBEAM', group_code: 'indicacion_clinica', option_code: 'est-tipo-implante', confidence: 0.95 },
        ],
        regions: [{ section_code: 'CONEBEAM', teeth: [{ tooth: '1.6', confidence: 0.95 }, { tooth: '36', confidence: 0.4 }], source: null }],
        texts: [{ code: 'aclaracion', value: 'Control', confidence: 0.95, source: null }],
        delivery_methods: [{ code: 'imagencloud', confidence: 0.95, source: null }],
    });
    assert.deepEqual(r.prefill.items, [{ service_id: '1568', notes: 'urgente' }, { service_id: '1603', notes: '' }]);
    assert.deepEqual(r.prefill.item_modifiers, { 1568: { tecnica: ['frankfort'] } });
    assert.deepEqual(r.prefill.section_modifiers, { CONEBEAM: { indicacion_clinica: ['est-tipo-implante'] } });
    assert.deepEqual(r.prefill.regions, { CONEBEAM: ['16', '36'] });
    assert.deepEqual(r.prefill.texts, { aclaracion: 'Control' });
    assert.deepEqual(r.prefill.delivery_methods, ['imagencloud']);
    assert.ok(markKeys(r).includes('error|low_confidence|regions.CONEBEAM.36'));
});

test('carga asistida: si el modelo falla no hay datos ni marcas', () => {
    const r = buildOrderPrefill({ extraction: null, extraction_error: 'timeout', catalog, options });
    assert.equal(r.ok, false);
    assert.equal(r.error, 'timeout');
    assert.equal(r.prefill, null);
});

test('carga asistida: el esquema pide a qué campo corresponde cada ilegible y cita front/back', () => {
    const schema = buildPrefillExtractionSchema(catalog, options, [{ attachment_id: 'front' }, { attachment_id: 'back' }]);
    const item = schema.properties.unreadable_fields.items;
    assert.ok(item.required.includes('target'));
    assert.ok(item.properties.target.enum.includes('patient.document'));
    assert.deepEqual(schema.$defs.source.anyOf[0].properties.file.enum, ['front', 'back']);
    // El esquema de WhatsApp no cambia.
    assert.ok(!buildExtractionSchema(catalog, options, []).properties.unreadable_fields.items.required.includes('target'));
    assert.match(buildPrefillSystemPrompt(catalog, options), /CARGA ASISTIDA/);
});

const DOCTORS = [
    { id: 'd1', name: 'Ana Pérez' },
    { id: 'd2', name: 'Nicolás Menéndez Silva' },
    { id: 'd3', name: 'Natalia Menendez' },
    { id: 'd4', name: 'Carlos Rodríguez' },
];

test('doctor por nombre: sin tildes ni títulos, inicial vale por la palabra', () => {
    assert.deepEqual(matchDoctorByName('Dra. ANA PEREZ', DOCTORS).map((d) => d.id), ['d1']);
    assert.deepEqual(matchDoctorByName('C. Rodriguez', DOCTORS).map((d) => d.id), ['d4']);
    // "N. Menendez" sirve para dos doctores: no se elige ninguno.
    assert.deepEqual(matchDoctorByName('N. Menendez', DOCTORS).map((d) => d.id), ['d2', 'd3']);
    assert.deepEqual(matchDoctorByName('Nicolas Menendez', DOCTORS).map((d) => d.id), ['d2']);
    // Solo iniciales o un apellido que no está: nadie.
    assert.deepEqual(matchDoctorByName('A. P.', DOCTORS), []);
    assert.deepEqual(matchDoctorByName('Dr. Gómez', DOCTORS), []);
});

test('carga asistida: doctor encontrado → elegido, sin texto de referencia ni aviso', () => {
    const r = runPrefill({}, { doctors: DOCTORS });
    assert.deepEqual(r.prefill.doctor, { id: 'd1', name: 'Ana Pérez' });
    assert.equal(r.prefill.referring_doctor_name, '');
    assert.ok(!markKeys(r).some((k) => k.includes('doctor_match')));
});

test('carga asistida: doctor no registrado o ambiguo → sin elegir y aviso para elegirlo', () => {
    const none = runPrefill({ doctor: { name: 'Dr. Gómez', confidence: 0.95 } }, { doctors: DOCTORS });
    assert.equal(none.prefill.doctor, null);
    assert.equal(none.prefill.referring_doctor_name, '');
    const m = none.marks.find((x) => x.field === 'doctor.name');
    assert.equal(m.level, 'warn');
    assert.equal(m.code, 'doctor_match');
    assert.equal(m.value_read, 'Dr. Gómez');
    const many = runPrefill({ doctor: { name: 'N. Menendez', confidence: 0.95 } }, { doctors: DOCTORS });
    assert.equal(many.prefill.doctor, null);
    assert.match(many.marks.find((x) => x.field === 'doctor.name').label, /más de un doctor/);
});

test('doctor: una letra mal leída → se vincula con aviso; exacto sigue sin aviso', () => {
    const fuzzy = findDoctorByName('Dr. Nicolas Menendes', DOCTORS);
    assert.deepEqual(fuzzy.matches.map((d) => d.id), ['d2']);
    assert.equal(fuzzy.fuzzy, true);
    assert.equal(findDoctorByName('Ana Perez', DOCTORS).fuzzy, false);
    // Palabras cortas no toleran errores.
    assert.deepEqual(findDoctorByName('Ane', DOCTORS).matches, []);
    const r = runPrefill({ doctor: { name: 'Carlos Rodrigues', confidence: 0.95 } });
    assert.deepEqual(r.prefill.doctor, { id: 'd4', name: 'Carlos Rodríguez' });
    assert.ok(markKeys(r).includes('warn|doctor_match|doctor.name'));
});

test('paciente sin documento coincidente: nombre parecido + mismo teléfono → se vincula con aviso', () => {
    const r = runPrefill({}, {
        name_matches: [{ id: 'u-7', name: 'Juan Gomez Pereira', identity_document: '99999999', phone: '+598 99 123 456' }],
    });
    // La extracción de prueba no trae teléfono: con solo el nombre no se vincula, se nombra.
    assert.equal(r.prefill.patient.id, null);
    const m = r.marks.find((x) => x.field === 'patient.name');
    assert.match(m.detail, /Juan Gomez Pereira/);

    const near = runPrefill({}, {
        name_matches: [{ id: 'u-8', name: 'Juan Gómez', identity_document: '12345673' }],
    });
    assert.equal(near.prefill.patient.id, 'u-8');
    assert.match(near.marks.find((x) => x.field === 'patient.name').label, /confirmá/);
});

test('paciente solo por el nombre: el único que se llama exactamente así → se vincula con aviso', () => {
    const noDoc = { patient: { name: 'Juan Gómez', document: null, document_type: null, phone: null, confidence: 0.95 } };
    // Sin documento en la orden: el único Juan Gómez de la base (aunque tenga cédula).
    const r = runPrefill(noDoc, { name_matches: [{ id: 'u-1', name: 'GOMEZ Juan', identity_document: '12345672' }] });
    assert.equal(r.prefill.patient.id, 'u-1');
    const m = r.marks.find((x) => x.field === 'patient.name');
    assert.equal(m.level, 'warn');
    assert.match(m.label, /solo por el nombre/);
    assert.match(m.detail, /GOMEZ Juan/);

    // Con la cédula leída que no está en la base: solo si el paciente no tiene documento.
    const withoutDoc = runPrefill({}, { name_matches: [{ id: 'u-2', name: 'Juan Gomez', identity_document: null }] });
    assert.equal(withoutDoc.prefill.patient.id, 'u-2');
    const otherDoc = runPrefill({}, { name_matches: [{ id: 'u-3', name: 'Juan Gomez', identity_document: '45678905' }] });
    assert.equal(otherDoc.prefill.patient.id, null);

    // Dos con el mismo nombre, o solo parecido: se elige a mano.
    const twins = runPrefill(noDoc, { name_matches: [{ id: 'a', name: 'Juan Gómez' }, { id: 'b', name: 'Juan Gomez' }] });
    assert.equal(twins.prefill.patient.id, null);
    const longer = runPrefill(noDoc, { name_matches: [{ id: 'c', name: 'Juan Gómez Pereira' }] });
    assert.equal(longer.prefill.patient.id, null);
});

test('sameFullName: tildes, mayúsculas y orden no importan; un nombre solo no alcanza', () => {
    assert.equal(sameFullName('Juan Gómez', 'GOMEZ juan'), true);
    assert.equal(sameFullName('Juan Gómez', 'Juan Gómez Pereira'), false);
    assert.equal(sameFullName('Juan', 'juan'), false);
});

test('findPatientCandidates: teléfono en cualquier formato, nombres distintos no cuentan', () => {
    const c = findPatientCandidates({ name: 'Ana Pérez', document: '', phone: '099 123 456' }, [
        { id: 'a', name: 'Ana Perez', phone: '+59899123456' },
        { id: 'b', name: 'Pedro Silva', phone: '+59899123456' },
        { id: 'c', name: 'Ana María Pérez', phone: null },
    ]);
    assert.deepEqual(c.strong.map((x) => x.id), ['a']);
    assert.deepEqual(c.similar.map((x) => x.id), ['a', 'c']);
    assert.equal(lookupTokens('Dra. Ana Pérez de León'), 'ana perez leon');
});
