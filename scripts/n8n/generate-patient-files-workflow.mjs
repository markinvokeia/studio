#!/usr/bin/env node
/**
 * Genera el workflow n8n de las fotos y archivos del paciente (docs/n8n-flows/flow-patient-files.json).
 * No editar el JSON a mano: se pisa en la próxima generación.
 *
 *   node scripts/n8n/generate-patient-files-workflow.mjs
 *
 * Es un flujo NUEVO: no modifica "Documents CRUD" (el binario se sigue leyendo con
 * GET api/users/document). Los datos viven en las funciones SQL de
 * database/scripts/179_20261202_patient-files.sql; acá hay webhooks, Drive y respuestas.
 *
 * Endpoints (API_ROUTES.PATIENT_FILES en src/constants/routes.ts):
 *   GET  patient-files?patient_id=          archivos de Drive de la carpeta del paciente (con fecha)
 *                                           + datos de la base + ids ocultos
 *   POST patient-files/upload               multipart: patient_id, display_name, tags (JSON), data
 *   POST patient-files/replace              multipart: id, patient_id, annotations (JSON), data
 *   POST patient-files/update               { patient_id, source, file_ref, display_name?, tags? }
 *   POST patient-files/annotations/save     { patient_id, source, file_ref, annotation }
 *   POST patient-files/annotations/delete   { id }
 *   POST patient-files/delete               { patient_id, source, file_ref }
 *   GET  patient-files/tags                 etiquetas ya usadas
 *
 * Errores: las funciones lanzan 'FILES:<CODIGO>|<detalle>' ⇒ 400 { success:false, code, detail, message }.
 */

import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT_FILE = join(ROOT, 'docs/n8n-flows/flow-patient-files.json');

// Credenciales compartidas por los workflows de Invoke (mismas que docs/n8n-flows).
const PG_CREDENTIALS = { postgres: { id: '6b7Sjdnppbfve8ka', name: 'Postgres account' } };
const JWT_CREDENTIALS = { jwtAuth: { id: 'C6sB1r7ab5H5EmJj', name: 'JWT Auth account' } };
const DRIVE_CREDENTIALS = { googleDriveOAuth2Api: { id: 'k3vQaAkau21se8nC', name: 'Google Drive account 2' } };
// Sub-flujo que ya usa "Documents CRUD": devuelve { drive_folder_id } de la carpeta del paciente.
const DRIVE_FOLDER_WORKFLOW = 'MjPOTtiO5K8vPOEO';

