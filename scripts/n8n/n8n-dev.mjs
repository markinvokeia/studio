#!/usr/bin/env node
// pnpm n8n:dev <comando> [--env <entorno>] — trabajar con los workflows de un n8n de desarrollo por su API pública.
//
// Hay un n8n de desarrollo por línea de backend: dev-core (el de siempre, clientes actuales) y dev-ci (el del
// cliente Clínica Imagen). Cada rama del frontend está enlazada a uno por su archivo `.n8n-env` (sin archivo,
// dev-core; ver scripts/env/backend-env.mjs) y ese es el entorno por defecto. --env / N8N_ENV eligen otro: leer
// se puede, pero push, create y copy contra un entorno que no es el de la rama se rechazan salvo --cross-env.
// Los datos de cada entorno viven en <checkout principal>/.n8n/<entorno>/ (fuera de git), compartidos por los worktrees:
//   .env (N8N_API_URL, N8N_API_KEY) · workflows/ (copia de trabajo, lo único que se edita)
//   base/ (lo que vino de n8n) · backups/ · state.json (versionId/updatedAt de cada pull)
// `sync` baja todos los workflows del entorno; `diff --vs <otro>` compara con el otro entorno (regla 4).
// `copy` deja la copia en n8n-workflows/ del repo/worktree desde el que se ejecuta (registro por rama).
// Nada se escribe en n8n sin --confirm. Reglas: sección "Workflows de n8n" del CLAUDE.md.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync, renameSync, statSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

import {
  CORE_ENV, DEFAULT_ENV, RENAMED_ENVS, ENV_FILE_NAME, branchEnv, envNameProblem, gitRoot, mainCheckoutRoot,
} from '../env/backend-env.mjs';

const MAIN_ROOT = mainCheckoutRoot(dirname(fileURLToPath(import.meta.url)));
if (!MAIN_ROOT) throw new Error('n8n-dev: no se encontró el repo git.');
const ROOT_ALL = join(MAIN_ROOT, '.n8n');

// ---------- argumentos (antes que nada: el entorno decide dónde están los datos) ----------

const VALUE_FLAGS = new Set(['to', 'env', 'vs']);
const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
const args = [];
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  const m = a.match(/^--([^=]+)(?:=(.*))?$/);
  if (!m) { args.push(a); continue; }
  if (VALUE_FLAGS.has(m[1])) flags[m[1]] = m[2] ?? rest[++i];
  else flags[m[1]] = m[2] ?? true;
}
const arg = args.join(' ') || undefined;

const fail = (msg) => { console.error(`\x1b[31m✖ ${msg}\x1b[0m`); process.exit(1); };

// Repo/worktree desde el que se ejecuta (pnpm deja el directorio original en INIT_CWD) y su entorno.
const WORK_DIR = process.env.INIT_CWD || process.cwd();
const BRANCH = branchEnv(WORK_DIR);
if (BRANCH.problem) fail(`${BRANCH.file}: ${BRANCH.problem}`);

const EXPLICIT_ENV = flags.env || process.env.N8N_ENV;
const ENV_NAME = String(EXPLICIT_ENV || BRANCH.env).trim().toLowerCase();
for (const name of [ENV_NAME, flags.vs && String(flags.vs).toLowerCase()].filter(Boolean)) {
  const problem = envNameProblem(name);
  if (problem) fail(`${problem[0].toUpperCase()}${problem.slice(1)}${RENAMED_ENVS[name] ? ` Usá --env ${RENAMED_ENVS[name]}` : ''}${process.env.N8N_ENV === name ? ' (revisá la variable N8N_ENV)' : ''}`);
}
// Se está trabajando contra un entorno que no es el de la rama.
const CROSS_ENV = ENV_NAME !== BRANCH.env;
const BRANCH_LABEL = `la rama ${BRANCH.branch ?? '?'} es de ${BRANCH.env}${BRANCH.file ? ` (${ENV_FILE_NAME})` : ` (sin ${ENV_FILE_NAME})`}`;

// Para repetir un comando en los mensajes: vacío si es el entorno de la rama.
const ENV_ARG = CROSS_ENV ? ` --env ${ENV_NAME}` : '';

// Carpetas de un entorno. Las del entorno activo son ROOT/DIRS/STATE_FILE; las de otro se leen en diff --vs.
function envPaths(name) {
  const root = join(ROOT_ALL, name);
  return {
    name,
    root,
    envFile: join(root, '.env'),
    stateFile: join(root, 'state.json'),
    dirs: { work: join(root, 'workflows'), base: join(root, 'base'), backups: join(root, 'backups') },
  };
}
const CTX = envPaths(ENV_NAME);
const ROOT = CTX.root;
const DIRS = CTX.dirs;
const STATE_FILE = CTX.stateFile;

// Datos con la organización vieja, que se mueven la primera vez:
//   - un solo n8n con los datos sueltos en .n8n/  → .n8n/dev-core/
//   - carpetas .n8n/dev y .n8n/next               → .n8n/dev-core y .n8n/dev-ci
function migrateLegacyLayout() {
  const warn = (m) => console.error(`\x1b[33m⚠ ${m}\x1b[0m`);
  const legacy = ['.env', 'state.json', 'workflows', 'base', 'backups'].filter((f) => existsSync(join(ROOT_ALL, f)));
  if (legacy.length) {
    const core = join(ROOT_ALL, CORE_ENV);
    const clash = legacy.filter((f) => existsSync(join(core, f)));
    if (clash.length) warn(`Hay datos viejos en ${ROOT_ALL} y también en ${core} (${clash.join(', ')}). Revisalos a mano; no muevo nada.`);
    else {
      mkdirSync(core, { recursive: true });
      for (const f of legacy) renameSync(join(ROOT_ALL, f), join(core, f));
      console.error(`\x1b[2mDatos de n8n movidos de .n8n/ a .n8n/${CORE_ENV}/ (${legacy.join(', ')}).\x1b[0m`);
    }
  }
  for (const [old, now] of Object.entries(RENAMED_ENVS)) {
    const from = join(ROOT_ALL, old); const to = join(ROOT_ALL, now);
    if (!existsSync(from)) continue;
    if (existsSync(to)) { warn(`Existen ${from} y ${to}: el entorno "${old}" ahora es "${now}". Revisalos a mano; no muevo nada.`); continue; }
    renameSync(from, to);
    console.error(`\x1b[2mEntorno renombrado: .n8n/${old}/ → .n8n/${now}/.\x1b[0m`);
  }
}

