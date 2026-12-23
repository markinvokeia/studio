#!/usr/bin/env node
/**
 * Genera los flujos de Imagen Lab (docs/imagenlab-solicitud-pedido-diseno.md §8):
 *
 *   Lab Catalog
 *     GET  /lab-catalog/tree?include_inactive=true     catálogo entero (inactivos: sólo LAB_CATALOG_MANAGE)
 *     POST /lab-catalog/resolve                        { product_id, line } → artículos que se proponen
 *     GET  /lab-catalog/articles?search=               artículos de FacturApp, los de Imagen Labs primero
 *     POST /lab-catalog/save                           { entity: family | product | attribute | stages, data } (lab_catalog_save)
 *
 *   Lab Requests
 *     POST /lab-requests/search                        filtros de lab_request_search
 *     GET  /lab-requests/detail?id=
 *     POST /lab-requests/save                          datos de lab_request_save
 *     POST /lab-requests/status                        { id, status, reason?, note? }
 *     GET  /lab-requests/responsibles                  a quién se le puede asignar una orden de trabajo
 *     POST /lab-requests/assign                        { id, version, assignments: [{ item_id, responsible_id }] }
 *     POST /lab-work-orders/search                     filtros de lab_work_order_search
 *     GET  /lab-work-orders/detail?id=
 *     POST /lab-requests/attachments/upload            multipart: request_id, item_id?, archivos
 *     POST /lab-requests/attachments/delete            { request_id, id }
 *     GET  /lab-requests/attachment?request_id=&id=    el archivo
 *     GET  /lab-requests/referral?study_order_id=      derivación de una orden de estudio (lab_study_order_referral)
 *     GET  /lab-requests/doctor-segment?doctor_id=     segmento del odontólogo
 *     POST /lab-requests/doctor-segment/save           { doctor_id, segment | null }
 *
 * La lógica está en las funciones de las migraciones 194, 196 a 199 y 209. Acá sólo se comprueba el permiso
 * (en el mismo SQL, con el userId del token) y se arma la respuesta:
 *   { code, message, data, error_code, params }
 *
 * Cada consulta devuelve SIEMPRE una fila `result` = { ok, data | request, error_code, params }, y
 * todas las ramas terminan en los mismos dos nodos: "Armar respuesta" → "Responder".
 *
 *   node scripts/n8n/generate-lab-workflows.mjs
 *
 * Si el workflow ya existe en n8n, el archivo conserva su id (lo pone `pnpm n8n:dev copy`).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'n8n-workflows');

const JWT = { jwtAuth: { id: 'C6sB1r7ab5H5EmJj', name: 'JWT Auth account' } };
const PG = { postgres: { id: '6b7Sjdnppbfve8ka', name: 'Postgres account' } };
const GDRIVE = { googleDriveOAuth2Api: { id: 'k3vQaAkau21se8nC', name: 'Google Drive account 2' } };
const ATTACHMENTS_WORKFLOW_ID = 'TTwyLGp8Gg9qDKdn';

const MAX_FILES = 10;
/** Un escaneo intraoral pesa decenas de MB. El mismo límite va en la pantalla. */
const MAX_MB = 100;

