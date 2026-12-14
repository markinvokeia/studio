#!/usr/bin/env node
/**
 * Inventario de la migración n8n → backend Python.
 *
 * Lee los workflows de n8n (por defecto la copia diaria `sync_workflows_invokeia/workflows`,
 * que es la más completa) y el front (`src/constants/routes.ts`, permisos, páginas) y genera:
 *
 *   docs/backend-migration/inventario/
 *     resumen.md                 Números globales y hallazgos medibles
 *     endpoints.md               Un renglón por webhook: auth, pasos, SQL, flags, complejidad, módulo, ola
 *     subflujos-comunes.md       Qué sub-workflows se llaman desde dónde (candidatos a servicios reutilizables)
 *     permisos-por-pantalla.md   Códigos de permiso que usa cada página del front
 *     permisos-por-endpoint.md   Candidatos (heurística) de permiso por ruta de API
 *     flujos/<workflow>.md       Ficha por workflow: disparadores y pasos en orden, para cada entrada
 *     seguimiento.csv            Planilla de seguimiento: una fila por endpoint/disparador, estado = pendiente
 *
 * Solo lee. No toca n8n ni la base. Se puede volver a correr cuando cambien los workflows:
 *   pnpm migration:inventory [--src <carpeta de workflows>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = process.argv.slice(2);
const srcArg = args.indexOf('--src');
const SRC = srcArg >= 0 ? path.resolve(args[srcArg + 1]) : path.join(ROOT, 'sync_workflows_invokeia/workflows');
const OUT = path.join(ROOT, 'docs/backend-migration/inventario');

// ───────────────────────── Clasificación por módulo y ola ─────────────────────────
// El orden importa: gana la primera regla que matchea el nombre del workflow o la ruta.
// Se prueba primero con el nombre del workflow; las rutas solo desempatan cuando el nombre no dice nada.
const MODULES = [
  { id: 'auth', wave: 1, label: 'Autenticación y sesión', re: /\blogin\b|\blogout\b|password|validate user token|check security|^user data$|^get user data$/ },
  { id: 'licensing', wave: 1, label: 'Licencias', re: /licens/ },
  { id: 'payroll', wave: 9, label: 'Nóminas', re: /nómina|nomina|payroll/ },
  { id: 'reports', wave: 4, label: 'Reportes y panel gerencial', re: /^report|dashboard/ },
  { id: 'portal', wave: 9, label: 'Portal del paciente y endpoints públicos', re: /patient portal/ },
  { id: 'integrations', wave: 10, label: 'Integraciones externas (API _external, WhatsApp)', re: /_external|laborarte|whats ?app|ycloud|kapso|chatwoot|github/ },
  { id: 'imports', wave: 10, label: 'Importaciones de datos', re: /\bimport|odontosys/ },
  { id: 'help', wave: 2, label: 'Asistente, ayuda y voz', re: /^help\b|^voz\b|enhance text/ },
  { id: 'alerts', wave: 8, label: 'Alertas y notificaciones (incluye jobs)', re: /^alert|notification|cron_proactive/ },
  { id: 'users', wave: 3, label: 'Usuarios, pacientes, roles y permisos', re: /^users\b|signature|grupos de pacientes/ },
  { id: 'appointments', wave: 5, label: 'Agenda y citas', re: /appointment|reminders|treatment sequences|schedule or complete order|date notification|calendar access|sticky notes/ },
  { id: 'clinical', wave: 6, label: 'Historia clínica y módulos clínicos', re: /clinic history|perio record|aesthetic|medical indications|prescriptions|patient files|documents crud|send document|odontogram|lab orders|lab stages|attachements|clinic session/ },
  { id: 'billing', wave: 7, label: 'Ventas, facturación, pagos y caja', re: /quote|invoice|payment|billing|print|send .*pdf|brou|cash|pagos|build pdf|miscellaneous/ },
  { id: 'config', wave: 2, label: 'Configuración y catálogos', re: /sedes|calendar|sequences crud|clinic preferences|communication templates|mutual|providers groups|web apis|hooks|^miscellaneous/ },
  { id: 'ai-agents', wave: 11, label: 'Agentes conversacionales (LLM)', re: /agent|^main|flujo_principal|asistente del sitio|extract invoice|^reporting$|mcp|processing|citas|onboard|registrarusuario|^patients$|^ai\b/ },
  { id: 'messaging', wave: 7, label: 'Correo, documentos y eventos', re: /send email|build email|drive folder|^events$/ },
  { id: 'ops', wave: 8, label: 'Mantenimiento (limpieza de logs, sync)', re: /clean logs|sync github|cron_morning/ },
];
const classify = (name, paths = []) => {
  const n = name.toLowerCase();
  return MODULES.find((m) => m.re.test(n))
    ?? MODULES.find((m) => paths.some((p) => m.re.test(p.toLowerCase())))
    ?? { id: 'otros', wave: 99, label: 'Sin clasificar' };
};

// ───────────────────────── Utilidades ─────────────────────────
const kebab = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'sin-nombre';
const short = (t) => (t || '').split('.').pop();
const md = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const firstLines = (q, n = 2) =>
  (q || '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--')).slice(0, n).join(' ').slice(0, 160);
const WRITE_SQL = /\b(insert\s+into|update\s+[a-z_."]+\s+set|delete\s+from|merge\s+into|truncate)\b/i;
const WRITE_FN = /\b[a-z_]*(save|upsert|insert|create|delete|register|replace|update|close|amend|sign|materialize|link|change|set|toggle|approve|reopen|assign|cancel)[a-z_]*\s*\(/i;
const isWriteSql = (node) => {
  const p = node.parameters || {};
  const op = p.operation || 'executeQuery';
  if (['update', 'deleteTable', 'upsert', 'insert'].includes(op)) return true;
  const q = p.query || '';
  return WRITE_SQL.test(q) || (/^\s*(--[^\n]*\n\s*)*select\s+[a-z_.]+\s*\(/i.test(q) && WRITE_FN.test(q));
};
const ON_FAIL = (n) => n.onError === 'continueRegularOutput' || n.onError === 'continueErrorOutput' || n.continueOnFail === true;
const subRef = (p) => {
  const w = p.workflowId;
  if (!w) return '?';
  if (typeof w === 'string') return w;
  return w.cachedResultName || w.value || '?';
};
const AI_TYPE = /langchain|googleGemini|\.openAi$/;
const EXTERNAL = {
  'n8n-nodes-base.gmail': 'Gmail', 'n8n-nodes-base.gmailTool': 'Gmail', 'n8n-nodes-base.googleDrive': 'Google Drive',
  'n8n-nodes-base.googleCalendar': 'Google Calendar', 'n8n-nodes-base.googleCalendarTool': 'Google Calendar',
  'n8n-nodes-base.googleSheets': 'Google Sheets', 'n8n-nodes-base.telegram': 'Telegram', 'n8n-nodes-base.whatsApp': 'WhatsApp Cloud',
  '@ycloud-ai/n8n-nodes-ycloud.ycloud': 'YCloud', 'n8n-nodes-base.emailSend': 'SMTP', 'n8n-nodes-base.airtable': 'Airtable',
  'n8n-nodes-base.github': 'GitHub',
};
const httpTarget = (url) => {
  const u = String(url || '');
  if (/GOTENBERG/i.test(u) || /gotenberg/i.test(u)) return 'Gotenberg (PDF)';
  if (/EVENT_PUSHER/i.test(u)) return 'Event Pusher (SSE)';
  if (/N8N_URL|INVOKE_IA_API_BASE|WEBHOOK_URL|easypanel\.host\/webhook|n8n-project-n8n/i.test(u)) return 'n8n→n8n (HTTP a sí mismo)';
  if (/evolution-api/i.test(u)) return 'Evolution API (WhatsApp)';
  const h = u.match(/https?:\/\/([^/"'}\s]+)/);
  if (h) return h[1];
  if (/\$fromAI/.test(u)) return 'URL elegida por el LLM';
  return 'URL dinámica';
};

// ───────────────────────── Lectura de workflows ─────────────────────────
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.json')).sort();
const workflows = files.map((f) => ({ file: f, ...JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8')) }));
const byId = new Map(workflows.map((w) => [w.id, w]));

/** Nodos alcanzables desde `start` por conexiones `main`, en orden BFS, más sus sub-nodos de IA. */
function reach(wf, start) {
  const conns = wf.connections || {};
  const byName = new Map((wf.nodes || []).map((n) => [n.name, n]));
  // Sub-nodos de IA (modelo, memoria, herramientas) se conectan HACIA el agente con tipos ai_*.
  const aiInto = new Map();
  for (const [src, outs] of Object.entries(conns)) {
    for (const [type, lists] of Object.entries(outs)) {
      if (type === 'main') continue;
      for (const list of lists || []) for (const c of list || []) {
        if (!aiInto.has(c.node)) aiInto.set(c.node, []);
        aiInto.get(c.node).push(src);
      }
    }
  }
  const seen = new Set([start]);
  const order = [start];
  for (let i = 0; i < order.length; i++) {
    const name = order[i];
    for (const sub of aiInto.get(name) || []) if (!seen.has(sub)) { seen.add(sub); order.push(sub); }
    for (const list of conns[name]?.main || []) for (const c of list || []) {
      if (!seen.has(c.node)) { seen.add(c.node); order.push(c.node); }
    }
  }
  return order.map((n) => byName.get(n)).filter(Boolean);
}