// Campos que acepta PUT/POST /workflows. El resto (id, versionId, active, tags, ...) es de solo lectura.
const WRITABLE = ['name', 'nodes', 'connections', 'settings', 'staticData'];
// Ajustes que acepta el esquema de la API pública; el resto (p. ej. binaryMode) da 400 y no se envía.
// n8n COMBINA los settings en el PUT (verificado 2026-12-02: binaryMode se conserva), así que no se pierden;
// igualmente verifyRemote compara todo después de escribir. --keep-settings envía todos tal cual.
const ALLOWED_SETTINGS = new Set([
  'saveExecutionProgress', 'saveManualExecutions', 'saveDataErrorExecution', 'saveDataSuccessExecution',
  'executionTimeout', 'errorWorkflow', 'timezone', 'executionOrder', 'callerPolicy', 'callerIds',
  'timeSavedPerExecution', 'availableInMCP',
]);

// ---------- utilidades ----------

const c = {
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  bold: (s) => `\x1b[1m${s}\x1b[0m`,
};

function die(msg, code = 1) {
  console.error(c.red(`✖ ${msg}`));
  process.exit(code);
}

// Lee .n8n/<entorno>/.env. A propósito NO toma N8N_API_URL/N8N_API_KEY del proceso: así un entorno nunca
// termina apuntando al n8n de otro.
function readEnvFile(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

function loadEnv() {
  const file = CTX.envFile;
  if (!existsSync(file)) {
    die(`El entorno "${ENV_NAME}" no está configurado: falta ${file} con N8N_API_URL y N8N_API_KEY\n` +
      `  (la key se crea en ese n8n: Settings → n8n API). Entornos configurados: ${listEnvs().join(', ') || 'ninguno'}.`);
  }
  const vars = readEnvFile(file);
  const url = (vars.N8N_API_URL || '').replace(/\/+$/, '');
  const key = vars.N8N_API_KEY || '';
  if (!url) die(`N8N_API_URL vacío en ${file}`);
  if (!key) die(`N8N_API_KEY vacío en ${file}`);
  return { url, key };
}

function listEnvs() {
  if (!existsSync(ROOT_ALL)) return [];
  return readdirSync(ROOT_ALL)
    .filter((d) => { try { return statSync(join(ROOT_ALL, d)).isDirectory(); } catch { return false; } })
    .filter((d) => existsSync(join(ROOT_ALL, d, '.env')) || existsSync(join(ROOT_ALL, d, 'state.json')))
    .sort();
}

const hostOf = (url) => { try { return new URL(url).host; } catch { return url; } };

let ENV;
async function api(method, path, body) {
  ENV ??= loadEnv();
  const res = await fetch(`${ENV.url}/api/v1${path}`, {
    method,
    headers: {
      'X-N8N-API-KEY': ENV.key,
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const detail = typeof data === 'object' && data ? data.message || JSON.stringify(data) : String(data).slice(0, 300);
    die(`${method} ${path} → HTTP ${res.status}: ${detail}`);
  }
  return data;
}

const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
const writeJson = (f, v) => {
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(v, null, 2) + '\n');
};

function loadState(file = STATE_FILE) {
  return existsSync(file) ? readJson(file) : { workflows: {} };
}
function saveState(s) { writeJson(STATE_FILE, s); }

function safeName(name) {
  return name.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/\s+$/, '').slice(0, 120) || 'workflow';
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function norm(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// Lo que importa para comparar: solo los campos escribibles, con orden de claves estable.
function canonical(wf) {
  const sortDeep = (v) => {
    if (Array.isArray(v)) return v.map(sortDeep);
    if (v && typeof v === 'object') {
      return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortDeep(v[k])]));
    }
    return v;
  };
  const pick = {};
  for (const k of WRITABLE) pick[k] = wf[k] ?? null;
  // staticData la modifica n8n en cada ejecución (p. ej. triggers de polling); no cuenta como edición.
  delete pick.staticData;
  return JSON.stringify(sortDeep(pick));
}

async function fetchAllWorkflows() {
  const all = [];
  let cursor;
  do {
    const q = new URLSearchParams({ limit: '250', excludePinnedData: 'true' });
    if (cursor) q.set('cursor', cursor);
    const page = await api('GET', `/workflows?${q}`);
    all.push(...(page.data || []));
    cursor = page.nextCursor;
  } while (cursor);
  return all;
}

// Resuelve <id|nombre>: id exacto → nombre exacto (local o remoto) → subcadena única.
async function resolve(ref, { remote = true } = {}) {
  if (!ref) die('Falta el id o nombre del workflow.');
  const state = loadState();
  if (state.workflows[ref]) return { id: ref, name: state.workflows[ref].name };
  const localExact = Object.entries(state.workflows).filter(([, w]) => norm(w.name) === norm(ref));
  if (localExact.length === 1) return { id: localExact[0][0], name: localExact[0][1].name };
  if (!remote) die(`"${ref}" no está descargado. Hacé pnpm n8n:dev pull${ENV_ARG} primero.`);

  const all = await fetchAllWorkflows();
  const byId = all.find((w) => w.id === ref);
  if (byId) return { id: byId.id, name: byId.name };
  const exact = all.filter((w) => norm(w.name) === norm(ref));
  if (exact.length === 1) return { id: exact[0].id, name: exact[0].name };
  const partial = all.filter((w) => norm(w.name).includes(norm(ref)));
  if (partial.length === 1) return { id: partial[0].id, name: partial[0].name };
  if (!partial.length) die(`No hay ningún workflow que coincida con "${ref}".`);
  console.error(c.yellow(`"${ref}" coincide con ${partial.length} workflows; usá el id:`));
  for (const w of partial) console.error(`  ${w.id}  ${w.name}`);
  process.exit(2);
}