/** Códigos de error → estado HTTP y texto en español (el de cada idioma está en ApiErrors.*). */
const ERRORS = [
    { errorCode: 'LAB_FORBIDDEN', http: 403, message: 'No tenés permiso para hacer esto' },
    { errorCode: 'LAB_SERVER_ERROR', http: 500, message: 'No se pudo completar la operación' },
    { errorCode: 'LAB_REQUEST_NOT_FOUND', http: 404, message: 'La solicitud no existe' },
    { errorCode: 'LAB_REQUEST_NOT_EDITABLE', http: 409, message: 'La solicitud {number} ya no se puede modificar' },
    { errorCode: 'LAB_REQUEST_CONFLICT', http: 409, message: 'Otra persona modificó la solicitud. Volvé a abrirla' },
    { errorCode: 'LAB_REQUEST_STUDY_ORDER_TAKEN', http: 409, message: 'Esa orden ya tiene la solicitud {number}' },
    { errorCode: 'LAB_REQUEST_STUDY_ORDER_INVALID', http: 409, message: 'La orden {number} no está confirmada o fue anulada' },
    { errorCode: 'LAB_REQUEST_STUDY_ORDER_MISMATCH', http: 409, message: 'El odontólogo y el paciente tienen que ser los de la orden {number}' },
    { errorCode: 'LAB_REQUEST_STUDY_ORDER_NOT_FOUND', http: 404, message: 'La orden de estudio no existe' },
    { errorCode: 'LAB_DOCTOR_NOT_FOUND', http: 404, message: 'El odontólogo no existe' },
    { errorCode: 'LAB_REQUEST_INVALID_STATUS', http: 409, message: 'La solicitud {number} no admite ese cambio de estado' },
    { errorCode: 'LAB_REQUEST_INCOMPLETE', http: 422, message: 'La solicitud no se puede validar: faltan datos ({count})' },
    { errorCode: 'LAB_REQUEST_NOT_VALIDATED', http: 409, message: 'La solicitud {number} no está validada' },
    { errorCode: 'LAB_REQUEST_ASSIGN_INCOMPLETE', http: 422, message: 'La solicitud {number} ya no está completa: reabrila para corregirla' },
    { errorCode: 'LAB_REQUEST_RESPONSIBLE_REQUIRED', http: 400, message: 'Elegí el responsable de {product}' },
    { errorCode: 'LAB_REQUEST_RESPONSIBLE_INVALID', http: 400, message: 'El responsable de {product} ya no está disponible' },
    { errorCode: 'LAB_WORK_ORDER_NOT_FOUND', http: 404, message: 'La orden de trabajo no existe' },
    { errorCode: 'LAB_REQUEST_REASON_REQUIRED', http: 400, message: 'Indicá el motivo' },
    { errorCode: 'LAB_REQUEST_DOCTOR_REQUIRED', http: 400, message: 'Elegí el odontólogo' },
    { errorCode: 'LAB_REQUEST_INVALID_PRODUCT', http: 400, message: 'El producto del trabajo {line} no está disponible' },
    { errorCode: 'LAB_REQUEST_INVALID_OPTION', http: 400, message: '{product}: el valor de «{attribute}» no es válido para este producto' },
    { errorCode: 'LAB_REQUEST_INVALID_LINK', http: 400, message: 'Los links tienen que empezar con http:// o https://' },
    { errorCode: 'LAB_REQUEST_INVALID_DATA', http: 400, message: 'Hay un dato que no es válido' },
    { errorCode: 'LAB_REQUEST_FILE_REQUIRED', http: 400, message: 'Elegí al menos un archivo' },
    { errorCode: 'LAB_REQUEST_TOO_MANY_FILES', http: 400, message: 'Se pueden subir hasta {max} archivos a la vez' },
    { errorCode: 'LAB_REQUEST_FILE_FORMAT', http: 400, message: 'Formato no admitido: {name}. Usá STL, PLY, OBJ, DICOM, ZIP, PDF o imágenes' },
    { errorCode: 'FILE_EMPTY_NAMED', http: 400, message: 'El archivo {name} está vacío' },
    { errorCode: 'FILE_TOO_LARGE_NAMED', http: 400, message: 'El archivo {name} supera los {max_mb} MB' },
    { errorCode: 'LAB_REQUEST_UPLOAD_FAILED', http: 502, message: 'No se pudieron guardar {count} archivos. Probá de nuevo' },
    { errorCode: 'LAB_REQUEST_FILE_NOT_FOUND', http: 404, message: 'El archivo no existe' },
    { errorCode: 'LAB_REQUEST_FILE_DELETE_FAILED', http: 502, message: 'No se pudo borrar el archivo. Probá de nuevo' },
];

/** Los de guardar el catálogo: sólo los devuelve "Lab Catalog". */
const CATALOG_ERRORS = [
    { errorCode: 'LAB_CATALOG_NOT_FOUND', http: 404, message: 'Ya no existe en el catálogo' },
    { errorCode: 'LAB_CATALOG_CONFLICT', http: 409, message: 'Otra persona modificó el catálogo. Actualizá y volvé a intentar' },
    { errorCode: 'LAB_CATALOG_INVALID_DATA', http: 400, message: 'Hay un dato que no es válido' },
    { errorCode: 'LAB_CATALOG_NAME_REQUIRED', http: 400, message: 'Escribí el nombre' },
    { errorCode: 'LAB_CATALOG_DUPLICATE_NAME', http: 409, message: 'Ya existe «{name}»' },
    { errorCode: 'LAB_CATALOG_NO_OPTIONS', http: 400, message: '«{attribute}» se queda sin opciones para elegir' },
    { errorCode: 'LAB_CATALOG_ATTRIBUTE_IN_RULE', http: 409, message: '«{attribute}» no se puede quitar: lo usa una regla del producto' },
    { errorCode: 'LAB_CATALOG_SUBPRODUCT_INVALID', http: 400, message: 'El subproducto tiene que salir de una sola especificación de opción única' },
    { errorCode: 'LAB_CATALOG_STAGE_PARENT', http: 400, message: 'La subetapa «{stage}» necesita su etapa' },
    { errorCode: 'LAB_CATALOG_SUBSTAGE_TOO_LONG', http: 400, message: 'La subetapa «{stage}» no puede durar más que su etapa' },
    { errorCode: 'LAB_CATALOG_ARTICLE_DUPLICATE', http: 409, message: '«{article}» está dos veces con la misma condición en «Se factura como»' },
];

