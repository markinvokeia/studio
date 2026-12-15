#!/usr/bin/env node
/**
 * Suite de pruebas de la migración n8n → backend Python. Corre todo, en orden, y deja un reporte por etapa:
 *
 *   0. Mismos datos             recrea dev-migration desde DEV + revisiones (pnpm api:db:clone --confirm)
 *   1. Calidad del backend      ruff + mypy                              (pnpm api:check)
 *      catálogo de permisos     al día con el front y el enum            (pnpm api:perms --check)
 *   2. Unitarias del backend    pytest, sin red                          (pnpm api:test)
 *      y del front              vitest: adaptadores, cliente /v1, errores (pnpm test:unit)
 *      cliente /v1 al día       OpenAPI y tipos generados                (pnpm api:client --check)
 *   3. Paridad n8n ↔ local      mismo pedido a los dos, misma respuesta  (pnpm api:parity)
 *   4. E2E en modo local        specs de e2e/migration-suite.json        (playwright, front → backend local)
 *
 * Requisitos: backend local arriba (`pnpm api:dev`) para 3 y 4, y front local (`pnpm dev:local`) para 4.
 *
 * El paso 0 hace que n8n (sobre DEV) y el backend nuevo (sobre dev-migration) partan del mismo juego de
 * datos: la estructura de dev-migration avanza con las revisiones, pero la lógica tiene que responder igual.
 *
 *   pnpm test:migration                       # todo, etiqueta 'latest'
 *   pnpm test:migration -- --label 03-docs-e2e
 *   pnpm test:migration -- --skip e2e         # saltear pasos: sync, check, unit, front-unit, client, parity, e2e (separados por coma)
 *
 * Salida: apps/api/parity-reports/<etiqueta>-suite.{md,json} (+ <etiqueta>.{md,json} de la paridad y
 * <etiqueta>.playwright.json de Playwright). Esos JSON son los que se cargan en la planilla de seguimiento.
 * Termina con código 1 si falla algo que no esté en la lista de fallas conocidas.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const API = path.join(ROOT, 'apps/api');
const REPORTS = path.join(API, 'parity-reports');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const label = opt('label', 'latest');
const skip = new Set((opt('skip', '') || '').split(',').filter(Boolean));
const suite = JSON.parse(fs.readFileSync(path.join(ROOT, 'e2e/migration-suite.json'), 'utf8'));
const LOCAL_API = 'http://localhost:8000';

fs.mkdirSync(REPORTS, { recursive: true });
const steps = [];

function run(name, cmd, argv, { cwd = ROOT, env = {} } = {}) {
  if (skip.has(name)) { if (name !== 'e2e') steps.push({ name, status: 'salteado' }); return null; }
  console.log(`\n━━ ${name}: ${cmd} ${argv.join(' ')}`);
  const t0 = Date.now();
  const r = spawnSync(cmd, argv, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`;
  process.stdout.write(out.split('\n').slice(-25).join('\n') + '\n');
  const step = { name, status: r.status === 0 ? 'ok' : 'falla', seconds: Math.round((Date.now() - t0) / 1000), tail: out.split('\n').filter(Boolean).slice(-6) };
  steps.push(step);
  return step;
}

async function up(url) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(5000) }); return r.ok; } catch { return false; }
}

// 0: mismos datos en las dos bases
run('sync', 'uv', ['run', 'python', '../../scripts/db/clone-dev-migration.py', '--confirm'], { cwd: API });

// 1 y 2
run('check', 'uv', ['run', 'ruff', 'check', '.'], { cwd: API });
run('check-mypy', 'uv', ['run', 'mypy', 'src'], { cwd: API });
run('check-perms', 'uv', ['run', 'python', '../../scripts/migration/gen-permissions-catalog.py', '--check'], { cwd: API });
const unitXml = path.join(REPORTS, `${label}.junit.xml`);
run('unit', 'uv', ['run', 'pytest', '-q', '-p', 'no:cacheprovider', `--junitxml=${unitXml}`], { cwd: API });
run('front-unit', 'pnpm', ['-s', 'test:unit']);
run('client', 'node', ['scripts/migration/gen-v1-client.mjs', '--check']);

// 3
if (!skip.has('parity') && !(await up(`${LOCAL_API}/_health`))) {
  steps.push({ name: 'parity', status: 'falla', tail: [`El backend local no responde en ${LOCAL_API} (pnpm api:dev)`] });
} else {
  run('parity', 'uv', ['run', 'pytest', '-m', 'parity', 'tests/parity', '-q', '-p', 'no:cacheprovider'], { cwd: API, env: { PARITY_LABEL: label } });
}

// 4
let e2e = null;
const e2eJson = path.join(REPORTS, `${label}.playwright.json`);
if (skip.has('e2e') && fs.existsSync(e2eJson)) {
  // Se reutiliza el resultado E2E ya guardado de esta etapa (p. ej. al repetir solo unitarios y paridad).
  e2e = summarizeE2e(JSON.parse(fs.readFileSync(e2eJson, 'utf8')));
  steps.push({ name: 'e2e', status: 'reutilizado', tail: [path.relative(ROOT, e2eJson)] });
} else if (!skip.has('e2e')) {
  if (!(await up('http://localhost:3000/es/login'))) {
    steps.push({ name: 'e2e', status: 'falla', tail: ['El front local no responde en :3000 (pnpm dev:local)'] });
  } else {
    const jsonOut = e2eJson;
    run('e2e', 'npx', ['playwright', 'test', ...suite.specs.map((s) => s.path), '--project=setup', '--project=chromium',
      '--retries=0', '--reporter=list,json'], { env: { NEXT_PUBLIC_API_URL: LOCAL_API, PLAYWRIGHT_JSON_OUTPUT_NAME: jsonOut } });
    if (fs.existsSync(jsonOut)) {
      e2e = summarizeE2e(JSON.parse(fs.readFileSync(jsonOut, 'utf8')));
      // Playwright sale con error si falla cualquier test; si todas son fallas conocidas, el paso está bien.
      const step = steps.find((x) => x.name === 'e2e');
      if (step && !e2e.some((r) => r.status === 'FALLA' && !r.conocida)) step.status = 'ok (solo fallas conocidas)';
    }
  }
}

function summarizeE2e(report) {
  const rows = [];
  const walk = (suiteNode, titles) => {
    for (const s of suiteNode.suites ?? []) walk(s, [...titles, s.title]);
    for (const spec of suiteNode.specs ?? []) {
      for (const t of spec.tests ?? []) {
        if (t.projectName !== 'chromium') continue;
        const last = t.results?.[t.results.length - 1];
        const status = t.status === 'skipped' ? 'OMITIDO' : last?.status === 'passed' ? 'OK' : 'FALLA';
        const file = `e2e/${spec.file}`;
        const known = suite.conocidas.find((k) => k.test === `${file}:${spec.line}` || k.test === file);
        rows.push({ spec: spec.file, line: spec.line, test: [...titles.slice(1), spec.title].filter(Boolean).join(' › '), status,
          conocida: status === 'FALLA' && known ? known.causa : '', error: status === 'FALLA' ? (last?.error?.message ?? '').split('\n')[0].replace(/\u001b\[[0-9;]*m/g, '').slice(0, 200) : '' });
      }
    }
  };
  walk(report, []);
  return rows;
}

// Reporte consolidado
const parityPath = path.join(REPORTS, `${label}.json`);
const parity = fs.existsSync(parityPath) ? JSON.parse(fs.readFileSync(parityPath, 'utf8')) : [];
const count = (arr, fn) => arr.filter(fn).length;
const e2eNew = e2e ? e2e.filter((r) => r.status === 'FALLA' && !r.conocida) : [];
const summary = {
  etapa: label,
  fecha: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
  commit: spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim(),
  pasos: steps,
  paridad: { total: parity.length, iguales: count(parity, (r) => r.resultado !== 'DISTINTO') },
  e2e: e2e && { total: e2e.length, ok: count(e2e, (r) => r.status === 'OK'), falla: count(e2e, (r) => r.status === 'FALLA'),
    omitido: count(e2e, (r) => r.status === 'OMITIDO'), fallas_conocidas: count(e2e, (r) => r.conocida), fallas_nuevas: e2eNew.length, tests: e2e },
};
fs.writeFileSync(path.join(REPORTS, `${label}-suite.json`), JSON.stringify(summary, null, 1) + '\n');

const md = [`# Suite de la migración · ${label}`, '', `- ${summary.fecha} · commit \`${summary.commit}\``, '',
  '| Paso | Resultado | Segundos |', '|---|---|---|',
  ...steps.map((s) => `| ${s.name} | ${s.status} | ${s.seconds ?? '-'} |`), '',
  `**Paridad n8n ↔ local:** ${summary.paridad.iguales}/${summary.paridad.total} iguales ([detalle](${label}.md))`, ''];
if (summary.e2e) {
  md.push(`**E2E modo local:** ${summary.e2e.ok} OK · ${summary.e2e.falla} fallas (${summary.e2e.fallas_conocidas} conocidas, ${summary.e2e.fallas_nuevas} nuevas) · ${summary.e2e.omitido} omitidos`, '');
  if (e2eNew.length) md.push('## Fallas nuevas', '', ...e2eNew.map((r) => `- \`${r.spec}:${r.line}\` ${r.test} — ${r.error}`), '');
  const knownFails = e2e.filter((r) => r.conocida);
  if (knownFails.length) md.push('## Fallas conocidas (preexistentes)', '', ...knownFails.map((r) => `- \`${r.spec}:${r.line}\` ${r.test} — ${r.conocida}`), '');
}
fs.writeFileSync(path.join(REPORTS, `${label}-suite.md`), md.join('\n') + '\n');
console.log(`\nReporte: ${path.relative(ROOT, path.join(REPORTS, `${label}-suite.md`))}`);

const failed = steps.some((s) => s.status === 'falla' && s.name !== 'e2e') || e2eNew.length > 0 || (steps.find((s) => s.name === 'e2e')?.status === 'falla' && !e2e);
process.exit(failed ? 1 : 0);