function paths(id, entry, dirs = DIRS) {
  return {
    work: join(dirs.work, entry.file),
    base: join(dirs.base, `${id}.json`),
  };
}

function localEdited(id, entry, dirs = DIRS) {
  const p = paths(id, entry, dirs);
  if (!existsSync(p.work)) return { edited: false, missing: true };
  return { edited: canonical(readJson(p.work)) !== canonical(readJson(p.base)), missing: false };
}

function remoteChanged(entry, remote) {
  if (remote.versionId && entry.versionId) return remote.versionId !== entry.versionId;
  return remote.updatedAt !== entry.updatedAt;
}

function pickFile(state, id, name) {
  const existing = state.workflows[id]?.file;
  if (existing) return existing;
  const taken = new Set(Object.values(state.workflows).map((w) => w.file.toLowerCase()));
  let file = `${safeName(name)}.json`;
  if (taken.has(file.toLowerCase())) file = `${safeName(name)} [${id}].json`;
  return file;
}

function storeDownloaded(state, wf, { persist = true } = {}) {
  const file = pickFile(state, wf.id, wf.name);
  const entry = {
    name: wf.name,
    file,
    versionId: wf.versionId ?? null,
    updatedAt: wf.updatedAt ?? null,
    active: !!wf.active,
    pulledAt: new Date().toISOString(),
  };
  // Si el nombre cambió en n8n, renombramos el archivo local.
  const wantFile = pickFile({ workflows: Object.fromEntries(Object.entries(state.workflows).filter(([k]) => k !== wf.id)) }, wf.id, wf.name);
  if (state.workflows[wf.id] && wantFile !== file) {
    rmSync(join(DIRS.work, file), { force: true });
    entry.file = wantFile;
  }
  writeJson(join(DIRS.base, `${wf.id}.json`), wf);
  writeJson(join(DIRS.work, entry.file), wf);
  state.workflows[wf.id] = entry;
  if (persist) saveState(state);
  return entry;
}

function backup(id, label, wf) {
  const f = join(DIRS.backups, `${id}__${stamp()}__${label}.json`);
  writeJson(f, wf);
  return f;
}

// ---------- diff ----------

function nodeMap(wf) {
  const m = new Map();
  for (const n of wf.nodes || []) m.set(n.id || n.name, n);
  return m;
}

function leafDiff(a, b, path = '', out = []) {
  if (JSON.stringify(a) === JSON.stringify(b)) return out;
  const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
  if (isObj(a) && isObj(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      leafDiff(a[k], b[k], path ? `${path}.${k}` : k, out);
    }
    return out;
  }
  out.push({ path, a, b });
  return out;
}

function textDiff(a, b) {
  const dir = join(tmpdir(), `n8n-diff-${process.pid}`);
  mkdirSync(dir, { recursive: true });
  const fa = join(dir, 'antes'); const fb = join(dir, 'despues');
  writeFileSync(fa, (a ?? '') + '\n'); writeFileSync(fb, (b ?? '') + '\n');
  const r = spawnSync('git', ['diff', '--no-index', '--no-color', '-U2', fa, fb], { encoding: 'utf8' });
  rmSync(dir, { recursive: true, force: true });
  return (r.stdout || '').split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l)).join('\n').trimEnd();
}

const short = (v) => {
  const s = JSON.stringify(v);
  return s === undefined ? '∅' : s.length > 160 ? s.slice(0, 157) + '…' : s;
};

function printDiff(before, after, { labelA = 'base', labelB = 'local' } = {}) {
  let changes = 0;
  if (before.name !== after.name) { changes++; console.log(`${c.bold('name')}: ${short(before.name)} → ${short(after.name)}`); }

  const A = nodeMap(before); const B = nodeMap(after);
  for (const [k, n] of B) if (!A.has(k)) { changes++; console.log(c.green(`+ nodo "${n.name}" (${n.type})`)); }
  for (const [k, n] of A) if (!B.has(k)) { changes++; console.log(c.red(`- nodo "${n.name}" (${n.type})`)); }
  for (const [k, nb] of B) {
    const na = A.get(k);
    if (!na) continue;
    const diffs = leafDiff(na, nb).filter((d) => !/^position/.test(d.path));
    const moved = JSON.stringify(na.position) !== JSON.stringify(nb.position);
    if (!diffs.length && !moved) continue;
    changes++;
    const title = na.name === nb.name ? `"${nb.name}"` : `"${na.name}" → "${nb.name}"`;
    console.log(c.yellow(`~ nodo ${title}${!diffs.length ? c.dim(' (solo posición)') : ''}`));
    for (const d of diffs) {
      if (typeof d.a === 'string' && typeof d.b === 'string' && (d.a.includes('\n') || d.b.includes('\n') || d.a.length > 160)) {
        console.log(`    ${c.bold(d.path)}:`);
        console.log(textDiff(d.a, d.b).split('\n').map((l) => '      ' + (l.startsWith('+') ? c.green(l) : l.startsWith('-') ? c.red(l) : c.dim(l))).join('\n'));
      } else {
        console.log(`    ${c.bold(d.path)}: ${short(d.a)} → ${short(d.b)}`);
      }
    }
  }

  const connA = before.connections || {}; const connB = after.connections || {};
  for (const src of new Set([...Object.keys(connA), ...Object.keys(connB)])) {
    if (JSON.stringify(connA[src]) === JSON.stringify(connB[src])) continue;
    changes++;
    const edges = (cn) => new Set(Object.entries(cn || {}).flatMap(([type, outs]) =>
      (outs || []).flatMap((targets, i) => (targets || []).map((t) => `[${type}#${i}] → "${t.node}"${t.type !== 'main' ? ` (${t.type})` : ''}`))));
    const ea = edges(connA[src]); const eb = edges(connB[src]);
    console.log(c.yellow(`~ conexiones de "${src}"`));
    for (const e of eb) if (!ea.has(e)) console.log(c.green(`    + ${e}`));
    for (const e of ea) if (!eb.has(e)) console.log(c.red(`    - ${e}`));
  }

  for (const d of leafDiff(before.settings || {}, after.settings || {})) {
    changes++; console.log(`${c.bold('settings.' + d.path)}: ${short(d.a)} → ${short(d.b)}`);
  }

  if (!changes) console.log(c.dim(`Sin diferencias entre ${labelA} y ${labelB}.`));
  return changes;
}

