#!/usr/bin/env node
// pnpm db:query — consultas de SOLO LECTURA a la base de DEV por SSH (sin MCP, sin exponer Postgres).
//
//   pnpm db:query "SELECT …"          SQL como argumento
//   pnpm db:query -f consulta.sql     SQL desde archivo
//   … | pnpm db:query                 SQL por stdin
//   pnpm db:query --check             A qué base llega (current_database, current_user, versión)
// Opciones: --csv · --json (una sola consulta; devuelve un arreglo JSON) · --timeout <seg> (por defecto 30, máx. 300)
//
// Ejecuta en el servidor: ssh <DB_SSH_HOST> docker exec -i <DB_CONTAINER> psql -U <DB_USER> -d <DB_NAME> -f -
// El SQL viaja por stdin (nunca dentro del comando), así no hay que escapar comillas ni hay inyección en el shell remoto.
//
// Configuración: en el .env del mismo .n8n/ que usa pnpm n8n:dev (el del worktree si tiene .env; si no, el del
// checkout principal), así la base y el n8n siempre son del mismo entorno:
//   DB_SSH_HOST=deploy@189.24.26.228   usuario@host o alias de ~/.ssh/config
//   DB_SSH_KEY=~/.ssh/id_ed25519_xxx   opcional: clave privada a usar
//   DB_SSH_PORT=22                     opcional
//   DB_CONTAINER=n8n_postgres_…        contenedor de Postgres en el servidor
//   DB_USER=… / DB_NAME=…
//   DB_SSH_HOST=local                  (pruebas) docker exec en esta máquina, sin SSH
//
// Solo lectura, en tres capas (el usuario de la base puede escribir: esto es lo único que lo impide):
//   1. Antes de enviar: solo se aceptan sentencias SELECT / WITH / EXPLAIN / SHOW / VALUES / TABLE, sin comandos de
//      psql (\…), sin control de transacciones y sin funciones con efectos (pg_terminate_backend, set_config, dblink…).
//   2. Todo corre dentro de BEGIN READ ONLY … ROLLBACK, con statement_timeout y lock_timeout.
//   3. La sesión abre con default_transaction_read_only=on (PGOPTIONS).
// No hay modo escritura: los cambios van por migraciones (database/scripts/) o con el visto bueno del usuario por otra vía.

import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const c = {
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
};
const die = (msg, code = 1) => { console.error(c.red(`✖ ${msg}`)); process.exit(code); };

// ── Dónde está la configuración (misma regla que scripts/n8n/n8n-dev.mjs) ───────────────────────────────
function git(args, cwd) {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}
function configRoot() {
  const workDir = process.env.INIT_CWD || process.cwd();
  const top = git(['rev-parse', '--show-toplevel'], workDir);
  if (top && existsSync(join(top, '.n8n', '.env'))) return { dir: join(top, '.n8n'), own: true };
  const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], dirname(fileURLToPath(import.meta.url)));
  if (!common) die('No se encontró el repo git.');
  return { dir: join(dirname(common), '.n8n'), own: false };
}

function loadConfig() {
  const root = configRoot();
  const file = join(root.dir, '.env');
  if (!existsSync(file)) die(`Falta ${file} (variables DB_*: ver «Base de datos de DEV» en AGENTS.md).`);
  const vars = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m) vars[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  const cfg = {
    file, own: root.own,
    host: vars.DB_SSH_HOST || '',
    key: (vars.DB_SSH_KEY || '').replace(/^~(?=[\\/])/, homedir()),
    port: vars.DB_SSH_PORT || '',
    container: vars.DB_CONTAINER || '',
    user: vars.DB_USER || '',
    db: vars.DB_NAME || '',
  };
  for (const [k, v] of [['DB_SSH_HOST', cfg.host], ['DB_CONTAINER', cfg.container], ['DB_USER', cfg.user], ['DB_NAME', cfg.db]]) {
    if (!v) die(`${k} vacío en ${file}.`);
  }
  // Van al comando remoto: solo caracteres que el shell no interpreta.
  const SAFE = /^[A-Za-z0-9_.@:-]+$/;
  for (const [k, v] of [['DB_SSH_HOST', cfg.host], ['DB_CONTAINER', cfg.container], ['DB_USER', cfg.user], ['DB_NAME', cfg.db]]) {
    if (!SAFE.test(v)) die(`${k} tiene caracteres no permitidos: ${v}`);
  }
  if (cfg.port && !/^\d+$/.test(cfg.port)) die(`DB_SSH_PORT no es un número: ${cfg.port}`);
  if (cfg.key && !existsSync(cfg.key)) die(`DB_SSH_KEY no existe: ${cfg.key}`);
  return cfg;
}