// --- SQL -------------------------------------------------------------------
// En todas las consultas el primer parámetro es el userId del token (nunca del cuerpo). Ojo: el nodo
// Postgres reemplaza los parámetros también dentro de los comentarios, así que no se los nombra ahí.

const USER = "NULLIF($1::text, '')::uuid";
const can = (...codes) => `EXISTS (
         SELECT 1
           FROM public.user_roles ur
           JOIN public.role_permissions rp ON rp.role_id = ur.role_id
           JOIN public.permissions p       ON p.id = rp.permission_id
          WHERE ur.user_id = ${USER}
            AND ur.is_active IS NOT FALSE
            AND p.code IN (${codes.map((c) => `'${c}'`).join(', ')}))`;
const fail = (code, params = "'{}'::jsonb") => `jsonb_build_object('ok', false, 'error_code', '${code}', 'params', ${params})`;
const FORBIDDEN = fail('LAB_FORBIDDEN');

const VIEW = 'LAB_REQUESTS_VIEW_MENU';
const CREATE = 'LAB_REQUESTS_CREATE';
const UPDATE = 'LAB_REQUESTS_UPDATE';
const MANAGE = 'LAB_CATALOG_MANAGE';

const TREE_SQL = `
SELECT CASE WHEN ${can(VIEW, CREATE, MANAGE)}
       THEN jsonb_build_object('ok', true, 'data', public.lab_catalog_tree(
                $2::text = 'true' AND ${can(MANAGE)}))
       ELSE ${FORBIDDEN} END AS result;`;

const RESOLVE_SQL = `
SELECT CASE WHEN ${can(VIEW, CREATE, MANAGE)}
       THEN jsonb_build_object('ok', true, 'data', public.lab_resolve_articles(
                (b.body ->> 'product_id')::integer, COALESCE(b.body -> 'line', '{}'::jsonb)))
       ELSE ${FORBIDDEN} END AS result
  FROM (SELECT $2::jsonb AS body) b;`;

const CATALOG_SAVE_SQL = `
SELECT CASE WHEN ${can(MANAGE)}
       THEN public.lab_catalog_save(b.body ->> 'entity', COALESCE(b.body -> 'data', '{}'::jsonb), ${USER})
       ELSE ${FORBIDDEN} END AS result
  FROM (SELECT $2::jsonb AS body) b;`;

const ARTICLES_SQL = `
WITH q AS (
    SELECT lower(public.unaccent(trim($2::text))) AS txt
),
found AS (
    SELECT s.id, s.code, s.name, s.price, s.currency,
           (s.external_branch_id = '13') IS TRUE AS is_lab
      FROM public.service_catalog s, q
     WHERE s.is_active IS NOT FALSE
       AND s.is_sales
       AND s.external_id LIKE 'facturapp:art:%'
       AND (q.txt = '' OR strpos(lower(s.code), q.txt) > 0 OR strpos(lower(public.unaccent(s.name)), q.txt) > 0)
     ORDER BY is_lab DESC, lower(s.code) = q.txt DESC, s.name, s.id
     LIMIT 30
)
SELECT CASE WHEN ${can(CREATE, UPDATE, MANAGE)}
       THEN jsonb_build_object('ok', true, 'data', COALESCE(
                (SELECT jsonb_agg(to_jsonb(f) ORDER BY f.is_lab DESC, lower(f.code) = q.txt DESC, f.name, f.id)
                   FROM found f), '[]'::jsonb))
       ELSE ${FORBIDDEN} END AS result
  FROM q;`;

const SEARCH_SQL = `
SELECT CASE WHEN ${can(VIEW)}
       THEN jsonb_build_object('ok', true, 'data', public.lab_request_search($2::jsonb))
       ELSE ${FORBIDDEN} END AS result;`;

const DETAIL_SQL = `
SELECT CASE WHEN NOT ${can(VIEW)} THEN ${FORBIDDEN}
       WHEN r.id IS NULL THEN ${fail('LAB_REQUEST_NOT_FOUND')}
       ELSE jsonb_build_object('ok', true, 'data', public.lab_request_detail(r.id)) END AS result
  FROM (SELECT 1) one
  LEFT JOIN public.lab_requests r ON r.id::text = lower($2::text);`;

// Con un id que ya existe es una edición; si no, un alta.
const SAVE_SQL = `
SELECT CASE WHEN r.id IS NOT NULL AND ${can(UPDATE)} THEN public.lab_request_save(b.body, ${USER})
       WHEN r.id IS NULL AND ${can(CREATE)} THEN public.lab_request_save(b.body, ${USER})
       ELSE ${FORBIDDEN} END AS result
  FROM (SELECT $2::jsonb AS body) b
  LEFT JOIN public.lab_requests r ON r.id::text = lower(b.body ->> 'id');`;

