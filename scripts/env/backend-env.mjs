// Entorno de backend de una rama del frontend.
//
// Cada rama trabaja contra un solo entorno de desarrollo (n8n + base de datos):
//   dev-core  el de siempre, de los clientes actuales (main, test y las ramas que salen de ellas)
//   dev-ci    el del cliente Clínica Imagen (orden-servicio y las ramas que salen de ella)
// El entorno de la rama está en el archivo versionado `.n8n-env` de la raíz del repo; sin archivo, dev-core.
// Viaja con la rama: lo que se crea desde orden-servicio lo hereda sin que nadie tenga que acordarse.
// Los hooks de git (scripts/env/check-branch-env.mjs) impiden que dev-ci llegue a main o test.
//
// Lo usan pnpm n8n:dev, pnpm db:mcp y los hooks de git. El hook global de Claude Code que protege el MCP de
// Postgres (~/.claude/hooks/backend-env-guard.mjs) tiene su propia copia de esta lectura, porque corre en
// cualquier rama, también en las que todavía no tienen este archivo.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

export const CORE_ENV = 'dev-core';
export const CI_ENV = 'dev-ci';
export const DEFAULT_ENV = CORE_ENV;
export const KNOWN_ENVS = [CORE_ENV, CI_ENV];
// Nombres que se usaron antes: se rechazan, para no confundir entornos.
export const RENAMED_ENVS = { dev: CORE_ENV, next: CI_ENV };
export const ENV_FILE_NAME = '.n8n-env';
// Ramas que siempre son de dev-core: nunca pueden tener otro entorno en .n8n-env.
export const CORE_BRANCHES = ['main', 'test'];

export const isValidEnvName = (name) => /^[a-z0-9][a-z0-9-]*$/.test(name);

/** Primera línea útil del archivo (se ignoran vacías y comentarios con #). */
export function parseEnvFile(text) {
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim().toLowerCase();
    if (line) return line;
  }
  return null;
}

/** Error legible si el nombre no sirve como entorno; null si está bien. */
export function envNameProblem(name) {
  if (!isValidEnvName(name)) return `"${name}" no es un nombre de entorno válido (solo minúsculas, números y guiones).`;
  if (RENAMED_ENVS[name]) return `el entorno "${name}" ahora se llama "${RENAMED_ENVS[name]}".`;
  return null;
}

export function gitRoot(dir) {
  const r = spawnSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

export function currentBranch(dir) {
  const r = spawnSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: dir, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}

/** Raíz del checkout principal (también desde un worktree): padre del directorio .git común. */
export function mainCheckoutRoot(dir) {
  const r = spawnSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: dir, encoding: 'utf8' });
  return r.status === 0 ? dirname(r.stdout.trim()) : null;
}

/**
 * Entorno de la rama del repo/worktree que contiene `dir`.
 * { env, root, branch, file (ruta o null si no hay archivo), problem (texto si el archivo tiene algo inválido) }
 */
export function branchEnv(dir) {
  const root = gitRoot(dir);
  if (!root) return { env: DEFAULT_ENV, root: null, branch: null, file: null, problem: null };
  const file = join(root, ENV_FILE_NAME);
  const branch = currentBranch(root);
  if (!existsSync(file)) return { env: DEFAULT_ENV, root, branch, file: null, problem: null };
  const env = parseEnvFile(readFileSync(file, 'utf8'));
  if (!env) return { env: DEFAULT_ENV, root, branch, file, problem: `${ENV_FILE_NAME} está vacío.` };
  return { env, root, branch, file, problem: envNameProblem(env) };
}

/** Carpeta de datos locales de un entorno: <checkout principal>/.n8n/<entorno>/ (fuera de git). */
export function envDataDir(env, fromDir) {
  const main = mainCheckoutRoot(fromDir);
  if (!main) throw new Error('No se encontró el repo git.');
  return join(main, '.n8n', env);
}

/** Lee un .env simple (CLAVE=valor). No toca process.env. */
export function readDotEnv(file) {
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

/** Nombre del servidor MCP de Postgres de un entorno: dev-core → postgres-core, dev-ci → postgres-ci. */
export const postgresMcpServer = (env) => `postgres-${env.replace(/^dev-/, '')}`;

/** Puerto local del MCP de Postgres de un entorno (se puede cambiar con MCP_PORT en su .env). */
export const DEFAULT_MCP_PORTS = { [CORE_ENV]: 8000, [CI_ENV]: 8001 };
