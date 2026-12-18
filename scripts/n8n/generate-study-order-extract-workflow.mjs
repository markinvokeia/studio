#!/usr/bin/env node
/**
 * generate-study-order-extract-workflow.mjs
 * ---------------------------------------------------------------------------
 * Genera n8n-workflows/study-orders-extract.json: la carga asistida de una orden de estudio
 * ("Importar orden" en Invoke).
 *
 *   node scripts/n8n/generate-study-order-extract-workflow.mjs
 *
 *   POST /study-orders/extract   multipart: front (obligatorio), back (opcional); JPG/PNG/WEBP/PDF de 10 MB
 *     → lee la orden con el modelo de visión (mismo prompt y esquema que WhatsApp, más el dato del
 *       formulario de cada ilegible), busca al paciente por documento y RESPONDE en la misma llamada
 *       { prefill, marks, summary }: los datos para el formulario y una marca (amarilla o roja) por
 *       cada dato dudoso o ilegible.
 *
 * NO guarda nada: ni intake, ni orden, ni adjuntos, ni puntos a revisar. Tampoco usa el agente ni el
 * validador de WhatsApp. El formulario se abre con los datos y la persona decide si guarda; las fotos
 * se suben como frente y dorso de la orden al guardarla (flujos study-orders-image-*).
 *
 * Requiere STUDY_ORDERS_CREATE_FOR_DOCTOR y STUDY_ORDERS_VIEW_ALL (lo valida el SQL).
 * Umbrales: system_configurations study_order_import_warn_confidence (0.85) y
 * study_order_import_error_confidence (0.5).
 *
 * La lógica (esquema, prompt y la traducción a datos del formulario) está en
 * study-order-intake/intake-lib.mjs, con pruebas: no se edita a mano en n8n.
 * ---------------------------------------------------------------------------
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PROMPT_VERSION, SCHEMA_VERSION } from './study-order-intake/intake-lib.mjs';
import { EXTRACT_CONTEXT_SQL, EXTRACT_PATIENTS_SQL } from './study-orders-sql.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const OUT = join(ROOT, 'n8n-workflows', 'study-orders-extract.json');

// Sin imports ni `export`: el código se pega dentro de un nodo Code.
const LIB = readFileSync(join(HERE, 'study-order-intake', 'intake-lib.mjs'), 'utf8')
    .replace(/\r\n/g, '\n')
    .replace(/^export\s+/gm, '')
    .replace(/^\/\*\*[\s\S]*?\*\/\n/, '');

const JWT = { jwtAuth: { id: 'C6sB1r7ab5H5EmJj', name: 'JWT Auth account' } };
const PG = { postgres: { id: '6b7Sjdnppbfve8ka', name: 'Postgres account' } };
const OPENAI = { openAiApi: { id: '5Crz2RwSV99AIItb', name: 'OpenAi account 2' } };

/** Los mismos límites que el front (STUDY_ORDER_IMAGE_LIMITS en src/services/study-orders.ts). */
const MAX_BYTES = 10 * 1024 * 1024;

const nodes = [];
const connections = {};
const add = (name, type, typeVersion, parameters, position, extra = {}) => {
    nodes.push({ parameters, type, typeVersion, position, id: `so-extract-${nodes.length + 1}`, name, ...extra });
};
const link = (from, to, out = 0) => {
    const c = (connections[from] ||= { main: [] });
    while (c.main.length <= out) c.main.push([]);
    c.main[out].push({ node: to, type: 'main', index: 0 });
};
const x = (i) => i * 240;

const ifNode = (name, id, expr, position) => add(name, 'n8n-nodes-base.if', 2.2, {
    conditions: {
        options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
        conditions: [{ id, leftValue: expr, rightValue: true, operator: { type: 'boolean', operation: 'true', singleValue: true } }],
        combinator: 'and',
    },
    options: {},
}, position);

const pg = (name, query, queryReplacement, position) => add(name, 'n8n-nodes-base.postgres', 2.6, {
    operation: 'executeQuery', query, options: { queryReplacement },
}, position, { credentials: PG, alwaysOutputData: true });