// Validar y reabrir una validada: VALIDATE. Cancelar: CANCEL. Lo demás (aclaración): UPDATE.
const STATUS_SQL = `
SELECT CASE WHEN NOT (CASE
                WHEN b.body ->> 'status' = 'validated' OR r.status = 'validated' THEN ${can('LAB_REQUESTS_VALIDATE')}
                WHEN b.body ->> 'status' = 'cancelled' THEN ${can('LAB_REQUESTS_CANCEL')}
                ELSE ${can(UPDATE)} END)
            THEN ${FORBIDDEN}
       ELSE public.lab_request_change_status(r.id, b.body ->> 'status', b.body ->> 'reason',
                                             b.body ->> 'note', ${USER}) END AS result
  FROM (SELECT $2::jsonb AS body) b
  LEFT JOIN public.lab_requests r ON r.id::text = lower(b.body ->> 'id');`;

const ASSIGN = 'LAB_REQUESTS_ASSIGN';
const WORK_ORDERS_VIEW = 'LAB_WORK_ORDERS_VIEW_MENU';

const WORK_ORDER_SEARCH_SQL = `
SELECT CASE WHEN ${can(WORK_ORDERS_VIEW)}
       THEN jsonb_build_object('ok', true, 'data', public.lab_work_order_search($2::jsonb))
       ELSE ${FORBIDDEN} END AS result;`;

const WORK_ORDER_DETAIL_SQL = `
SELECT CASE WHEN NOT ${can(WORK_ORDERS_VIEW)} THEN ${FORBIDDEN}
       WHEN w.id IS NULL THEN ${fail('LAB_WORK_ORDER_NOT_FOUND')}
       ELSE jsonb_build_object('ok', true, 'data', public.lab_work_order_detail(w.id)) END AS result
  FROM (SELECT 1) one
  LEFT JOIN public.lab_work_orders w ON w.id::text = lower($2::text);`;

const RESPONSIBLES_SQL = `
SELECT CASE WHEN ${can(ASSIGN)}
       THEN jsonb_build_object('ok', true, 'data', public.lab_work_order_responsibles())
       ELSE ${FORBIDDEN} END AS result;`;

const ASSIGN_SQL = `
SELECT CASE WHEN NOT ${can(ASSIGN)} THEN ${FORBIDDEN}
       ELSE public.lab_request_assign(r.id, (b.body ->> 'version')::integer, b.body -> 'assignments', ${USER}) END AS result
  FROM (SELECT $2::jsonb AS body) b
  LEFT JOIN public.lab_requests r ON r.id::text = lower(b.body ->> 'id');`;

// Quien carga una solicitud también tiene que poder adjuntarle archivos.
const UPLOAD_GATE_SQL = `
SELECT CASE WHEN NOT ${can(CREATE, UPDATE)} THEN ${FORBIDDEN}
       WHEN r.id IS NULL THEN ${fail('LAB_REQUEST_NOT_FOUND')}
       WHEN r.status NOT IN ('pipeline', 'received', 'clarification')
            THEN ${fail('LAB_REQUEST_NOT_EDITABLE', "jsonb_build_object('number', r.request_number)")}
       WHEN $3::text <> '' AND i.id IS NULL THEN ${fail('LAB_REQUEST_INVALID_DATA')}
       ELSE jsonb_build_object('ok', true, 'request_id', r.id,
                'source_name', CASE WHEN i.id IS NULL THEN 'lab_request' ELSE 'lab_request_item' END,
                'source_id', COALESCE(i.id, r.id)) END AS result
  FROM (SELECT 1) one
  LEFT JOIN public.lab_requests r ON r.id::text = lower($2::text)
  LEFT JOIN public.lab_request_items i ON i.request_id = r.id AND i.id::text = lower($3::text);`;

// Deja en el historial lo que se guardó.
const UPLOAD_RESULT_SQL = `
WITH b AS (
    SELECT $2::jsonb AS body
),
logged AS (
    INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
    SELECT (b.body ->> 'request_id')::uuid, 'attachment_added', ${USER}, jsonb_build_object('file_name', f.name)
      FROM b, jsonb_array_elements_text(b.body -> 'uploaded') AS f(name)
    RETURNING 1
)
SELECT CASE WHEN (b.body ->> 'failed')::integer > 0
            THEN ${fail('LAB_REQUEST_UPLOAD_FAILED', "jsonb_build_object('count', (b.body ->> 'failed')::integer)")}
       ELSE jsonb_build_object('ok', true, 'request_id', b.body ->> 'request_id') END AS result,
       (SELECT count(*) FROM logged) AS logged
  FROM b;`;