// ── Análisis del SQL ────────────────────────────────────────────────────────────────────────────────────
// Una pasada: parte el SQL en sentencias y, de cada una, da el texto original (lo que se envía) y una versión
// con literales, identificadores entre comillas y comentarios reemplazados por espacios (lo que se revisa).
function splitStatements(sql) {
  const out = [];
  let cur = '';
  let start = 0;
  let i = 0;
  const n = sql.length;
  const push = (end) => {
    const checked = cur.trim();
    if (checked) out.push({ checked, original: sql.slice(start, end).trim() });
    cur = '';
  };
  while (i < n) {
    const ch = sql[i];
    const next = sql[i + 1];
    if (ch === '-' && next === '-') { // comentario de línea
      while (i < n && sql[i] !== '\n') i++;
      cur += ' ';
    } else if (ch === '/' && next === '*') { // comentario de bloque (anidable)
      let depth = 1; i += 2;
      while (i < n && depth > 0) {
        if (sql[i] === '/' && sql[i + 1] === '*') { depth++; i += 2; }
        else if (sql[i] === '*' && sql[i + 1] === '/') { depth--; i += 2; }
        else i++;
      }
      if (depth > 0) die('Comentario /* sin cerrar.');
      cur += ' ';
    } else if (ch === "'") { // literal; E'…' admite \' además de ''
      const escaped = /(^|[^A-Za-z0-9_])[eE]$/.test(cur);
      i++;
      for (;;) {
        if (i >= n) die('Literal de texto sin cerrar.');
        if (escaped && sql[i] === '\\') { i += 2; continue; }
        if (sql[i] === "'") { if (sql[i + 1] === "'") { i += 2; continue; } i++; break; }
        i++;
      }
      cur += " '' ";
    } else if (ch === '"') { // identificador entre comillas
      i++;
      for (;;) {
        if (i >= n) die('Identificador entre comillas sin cerrar.');
        if (sql[i] === '"') { if (sql[i + 1] === '"') { i += 2; continue; } i++; break; }
        i++;
      }
      cur += ' "q" ';
    } else if (ch === '$' && !/[A-Za-z0-9_]$/.test(cur)) { // $tag$…$tag$ (y no $1 de un parámetro)
      const m = sql.slice(i).match(/^\$([A-Za-z_][A-Za-z0-9_]*)?\$/);
      if (m) {
        const end = sql.indexOf(m[0], i + m[0].length);
        if (end < 0) die(`Cadena ${m[0]} sin cerrar.`);
        i = end + m[0].length;
        cur += " '' ";
      } else { cur += ch; i++; }
    } else if (ch === ';') {
      push(i); i++; start = i;
    } else {
      cur += ch; i++;
    }
  }
  push(n);
  return out;
}

const ALLOWED_START = new Set(['SELECT', 'WITH', 'EXPLAIN', 'SHOW', 'VALUES', 'TABLE']);
// Funciones que hacen algo aunque la transacción sea de solo lectura, o leen fuera de la base.
const FORBIDDEN_FUNCS = [
  'pg_terminate_backend', 'pg_cancel_backend', 'pg_reload_conf', 'pg_rotate_logfile', 'pg_promote',
  'pg_switch_wal', 'pg_create_restore_point', 'pg_backup_start', 'pg_backup_stop', 'pg_log_backend_memory_contexts',
  'pg_advisory_lock', 'pg_advisory_xact_lock', 'pg_advisory_lock_shared', 'pg_advisory_xact_lock_shared',
  'pg_try_advisory_lock', 'pg_try_advisory_xact_lock', 'pg_advisory_unlock_all',
  'pg_notify', 'set_config', 'setval', 'nextval',
  'pg_read_file', 'pg_read_binary_file', 'pg_ls_dir', 'pg_stat_file',
  'pg_stat_reset', 'pg_stat_reset_shared', 'pg_stat_reset_single_table_counters', 'pg_stat_statements_reset',
  'pg_drop_replication_slot', 'pg_create_logical_replication_slot', 'pg_create_physical_replication_slot',
  'pg_replication_origin_create', 'pg_import_system_collations',
];
const FORBIDDEN_PREFIXES = ['dblink', 'lo_', 'pg_file_', 'pg_logical_emit'];

function checkReadOnly(statements) {
  if (!statements.length) die('No hay SQL para ejecutar.');
  for (const { checked: s } of statements) {
    if (s.includes('\\')) die('Los comandos de psql (\\…) no están permitidos.');
    const first = (s.match(/^[A-Za-z]+/) || [''])[0].toUpperCase();
    if (!ALLOWED_START.has(first)) {
      die(`Solo lectura: "${first || s.slice(0, 20)}" no está permitido (solo ${[...ALLOWED_START].join(', ')}).`);
    }
    if (first === 'SELECT' || first === 'WITH') {
      if (/\bINTO\b/i.test(s)) die('SELECT … INTO crea una tabla: no está permitido.');
      if (/\bFOR\s+(UPDATE|NO\s+KEY\s+UPDATE|SHARE|KEY\s+SHARE)\b/i.test(s)) die('SELECT … FOR UPDATE/SHARE bloquea filas: no está permitido.');
    }
    for (const word of s.toLowerCase().match(/[a-z_][a-z0-9_$]*/g) || []) {
      if (FORBIDDEN_FUNCS.includes(word) || FORBIDDEN_PREFIXES.some((p) => word.startsWith(p))) {
        die(`La función ${word} no está permitida en modo solo lectura.`);
      }
    }
  }
}

