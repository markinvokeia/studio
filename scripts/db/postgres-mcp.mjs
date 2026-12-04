#!/usr/bin/env node
// pnpm db:mcp <comando> [--env <entorno>] — el MCP de Postgres de cada entorno de backend.
//
// Cada entorno (dev-core, dev-ci; ver scripts/env/backend-env.mjs) tiene su base y su propio MCP:
//   contenedor postgres-mcp-<entorno> (crystaldba/postgres-mcp, solo lectura, SSE en 127.0.0.1:<puerto>)
//   servidor MCP postgres-core / postgres-ci en .mcp.json, así el nombre de la herramienta dice a qué base va.
// La conexión está en <checkout principal>/.n8n/<entorno>/.env (fuera de git), junto a la del n8n:
//   DATABASE_URI=postgres://usuario:clave@host:puerto/base?sslmode=disable
//   MCP_PORT=8000                  (opcional; por defecto dev-core 8000, dev-ci 8001)
// Un hook global de Claude Code (~/.claude/hooks/backend-env-guard.mjs) rechaza consultar el MCP de un entorno
// que no es el de la rama, salvo que el último mensaje del usuario lo nombre.
//
//   up [--env X]       Levanta (o recrea) el contenedor del entorno. Sin --env: el de la rama actual
//   down [--env X]     Lo detiene y lo borra
//   status             Estado de los contenedores de todos los entornos y qué MCP usa esta rama
//   config             Escribe en .mcp.json de este checkout/worktree un servidor por entorno configurado
//                      (y los habilita en .claude/settings.local.json). Hay que reiniciar Claude Code después.

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';

import {
  DEFAULT_MCP_PORTS, KNOWN_ENVS, branchEnv, envDataDir, envNameProblem, postgresMcpServer, readDotEnv,
} from '../env/backend-env.mjs';

const IMAGE = 'crystaldba/postgres-mcp';
const LEGACY_SERVER = 'postgres';