// El archivo, sólo si es de esa solicitud o de uno de sus trabajos.
const FILE_JOIN = `
  FROM (SELECT 1) one
  LEFT JOIN public.lab_requests r ON r.id::text = lower($2::text)
  LEFT JOIN public.attachments a
         ON a.id::text = $3::text
        AND ((a.source_name = 'lab_request' AND a.source_id = r.id::text)
          OR (a.source_name = 'lab_request_item' AND a.source_id IN (
                  SELECT i.id::text FROM public.lab_request_items i WHERE i.request_id = r.id)))`;

const DELETE_GATE_SQL = `
SELECT CASE WHEN NOT ${can(UPDATE)} THEN ${FORBIDDEN}
       WHEN a.id IS NULL THEN ${fail('LAB_REQUEST_FILE_NOT_FOUND')}
       WHEN r.status NOT IN ('pipeline', 'received', 'clarification')
            THEN ${fail('LAB_REQUEST_NOT_EDITABLE', "jsonb_build_object('number', r.request_number)")}
       ELSE jsonb_build_object('ok', true, 'request_id', r.id, 'attachment_id', a.id, 'file_name', a.file_name) END AS result
${FILE_JOIN};`;

const DELETE_RESULT_SQL = `
WITH b AS (
    SELECT $2::jsonb AS body
),
gone AS (
    SELECT NOT EXISTS (SELECT 1 FROM public.attachments a, b WHERE a.id = (b.body ->> 'attachment_id')::integer) AS ok
),
logged AS (
    INSERT INTO public.lab_request_events (request_id, event_type, actor_id, metadata)
    SELECT (b.body ->> 'request_id')::uuid, 'attachment_removed', ${USER},
           jsonb_build_object('file_name', b.body ->> 'file_name')
      FROM b, gone
     WHERE gone.ok
    RETURNING 1
)
SELECT CASE WHEN NOT gone.ok THEN ${fail('LAB_REQUEST_FILE_DELETE_FAILED')}
       ELSE jsonb_build_object('ok', true, 'request_id', b.body ->> 'request_id') END AS result,
       (SELECT count(*) FROM logged) AS logged
  FROM b, gone;`;

// La solicitud como quedó. Va en otra consulta: la que escribe el historial todavía no lo ve.
const UPDATED_SQL = `
SELECT CASE WHEN (x.r ->> 'ok')::boolean
       THEN jsonb_build_object('ok', true, 'data', public.lab_request_detail((x.r ->> 'request_id')::uuid))
       ELSE x.r END AS result
  FROM (SELECT $1::jsonb AS r) x;`;

// El taller también descarga los archivos, desde la orden de trabajo.
const FILE_SQL = `
SELECT CASE WHEN NOT ${can(VIEW, WORK_ORDERS_VIEW)} THEN ${FORBIDDEN}
       WHEN a.id IS NULL THEN ${fail('LAB_REQUEST_FILE_NOT_FOUND')}
       ELSE jsonb_build_object('ok', true, 'drive_file_id', a.drive_file_id) END AS result
${FILE_JOIN};`;

// Quien mira la orden ve si ya se derivó, aunque no entre a la bandeja del laboratorio.
const REFERRAL_SQL = `
SELECT CASE WHEN NOT ${can('STUDY_ORDERS_VIEW_ALL')} THEN ${FORBIDDEN}
       WHEN so.id IS NULL THEN ${fail('LAB_REQUEST_STUDY_ORDER_NOT_FOUND')}
       ELSE jsonb_build_object('ok', true, 'data', public.lab_study_order_referral(so.id)) END AS result
  FROM (SELECT 1) one
  LEFT JOIN public.study_orders so ON so.id::text = lower($2::text);`;

const SEGMENT_SQL = `
SELECT CASE WHEN NOT ${can(VIEW, CREATE, 'DOCTORS_UPDATE')} THEN ${FORBIDDEN}
       WHEN u.id IS NULL THEN ${fail('LAB_DOCTOR_NOT_FOUND')}
       ELSE jsonb_build_object('ok', true, 'data', jsonb_build_object('segment', u.customer_segment)) END AS result
  FROM (SELECT 1) one
  LEFT JOIN public.users u ON u.id::text = lower($2::text);`;

const SEGMENT_SAVE_SQL = `
WITH b AS (
    SELECT $2::jsonb AS body
),
allowed AS (
    SELECT ${can('DOCTORS_UPDATE')} AS ok
),
valid AS (
    SELECT (b.body ->> 'segment') IS NULL
           OR (b.body ->> 'segment') IN ('vip', 'preferred_high', 'preferred', 'active', 'occasional') AS ok
      FROM b
),
saved AS (
    UPDATE public.users u
       SET customer_segment = b.body ->> 'segment'
      FROM b, allowed, valid
     WHERE allowed.ok AND valid.ok AND u.id::text = lower(b.body ->> 'doctor_id')
    RETURNING u.customer_segment
)
SELECT CASE WHEN NOT allowed.ok THEN ${FORBIDDEN}
       WHEN NOT valid.ok THEN ${fail('LAB_REQUEST_INVALID_DATA')}
       WHEN NOT EXISTS (SELECT 1 FROM saved) THEN ${fail('LAB_DOCTOR_NOT_FOUND')}
       ELSE jsonb_build_object('ok', true, 'data', (SELECT jsonb_build_object('segment', customer_segment) FROM saved)) END AS result
  FROM allowed, valid;`;