// ---------- comandos ----------

async function cmdList(filter) {
  const state = loadState();
  let all = await fetchAllWorkflows();
  if (filter) all = all.filter((w) => norm(w.name).includes(norm(filter)) || w.id === filter);
  all.sort((a, b) => a.name.localeCompare(b.name));
  for (const w of all) {
    const local = state.workflows[w.id];
    let tag = '';
    if (local) {
      const rc = remoteChanged(local, w);
      const le = localEdited(w.id, local).edited;
      tag = rc && le ? c.red(' [CONFLICTO]') : rc ? c.yellow(' [remoto más nuevo]') : le ? c.yellow(' [editado local]') : c.green(' [local al día]');
    }
    console.log(`${w.id.padEnd(22)} ${w.active ? c.green('●') : c.dim('○')} ${c.dim((w.updatedAt || '').slice(0, 16).replace('T', ' '))}  ${w.name}${tag}`);
  }
  console.log(c.dim(`\n${all.length} workflow(s).`));
}

async function statusOne(id, entry, remote) {
  remote ??= await api('GET', `/workflows/${id}?excludePinnedData=true`);
  const rc = remoteChanged(entry, remote);
  const { edited, missing } = localEdited(id, entry);
  let verdict;
  if (missing) verdict = c.red('falta el archivo local');
  else if (rc && edited) verdict = c.red('CONFLICTO: hay cambios locales y el remoto cambió desde el pull');
  else if (rc) verdict = c.yellow('remoto más nuevo → hacer pull');
  else if (edited) verdict = c.yellow('editado en local, sin subir');
  else verdict = c.green('al día');
  console.log(`${c.bold(entry.name)} ${c.dim(`(${id})`)}: ${verdict}`);
  console.log(c.dim(`   local:  ${entry.file}  (versionId ${entry.versionId}, ${entry.updatedAt})`));
  if (rc) console.log(c.dim(`   remoto: versionId ${remote.versionId}, ${remote.updatedAt}`));
  return { rc, edited, missing };
}

async function cmdStatus(ref) {
  const state = loadState();
  if (ref) {
    const { id } = await resolve(ref);
    if (!state.workflows[id]) { console.log(`${ref}: ${c.yellow('no descargado')} → pull ${id}`); return; }
    await statusOne(id, state.workflows[id]);
    return;
  }
  const ids = Object.keys(state.workflows);
  if (!ids.length) { console.log('No hay workflows descargados.'); return; }
  // Una sola consulta para todos; sin --all solo se listan los que no están al día.
  const remotes = new Map((await fetchAllWorkflows()).map((w) => [w.id, w]));
  let ok = 0;
  for (const id of ids.sort((a, b) => state.workflows[a].name.localeCompare(state.workflows[b].name))) {
    const entry = state.workflows[id];
    const remote = remotes.get(id);
    if (!remote) { console.log(`${c.bold(entry.name)} ${c.dim(`(${id})`)}: ${c.red('ya no existe en n8n')}`); continue; }
    const { edited, missing } = localEdited(id, entry);
    if (!flags.all && !remoteChanged(entry, remote) && !edited && !missing) { ok++; continue; }
    await statusOne(id, entry, remote);
  }
  if (!flags.all) console.log(c.dim(`${ok} más al día (--all para verlos).`));
}

async function cmdPull(ref, flags) {
  const { id } = await resolve(ref);
  const state = loadState();
  const entry = state.workflows[id];
  const remote = await api('GET', `/workflows/${id}?excludePinnedData=true`);

  if (entry) {
    const { edited } = localEdited(id, entry);
    const rc = remoteChanged(entry, remote);
    if (edited && !flags.force) {
      if (rc) die(`"${entry.name}" tiene cambios locales sin subir Y el remoto cambió. No piso nada.\n  Revisá con: diff ${id} --remote   ·   para descartar lo local: pull ${id} --force`);
      console.log(c.yellow(`"${entry.name}" tiene cambios locales y el remoto no cambió: no hace falta pull (lo local se mantiene).`));
      return;
    }
    if (edited && flags.force) console.log(c.yellow(`Cambios locales guardados en ${backup(id, 'local-descartado', readJson(paths(id, entry).work))}`));
    if (!rc && !edited) {
      console.log(c.green(`"${entry.name}" ya está al día (versionId ${entry.versionId}).`));
      return;
    }
  }
  const saved = storeDownloaded(state, remote);
  console.log(c.green(`✔ ${remote.name} → workflows/${saved.file}`) + c.dim(`  (versionId ${remote.versionId}, ${remote.updatedAt}, ${remote.active ? 'activo' : 'inactivo'})`));
}