const respond = (name, body, code, position) => add(name, 'n8n-nodes-base.respondToWebhook', 1.4, {
    respondWith: 'json', responseBody: body, options: { responseCode: code },
}, position);

const RESPOND_ERR = '={{ { code: $json.__code || 400, message: $json.__message || "Error", error_code: $json.__error_code || null, params: $json.__params || null, data: null } }}';

add('Extract: Webhook', 'n8n-nodes-base.webhook', 2.1, {
    httpMethod: 'POST',
    path: 'study-orders/extract',
    authentication: 'jwtAuth',
    responseMode: 'responseNode',
    options: { allowedOrigins: '*' },
}, [x(0), 0], { webhookId: 'study-orders-extract', credentials: JWT });

add('Extract: Validate', 'n8n-nodes-base.code', 2, {
    jsCode: `// Frente obligatorio y dorso opcional (campos 'front' y 'back' del multipart). Se valida tipo y
// tamaño antes de llamar al modelo, y cada archivo queda como data URL para el pedido.
const userId = $json.jwtPayload?.userId;
if (!userId) return [{ json: { __error: true, __code: 401, __error_code: 'AUTH_MISSING_USER', __message: 'Token sin userId' } }];

const MAX_BYTES = ${MAX_BYTES};
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const bin = $input.first().binary || {};
const keyOf = (side) => Object.keys(bin).find((k) => k === side || k.startsWith(side));
if (!keyOf('front')) return [{ json: { __error: true, __code: 400, __error_code: 'STUDY_ORDER_FRONT_REQUIRED', __message: 'Subí la foto del frente de la orden.' } }];

const files = [];
for (const side of ['front', 'back']) {
  const key = keyOf(side);
  if (!key) continue;
  const b = bin[key];
  const mime = String(b.mimeType || '').toLowerCase().split(';')[0].trim();
  const name = String(b.fileName || side);
  if (!ALLOWED.includes(mime)) {
    return [{ json: { __error: true, __code: 400, __error_code: 'FILE_FORMAT_NOT_SUPPORTED_NAMED', __params: { name }, __message: 'Formato no admitido: ' + name + '. Usá JPG, PNG, WEBP o PDF.' } }];
  }
  const buf = await this.helpers.getBinaryDataBuffer(0, key);
  if (buf.length === 0) return [{ json: { __error: true, __code: 400, __error_code: 'FILE_EMPTY_NAMED', __params: { name }, __message: 'El archivo ' + name + ' está vacío.' } }];
  if (buf.length > MAX_BYTES) return [{ json: { __error: true, __code: 400, __error_code: 'FILE_TOO_LARGE_NAMED', __params: { name, max_mb: 10 }, __message: 'El archivo ' + name + ' supera los 10 MB.' } }];
  files.push({ id: side, file_name: name, mime, data_url: 'data:' + mime + ';base64,' + buf.toString('base64') });
}
return [{ json: { user_id: String(userId), files } }];`,
}, [x(1), 0]);
link('Extract: Webhook', 'Extract: Validate');

ifNode('Extract: Input OK?', 'so-extract-input-ok', '={{ !$json.__error }}', [x(2), 0]);
link('Extract: Validate', 'Extract: Input OK?');
respond('Extract: Respond Error', RESPOND_ERR, '={{ $json.__code || 400 }}', [x(3), 220]);
link('Extract: Input OK?', 'Extract: Respond Error', 1);

pg('Extract: Load Context', EXTRACT_CONTEXT_SQL, '={{ [ $json.user_id ] }}', [x(3), 0]);
link('Extract: Input OK?', 'Extract: Load Context', 0);

ifNode('Extract: Allowed?', 'so-extract-allowed', '={{ $json.allowed === true }}', [x(4), 0]);
link('Extract: Load Context', 'Extract: Allowed?');
respond('Extract: Respond Forbidden',
    '={{ { code: 403, message: "No tenés permiso para cargar órdenes desde una foto", data: null } }}', 403, [x(5), 220]);