const stableId = (seed) => {
  const hex = createHash('sha1').update(`patient-files:${seed}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
};

const nodes = [];
const connections = {};

function add(node, position) {
  nodes.push({ ...node, id: stableId(`node:${node.name}`), position });
  return node.name;
}

function link(from, to, output = 0) {
  connections[from] ??= { main: [] };
  while (connections[from].main.length <= output) connections[from].main.push([]);
  connections[from].main[output].push({ node: to, type: 'main', index: 0 });
}

function chain(...names) {
  for (let i = 0; i < names.length - 1; i++) link(names[i], names[i + 1]);
}

const webhook = (name, path, method, extraOptions = {}) => ({
  name,
  type: 'n8n-nodes-base.webhook',
  typeVersion: 2.1,
  webhookId: stableId(`webhook:${name}`),
  parameters: {
    ...(method === 'GET' ? {} : { httpMethod: method }),
    path,
    authentication: 'jwtAuth',
    responseMode: 'responseNode',
    options: { allowedOrigins: '*', ...extraOptions },
  },
  credentials: JWT_CREDENTIALS,
});

// Ver el generador de estética: alwaysOutputData sólo en lecturas que pueden dar 0 filas.
const pg = (name, query, queryReplacement, { mayBeEmpty = false } = {}) => ({
  name,
  type: 'n8n-nodes-base.postgres',
  typeVersion: 2.6,
  parameters: { operation: 'executeQuery', query, options: queryReplacement ? { queryReplacement } : {} },
  credentials: PG_CREDENTIALS,
  ...(mayBeEmpty ? { alwaysOutputData: true } : {}),
  onError: 'continueErrorOutput',
});

const code = (name, jsCode, extra = {}) => ({ name, type: 'n8n-nodes-base.code', typeVersion: 2, parameters: { jsCode }, ...extra });

const respond = (name, responseBody, responseCode = 200) => ({
  name,
  type: 'n8n-nodes-base.respondToWebhook',
  typeVersion: 1.4,
  parameters: { respondWith: 'json', responseBody, options: { responseCode } },
});

const driveFolder = (name, userIdExpr) => ({
  name,
  type: 'n8n-nodes-base.executeWorkflow',
  typeVersion: 1.3,
  parameters: {
    workflowId: { __rl: true, value: DRIVE_FOLDER_WORKFLOW, mode: 'list', cachedResultUrl: `/workflow/${DRIVE_FOLDER_WORKFLOW}`, cachedResultName: 'Get or Create Drive Folder' },
    workflowInputs: {
      mappingMode: 'defineBelow',
      value: { user_id: userIdExpr },
      matchingColumns: ['user_id'],
      schema: [{ id: 'user_id', displayName: 'user_id', required: false, defaultMatch: false, display: true, canBeUsedToMatch: true, type: 'string', removed: false }],
      attemptToConvertTypes: false,
      convertFieldsToString: true,
    },
    options: {},
  },
  onError: 'continueErrorOutput',
});

const driveUpload = (name, fileNameExpr) => ({
  name,
  type: 'n8n-nodes-base.googleDrive',
  typeVersion: 3,
  parameters: {
    inputDataFieldName: 'file',
    name: fileNameExpr,
    driveId: { __rl: true, mode: 'list', value: 'My Drive' },
    folderId: { __rl: true, value: '={{ $json.folder_id }}', mode: 'id' },
    options: {},
  },
  credentials: DRIVE_CREDENTIALS,
  onError: 'continueErrorOutput',
});

// Best-effort: si Drive falla el archivo queda huérfano (oculto), la BD ya está bien.
const driveDelete = (name, fileIdExpr) => ({
  name,
  type: 'n8n-nodes-base.googleDrive',
  typeVersion: 3,
  parameters: { operation: 'deleteFile', fileId: { __rl: true, mode: 'id', value: fileIdExpr }, options: {} },
  credentials: DRIVE_CREDENTIALS,
  onError: 'continueRegularOutput',
});

const user = (webhookName) => `$('${webhookName}').first().json.jwtPayload?.userId ?? ''`;

// ─── Errores compartidos ─────────────────────────────────────────────────────

const MAP_ERROR = add(code('Map error', `// Las funciones lanzan 'FILES:<CODIGO>|<detalle>'. Cualquier otro error
// (conexión, Drive, constraint inesperada) sale como UNKNOWN con el mensaje crudo.
const texts = [];
const seen = new Set();
const walk = (value) => {
  if (typeof value === 'string') { if (value.trim()) texts.push(value); return; }
  if (!value || typeof value !== 'object' || seen.has(value)) return;
  seen.add(value);
  for (const key of ['message', 'description', 'cause', 'error']) walk(value[key]);
  for (const child of Object.values(value)) walk(child);
};
for (const key of ['message', 'error', 'description', 'cause', 'details']) walk($json[key]);
const serialize = (value) => { try { return JSON.stringify(value) ?? ''; } catch { return ''; } };
const text = texts.find((t) => t.includes('FILES:')) ?? texts[0] ?? serialize($json.error);
const match = text.match(/FILES:([A-Z_]+)(?:\\|(.*))?/);
return [{ json: {
  success: false,
  code: match ? match[1] : 'UNKNOWN',
  detail: match && match[2] ? match[2].trim() : null,
  message: text || 'Error',
} }];`), [1700, -300]);
const ERROR = add(respond('Error', '={{ $json }}', 400), [1940, -300]);
link(MAP_ERROR, ERROR);

let row = 0;
const y = () => row++ * 240;

function simple({ webhookName, path, method, query, params, body, mayBeEmpty }) {
  const top = y();
  const wh = add(webhook(webhookName, path, method), [0, top]);
  const q = add(pg(`${webhookName} · SQL`, query, params, { mayBeEmpty }), [240, top]);
  const ok = add(respond(`${webhookName} · OK`, body), [480, top]);
  chain(wh, q);
  link(q, ok, 0);
  link(q, MAP_ERROR, 1);
}

// ─── GET patient-files ───────────────────────────────────────────────────────
{
  const top = y();
  const WH = 'GET patient-files';
  const wh = add(webhook(WH, 'patient-files', 'GET'), [0, top]);
  const check = add(code('List · validar', `const id = String($json.query?.patient_id ?? '').trim();
if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error('FILES:PATIENT_REQUIRED|' + id);
return [{ json: { patient_id: id } }];`, { onError: 'continueErrorOutput' }), [240, top]);
  const folder = add(driveFolder('List · carpeta', '={{ $json.patient_id }}'), [480, top]);
  const search = add({
    name: 'List · archivos de Drive',
    type: 'n8n-nodes-base.googleDrive',
    typeVersion: 3,
    parameters: {
      resource: 'fileFolder',
      returnAll: true,
      filter: { folderId: { __rl: true, value: '={{ $json.drive_folder_id }}', mode: 'id' } },
      options: { fields: ['*'] },
    },
    credentials: DRIVE_CREDENTIALS,
    alwaysOutputData: true,
    onError: 'continueErrorOutput',
  }, [720, top]);
  const collect = add(code('List · juntar Drive', `const drive = $input.all()
  .map((item) => item.json)
  .filter((f) => f && f.id && f.mimeType !== 'application/vnd.google-apps.folder' && !f.trashed)
  .map((f) => ({
    id: f.id,
    name: f.name ?? '',
    mimeType: f.mimeType ?? '',
    thumbnailLink: f.thumbnailLink ?? '',
    hasThumbnail: !!f.hasThumbnail,
    createdTime: f.createdTime ?? null,
    size: f.size != null ? Number(f.size) : null,
    imageMediaMetadata: f.imageMediaMetadata ? { width: f.imageMediaMetadata.width ?? null, height: f.imageMediaMetadata.height ?? null } : null,
  }));
return [{ json: { patient_id: $('List · validar').first().json.patient_id, drive } }];`), [960, top]);
  const meta = add(pg('List · datos', "SELECT public.patient_files_list(NULLIF($1, '')::uuid) AS meta;", '={{ [$json.patient_id] }}'), [1200, top]);
  const ok = add(respond('List · OK', "={{ { success: true, drive: $('List · juntar Drive').first().json.drive, files: $json.meta?.files ?? [], hidden: $json.meta?.hidden ?? [] } }}"), [1440, top]);
  chain(wh, check);
  link(check, folder, 0);
  link(check, MAP_ERROR, 1);
  link(folder, search, 0);
  link(folder, MAP_ERROR, 1);
  link(search, collect, 0);
  link(search, MAP_ERROR, 1);
  link(collect, meta);
  link(meta, ok, 0);
  link(meta, MAP_ERROR, 1);
}

// ─── Subidas (archivo nuevo y versión editada) ───────────────────────────────

// El front hace formData.append('data', file); n8n lo deja en `data` o `data0`.
const takeUpload = (webhookName, extra) => `const item = $('${webhookName}').first();
const body = item.json.body ?? {};
const binary = item.binary?.data0 ?? item.binary?.data;
if (!binary) throw new Error('FILES:FILE_REQUIRED|');
const patientId = String(body.patient_id ?? '').trim();
if (!/^[0-9a-f-]{36}$/i.test(patientId)) throw new Error('FILES:PATIENT_REQUIRED|' + patientId);
${extra}`;

// La carpeta sale del sub-flujo sin el binario: se lo vuelve a pegar.
const attachBinary = (name, checkName) => code(name, `const check = $('${checkName}').first();
return [{ json: { ...check.json, folder_id: $json.drive_folder_id }, binary: check.binary }];`);

{
  const top = y();
  const WH = 'POST patient-files/upload';
  const wh = add(webhook(WH, 'patient-files/upload', 'POST', { binaryPropertyName: 'data', rawBody: false }), [0, top]);
  const check = add(code('Upload · validar', takeUpload(WH, `const displayName = String(body.display_name ?? '').trim();
if (!displayName) throw new Error('FILES:NAME_REQUIRED|');
if (displayName.length > 120) throw new Error('FILES:NAME_TOO_LONG|' + displayName.length);
let tags = [];
try { tags = body.tags ? JSON.parse(String(body.tags)) : []; } catch { tags = []; }
return [{
  json: {
    patient_id: patientId,
    display_name: displayName,
    tags: JSON.stringify(Array.isArray(tags) ? tags.map(String) : []),
    file_name: binary.fileName ?? 'archivo',
    mime_type: binary.mimeType ?? '',
    size: String(body.size ?? '').replace(/[^0-9]/g, ''),
  },
  binary: { file: binary },
}];`), { onError: 'continueErrorOutput' }), [240, top]);
  const folder = add(driveFolder('Upload · carpeta', '={{ $json.patient_id }}'), [480, top]);
  const attach = add(attachBinary('Upload · archivo', 'Upload · validar'), [720, top]);
  const up = add(driveUpload('Upload · subir a Drive', '={{ $json.file_name }}'), [960, top]);
  const save = add(pg('Upload · guardar', "SELECT public.patient_file_register(NULLIF($1, '')::uuid, $2, $3, $4, $5, NULLIF($6, '')::bigint, NULLIF($7, '')::jsonb, NULLIF($8, '')::uuid) AS file;",
    `={{ (() => { const v = $('Upload · validar').first().json; return [v.patient_id, $json.id, v.display_name, v.file_name, v.mime_type, v.size, v.tags, ${user(WH)}]; })() }}`), [1200, top]);
  const ok = add(respond('Upload · OK', "={{ { success: true, file: $json.file, drive: { id: $('Upload · subir a Drive').first().json.id, name: $('Upload · subir a Drive').first().json.name, mimeType: $('Upload · validar').first().json.mime_type } } }}"), [1440, top]);
  chain(wh, check);
  link(check, folder, 0);
  link(check, MAP_ERROR, 1);
  link(folder, attach, 0);
  link(folder, MAP_ERROR, 1);
  link(attach, up);
  link(up, save, 0);
  link(up, MAP_ERROR, 1);
  link(save, ok, 0);
  link(save, MAP_ERROR, 1);
}

{
  const top = y();
  const WH = 'POST patient-files/replace';
  const wh = add(webhook(WH, 'patient-files/replace', 'POST', { binaryPropertyName: 'data', rawBody: false }), [0, top]);
  const check = add(code('Replace · validar', takeUpload(WH, `const id = String(body.id ?? '').trim();
if (!/^[0-9]+$/.test(id)) throw new Error('FILES:FILE_NOT_FOUND|' + id);
if (!/^image\\//.test(binary.mimeType ?? '')) throw new Error('FILES:INVALID_FILE_TYPE|' + binary.mimeType);
let annotations = null;
try { annotations = body.annotations ? JSON.parse(String(body.annotations)) : null; } catch { annotations = null; }
return [{
  json: {
    id,
    patient_id: patientId,
    annotations: annotations ? JSON.stringify(annotations) : '',
    file_name: binary.fileName ?? 'editada.jpg',
    mime_type: binary.mimeType ?? '',
    size: String(body.size ?? '').replace(/[^0-9]/g, ''),
  },
  binary: { file: binary },
}];`), { onError: 'continueErrorOutput' }), [240, top]);
  const folder = add(driveFolder('Replace · carpeta', '={{ $json.patient_id }}'), [480, top]);
  const attach = add(attachBinary('Replace · archivo', 'Replace · validar'), [720, top]);
  const up = add(driveUpload('Replace · subir a Drive', '={{ $json.file_name }}'), [960, top]);
  const save = add(pg('Replace · guardar', "SELECT public.patient_file_replace(NULLIF($1, '')::bigint, NULLIF($2, '')::uuid, $3, $4, NULLIF($5, '')::bigint, NULLIF($6, '')::jsonb, NULLIF($7, '')::uuid) AS file;",
    `={{ (() => { const v = $('Replace · validar').first().json; return [v.id, v.patient_id, $json.id, v.mime_type, v.size, v.annotations, ${user(WH)}]; })() }}`), [1200, top]);
  const ok = add(respond('Replace · OK', "={{ { success: true, file: $json.file, drive: { id: $('Replace · subir a Drive').first().json.id, name: $('Replace · subir a Drive').first().json.name, mimeType: $('Replace · validar').first().json.mime_type } } }}"), [1440, top]);
  chain(wh, check);
  link(check, folder, 0);
  link(check, MAP_ERROR, 1);
  link(folder, attach, 0);
  link(folder, MAP_ERROR, 1);
  link(attach, up);
  link(up, save, 0);
  link(up, MAP_ERROR, 1);
  link(save, ok, 0);
  link(save, MAP_ERROR, 1);
}

// ─── Datos ───────────────────────────────────────────────────────────────────

simple({
  webhookName: 'POST patient-files/update',
  path: 'patient-files/update',
  method: 'POST',
  query: "SELECT public.patient_file_update($1::jsonb, NULLIF($2, '')::uuid) AS file;",
  params: `={{ [JSON.stringify($json.body ?? {}), ${user('POST patient-files/update')}] }}`,
  body: '={{ { success: true, file: $json.file } }}',
});

simple({
  webhookName: 'POST patient-files/annotations/save',
  path: 'patient-files/annotations/save',
  method: 'POST',
  query: "SELECT public.patient_file_annotation_save($1::jsonb, NULLIF($2, '')::uuid) AS file;",
  params: `={{ [JSON.stringify($json.body ?? {}), ${user('POST patient-files/annotations/save')}] }}`,
  body: '={{ { success: true, file: $json.file } }}',
});

simple({
  webhookName: 'POST patient-files/annotations/delete',
  path: 'patient-files/annotations/delete',
  method: 'POST',
  query: "SELECT public.patient_file_annotation_delete(NULLIF($1, '')::bigint, NULLIF($2, '')::uuid) AS file;",
  params: `={{ [String($json.body.id ?? ""), ${user('POST patient-files/annotations/delete')}] }}`,
  body: '={{ { success: true, file: $json.file } }}',
});

simple({
  webhookName: 'GET patient-files/tags',
  path: 'patient-files/tags',
  method: 'GET',
  query: 'SELECT public.patient_file_tags_catalog() AS tags;',
  params: '',
  body: '={{ { success: true, tags: $json.tags ?? [] } }}',
});

{
  const top = y();
  const WH = 'POST patient-files/delete';
  const wh = add(webhook(WH, 'patient-files/delete', 'POST'), [0, top]);
  const del = add(pg('Delete · SQL', "SELECT * FROM public.patient_file_delete(NULLIF($1, '')::uuid, $2, $3, NULLIF($4, '')::uuid);",
    `={{ [String($json.body.patient_id ?? ""), String($json.body.source ?? ""), String($json.body.file_ref ?? ""), ${user(WH)}] }}`), [240, top]);
  const drive = add(driveDelete('Delete · borrar de Drive', '={{ $json.drive_file_id }}'), [480, top]);
  const ok = add(respond('Delete · OK', "={{ { success: true, id: $('Delete · SQL').first().json.id } }}"), [720, top]);
  chain(wh, del);
  link(del, drive, 0);
  link(del, MAP_ERROR, 1);
  link(drive, ok);
}

nodes.unshift({
  id: stableId('node:Nota'),
  name: 'Nota',
  type: 'n8n-nodes-base.stickyNote',
  typeVersion: 1,
  position: [-520, -40],
  parameters: {
    width: 440,
    height: 380,
    content: `## Patient Files — fotos y archivos del paciente

Flujo NUEVO (no reemplaza "Documents CRUD"). Requiere database/scripts/179.

Los archivos están en la carpeta de Drive del paciente (sub-flujo "Get or Create Drive Folder"). La base guarda el nombre dado, la subida, las etiquetas, las anotaciones y las versiones editadas (la anterior queda en Drive, oculta).

El binario se sigue leyendo con GET api/users/document?id=.

Errores: 'FILES:<CODIGO>|<detalle>' ⇒ 400 { success:false, code, detail }.

Generado por scripts/n8n/generate-patient-files-workflow.mjs — no editar a mano.`,
  },
});

const workflow = { name: 'Patient Files', nodes, connections, settings: { executionOrder: 'v1' }, staticData: null };
writeFileSync(OUT_FILE, `${JSON.stringify(workflow, null, 2)}\n`);
console.log(`✓ ${OUT_FILE} (${nodes.length} nodos)`);