// Sin red: compara las copias de trabajo de los dos entornos (regla 4: ¿el flujo es igual en dev-core y en dev-ci?).
// El workflow se busca en el otro entorno por id (dev-ci nace como copia de dev-core) y si no, por nombre.
function diffVsEnv(ref, otherName) {
  if (otherName === ENV_NAME) die('--vs tiene que ser otro entorno.');
  const other = envPaths(otherName);
  if (!existsSync(other.stateFile)) die(`El entorno "${otherName}" no tiene nada descargado (${other.stateFile}). Hacé: pnpm n8n:dev sync --env ${otherName}`);
  const mine = loadState();
  const theirs = loadState(other.stateFile);
  const find = (st, r) => {
    if (st.workflows[r]) return r;
    const hits = Object.entries(st.workflows).filter(([, w]) => norm(w.name) === norm(r));
    if (hits.length === 1) return hits[0][0];
    const partial = Object.entries(st.workflows).filter(([, w]) => norm(w.name).includes(norm(r)));
    return partial.length === 1 ? partial[0][0] : null;
  };
  const id = find(mine, ref);
  if (!id) die(`"${ref}" no está descargado (o es ambiguo) en "${ENV_NAME}". Usá el id o hacé sync --env ${ENV_NAME}.`);
  const entry = mine.workflows[id];
  const otherId = theirs.workflows[id] ? id : find(theirs, entry.name);
  if (!otherId) die(`"${entry.name}" no está descargado en "${otherName}" (ni por id ni por nombre). Hacé sync --env ${otherName}.`);
  const otherEntry = theirs.workflows[otherId];
  const a = readJson(join(other.dirs.work, otherEntry.file));
  const b = readJson(paths(id, entry).work);
  console.log(c.bold(`"${entry.name}": ${otherName} → ${ENV_NAME}`) + c.dim(otherId === id ? `  (id ${id})` : `  (${otherName}: ${otherId}, ${ENV_NAME}: ${id}; emparejados por nombre)`));
  console.log(c.dim(`   ${otherName}: bajado ${otherEntry.pulledAt}${localEdited(otherId, otherEntry, other.dirs).edited ? ', con cambios locales' : ''}`));
  console.log(c.dim(`   ${ENV_NAME}: bajado ${entry.pulledAt}${localEdited(id, entry).edited ? ', con cambios locales' : ''}`));
  const n = printDiff(a, b, { labelA: otherName, labelB: ENV_NAME });
  console.log(n ? c.yellow(`\nBifurcado: un arreglo se rehace a mano en el otro entorno mirando este diff (no se copia).`)
    : c.green(`\nIgual en los dos entornos: un arreglo se puede copiar tal cual.`));
}

async function cmdDiff(ref, flags) {
  if (flags.vs) return diffVsEnv(ref, String(flags.vs).toLowerCase());
  const { id } = await resolve(ref, { remote: !!flags.remote });
  const entry = loadState().workflows[id];
  if (!entry) die(`"${ref}" no está descargado.`);
  const p = paths(id, entry);
  if (flags.remote) {
    const remote = await api('GET', `/workflows/${id}?excludePinnedData=true`);
    console.log(c.bold(`Remoto actual vs. lo que bajé (${entry.versionId} → ${remote.versionId}):`));
    printDiff(readJson(p.base), remote, { labelA: 'base', labelB: 'remoto' });
    console.log(c.bold('\nMis cambios locales:'));
  }
  printDiff(readJson(p.base), readJson(p.work));
}

function writablePayload(wf, { stripSettings = true } = {}) {
  const body = {};
  for (const k of WRITABLE) if (wf[k] !== undefined) body[k] = wf[k];
  body.settings ??= {};
  const unknown = Object.keys(body.settings).filter((k) => !ALLOWED_SETTINGS.has(k));
  if (stripSettings) {
    body.settings = Object.fromEntries(Object.entries(body.settings).filter(([k]) => ALLOWED_SETTINGS.has(k)));
  }
  return { body, dropped: stripSettings ? unknown : [] };
}