link('Extract: Allowed?', 'Extract: Respond Forbidden', 1);

add('Extract: Build Vision Request', 'n8n-nodes-base.code', 2, {
    jsCode: `${LIB}

// ---- Pedido al modelo: frente y dorso como partes del mensaje -----------------
const ctx = $input.first().json;
const files = $('Extract: Validate').first().json.files;
const parts = [{ type: 'text', text: 'Transcribí la orden de estudios que figura en los archivos adjuntos (el frente y, si está, el dorso de la misma orden).' }];
for (const f of files) {
  parts.push({ type: 'text', text: 'ARCHIVO ' + f.id + (f.mime === 'application/pdf' ? ' (PDF, varias páginas posibles)' : ' (imagen)') });
  if (f.mime === 'application/pdf') {
    parts.push({ type: 'file', file: { filename: f.file_name || (f.id + '.pdf'), file_data: f.data_url } });
  } else {
    parts.push({ type: 'image_url', image_url: { url: f.data_url, detail: 'high' } });
  }
}
const sent = files.map((f) => ({ attachment_id: f.id }));
const body = {
  model: ctx.config.vision_model,
  messages: [
    { role: 'system', content: buildPrefillSystemPrompt(ctx.catalog, ctx.options) },
    { role: 'user', content: parts },
  ],
  response_format: {
    type: 'json_schema',
    json_schema: { name: 'study_order_extraction', strict: true, schema: buildPrefillExtractionSchema(ctx.catalog, ctx.options, sent) },
  },
};
return [{ json: { body, model: ctx.config.vision_model, started_at: Date.now() } }];`,
}, [x(5), 0]);
link('Extract: Allowed?', 'Extract: Build Vision Request', 0);

add('Extract: Vision Request', 'n8n-nodes-base.httpRequest', 4.2, {
    method: 'POST',
    url: 'https://api.openai.com/v1/chat/completions',
    authentication: 'predefinedCredentialType',
    nodeCredentialType: 'openAiApi',
    sendBody: true,
    specifyBody: 'json',
    jsonBody: '={{ JSON.stringify($json.body) }}',
    options: { timeout: 180000, response: { response: { neverError: true, responseFormat: 'json' } } },
}, [x(6), 0], { credentials: OPENAI, retryOnFail: true, maxTries: 2, waitBetweenTries: 3000 });
link('Extract: Build Vision Request', 'Extract: Vision Request');

add('Extract: Parse', 'n8n-nodes-base.code', 2, {
    jsCode: `// Respuesta del modelo → { extraction } o { extraction_error }, y el documento para buscar al paciente.
const req = $('Extract: Build Vision Request').first().json;
const res = $input.first().json || {};
let extraction = null, error = null;
if (res.error) {
  error = 'El modelo devolvió un error: ' + String(res.error.message || res.error.type || 'desconocido');
} else {
  const msg = res.choices && res.choices[0] && res.choices[0].message;
  if (!msg) error = 'Respuesta del modelo sin contenido.';
  else if (msg.refusal) error = 'El modelo se negó a procesar el documento.';
  else {
    try { extraction = JSON.parse(msg.content); }
    catch (e) { error = 'La respuesta del modelo no es JSON válido.'; }
  }
}
const raw = String((extraction && extraction.patient && extraction.patient.document) || '');
const doc = raw.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toUpperCase().replace(/[^0-9A-Z]/g, '');
// Para buscar candidatos si el documento no alcanza: últimos 8 dígitos del teléfono y palabras
// de los nombres (mismo criterio que lookupTokens de intake-lib).
const TITLES = new Set(['dr', 'dra', 'doctor', 'doctora', 'od', 'odont', 'lic', 'prof', 'sr', 'sra']);
const tokens = (v) => Array.from(new Set(String(v || '').normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase()
  .split(/[^a-z]+/).filter((w) => w.length >= 3 && !TITLES.has(w)))).slice(0, 6).join(' ');
const phoneRaw = String((extraction && extraction.patient && extraction.patient.phone) || '').replace(/\\D/g, '');
const phone8 = phoneRaw.length >= 8 ? phoneRaw.slice(-8) : '';
const name_tokens = tokens(extraction && extraction.patient && extraction.patient.name);
const doctor_tokens = tokens(extraction && extraction.doctor && extraction.doctor.name);
return [{ json: {
  extraction, extraction_error: error, doc, phone8, name_tokens, doctor_tokens,
  meta: { model: req.model, latency_ms: Date.now() - req.started_at, usage: res.usage || null,
          prompt_version: '${PROMPT_VERSION}', schema_version: '${SCHEMA_VERSION}' },
} }];`,
}, [x(7), 0]);
link('Extract: Vision Request', 'Extract: Parse');

