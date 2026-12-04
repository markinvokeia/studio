#!/usr/bin/env node
// Controles de git sobre el entorno de backend de la rama (archivo .n8n-env; ver backend-env.mjs).
//
//   node scripts/env/check-branch-env.mjs index           pre-commit y pre-merge-commit: falla si lo que se va a
//                                                         commitear deja en main/test un entorno que no es dev-core,
//                                                         o un .n8n-env con un nombre inválido.
//   node scripts/env/check-branch-env.mjs merged          post-merge: un merge fast-forward no pasa por los hooks
//                                                         anteriores; si dejó otro entorno en main/test, avisa fuerte.
//   node scripts/env/check-branch-env.mjs checkout <prev> <new> <flag>
//                                                         post-checkout: al cambiar a una rama de otro entorno, lo dice.
//
// .gitattributes con merge=ours NO sirve acá: git solo usa el driver cuando las dos ramas cambiaron el archivo,
// y en main nunca cambia (no existe). Por eso el control está en los hooks.

import { spawnSync } from 'node:child_process';

import {
  CORE_BRANCHES, CORE_ENV, DEFAULT_ENV, ENV_FILE_NAME, currentBranch, envNameProblem, parseEnvFile, postgresMcpServer,
} from './backend-env.mjs';

const git = (...args) => spawnSync('git', args, { encoding: 'utf8' });
const red = (s) => `\x1b[31m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`;

/** Entorno según el .n8n-env de un objeto de git ("" = índice, "HEAD", un sha...). */
function envAt(rev) {
  const r = git('show', `${rev}:${ENV_FILE_NAME}`);
  if (r.status !== 0 && rev && /^0+$/.test(rev)) return { env: DEFAULT_ENV, present: false }; // checkout inicial
  if (r.status !== 0) return { env: DEFAULT_ENV, present: false };
  return { env: parseEnvFile(r.stdout) ?? '', present: true };
}

function check(rev, when) {
  const branch = currentBranch('.');
  const { env, present } = envAt(rev);
  if (present) {
    const problem = env ? envNameProblem(env) : `${ENV_FILE_NAME} está vacío.`;
    if (problem) return `${ENV_FILE_NAME}: ${problem}`;
  }
  if (CORE_BRANCHES.includes(branch) && env !== CORE_ENV) {
    return `${when} deja ${ENV_FILE_NAME} = ${env} en la rama ${branch}, que es de ${CORE_ENV}.\n` +
      `  Lo de otro entorno vuelve a ${branch} por partes y sin su ${ENV_FILE_NAME}: sacalo del commit\n` +
      `  (git rm --cached ${ENV_FILE_NAME} o git checkout HEAD -- ${ENV_FILE_NAME}) y volvé a intentar.`;
  }
  return null;
}

const [mode, ...rest] = process.argv.slice(2);

if (mode === 'index') {
  const problem = check('', 'Este commit');
  if (problem) { console.error(red(`✖ ${problem}`)); process.exit(1); }
} else if (mode === 'merged') {
  const problem = check('HEAD', 'El merge');
  if (problem) {
    console.error(red(`\n✖✖ ${problem}\n  El merge ya está hecho (fue fast-forward, sin hooks): deshacelo con git reset --hard ORIG_HEAD si no lo querías.\n`));
  }
} else if (mode === 'checkout') {
  const [prev, next, isBranch] = rest;
  if (isBranch !== '1') process.exit(0);
  const before = envAt(prev).env;
  const after = envAt(next).env;
  if (before !== after) {
    console.error(yellow(`\n⚠ Esta rama trabaja contra ${after} (antes: ${before}).`));
    console.error(yellow(`  n8n: pnpm n8n:dev usa ${after}. Base de datos: el MCP de esta rama es ${postgresMcpServer(after)}.\n`));
  }
}