// PUT/POST con mensaje claro si n8n rechaza los settings.
async function writeOrExplain(method, path, body, flags) {
  ENV ??= loadEnv();
  const res = await fetch(`${ENV.url}/api/v1${path}`, {
    method,
    headers: { 'X-N8N-API-KEY': ENV.key, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data; try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (res.ok) return data;
  const msg = typeof data === 'object' && data ? data.message || JSON.stringify(data) : String(data).slice(0, 300);
  if (res.status === 400 && /settings/i.test(msg)) {
    die(`n8n rechazó los settings: ${msg}\n  ${flags['keep-settings'] ? 'Probá sin --keep-settings.' : 'Algún ajuste de ALLOWED_SETTINGS no lo acepta esta versión de n8n: revisá la lista.'}`);
  }
  die(`${method} ${path} → HTTP ${res.status}: ${msg}`);
}

// Tras escribir: relee el remoto y confirma que quedó exactamente lo enviado.
async function verifyRemote(id, local) {
  const remote = await api('GET', `/workflows/${id}?excludePinnedData=true`);
  const same = canonical(remote) === canonical(local);
  if (same) console.log(c.green('✔ Verificado: el workflow en n8n coincide con la copia local.'));
  else {
    console.log(c.red('✖ El workflow en n8n NO coincide con lo enviado. Diferencias (local → n8n):'));
    printDiff(local, remote, { labelA: 'local', labelB: 'n8n' });
  }
  return { remote, same };
}

async function cmdPush(ref, flags) {
  const { id } = await resolve(ref, { remote: false });
  const state = loadState();
  const entry = state.workflows[id];
  const p = paths(id, entry);
  const local = readJson(p.work);
  if (!localEdited(id, entry).edited) { console.log(c.dim(`"${entry.name}" no tiene cambios locales; nada que subir.`)); return; }

  const remote = await api('GET', `/workflows/${id}?excludePinnedData=true`);
  if (remoteChanged(entry, remote)) {
    die(`El remoto cambió desde el pull (${entry.versionId} → ${remote.versionId}). No subo para no pisarlo.\n  Revisá con: diff ${id} --remote`);
  }
  const { body, dropped } = writablePayload(local, { stripSettings: !flags['keep-settings'] });

  console.log(c.bold(`Cambios a subir en "${entry.name}" (${id}):`));
  printDiff(readJson(p.base), local);
  if (dropped.length) console.log(c.dim(`\nAjustes que la API no acepta (no se envían; n8n conserva los actuales): ${dropped.join(', ')}`));

  if (!flags.confirm) {
    console.log(c.yellow(`\nSimulación: no se subió nada en ${ENV_NAME}. Para subir: pnpm n8n:dev push ${id}${ENV_ARG} --confirm`));
    return;
  }
  const bk = backup(id, 'remoto-antes-push', remote);
  const updated = await writeOrExplain('PUT', `/workflows/${id}`, body, flags);
  console.log(c.green(`\n✔ Subido. versionId ${remote.versionId} → ${updated.versionId}. Backup del remoto anterior: ${basename(bk)}`));
  const { remote: after, same } = await verifyRemote(id, local);
  if (remote.active && !after.active) console.log(c.red('✖ El workflow estaba activo y quedó INACTIVO: activalo desde n8n.'));
  else console.log(c.dim(`Estado: ${after.active ? 'activo' : 'inactivo'} (antes: ${remote.active ? 'activo' : 'inactivo'}).`));
  // Si no coincide, la copia local queda como estaba (con los cambios) para poder revisar; base pasa a lo publicado.
  if (same) storeDownloaded(loadState(), after);
  else {
    writeJson(join(DIRS.base, `${id}.json`), after);
    const st = loadState();
    Object.assign(st.workflows[id], { versionId: after.versionId, updatedAt: after.updatedAt });
    saveState(st);
  }
}

async function cmdCreate(file, flags) {
  if (!file) die('Uso: create <archivo.json> [--confirm]');
  const fullPath = existsSync(file) ? file : join(ROOT, 'workflows', file);
  if (!existsSync(fullPath)) die(`No existe ${file}`);
  const wf = readJson(fullPath);
  if (!wf.name) die('El JSON no tiene "name".');
  const { body, dropped } = writablePayload(wf, { stripSettings: !flags['keep-settings'] });
  delete body.staticData;
  console.log(`Crear "${wf.name}" con ${body.nodes?.length ?? 0} nodos.`);
  if (dropped.length) console.log(c.yellow(`Ajustes que la API no acepta y no se envían (el workflow nuevo no los tendrá): ${dropped.join(', ')}`));
  if (!flags.confirm) { console.log(c.yellow(`Simulación: no se creó nada en ${ENV_NAME}. Para crear: pnpm n8n:dev create ${file}${ENV_ARG} --confirm`)); return; }
  const created = await writeOrExplain('POST', '/workflows', body, flags);
  const entry = storeDownloaded(loadState(), created);
  console.log(c.green(`✔ Creado ${created.id} → workflows/${entry.file} (inactivo; activalo desde n8n si corresponde).`));
}

function kebab(name) {
  return norm(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'workflow';
}

// Deja una copia del workflow (copia de trabajo, con lo editado) en <repo>/n8n-workflows/ de la rama actual
// (carpeta plana). Reemplaza en su sitio el archivo del mismo workflow: mismo id o, si el archivo no tiene id
// (exportaciones viejas), mismo nombre de workflow. Si no hay, crea <nombre-en-kebab>.json.
async function cmdCopy(ref, opts) {
  const { id } = await resolve(ref, { remote: false });
  const entry = loadState().workflows[id];
  const repo = gitRoot(opts.to || WORK_DIR);
  if (!repo) die(`${opts.to || WORK_DIR} no es un repo git; usá --to <ruta del repo>.`);
  // La copia queda registrada en la rama de destino: tiene que ser una rama de este entorno.
  const destEnv = branchEnv(repo);
  if (destEnv.env !== ENV_NAME && !opts['cross-env']) {
    die(`La rama ${destEnv.branch} (${repo}) es de ${destEnv.env} y el workflow es de ${ENV_NAME}: no copio un flujo de otro entorno a esa rama.\n` +
      `  Hacelo desde una rama/worktree de ${ENV_NAME}, o --cross-env si de verdad corresponde.`);
  }
  const outDir = join(repo, 'n8n-workflows');
  const wf = readJson(paths(id, entry).work);

  const existing = [];
  if (existsSync(outDir)) {
    for (const f of readdirSync(outDir)) {
      if (!f.endsWith('.json')) continue;
      try { const w = readJson(join(outDir, f)); existing.push({ p: join(outDir, f), id: w.id || '', name: w.name || '' }); } catch { /* no es JSON */ }
    }
  }
  const byId = existing.find((e) => e.id === id);
  const byName = existing.filter((e) => !e.id && e.name && norm(e.name) === norm(wf.name));
  if (!byId && byName.length > 1) {
    die(`Hay ${byName.length} archivos sin id con el nombre "${wf.name}":\n  ${byName.map((e) => basename(e.p)).join('\n  ')}\n  Dejá uno solo o usá --to con otra carpeta.`);
  }
  let target = byId?.p || byName[0]?.p || join(outDir, `${kebab(wf.name)}.json`);
  // No pisar otro workflow que casualmente tenga el mismo nombre de archivo.
  if (!byId && !byName.length && existsSync(target)) {
    const other = existing.find((e) => e.p === target);
    if (other?.id && other.id !== id) target = join(outDir, `${kebab(wf.name)}-${id}.json`);
  }
  const generatedBy = /[\\/]help-[^\\/]+\.json$/.test(target) ? 'generate-help-workflows.mjs (pnpm n8n:help)'
    : /[\\/]flow-perio-record\.json$/.test(target) ? 'generate-perio-record-workflow.mjs'
    : /[\\/]flow-aesthetic-record\.json$/.test(target) ? 'generate-aesthetic-record-workflow.mjs' : null;
  if (generatedBy) {
    die(`${basename(target)} es generado: cambiá scripts/n8n/${generatedBy} y regeneralo en lugar de copiar.`);
  }

  const copy = {
    id: wf.id,
    name: wf.name,
    active: wf.active,
    versionId: entry.versionId,
    nodes: wf.nodes,
    connections: wf.connections,
    settings: wf.settings,
    tags: wf.tags,
  };
  writeJson(target, copy);
  const edited = localEdited(id, entry).edited;
  console.log(c.green(`✔ Copia en ${target}`) + c.dim(edited ? '  (con cambios sin subir a n8n)' : '  (igual a lo que está en n8n)'));
}

// Baja todos los workflows del entorno a la copia de trabajo. Nunca escribe en n8n ni pisa cambios locales:
// lo editado en local se deja como está, y si además cambió en n8n se informa como conflicto.
async function cmdSync(filter, flags) {
  const dry = !!flags['dry-run'];
  const state = loadState();
  const fetched = await fetchAllWorkflows(); // la lista ya trae nodos, conexiones y settings completos
  const remoteById = new Map(fetched.map((w) => [w.id, w]));
  const matches = (w) => !filter || w.id === filter || norm(w.name).includes(norm(filter));
  const wanted = fetched.filter((w) => (flags.archived || !w.isArchived) && matches(w))
    .sort((a, b) => a.name.localeCompare(b.name));

  const r = { nuevos: [], actualizados: [], restaurados: [], locales: [], conflictos: [], alDia: 0 };
  for (const w of wanted) {
    const entry = state.workflows[w.id];
    if (!entry) { r.nuevos.push(w.name); if (!dry) storeDownloaded(state, w, { persist: false }); continue; }
    const { edited, missing } = localEdited(w.id, entry);
    const rc = remoteChanged(entry, w);
    if (missing) { r.restaurados.push(w.name); if (!dry) storeDownloaded(state, w, { persist: false }); }
    else if (rc && edited) r.conflictos.push(`${w.name} (${w.id})`);
    else if (rc) { r.actualizados.push(w.name); if (!dry) storeDownloaded(state, w, { persist: false }); }
    else if (edited) r.locales.push(`${w.name} (${w.id})`);
    else {
      r.alDia++;
      // activo/inactivo no cambia el versionId: se refleja igual en el estado.
      if (entry.active !== !!w.active) entry.active = !!w.active;
    }
  }

  // Descargados que en n8n ya no están (borrados) o quedaron archivados. Solo se revisan sin filtro.
  const gone = []; const archived = [];
  if (!filter) {
    for (const [id, entry] of Object.entries(state.workflows)) {
      const w = remoteById.get(id);
      if (!w) gone.push(id);
      else if (w.isArchived && !flags.archived) archived.push(id);
    }
  }
  const pruned = [];
  if (flags.prune && !dry) {
    for (const id of [...gone, ...archived]) {
      const entry = state.workflows[id];
      if (localEdited(id, entry).edited) continue; // con cambios locales no se toca
      if (existsSync(paths(id, entry).work)) backup(id, 'sync-prune', readJson(paths(id, entry).work));
      rmSync(paths(id, entry).work, { force: true });
      rmSync(paths(id, entry).base, { force: true });
      delete state.workflows[id];
      pruned.push(entry.name);
    }
  }
  if (!dry) saveState(state);

  const list = (items, color) => {
    if (!items.length) return;
    const shown = flags.verbose || items.length <= 25 ? items : [...items.slice(0, 25), `… y ${items.length - 25} más (--verbose)`];
    for (const i of shown) console.log(color(`    ${i}`));
  };
  const verb = dry ? 'se bajarían' : 'bajados';
  console.log(c.bold(`${wanted.length} workflow(s) en n8n${flags.archived ? ' (con archivados)' : ` (sin los ${fetched.filter((w) => w.isArchived).length} archivados)`}${filter ? ` que coinciden con "${filter}"` : ''}:`));
  console.log(c.green(`  ${r.nuevos.length} nuevos ${verb}`)); list(r.nuevos, c.dim);
  console.log(c.green(`  ${r.actualizados.length} actualizados ${dry ? '(se actualizarían)' : ''}`)); list(r.actualizados, c.dim);
  if (r.restaurados.length) { console.log(c.green(`  ${r.restaurados.length} sin archivo local, ${dry ? 'se restaurarían' : 'restaurados'}`)); list(r.restaurados, c.dim); }
  console.log(c.dim(`  ${r.alDia} ya al día`));
  if (r.locales.length) { console.log(c.yellow(`  ${r.locales.length} con cambios locales sin subir (no se tocan)`)); list(r.locales, c.yellow); }
  if (r.conflictos.length) {
    console.log(c.red(`  ${r.conflictos.length} en CONFLICTO: cambios locales y el remoto cambió (no se tocan; ver diff <id> --remote)`));
    list(r.conflictos, c.red);
  }
  const names = (ids) => ids.map((id) => `${state.workflows[id]?.name ?? '?'} (${id})`);
  if (!flags.prune || dry) {
    if (gone.length) { console.log(c.yellow(`  ${gone.length} descargados que ya no existen en n8n (--prune los quita)`)); list(names(gone), c.yellow); }
    if (archived.length) { console.log(c.yellow(`  ${archived.length} descargados que están archivados en n8n (--prune los quita)`)); list(names(archived), c.yellow); }
  } else if (pruned.length) { console.log(c.dim(`  ${pruned.length} quitados de la copia local (backup en backups/)`)); list(pruned, c.dim); }
  if (dry) console.log(c.yellow('\nSimulación: no se escribió nada en la copia local.'));
  else console.log(c.dim(`\nCopia de trabajo: ${DIRS.work}`));
}

function cmdEnvs() {
  const envs = listEnvs();
  if (!envs.length) { console.log(`No hay entornos en ${ROOT_ALL}. Creá ${join(ROOT_ALL, '<entorno>', '.env')} con N8N_API_URL y N8N_API_KEY.`); return; }
  for (const name of envs) {
    const p = envPaths(name);
    const vars = readEnvFile(p.envFile);
    const n = Object.keys(loadState(p.stateFile).workflows).length;
    const where = vars.N8N_API_URL ? hostOf(vars.N8N_API_URL) : c.red('sin .env');
    console.log(`${name === ENV_NAME ? c.green('●') : ' '} ${c.bold(name.padEnd(10))} ${where.padEnd(32)} ${c.dim(`${n} descargados`)}`);
  }
  console.log(c.dim(`\nEntorno activo: ${ENV_NAME}${CROSS_ENV ? ` (elegido con --env/N8N_ENV; ${BRANCH_LABEL})` : ` (el de la rama ${BRANCH.branch ?? '?'}; ${BRANCH.file ? ENV_FILE_NAME : `sin ${ENV_FILE_NAME} → ${DEFAULT_ENV}`})`}.`));
}

async function cmdForget(ref) {
  const state = loadState();
  const { id } = await resolve(ref, { remote: false });
  const entry = state.workflows[id];
  if (localEdited(id, entry).edited) die(`"${entry.name}" tiene cambios locales sin subir; no lo olvido.`);
  rmSync(paths(id, entry).work, { force: true });
  rmSync(paths(id, entry).base, { force: true });
  delete state.workflows[id];
  saveState(state);
  console.log(`Olvidado "${entry.name}" (solo la copia local; n8n no se toca).`);
}

const HELP = `Uso: pnpm n8n:dev <comando> [args] [--env <entorno>]   (datos en ${ROOT_ALL}/<entorno>/)

  Entorno: el de la rama actual, según su archivo ${ENV_FILE_NAME} (sin archivo: ${DEFAULT_ENV}). Ahora: ${BRANCH.env}.
  --env <entorno> (o N8N_ENV) elige otro: leer y comparar se puede, pero push/create/copy se rechazan
  salvo --cross-env. Cada entorno tiene su .n8n/<entorno>/.env.

  envs                        Entornos configurados (n8n, cantidad descargada, cuál está activo)
  list [filtro]               Workflows remotos (marca el estado de los descargados)
  sync [filtro] [--archived] [--prune] [--dry-run] [--verbose]
                              Baja TODOS los workflows a la copia local: nuevos y cambiados en n8n.
                              No pisa cambios locales ni escribe en n8n. --archived incluye archivados;
                              --prune quita los borrados/archivados en n8n (si no tienen cambios locales)
  status [id|nombre] [--all]  Local vs. remoto (sin id: los descargados que no están al día; --all todos)
  pull <id|nombre> [--force]  Descarga la última versión (no pisa cambios locales sin --force)
  diff <id|nombre> [--remote] Mis cambios vs. lo descargado (--remote: también qué cambió en n8n)
  diff <id|nombre> --vs <otro> Copia de este entorno vs. la del otro (¿flujo igual o bifurcado?). Sin red: sync antes
  push <id|nombre> [--confirm]  Sube los cambios y verifica releyendo n8n. Sin --confirm solo simula
  create <archivo> [--confirm]  Crea un workflow nuevo. Sin --confirm solo simula
  copy <id|nombre> [--to <repo>]  Deja la copia de trabajo en <repo>/n8n-workflows/ (repo = el del directorio actual)
  forget <id|nombre>          Quita la copia local (si no tiene cambios)
`;

migrateLegacyLayout();

if (cmd && !['help', 'envs'].includes(cmd)) {
  const url = readEnvFile(CTX.envFile).N8N_API_URL;
  console.log(c.dim(`[${ENV_NAME}] ${url ? hostOf(url) : 'sin .env'}`));
  // Cada rama toca solo su entorno: con otro se puede leer y comparar, pero no escribir en n8n.
  // copy se controla en cmdCopy contra la rama de destino (que con --to puede ser otra).
  if (CROSS_ENV) {
    if (['push', 'create'].includes(cmd) && !flags['cross-env']) {
      die(`No escribo en ${ENV_NAME}: ${BRANCH_LABEL}.\n` +
        `  Hacelo desde una rama/worktree de ${ENV_NAME}, o agregá --cross-env si de verdad corresponde.`);
    }
    console.log(c.yellow(`⚠ Entorno ${ENV_NAME} elegido a mano: ${BRANCH_LABEL}.`));
  }
  // Solo para entornos configurados: un --env mal escrito no deja carpetas vacías.
  if (existsSync(CTX.envFile)) for (const d of Object.values(DIRS)) mkdirSync(d, { recursive: true });
}

switch (cmd) {
  case 'envs': cmdEnvs(); break;
  case 'list': await cmdList(arg); break;
  case 'sync': await cmdSync(arg, flags); break;
  case 'status': await cmdStatus(arg); break;
  case 'pull': await cmdPull(arg, flags); break;
  case 'diff': await cmdDiff(arg, flags); break;
  case 'push': await cmdPush(arg, flags); break;
  case 'create': await cmdCreate(arg, flags); break;
  case 'copy': await cmdCopy(arg, flags); break;
  case 'forget': await cmdForget(arg); break;
  default: console.log(HELP); if (cmd && cmd !== 'help') process.exit(1);
}