const c = {
  red: (s) => `\x1b[31m${s}\x1b[0m`, green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`, dim: (s) => `\x1b[2m${s}\x1b[0m`, bold: (s) => `\x1b[1m${s}\x1b[0m`,
};
const die = (m) => { console.error(c.red(`✖ ${m}`)); process.exit(1); };

const [cmd, ...rest] = process.argv.slice(2);
let envFlag;
for (let i = 0; i < rest.length; i++) {
  const m = rest[i].match(/^--env(?:=(.*))?$/);
  if (m) envFlag = m[1] ?? rest[++i];
}

const WORK_DIR = process.env.INIT_CWD || process.cwd();
const BRANCH = branchEnv(WORK_DIR);
if (BRANCH.problem) die(`${BRANCH.file}: ${BRANCH.problem}`);

function envConfig(env) {
  const problem = envNameProblem(env);
  if (problem) die(problem);
  const file = join(envDataDir(env, WORK_DIR), '.env');
  const vars = readDotEnv(file);
  const port = Number(vars.MCP_PORT || DEFAULT_MCP_PORTS[env] || 0);
  return { env, file, uri: vars.DATABASE_URI || '', port, container: `postgres-mcp-${env}`, server: postgresMcpServer(env) };
}

/** Configuración de los entornos conocidos (dev-core, dev-ci), tengan o no DATABASE_URI. */
function configuredEnvs() {
  return KNOWN_ENVS.map(envConfig);
}

const docker = (args, opts = {}) => spawnSync('docker', args, { encoding: 'utf8', ...opts });

function containerState(name) {
  const r = docker(['inspect', name, '--format', '{{.State.Status}} {{range $p, $b := .HostConfig.PortBindings}}{{(index $b 0).HostIp}}:{{(index $b 0).HostPort}}{{end}}']);
  if (r.status !== 0) return null;
  const [status, binding] = r.stdout.trim().split(' ');
  return { status, binding };
}

function hostOf(uri) {
  try { const u = new URL(uri); return `${u.hostname}:${u.port || 5432}${u.pathname}`; } catch { return '?'; }
}

function cmdUp(env) {
  const cfg = envConfig(env);
  if (!cfg.uri) die(`Falta DATABASE_URI en ${cfg.file} (la conexión a la base de ${env}).`);
  if (!cfg.port) die(`Falta MCP_PORT en ${cfg.file}.`);
  const clash = configuredEnvs().find((o) => o.env !== env && o.port === cfg.port);
  if (clash) die(`El puerto ${cfg.port} es también el de ${clash.env}: cambiá MCP_PORT en ${cfg.file}.`);
  if (containerState(cfg.container)) docker(['rm', '-f', cfg.container]);
  // La URI va por variable de entorno al proceso de docker, no en los argumentos (no queda en el historial).
  const r = docker([
    'run', '-d', '--name', cfg.container, '--restart', 'unless-stopped',
    '-p', `127.0.0.1:${cfg.port}:8000`, '-e', 'DATABASE_URI',
    '--label', `invokeia.backend-env=${env}`,
    IMAGE, '--access-mode=restricted', '--transport=sse',
  ], { env: { ...process.env, DATABASE_URI: cfg.uri } });
  if (r.status !== 0) die(`docker run falló: ${r.stderr.trim()}`);
  console.log(c.green(`✔ ${cfg.container} → http://localhost:${cfg.port}/sse`) + c.dim(`  (base ${hostOf(cfg.uri)}, solo lectura)`));
  console.log(c.dim(`  Servidor MCP: ${cfg.server}. Si no está en .mcp.json: pnpm db:mcp config, y reiniciá Claude Code.`));
}

function cmdDown(env) {
  const cfg = envConfig(env);
  if (!containerState(cfg.container)) { console.log(c.dim(`${cfg.container} no existe.`)); return; }
  docker(['rm', '-f', cfg.container]);
  console.log(`Detenido y borrado ${cfg.container}.`);
}

function cmdStatus() {
  for (const cfg of configuredEnvs()) {
    const st = containerState(cfg.container);
    const state = st ? (st.status === 'running' ? c.green(`corriendo en ${st.binding}`) : c.yellow(st.status)) : c.dim('sin contenedor');
    const base = cfg.uri ? hostOf(cfg.uri) : c.red('sin DATABASE_URI');
    const mark = cfg.env === BRANCH.env ? c.green('●') : ' ';
    console.log(`${mark} ${c.bold(cfg.env.padEnd(9))} ${cfg.server.padEnd(14)} :${String(cfg.port).padEnd(5)} ${state.padEnd(34)} ${c.dim(base)}`);
  }
  console.log(c.dim(`\nEsta rama (${BRANCH.branch ?? '?'}) es de ${BRANCH.env}: su MCP es ${postgresMcpServer(BRANCH.env)}.`));
  const mcp = readMcpJson(BRANCH.root || WORK_DIR);
  if (mcp.mcpServers?.[LEGACY_SERVER]) console.log(c.yellow(`⚠ .mcp.json todavía tiene el servidor "${LEGACY_SERVER}" (sin entorno): pnpm db:mcp config.`));
}

function readMcpJson(root) {
  const f = join(root, '.mcp.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { mcpServers: {} };
}

function cmdConfig() {
  const root = BRANCH.root;
  if (!root) die('No es un repo git.');
  const file = join(root, '.mcp.json');
  const mcp = readMcpJson(root);
  mcp.mcpServers ??= {};
  const removed = mcp.mcpServers[LEGACY_SERVER] ? [LEGACY_SERVER] : [];
  delete mcp.mcpServers[LEGACY_SERVER];
  const added = [];
  for (const cfg of configuredEnvs()) {
    if (!cfg.uri) { delete mcp.mcpServers[cfg.server]; continue; } // sin base configurada: no se registra
    mcp.mcpServers[cfg.server] = { type: 'sse', url: `http://localhost:${cfg.port}/sse` };
    added.push(cfg.server);
  }
  writeFileSync(file, JSON.stringify(mcp, null, 2) + '\n');

  // Habilitarlos sin que Claude Code pregunte (settings.local.json, también fuera de git).
  const settingsFile = join(root, '.claude', 'settings.local.json');
  const settings = existsSync(settingsFile) ? JSON.parse(readFileSync(settingsFile, 'utf8')) : {};
  const enabled = new Set((settings.enabledMcpjsonServers || []).filter((s) => s !== LEGACY_SERVER && !/^postgres-/.test(s)));
  for (const s of added) enabled.add(s);
  settings.enabledMcpjsonServers = [...enabled];
  mkdirSync(dirname(settingsFile), { recursive: true });
  writeFileSync(settingsFile, JSON.stringify(settings, null, 2) + '\n');

  console.log(c.green(`✔ ${file}: ${added.join(', ') || 'ningún servidor de Postgres (falta DATABASE_URI)'}`) +
    (removed.length ? c.dim(`  (quitado "${LEGACY_SERVER}")`) : ''));
  console.log(c.dim('  Reiniciá Claude Code para que cargue los servidores.'));
}

const target = envFlag ? String(envFlag).toLowerCase() : BRANCH.env;
switch (cmd) {
  case 'up': cmdUp(target); break;
  case 'down': cmdDown(target); break;
  case 'status': cmdStatus(); break;
  case 'config': cmdConfig(); break;
  default:
    console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
    if (cmd && cmd !== 'help') process.exit(1);
}
