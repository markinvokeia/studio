#!/usr/bin/env node
// pnpm n8n:dev <comando> — trabajar con los workflows del n8n de DEV por su API pública (/api/v1).
//
// Los datos viven en <checkout principal>/.n8n/ (fuera de git) y son los mismos desde cualquier worktree:
//   .env (N8N_API_URL, N8N_API_KEY) · workflows/ (copia de trabajo, lo único que se edita)
//   base/ (lo que vino de n8n) · backups/ · state.json (versionId/updatedAt de cada pull)
// Excepción: un worktree que trabaja contra otro n8n (p. ej. el de Clínica Imagen) tiene su propio
// .n8n/.env; entonces todo (.env, workflows/, base/, backups/, state.json) sale de ese .n8n/, para
// no mezclar copias ni versiones de dos servidores.
// `copy` deja la copia en n8n-workflows/ del repo/worktree desde el que se ejecuta (registro por rama).
// Nada se escribe en n8n sin --confirm. Reglas: sección "Workflows de n8n" del CLAUDE.md.

import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';

// Raíz del checkout principal (también desde un worktree): padre del directorio .git común.
function mainCheckoutRoot() {
  const here = dirname(fileURLToPath(import.meta.url));
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: here, encoding: 'utf8' });
  if (r.status !== 0) throw new Error('n8n-dev: no se encontró el repo git: ' + r.stderr);
  return dirname(r.stdout.trim());
}
// Raíz del repo o worktree desde el que se ejecuta.
function currentCheckoutRoot() {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: process.cwd(), encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}
// El .n8n/ propio del worktree, si tiene .env; si no, el compartido del checkout principal.
const LOCAL_ROOT = (() => {
  const top = currentCheckoutRoot();
  const dir = top ? join(top, '.n8n') : null;
  return dir && existsSync(join(dir, '.env')) ? dir : null;
})();
const ROOT = LOCAL_ROOT ?? join(mainCheckoutRoot(), '.n8n');
const DIRS = {
  work: join(ROOT, 'workflows'),
  base: join(ROOT, 'base'),
  backups: join(ROOT, 'backups'),
};
const STATE_FILE = join(ROOT, 'state.json');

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

function loadEnv() {
  const file = join(ROOT, '.env');
  if (!existsSync(file)) die(`Falta ${file} con N8N_API_URL y N8N_API_KEY (la key se crea en n8n: Settings → n8n API).`);
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  const url = (process.env.N8N_API_URL || '').replace(/\/+$/, '');
  const key = process.env.N8N_API_KEY || '';
  if (!url) die('N8N_API_URL vacío en .env');
  if (!key) die('N8N_API_KEY vacío en .env');
  // Siempre a la vista contra qué servidor se trabaja (hay worktrees con su propio n8n).
  console.error(`[2mn8n: ${new URL(url).host}  (datos en ${ROOT}${LOCAL_ROOT ? ', propios de este worktree' : ''})[0m`);
  return { url, key };
}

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

function loadState() {
  return existsSync(STATE_FILE) ? readJson(STATE_FILE) : { workflows: {} };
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
  if (!remote) die(`"${ref}" no está descargado. Hacé pnpm n8n:dev pull primero.`);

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

function paths(id, entry) {
  return {
    work: join(DIRS.work, entry.file),
    base: join(DIRS.base, `${id}.json`),
  };
}

function localEdited(id, entry) {
  const p = paths(id, entry);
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

function storeDownloaded(state, wf) {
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
  saveState(state);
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

async function statusOne(id, entry) {
  const remote = await api('GET', `/workflows/${id}?excludePinnedData=true`);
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
  for (const id of ids) await statusOne(id, state.workflows[id]);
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

async function cmdDiff(ref, flags) {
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
    console.log(c.yellow('\nSimulación: no se subió nada. Para subir: pnpm n8n:dev push ' + id + ' --confirm'));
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
  if (!flags.confirm) { console.log(c.yellow('Simulación: no se creó nada. Para crear: pnpm n8n:dev create ' + file + ' --confirm')); return; }
  const created = await writeOrExplain('POST', '/workflows', body, flags);
  const entry = storeDownloaded(loadState(), created);
  console.log(c.green(`✔ Creado ${created.id} → workflows/${entry.file} (inactivo; activalo desde n8n si corresponde).`));
}

function kebab(name) {
  return norm(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'workflow';
}

function gitRoot(dir) {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

// Deja una copia del workflow (copia de trabajo, con lo editado) en <repo>/n8n-workflows/ de la rama actual
// (carpeta plana). Reemplaza en su sitio el archivo del mismo workflow: mismo id o, si el archivo no tiene id
// (exportaciones viejas), mismo nombre de workflow. Si no hay, crea <nombre-en-kebab>.json.
async function cmdCopy(ref, opts) {
  const { id } = await resolve(ref, { remote: false });
  const entry = loadState().workflows[id];
  const repo = gitRoot(opts.to || process.env.INIT_CWD || process.cwd());
  if (!repo) die(`${opts.to || process.env.INIT_CWD || process.cwd()} no es un repo git; usá --to <ruta del repo>.`);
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

const HELP = `Uso: pnpm n8n:dev <comando> [args]   (datos en ${ROOT})

  list [filtro]               Workflows remotos (marca el estado de los descargados)
  status [id|nombre]          Local vs. remoto (sin args: todos los descargados)
  pull <id|nombre> [--force]  Descarga la última versión (no pisa cambios locales sin --force)
  diff <id|nombre> [--remote] Mis cambios vs. lo descargado (--remote: también qué cambió en n8n)
  push <id|nombre> [--confirm]  Sube los cambios y verifica releyendo n8n. Sin --confirm solo simula
  create <archivo> [--confirm]  Crea un workflow nuevo. Sin --confirm solo simula
  copy <id|nombre> [--to <repo>]  Deja la copia de trabajo en <repo>/n8n-workflows/ (repo = el del directorio actual)
  forget <id|nombre>          Quita la copia local (si no tiene cambios)
`;

const [cmd, ...rest] = process.argv.slice(2);
const flags = {};
const args = [];
for (let i = 0; i < rest.length; i++) {
  const a = rest[i];
  if (a === '--to') flags.to = rest[++i];
  else if (a.startsWith('--')) flags[a.slice(2)] = true;
  else args.push(a);
}
const arg = args.join(' ') || undefined;

for (const d of Object.values(DIRS)) mkdirSync(d, { recursive: true });

switch (cmd) {
  case 'list': await cmdList(arg); break;
  case 'status': await cmdStatus(arg); break;
  case 'pull': await cmdPull(arg, flags); break;
  case 'diff': await cmdDiff(arg, flags); break;
  case 'push': await cmdPush(arg, flags); break;
  case 'create': await cmdCreate(arg, flags); break;
  case 'copy': await cmdCopy(arg, flags); break;
  case 'forget': await cmdForget(arg); break;
  default: console.log(HELP); if (cmd && cmd !== 'help') process.exit(1);
}