function describe(n) {
  const p = n.parameters || {};
  const t = n.type;
  if (t === 'n8n-nodes-base.postgres') {
    const op = p.operation || 'executeQuery';
    if (op !== 'executeQuery') return `${op} en \`${typeof p.table === 'object' ? p.table?.value : p.table}\``;
    return `SQL${isWriteSql(n) ? ' (escribe)' : ''}: \`${md(firstLines(p.query))}\``;
  }
  if (t === 'n8n-nodes-base.code') return `JS ${(p.jsCode || p.pythonCode || '').length} chars`;
  if (t === 'n8n-nodes-base.executeWorkflow') return `subflujo → **${md(subRef(p))}**${p.options?.waitForSubWorkflow === false ? ' (sin esperar)' : ''}`;
  if (t === '@n8n/n8n-nodes-langchain.toolWorkflow') return `herramienta IA → **${md(subRef(p))}**`;
  if (t === 'n8n-nodes-base.httpRequest' || t.endsWith('toolHttpRequest') || t.endsWith('httpRequestTool')) return `HTTP ${p.method || 'GET'} → ${md(httpTarget(p.url))}`;
  if (t === 'n8n-nodes-base.webhook') return `${p.httpMethod || 'GET'} /${md(String(p.path || '').replace(/^\//, ''))} · auth=${p.authentication || 'none'} · respuesta=${p.responseMode || 'onReceived'}${p.responseMode === 'lastNode' ? `/${p.responseData || 'firstEntryJson'}` : ''}`;
  if (t === 'n8n-nodes-base.respondToWebhook') return `responde ${p.respondWith || 'firstIncomingItem'} · HTTP ${p.options?.responseCode ?? 200}`;
  if (t === 'n8n-nodes-base.if' || t === 'n8n-nodes-base.switch' || t === 'n8n-nodes-base.filter') return 'decisión';
  if (t === 'n8n-nodes-base.jwt') return `JWT ${p.operation || 'sign'}`;
  if (t === 'n8n-nodes-base.scheduleTrigger') return `cron ${md(JSON.stringify(p.rule?.interval ?? p.rule))}`;
  if (t === '@n8n/n8n-nodes-langchain.agent' || t === '@n8n/n8n-nodes-langchain.chainLlm') return 'agente/cadena LLM';
  if (/lmChat/.test(t)) return `modelo ${md(typeof p.model === 'object' ? p.model?.value : p.model || p.modelName || '(por defecto)')}`;
  if (EXTERNAL[t]) return `${EXTERNAL[t]} ${p.operation || p.resource || ''}`.trim();
  return '';
}