// --- Nodos Code ------------------------------------------------------------

const errorTable = (errors) => Object.fromEntries(errors.map(({ errorCode, http, message }) => [errorCode, [http, message]]));

const responseCode = (errors) => `// Una sola respuesta para todas las ramas. La consulta deja { result: { ok, ... } };
// cualquier otra cosa (error de Postgres, de Drive o de un nodo Code) es un 500.
const ERRORS = ${JSON.stringify(errorTable(errors), null, 2)};
const r = $input.first()?.json?.result;

if (r && r.ok === true) {
  return [{ json: { status: 200, body: { code: 200, message: 'OK', data: r.data ?? r.request ?? null, error_code: null, params: null } } }];
}

const code = r && ERRORS[r.error_code] ? r.error_code : 'LAB_SERVER_ERROR';
const params = (r && r.params) || {};
const [status, text] = ERRORS[code];
const message = text.replace(/\\{(\\w+)\\}/g, (_, k) => params[k] ?? '');
// Al validar, el detalle de lo que falta va en data para poder mostrarlo.
return [{ json: { status, body: { code: status, message, data: r && r.missing ? { missing: r.missing } : null, error_code: code, params } } }];`;

const splitCode = (gate, webhook) => `// Un item por archivo, con el binario en "data" (lo que espera Attachements CRUD).
const gate = $('${gate}').first().json.result;
const fail = (error_code, params = {}) => [{ json: { result: { ok: false, error_code, params } } }];
const files = Object.values($('${webhook}').first().binary ?? {}).filter(Boolean);
if (files.length === 0) return fail('LAB_REQUEST_FILE_REQUIRED');
if (files.length > ${MAX_FILES}) return fail('LAB_REQUEST_TOO_MANY_FILES', { max: ${MAX_FILES} });

// n8n informa el tamaño en bytes o, en versiones viejas, sólo como texto ("1.2 MB").
const UNITS = { b: 1, kb: 1e3, mb: 1e6, gb: 1e9 };
const sizeOf = (f) => {
  if (Number.isFinite(f.bytes)) return f.bytes;
  const m = String(f.fileSize ?? '').trim().match(/^([\\d.]+)\\s*([kmg]?b)?$/i);
  return m ? Number(m[1]) * UNITS[(m[2] || 'b').toLowerCase()] : null;
};

const out = [];
for (const f of files) {
  const name = f.fileName || 'archivo';
  if (!/\\.(stl|ply|obj|dcm|dicom|zip|pdf|jpe?g|png|webp|heic)$/i.test(name)) return fail('LAB_REQUEST_FILE_FORMAT', { name });
  const size = sizeOf(f);
  if (size === 0) return fail('FILE_EMPTY_NAMED', { name });
  if (size > ${MAX_MB} * 1024 * 1024) return fail('FILE_TOO_LARGE_NAMED', { name, max_mb: ${MAX_MB} });
  out.push({ json: { result: gate, file_name: name }, binary: { data: f } });
}
return out;`;

const uploadedCode = (gate, split) => `// Attachements CRUD no falla: devuelve { success } por archivo.
const names = $('${split}').all().map((i) => i.json.file_name);
const saved = $input.all().filter((i) => i.json.success === true).map((i) => i.json.data?.file_name ?? '');
return [{ json: {
  request_id: $('${gate}').first().json.result.request_id,
  uploaded: saved,
  failed: names.length - saved.length,
} }];`;

// --- Armado ----------------------------------------------------------------