// ── Argumentos ──────────────────────────────────────────────────────────────────────────────────────────
function parseArgs(argv) {
  const o = { format: 'table', timeout: 30, sql: null, file: null, check: false };
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--csv') o.format = 'csv';
    else if (a === '--json') o.format = 'json';
    else if (a === '--check') o.check = true;
    else if (a === '-f' || a === '--file') o.file = argv[++i];
    else if (a === '--timeout') o.timeout = Number(argv[++i]);
    else if (a === '-h' || a === '--help') { help(); process.exit(0); }
    else if (/^--[a-z-]+$/.test(a)) die(`Opción desconocida: ${a}`); // "-- comentario" es SQL
    else rest.push(a);
  }
  if (!Number.isFinite(o.timeout) || o.timeout <= 0 || o.timeout > 300) die('--timeout va de 1 a 300 segundos.');
  if (rest.length) o.sql = rest.join(' ');
  return o;
}
function help() {
  console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n')
    .filter((l) => l.startsWith('//')).map((l) => l.slice(3)).join('\n'));
}

function readSql(o) {
  if (o.check) return "SELECT current_database() AS database, current_user AS \"user\", inet_server_addr() AS server, version()";
  if (o.file) {
    if (!existsSync(o.file)) die(`No existe ${o.file}`);
    return readFileSync(o.file, 'utf8');
  }
  if (o.sql) return o.sql;
  if (process.stdin.isTTY) { help(); process.exit(1); }
  return readFileSync(0, 'utf8');
}

// ── Ejecución ───────────────────────────────────────────────────────────────────────────────────────────
function buildScript(statements, o) {
  let body;
  if (o.format === 'json') {
    if (statements.length !== 1) die('--json admite una sola consulta.');
    if (!/^(SELECT|WITH|VALUES|TABLE)\b/i.test(statements[0].checked)) die('--json solo funciona con SELECT, WITH, VALUES o TABLE.');
    body = `SELECT coalesce(json_agg(t), '[]'::json) FROM (\n${statements[0].original}\n) t;`;
  } else {
    body = statements.map((s) => `${s.original}
;`).join('\n');
  }
  return [
    'BEGIN TRANSACTION READ ONLY;',
    `SET LOCAL statement_timeout = '${o.timeout}s';`,
    "SET LOCAL lock_timeout = '5s';",
    "SET LOCAL idle_in_transaction_session_timeout = '60s';",
    body,
    'ROLLBACK;',
    '',
  ].join('\n');
}

function run(cfg, script, o) {
  const psqlArgs = ['psql', '-X', '-q', '-v', 'ON_ERROR_STOP=1', '-P', 'pager=off', '-U', cfg.user, '-d', cfg.db];
  if (o.format === 'csv') psqlArgs.push('--csv');
  if (o.format === 'json') psqlArgs.push('-A', '-t');
  psqlArgs.push('-f', '-');
  const pgOptions = '-c default_transaction_read_only=on -c statement_timeout=' + (o.timeout * 1000);
  const dockerArgs = ['docker', 'exec', '-i', '-e', `PGOPTIONS=${pgOptions}`, cfg.container, ...psqlArgs];

  let cmd, args;
  if (cfg.host === 'local') {
    cmd = 'docker'; args = dockerArgs.slice(1);
  } else {
    // Comando remoto como una sola cadena para el shell del servidor: todo lo variable ya está validado
    // y solo PGOPTIONS (con espacios) va entre comillas simples.
    const remote = dockerArgs.map((a) => (/^[A-Za-z0-9_.@:=\/-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`)).join(' ');
    args = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=10', '-o', 'ServerAliveInterval=15', '-o', 'StrictHostKeyChecking=accept-new'];
    if (cfg.key) args.push('-i', cfg.key, '-o', 'IdentitiesOnly=yes');
    if (cfg.port) args.push('-p', cfg.port);
    args.push(cfg.host, remote);
    cmd = 'ssh';
  }

  const r = spawnSync(cmd, args, { input: script, encoding: 'utf8', timeout: (o.timeout + 30) * 1000, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) die(r.error.code === 'ETIMEDOUT' ? 'Se agotó el tiempo de espera.' : `${cmd}: ${r.error.message}`);
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  if (r.status === 255 && cmd === 'ssh') die('No se pudo conectar por SSH (revisá DB_SSH_HOST / DB_SSH_KEY y que la clave esté autorizada en el servidor).', 255);
  process.exit(r.status ?? 1);
}

const o = parseArgs(process.argv.slice(2));
const sql = readSql(o);
const statements = splitStatements(sql);
checkReadOnly(statements);
const cfg = loadConfig();
console.error(c.dim(`db: ${cfg.user}@${cfg.db} en ${cfg.container} vía ${cfg.host === 'local' ? 'docker local' : 'ssh ' + cfg.host}` +
  `  (config ${cfg.file}${cfg.own ? ', propia de este worktree' : ''}; solo lectura)`));
run(cfg, buildScript(statements, o), o);