// ───────────────────────── Entradas (endpoints / disparadores) ─────────────────────────
const TRIGGERS = {
  'n8n-nodes-base.webhook': 'webhook', 'n8n-nodes-base.scheduleTrigger': 'cron', 'n8n-nodes-base.executeWorkflowTrigger': 'subflujo',
  '@n8n/n8n-nodes-langchain.chatTrigger': 'chat', 'n8n-nodes-base.telegramTrigger': 'telegram', 'n8n-nodes-base.gmailTrigger': 'gmail',
  'n8n-nodes-base.whatsAppTrigger': 'whatsapp', 'n8n-nodes-base.manualTrigger': 'manual', '@n8n/n8n-nodes-langchain.mcpTrigger': 'mcp',
  'n8n-nodes-base.postgresTrigger': 'postgres', 'n8n-nodes-base.googleSheetsTrigger': 'sheets',
};

const entries = [];
for (const wf of workflows) {
  if (wf.isArchived) continue;
  const paths = (wf.nodes || []).filter((n) => n.type === 'n8n-nodes-base.webhook').map((n) => String(n.parameters?.path || ''));
  const mod = classify(wf.name, paths);
  for (const trig of (wf.nodes || []).filter((n) => TRIGGERS[n.type] && !n.disabled)) {
    const steps = reach(wf, trig.name);
    const sql = steps.filter((n) => n.type === 'n8n-nodes-base.postgres' || n.type === 'n8n-nodes-base.postgresTool');
    const writes = sql.filter(isWriteSql);
    const p = trig.parameters || {};
    const flags = [];
    const kind = TRIGGERS[trig.type];
    if (kind === 'webhook' && (p.authentication || 'none') === 'none') flags.push('SIN_AUTH');
    if (sql.some((n) => /\{\{/.test(n.parameters?.query || ''))) flags.push('SQL_INTERPOLADO');
    if (writes.length >= 2) flags.push('VARIAS_ESCRITURAS');
    if (steps.some((n) => ON_FAIL(n) && n.type === 'n8n-nodes-base.postgres' && isWriteSql(n))) flags.push('ESCRITURA_IGNORA_ERROR');
    const http = steps.filter((n) => /httpRequest/i.test(n.type)).map((n) => httpTarget(n.parameters?.url));
    if (http.some((h) => h.startsWith('n8n→n8n'))) flags.push('HTTP_A_N8N');
    const ai = steps.filter((n) => AI_TYPE.test(n.type));
    if (ai.length) flags.push('IA');
    if (steps.some((n) => n.type === 'n8n-nodes-base.respondToWebhook' && n.parameters?.respondWith === 'binary')) flags.push('BINARIO');
    if (kind === 'webhook' && p.responseMode === 'lastNode') flags.push(`ULTIMO_NODO_${(p.responseData || 'firstEntryJson') === 'allEntries' ? 'TODOS' : 'PRIMERO'}`);
    if (steps.some((n) => n.type === 'n8n-nodes-base.splitInBatches')) flags.push('BUCLE');
    const code = steps.filter((n) => n.type === 'n8n-nodes-base.code');
    const codeChars = code.reduce((a, n) => a + (n.parameters?.jsCode || '').length, 0);
    const subs = steps.filter((n) => /executeWorkflow$|toolWorkflow$/.test(n.type)).map((n) => subRef(n.parameters || {}));
    const ext = [...new Set([...steps.filter((n) => EXTERNAL[n.type]).map((n) => EXTERNAL[n.type]), ...http.filter((h) => !h.startsWith('n8n→n8n'))])];
    const score = steps.length + writes.length * 3 + code.length * 2 + Math.round(codeChars / 2000) + ai.length * 4 + ext.length * 3 + subs.length * 2;
    const size = score <= 12 ? 'S' : score <= 30 ? 'M' : score <= 70 ? 'L' : 'XL';
    entries.push({
      workflow: wf.name, workflowId: wf.id, active: !!wf.active, file: wf.file, kind,
      method: kind === 'webhook' ? (p.httpMethod || 'GET') : '', path: kind === 'webhook' ? '/' + String(p.path || '').replace(/^\//, '') : trig.name,
      auth: kind === 'webhook' ? (p.authentication || 'none') : '-',
      steps: steps.length, sqlReads: sql.length - writes.length, sqlWrites: writes.length, code: code.length, codeChars,
      subs, ext, ai: ai.length, flags, size, score, module: mod.id, wave: mod.wave,
    });
  }
}

// ───────────────────────── Front: rutas, permisos y páginas ─────────────────────────
const { API_ROUTES } = await import(path.join(ROOT, 'src/constants/routes.ts'));
const routeConsts = [];
(function walk(obj, prefix) {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') routeConsts.push({ key, value: v.split('?')[0] });
    else if (typeof v === 'function') { try { routeConsts.push({ key, value: String(v(':id')).split('?')[0] }); } catch { /* ignore */ } }
    else if (v && typeof v === 'object') walk(v, key);
  }
})(API_ROUTES, '');

const srcFiles = [];
(function list(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (e.name !== 'generated') list(f); } else if (/\.(ts|tsx)$/.test(e.name)) srcFiles.push(f);
  }
})(path.join(ROOT, 'src'));
const read = new Map(srcFiles.map((f) => [f, fs.readFileSync(f, 'utf8')]));
const PERM_RE = /\b([A-Z_]+_PERMISSIONS)\.([A-Z0-9_]+)/g;
const permsMod = await import(path.join(ROOT, 'src/constants/permissions.ts'));
const permValue = (group, key) => permsMod[group]?.[key];
const permsIn = (text) => {
  const s = new Set();
  for (const m of text.matchAll(PERM_RE)) { const v = permValue(m[1], m[2]); if (typeof v === 'string') s.add(v); }
  return s;
};
const allPermCodes = new Set(Object.values(permsMod).filter((v) => v && typeof v === 'object').flatMap((o) => Object.values(o)).filter((v) => typeof v === 'string'));