function workflow(name, errors = ERRORS) {
    const file = name.toLowerCase().replace(/\s+/g, '-');
    const uuid = (key) => {
        const h = createHash('sha1').update(`imagen-lab/${file}/${key}`).digest('hex');
        return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
    };
    const nodes = [];
    const connections = {};
    let y = 0;

    const add = (nodeName, type, typeVersion, parameters, position, extra = {}) => {
        if (nodes.some((n) => n.name === nodeName)) throw new Error(`Nodo repetido: ${nodeName}`);
        nodes.push({ parameters, type, typeVersion, position, id: uuid(nodeName), name: nodeName, ...extra });
        return nodeName;
    };
    const link = (from, to, out = 0) => {
        const c = (connections[from] ||= { main: [] });
        while (c.main.length <= out) c.main.push([]);
        c.main[out].push({ node: to, type: 'main', index: 0 });
    };

    const RESPONSE = add('Armar respuesta', 'n8n-nodes-base.code', 2, { jsCode: responseCode(errors) }, [1800, -200]);
    add('Responder', 'n8n-nodes-base.respondToWebhook', 1.4, {
        respondWith: 'json', responseBody: '={{ $json.body }}', options: { responseCode: '={{ $json.status }}' },
    }, [2020, -200]);
    link(RESPONSE, 'Responder');

    const webhook = (method, path) => {
        y += 220;
        return add(`${method} /${path}`, 'n8n-nodes-base.webhook', 2.1, {
            ...(method === 'GET' ? {} : { httpMethod: method }),
            path, authentication: 'jwtAuth', responseMode: 'responseNode', options: { allowedOrigins: '*' },
        }, [0, y], { webhookId: uuid(`${method} ${path}`), credentials: JWT });
    };
    /** Consulta de una fila. Un error de Postgres va derecho a la respuesta. */
    const pg = (nodeName, query, params, x) => {
        add(nodeName, 'n8n-nodes-base.postgres', 2.6, {
            operation: 'executeQuery', query: query.trim(), options: { queryReplacement: params },
        }, [x, y], { credentials: PG, onError: 'continueErrorOutput' });
        link(nodeName, RESPONSE, 1);
        return nodeName;
    };
    const code = (nodeName, jsCode, x) => {
        add(nodeName, 'n8n-nodes-base.code', 2, { jsCode }, [x, y], { onError: 'continueErrorOutput' });
        link(nodeName, RESPONSE, 1);
        return nodeName;
    };
    /** Sigue sólo si result.ok; si no, responde el error. */
    const gate = (nodeName, x) => {
        add(nodeName, 'n8n-nodes-base.if', 2.2, {
            conditions: {
                options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 },
                conditions: [{
                    id: uuid(`${nodeName}/cond`), leftValue: '={{ $json.result?.ok === true }}', rightValue: true,
                    operator: { type: 'boolean', operation: 'true', singleValue: true },
                }],
                combinator: 'and',
            },
            options: {},
        }, [x, y]);
        link(nodeName, RESPONSE, 1);
        return nodeName;
    };
    const attachments = (nodeName, value, x) => {
        const field = (id) => ({
            id, displayName: id, required: false, defaultMatch: false, display: true,
            canBeUsedToMatch: true, type: 'string', removed: !(id in value),
        });
        return add(nodeName, 'n8n-nodes-base.executeWorkflow', 1.2, {
            workflowId: { __rl: true, value: ATTACHMENTS_WORKFLOW_ID, mode: 'list', cachedResultName: 'Attachements CRUD' },
            workflowInputs: {
                mappingMode: 'defineBelow', value, matchingColumns: [],
                schema: ['action', 'source_name', 'source_id', 'attachment_id'].map(field),
                attemptToConvertTypes: false, convertFieldsToString: true,
            },
            mode: 'each', options: {},
        }, [x, y], { alwaysOutputData: true, onError: 'continueRegularOutput' });
    };
    /** Webhook → una consulta → respuesta. */
    const simple = (method, path, query, param) => {
        const hook = webhook(method, path);
        const q = pg(`SQL ${path}`, query, `={{ [ $json.jwtPayload?.userId ?? ''${param ? `, ${param}` : ''} ] }}`, 260);
        link(hook, q);
        link(q, RESPONSE);
    };

    const save = () => {
        const path = join(OUT_DIR, `${file}.json`);
        const prev = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
        const out = {
            ...(prev.id ? { id: prev.id } : {}),
            name, nodes, connections,
            settings: { executionOrder: 'v1', binaryMode: 'separate' },
            ...(prev.versionId ? { versionId: prev.versionId } : {}),
        };
        writeFileSync(path, `${JSON.stringify(out, null, 2)}\n`);
        console.log(`✔ n8n-workflows/${file}.json (${nodes.length} nodos)`);
    };
    return { add, link, webhook, pg, code, gate, attachments, simple, save, RESPONSE };
}

const BODY = 'JSON.stringify($json.body ?? {})';
const query = (key) => `String($json.query?.${key} ?? '')`;

// --- Lab Catalog -----------------------------------------------------------
{
    const w = workflow('Lab Catalog', [...ERRORS, ...CATALOG_ERRORS]);
    w.simple('GET', 'lab-catalog/tree', TREE_SQL, query('include_inactive'));
    w.simple('POST', 'lab-catalog/resolve', RESOLVE_SQL, BODY);
    w.simple('GET', 'lab-catalog/articles', ARTICLES_SQL, query('search'));
    w.simple('POST', 'lab-catalog/save', CATALOG_SAVE_SQL, BODY);
    w.save();
}