pg('Extract: Lookup Patients', EXTRACT_PATIENTS_SQL, '={{ [ $json.doc, $json.phone8, $json.name_tokens, $json.doctor_tokens ] }}', [x(8), 0]);
link('Extract: Parse', 'Extract: Lookup Patients');

add('Extract: Build Prefill', 'n8n-nodes-base.code', 2, {
    jsCode: `${LIB}

// ---- Datos para el formulario y marcas ----------------------------------------
const ctx = $('Extract: Load Context').first().json;
const parsed = $('Extract: Parse').first().json;
const lk = $input.first().json || {};
const result = buildOrderPrefill({
  extraction: parsed.extraction,
  extraction_error: parsed.extraction_error,
  catalog: ctx.catalog,
  options: ctx.options,
  doc_matches: lk.doc_matches || [],
  doctors: lk.doctors || [],
  name_matches: lk.name_matches || [],
  config: ctx.config,
});
return [{ json: { ...result, meta: parsed.meta } }];`,
}, [x(9), 0]);
link('Extract: Lookup Patients', 'Extract: Build Prefill');

ifNode('Extract: Read OK?', 'so-extract-read-ok', '={{ $json.ok === true }}', [x(10), 0]);
link('Extract: Build Prefill', 'Extract: Read OK?');
respond('Extract: Respond',
    '={{ { code: 200, message: "OK", data: { prefill: $json.prefill, marks: $json.marks, summary: $json.summary, meta: $json.meta } } }}',
    200, [x(11), -80]);
link('Extract: Read OK?', 'Extract: Respond', 0);
respond('Extract: Respond Read Failed',
    '={{ { code: 502, message: "No se pudo leer la orden. Probá con otra foto o cargala a mano.", data: { detail: $json.error } } }}',
    502, [x(11), 120]);
link('Extract: Read OK?', 'Extract: Respond Read Failed', 1);

nodes.push({
    parameters: {
        width: 620, height: 380, color: 4,
        content: [
            '## Study Orders - Extract (generado)',
            '',
            '**No editar a mano**: `scripts/n8n/generate-study-order-extract-workflow.mjs`.',
            '',
            '**POST /study-orders/extract** (multipart `front` obligatorio, `back` opcional; JPG/PNG/WEBP/PDF de 10 MB): lee la orden con el modelo de visión, busca al paciente por documento y responde `{ prefill, marks, summary }`.',
            '',
            '**No guarda nada** (ni intake, ni orden, ni adjuntos). Sin agente ni validador de WhatsApp.',
            '',
            'Permisos: STUDY_ORDERS_CREATE_FOR_DOCTOR + STUDY_ORDERS_VIEW_ALL. Umbrales: `study_order_import_warn_confidence` (0.85) y `study_order_import_error_confidence` (0.5) en system_configurations.',
        ].join('\n'),
    },
    type: 'n8n-nodes-base.stickyNote', typeVersion: 1, position: [x(0), -320], id: 'so-extract-note', name: 'Notas',
});

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({
    name: 'Study Orders - Extract',
    nodes, connections, settings: { executionOrder: 'v1' }, tags: [],
}, null, 2) + '\n');
console.log(`Escrito ${OUT} (${nodes.length} nodos)`);