// Archivos que usan cada constante de ruta, y quién importa a esos archivos (un salto).
const rel = (f) => path.relative(ROOT, f);
const importersOf = (file) => {
  const base = rel(file).replace(/^src\//, '@/').replace(/\.(ts|tsx)$/, '').replace(/\/index$/, '');
  const res = [];
  for (const [f, t] of read) if (f !== file && (t.includes(`'${base}'`) || t.includes(`"${base}"`))) res.push(f);
  return res;
};
const importersCache = new Map();
const routePerms = new Map();
for (const rc of routeConsts) {
  const needle = `API_ROUTES.${rc.key}`;
  const direct = srcFiles.filter((f) => { const t = read.get(f); const i = t.indexOf(needle); return i >= 0 && !/[A-Z0-9_]/.test(t[i + needle.length] || ''); });
  const perms = new Set();
  const users = new Set();
  for (const f of direct) {
    users.add(rel(f));
    permsIn(read.get(f)).forEach((p) => perms.add(p));
    if (!importersCache.has(f)) importersCache.set(f, importersOf(f));
    for (const g of importersCache.get(f)) { users.add(rel(g)); permsIn(read.get(g)).forEach((p) => perms.add(p)); }
  }
  routePerms.set(rc.value, { key: rc.key, perms: [...perms].sort(), users: [...users].sort() });
}

// Archivos de feature (`@/components/<feature>/…`, no ui/) que importa un archivo.
const resolveAlias = (spec) => {
  const base = path.join(ROOT, 'src', spec.slice(2));
  return [base + '.tsx', base + '.ts', path.join(base, 'index.tsx'), path.join(base, 'index.ts')].find((c) => read.has(c));
};
const featureImports = (file) => [...read.get(file).matchAll(/from\s+['"](@\/components\/(?!ui\/)[^'"]+)['"]/g)]
  .map((m) => resolveAlias(m[1])).filter(Boolean);

const pages = srcFiles.filter((f) => f.endsWith('page.tsx')).map((f) => {
  const dir = path.dirname(f);
  const local = srcFiles.filter((g) => path.dirname(g) === dir || g.startsWith(dir + path.sep + '_'));
  const perms = new Set();
  const viaComponents = new Set();
  local.forEach((g) => permsIn(read.get(g)).forEach((p) => perms.add(p)));
  // Un salto: los componentes de feature que importa la página (ahí suele estar el <Can> o el hasPermission).
  local.flatMap(featureImports).forEach((g) => permsIn(read.get(g)).forEach((p) => { if (!perms.has(p)) viaComponents.add(p); }));
  return { route: rel(dir).replace(/^src\/app\/\[locale\]/, '') || '/', file: rel(f), perms: [...perms].sort(), viaComponents: [...viaComponents].sort() };
}).sort((a, b) => a.route.localeCompare(b.route));

// Permiso de menú por ruta (src/config/nav.ts): para cada `href`, el `requiredPermission` que lo acompaña
// antes del siguiente `href`. Es lo único que protege a las páginas que no chequean nada adentro.
const navText = read.get(path.join(ROOT, 'src/config/nav.ts')) || '';
const navPerm = new Map();
{
  const hrefs = [...navText.matchAll(/href:\s*'([^']+)'/g)];
  hrefs.forEach((m, i) => {
    const chunk = navText.slice(m.index, hrefs[i + 1]?.index ?? navText.length);
    const rp = chunk.match(/requiredPermissions?:\s*\[?\s*([A-Z_]+_PERMISSIONS)\.([A-Z0-9_]+)/);
    if (rp && !navPerm.has(m[1])) navPerm.set(m[1], permValue(rp[1], rp[2]));
  });
}
pages.forEach((p) => { p.menu = navPerm.get(p.route) || ''; });

const usedPermCodes = new Set();
for (const t of read.values()) permsIn(t).forEach((p) => usedPermCodes.add(p));

// ───────────────────────── Escritura ─────────────────────────
fs.rmSync(path.join(OUT, 'flujos'), { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'flujos'), { recursive: true });
const HEAD = `<!-- Generado por scripts/migration/build-inventory.mjs. No editar a mano: volver a correr \`pnpm migration:inventory\`. -->\n\n`;
const write = (name, text) => fs.writeFileSync(path.join(OUT, name), HEAD + text.trimEnd() + '\n');
const flujoLink = (wf) => `flujos/${kebab(wf)}.md`;

// endpoints.md
const webhooks = entries.filter((e) => e.kind === 'webhook');
const routeValues = new Set(routeConsts.map((r) => r.value.replace(/:[a-zA-Z_]+/g, ':x')));
const inFront = (p) => routeValues.has(p.replace(/:[a-zA-Z_]+/g, ':x'));
const modOrder = [...[...MODULES].sort((a, b) => a.wave - b.wave).map((m) => m.id), 'otros'];
let ep = `# Endpoints de n8n (webhooks)\n\nUn renglón por webhook de los workflows no archivados. **Activo** = el workflow está activo en n8n. **Front** = la ruta está en \`src/constants/routes.ts\`.\n\n`;
ep += `Flags: \`SIN_AUTH\` webhook sin JWT · \`SQL_INTERPOLADO\` SQL armado con \`{{ }}\` (riesgo de inyección) · \`VARIAS_ESCRITURAS\` 2+ escrituras (necesita transacción) · \`ESCRITURA_IGNORA_ERROR\` una escritura con *continue on fail* · \`HTTP_A_N8N\` llama a otro webhook de n8n por HTTP · \`IA\` usa LLM · \`BINARIO\` responde un archivo · \`ULTIMO_NODO_*\` la respuesta es la salida del último nodo (primer ítem o todos) · \`BUCLE\` itera con splitInBatches.\n\n`;
ep += `Complejidad: S ≤ 12 · M ≤ 30 · L ≤ 70 · XL > 70 (pasos + 3×escrituras + 2×code + IA×4 + externos×3 + subflujos×2).\n\n`;
for (const mid of modOrder) {
  const rows = webhooks.filter((e) => e.module === mid);
  if (!rows.length) continue;
  const m = MODULES.find((x) => x.id === mid) ?? { label: 'Sin clasificar', wave: 99 };
  ep += `## ${m.label} — ola ${m.wave} (${rows.length})\n\n| Activo | Front | Método | Ruta | Workflow | Pasos | SQL lee/escribe | Code | Subflujos | Externos | Flags | Compl. |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
  for (const e of rows.sort((a, b) => a.path.localeCompare(b.path))) {
    ep += `| ${e.active ? 'sí' : 'no'} | ${inFront(e.path) ? 'sí' : '—'} | ${e.method} | \`${md(e.path)}\` | [${md(e.workflow)}](${flujoLink(e.workflow)}) | ${e.steps} | ${e.sqlReads}/${e.sqlWrites} | ${e.code} | ${md([...new Set(e.subs)].join(', '))} | ${md(e.ext.join(', '))} | ${e.flags.map((f) => `\`${f}\``).join(' ')} | ${e.size} |\n`;
  }
  ep += '\n';
}
const others = entries.filter((e) => e.kind !== 'webhook' && e.kind !== 'subflujo');
ep += `## Disparadores que no son webhooks (${others.length})\n\n| Activo | Tipo | Workflow | Nodo | Pasos | SQL lee/escribe | Externos | Flags | Compl. |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const e of others.sort((a, b) => a.kind.localeCompare(b.kind) || a.workflow.localeCompare(b.workflow))) {
  ep += `| ${e.active ? 'sí' : 'no'} | ${e.kind} | [${md(e.workflow)}](${flujoLink(e.workflow)}) | ${md(e.path)} | ${e.steps} | ${e.sqlReads}/${e.sqlWrites} | ${md(e.ext.join(', '))} | ${e.flags.map((f) => `\`${f}\``).join(' ')} | ${e.size} |\n`;
}
write('endpoints.md', ep);

// subflujos-comunes.md
const callers = new Map();
for (const wf of workflows) {
  if (wf.isArchived) continue;
  for (const n of wf.nodes || []) {
    if (!/executeWorkflow$|toolWorkflow$/.test(n.type)) continue;
    let ref = subRef(n.parameters || {});
    if (byId.has(ref)) ref = byId.get(ref).name;
    if (!callers.has(ref)) callers.set(ref, { count: 0, from: new Set(), tool: n.type.endsWith('toolWorkflow') });
    const c = callers.get(ref); c.count++; c.from.add(wf.name);
  }
}
let sc = `# Subflujos comunes\n\nSub-workflows llamados con *Execute Workflow* o como herramienta de un agente. En el backend cada uno es un **servicio** (función/clase reutilizable) y no una llamada a otro proceso. Ordenados por cantidad de llamadas.\n\n| Subflujo | Llamadas | Desde (workflows) | Tipo | Destino propuesto |\n|---|---|---|---|---|\n`;
const target = (name, tool) => {
  const n = name.toLowerCase();
  if (tool) return '`app/ai/tools/` (herramienta de agente)';
  if (/events/.test(n)) return '`app/core/events.py` (EventPublisher → event pusher)';
  if (/email/.test(n)) return '`app/integrations/email/`';
  if (/drive/.test(n)) return '`app/integrations/storage/`';
  if (/pdf/.test(n)) return '`app/integrations/pdf/` (Gotenberg)';
  if (/token|security|user data/.test(n)) return '`app/core/security/` (dependencias de FastAPI)';
  if (/cash session/.test(n)) return '`app/modules/cashier/service.py`';
  if (/hook/.test(n)) return '`app/core/hooks/` (dispatcher en proceso)';
  if (/alert/.test(n)) return '`app/modules/alerts/` + jobs';
  if (/password/.test(n)) return '`app/core/security/passwords.py`';
  if (/notification/.test(n)) return '`app/modules/notifications/service.py`';
  if (/attach/.test(n)) return '`app/modules/attachments/service.py`';
  return '`app/modules/<módulo>/service.py`';
};
for (const [name, c] of [...callers].sort((a, b) => b[1].count - a[1].count)) {
  sc += `| ${md(name)} | ${c.count} | ${md([...c.from].sort().join(', '))} | ${c.tool ? 'herramienta IA' : 'subflujo'} | ${target(name, c.tool)} |\n`;
}
write('subflujos-comunes.md', sc);