// --- Lab Requests ----------------------------------------------------------
{
    const w = workflow('Lab Requests');
    w.simple('POST', 'lab-requests/search', SEARCH_SQL, BODY);
    w.simple('GET', 'lab-requests/detail', DETAIL_SQL, query('id'));
    w.simple('POST', 'lab-requests/save', SAVE_SQL, BODY);
    w.simple('POST', 'lab-requests/status', STATUS_SQL, BODY);

    let updated;
    // Subir: permiso → un item por archivo → Drive → historial
    {
        const hook = w.webhook('POST', 'lab-requests/attachments/upload');
        const check = w.pg('Subir: permiso', UPLOAD_GATE_SQL,
            "={{ [ $json.jwtPayload?.userId ?? '', String($json.body?.request_id ?? ''), String($json.body?.item_id ?? '') ] }}", 260);
        const ok = w.gate('Subir: ¿permitido?', 480);
        const split = w.code('Separar archivos', splitCode(check, hook), 700);
        const valid = w.gate('¿Archivos válidos?', 920);
        const crud = w.attachments('Guardar en Drive', {
            action: 'UPLOAD', source_name: '={{ $json.result.source_name }}', source_id: '={{ $json.result.source_id }}',
        }, 1140);
        const count = w.code('Contar guardados', uploadedCode(check, split), 1360);
        const result = w.pg('Subir: resultado', UPLOAD_RESULT_SQL,
            `={{ [ $('${hook}').first().json.jwtPayload?.userId ?? '', JSON.stringify($json) ] }}`, 1580);
        updated = w.pg('Solicitud actualizada', UPDATED_SQL, '={{ [ JSON.stringify($json.result) ] }}', 1800);
        w.link(hook, check); w.link(check, ok); w.link(ok, split); w.link(split, valid); w.link(valid, crud);
        w.link(crud, count); w.link(count, result); w.link(result, updated); w.link(updated, w.RESPONSE);
    }
    // Borrar
    {
        const hook = w.webhook('POST', 'lab-requests/attachments/delete');
        const check = w.pg('Borrar: permiso', DELETE_GATE_SQL,
            "={{ [ $json.jwtPayload?.userId ?? '', String($json.body?.request_id ?? ''), String($json.body?.id ?? '') ] }}", 260);
        const ok = w.gate('Borrar: ¿permitido?', 480);
        const crud = w.attachments('Borrar de Drive', { action: 'DELETE', attachment_id: '={{ String($json.result.attachment_id) }}' }, 1140);
        const result = w.pg('Borrar: resultado', DELETE_RESULT_SQL,
            `={{ [ $('${hook}').first().json.jwtPayload?.userId ?? '', JSON.stringify($('${check}').first().json.result) ] }}`, 1580);
        w.link(hook, check); w.link(check, ok); w.link(ok, crud); w.link(crud, result); w.link(result, updated);
    }
    // Ver o descargar: el navegador nunca habla con Drive
    {
        const hook = w.webhook('GET', 'lab-requests/attachment');
        const check = w.pg('Archivo: permiso', FILE_SQL,
            `={{ [ $json.jwtPayload?.userId ?? '', ${query('request_id')}, ${query('id')} ] }}`, 260);
        const ok = w.gate('Archivo: ¿permitido?', 480);
        const drive = w.add('Descargar de Drive', 'n8n-nodes-base.googleDrive', 3, {
            operation: 'download', fileId: { __rl: true, value: '={{ $json.result.drive_file_id }}', mode: 'id' }, options: {},
        }, [700, 220 * 7], { credentials: GDRIVE, onError: 'continueErrorOutput' });
        const file = w.add('Responder archivo', 'n8n-nodes-base.respondToWebhook', 1.4, {
            respondWith: 'binary', options: { responseCode: 200 },
        }, [920, 220 * 7]);
        w.link(hook, check); w.link(check, ok); w.link(ok, drive); w.link(drive, file); w.link(drive, w.RESPONSE, 1);
    }
    w.simple('GET', 'lab-requests/referral', REFERRAL_SQL, query('study_order_id'));
    w.simple('GET', 'lab-requests/doctor-segment', SEGMENT_SQL, query('doctor_id'));
    w.simple('POST', 'lab-requests/doctor-segment/save', SEGMENT_SAVE_SQL, BODY);
    w.simple('GET', 'lab-requests/responsibles', RESPONSIBLES_SQL);
    w.simple('POST', 'lab-requests/assign', ASSIGN_SQL, BODY);
    w.simple('POST', 'lab-work-orders/search', WORK_ORDER_SEARCH_SQL, BODY);
    w.simple('GET', 'lab-work-orders/detail', WORK_ORDER_DETAIL_SQL, query('id'));
    w.save();
}