// permisos-por-pantalla.md
let pp = `# Permisos por pantalla (front)\n\nCódigos de permiso que referencia cada página (\`page.tsx\` y archivos hermanos de su carpeta). Es la fuente para replicar la misma regla en el backend: **cada endpoint que use la pantalla debe exigir el permiso de la acción que dispara**.\n\nCódigos definidos en \`src/constants/permissions.ts\`: **${allPermCodes.size}** · usados en algún archivo del front: **${usedPermCodes.size}** · definidos y nunca usados: **${[...allPermCodes].filter((p) => !usedPermCodes.has(p)).length}**.\n\n| Ruta | Página | Menú (nav.ts) | En la página | En sus componentes (un salto) |\n|---|---|---|---|---|\n`;
const codes = (l) => (l.length ? l.map((x) => `\`${x}\``).join(' ') : '—');
for (const p of pages) pp += `| \`${md(p.route)}\` | ${md(p.file)} | ${p.menu ? `\`${p.menu}\`` : '—'} | ${codes(p.perms)} | ${codes(p.viaComponents)} |\n`;
const unused = [...allPermCodes].filter((p) => !usedPermCodes.has(p)).sort();
pp += `\n## Definidos y sin uso en el front (${unused.length})\n\n${unused.map((x) => `\`${x}\``).join(' ') || '—'}\n`;
write('permisos-por-pantalla.md', pp);

// permisos-por-endpoint.md
let pe = `# Permisos candidatos por endpoint (heurística)\n\nPara cada constante de \`API_ROUTES\`: los permisos que aparecen en los archivos que la usan y en los que importan esos archivos (un salto). **Es un punto de partida, no la verdad**: al migrar cada endpoint se elige el permiso exacto de la acción (ver \`03-seguridad.md\`, matriz endpoint → permiso) y se anota en el código.\n\n| Constante | Ruta | Webhook en n8n | Permisos candidatos | Archivos |\n|---|---|---|---|---|\n`;
const whIndex = new Map(webhooks.map((e) => [e.path.replace(/:[a-zA-Z_]+/g, ':x'), e]));
for (const rc of routeConsts.sort((a, b) => a.key.localeCompare(b.key))) {
  const info = routePerms.get(rc.value) || { perms: [], users: [] };
  const wh = whIndex.get(rc.value.replace(/:[a-zA-Z_]+/g, ':x'));
  pe += `| \`${rc.key}\` | \`${md(rc.value)}\` | ${wh ? `${md(wh.workflow)} (${wh.auth})` : '—'} | ${info.perms.length ? info.perms.slice(0, 12).map((x) => `\`${x}\``).join(' ') + (info.perms.length > 12 ? ` … (+${info.perms.length - 12})` : '') : '**ninguno**'} | ${info.users.length} |\n`;
}
write('permisos-por-endpoint.md', pe);

// flujos/<workflow>.md
for (const wf of workflows) {
  if (wf.isArchived) continue;
  const mod = classify(wf.name, (wf.nodes || []).filter((n) => n.type === 'n8n-nodes-base.webhook').map((n) => String(n.parameters?.path || '')));
  let f = `# ${wf.name}\n\n- **id n8n:** \`${wf.id}\` · **activo:** ${wf.active ? 'sí' : 'no'} · **archivo:** \`sync_workflows_invokeia/workflows/${wf.file}\`\n- **módulo:** ${mod.label} (ola ${mod.wave}) · **nodos:** ${(wf.nodes || []).length}\n- **actualizado en n8n:** ${wf.updatedAt || '?'}\n\n`;
  const notes = (wf.nodes || []).filter((n) => n.type === 'n8n-nodes-base.stickyNote').map((n) => (n.parameters?.content || '').trim()).filter(Boolean);
  if (notes.length) f += `## Notas del flujo\n\n${notes.map((t) => '> ' + t.split('\n').slice(0, 12).join('\n> ')).join('\n\n')}\n\n`;
  const mine = entries.filter((e) => e.file === wf.file);
  f += `## Entradas (${mine.length})\n\n`;
  for (const e of mine) {
    const trig = (wf.nodes || []).find((n) => (e.kind === 'webhook' ? n.type === 'n8n-nodes-base.webhook' && '/' + String(n.parameters?.path || '').replace(/^\//, '') === e.path : n.name === e.path));
    f += `### ${e.kind === 'webhook' ? `${e.method} \`${e.path}\`` : `${e.kind}: ${e.path}`}\n\n`;
    f += `Complejidad **${e.size}** · SQL ${e.sqlReads} lee / ${e.sqlWrites} escribe · ${e.code} code · flags: ${e.flags.map((x) => `\`${x}\``).join(' ') || '—'}\n\n`;
    f += `Migración: [ ] servicio  [ ] permiso  [ ] transacción  [ ] traza por paso  [ ] tests (funcional · permiso · auditoría · log)  [ ] contrato igual a n8n\n\n`;
    f += `| # | Paso (nodo) | Tipo | Qué hace | Si falla |\n|---|---|---|---|---|\n`;
    reach(wf, trig?.name ?? e.path).forEach((n, i) => {
      f += `| ${i + 1} | ${md(n.name)} | ${short(n.type)} | ${describe(n)} | ${ON_FAIL(n) ? '**sigue**' : n.retryOnFail ? 'reintenta' : 'corta'} |\n`;
    });
    f += '\n';
  }
  const orphan = (wf.nodes || []).filter((n) => n.type !== 'n8n-nodes-base.stickyNote' && !mine.some((e) => reach(wf, (wf.nodes.find((x) => (e.kind === 'webhook' ? x.type === 'n8n-nodes-base.webhook' && '/' + String(x.parameters?.path || '').replace(/^\//, '') === e.path : x.name === e.path)) || {}).name).some((r) => r.name === n.name)));
  if (orphan.length) f += `## Nodos sin conexión a una entrada (${orphan.length})\n\nCódigo muerto o desconectado: confirmar antes de migrar.\n\n${orphan.map((n) => `- ${md(n.name)} (${short(n.type)})`).join('\n')}\n`;
  fs.writeFileSync(path.join(OUT, flujoLink(wf.name)), HEAD + f.trimEnd() + '\n');
}

// seguimiento.csv
const csvq = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csv = ['ola,modulo,tipo,metodo,ruta,workflow,workflow_id,activo,en_front,complejidad,flags,permiso_backend,estado,responsable,pr,notas'];
for (const e of entries.filter((x) => x.kind !== 'subflujo').sort((a, b) => a.wave - b.wave || a.module.localeCompare(b.module) || a.path.localeCompare(b.path))) {
  csv.push([e.wave, e.module, e.kind, e.method, e.path, e.workflow, e.workflowId, e.active ? 'si' : 'no', e.kind === 'webhook' && inFront(e.path) ? 'si' : 'no', e.size, e.flags.join(' '), '', 'pendiente', '', '', ''].map(csvq).join(','));
}
fs.writeFileSync(path.join(OUT, 'seguimiento.csv'), csv.join('\n') + '\n');

// resumen.md
const nonArch = workflows.filter((w) => !w.isArchived);
const act = nonArch.filter((w) => w.active);
const allNodes = act.flatMap((w) => w.nodes || []);
const pg = allNodes.filter((n) => n.type === 'n8n-nodes-base.postgres');
const count = (arr, fn) => arr.filter(fn).length;
const actWh = webhooks.filter((e) => e.active);
const flagCount = (fl) => count(actWh, (e) => e.flags.includes(fl));
const sizeCount = (s) => count(actWh, (e) => e.size === s);
let rs = `# Resumen del inventario\n\nFuente: \`${path.relative(ROOT, SRC)}\` (${workflows.length} archivos). Generado ${new Date().toISOString().slice(0, 10)}.\n\n`;
rs += `## Workflows\n\n| | Cantidad |\n|---|---|\n| Total | ${workflows.length} |\n| Archivados | ${count(workflows, (w) => w.isArchived)} |\n| No archivados | ${nonArch.length} |\n| Activos | ${act.length} |\n| Nodos en activos | ${allNodes.length} |\n| Nodos Postgres en activos | ${pg.length} |\n| Nodos Code en activos (JS) | ${count(allNodes, (n) => n.type === 'n8n-nodes-base.code')} (${Math.round(allNodes.reduce((a, n) => a + (n.parameters?.jsCode || '').length, 0) / 1000)} k caracteres) |\n| Nodos de IA (langchain/Gemini/OpenAI) en activos | ${count(allNodes, (n) => AI_TYPE.test(n.type))} |\n\n`;
rs += `## Endpoints (webhooks de workflows activos)\n\n| | Cantidad |\n|---|---|\n| Webhooks | ${actWh.length} |\n| Con JWT | ${count(actWh, (e) => e.auth === 'jwtAuth')} |\n| Sin autenticación | ${flagCount('SIN_AUTH')} |\n| Con chequeo de permiso en backend (llaman a *Check security*) | ${count(actWh, (e) => e.subs.some((s) => /check security/i.test(s) || s === byId.get(s)?.id))} |\n| Rutas de \`routes.ts\` (constantes) | ${routeConsts.length} |\n| Con SQL interpolado (\`{{ }}\`) | ${flagCount('SQL_INTERPOLADO')} |\n| Con 2+ escrituras (necesitan transacción) | ${flagCount('VARIAS_ESCRITURAS')} |\n| Con una escritura que ignora errores | ${flagCount('ESCRITURA_IGNORA_ERROR')} |\n| Que llaman a n8n por HTTP | ${flagCount('HTTP_A_N8N')} |\n| Con IA | ${flagCount('IA')} |\n| Respuesta = último nodo | ${count(actWh, (e) => e.flags.some((f) => f.startsWith('ULTIMO_NODO')))} |\n| Complejidad S / M / L / XL | ${sizeCount('S')} / ${sizeCount('M')} / ${sizeCount('L')} / ${sizeCount('XL')} |\n\n`;
rs += `## Nodos Postgres (activos)\n\n| | Cantidad |\n|---|---|\n| Total | ${pg.length} |\n| Con \`continue on fail\` | ${count(pg, ON_FAIL)} |\n| Con reintento | ${count(pg, (n) => n.retryOnFail)} |\n| Con \`{{ }}\` dentro del SQL | ${count(pg, (n) => /\{\{/.test(n.parameters?.query || ''))} |\n| Con BEGIN/COMMIT explícito | ${count(pg, (n) => /\b(begin|commit)\b/i.test(n.parameters?.query || ''))} |\n\n`;
rs += `## Por módulo (webhooks activos)\n\n| Módulo | Ola | Webhooks | S/M/L/XL | Sin auth | Varias escrituras | IA |\n|---|---|---|---|---|---|---|\n`;
for (const mid of modOrder) {
  const r = actWh.filter((e) => e.module === mid);
  if (!r.length) continue;
  const m = MODULES.find((x) => x.id === mid) ?? { label: 'Sin clasificar', wave: 99 };
  rs += `| ${m.label} | ${m.wave} | ${r.length} | ${['S', 'M', 'L', 'XL'].map((s) => count(r, (e) => e.size === s)).join('/')} | ${count(r, (e) => e.flags.includes('SIN_AUTH'))} | ${count(r, (e) => e.flags.includes('VARIAS_ESCRITURAS'))} | ${count(r, (e) => e.flags.includes('IA'))} |\n`;
}
const crons = entries.filter((e) => e.kind === 'cron');
rs += `\n## Disparadores en segundo plano y canales\n\n| Tipo | Activos | Inactivos |\n|---|---|---|\n`;
for (const k of ['cron', 'chat', 'telegram', 'gmail', 'whatsapp', 'mcp', 'postgres', 'sheets', 'manual']) {
  const r = entries.filter((e) => e.kind === k);
  if (r.length) rs += `| ${k} | ${count(r, (e) => e.active)} | ${count(r, (e) => !e.active)} |\n`;
}
rs += `\nCrons activos: ${crons.filter((e) => e.active).map((e) => `${e.workflow} (${e.path})`).join(' · ')}\n`;
write('resumen.md', rs);

console.log(`Inventario: ${entries.length} entradas (${webhooks.length} webhooks) de ${nonArch.length} workflows → ${path.relative(ROOT, OUT)}`);
