#!/usr/bin/env node
/**
 * Genera el cliente TypeScript del REST nuevo (/v1) a partir del OpenAPI del backend (decisión D1).
 *
 *   1. Vuelca el OpenAPI de la app FastAPI sin levantar el servidor → apps/api/openapi.json
 *      (versionado: es el contrato; el diff de cada commit muestra qué cambió).
 *   2. openapi-typescript → src/services/v1/schema.d.ts (tipos que usa src/services/v1/client.ts).
 *
 *   pnpm api:client           # regenera los dos archivos
 *   pnpm api:client --check   # falla si no están al día (suite y CI)
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import openapiTS, { astToString } from 'openapi-typescript';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const API = path.join(ROOT, 'apps/api');
const SPEC = path.join(API, 'openapi.json');
const TYPES = path.join(ROOT, 'src/services/v1/schema.d.ts');
const check = process.argv.includes('--check');

const dump = spawnSync(
  'uv',
  ['run', 'python', '-c', 'import json; from invokeia.main import create_app; print(json.dumps(create_app().openapi(), indent=2, ensure_ascii=False, sort_keys=True))'],
  // El OpenAPI no depende del entorno: valores fijos para que salga igual en cualquier máquina.
  { cwd: API, encoding: 'utf8', env: { ...process.env, N8N_BASE_URL: 'http://n8n.invalid', APP_ENV: 'local', DOCS_ENABLED: 'true', V1_DISABLED_OPERATIONS: '' } },
);
if (dump.status !== 0) {
  console.error(dump.stderr);
  process.exit(1);
}
const spec = dump.stdout.trimEnd() + '\n';

const header = [
  '/**',
  ' * Generado por `pnpm api:client` desde apps/api/openapi.json. **No editar a mano.**',
  ' * Tipos del REST nuevo (/v1); se usan con el cliente de src/services/v1/client.ts.',
  ' */',
  '',
].join('\n');
const ast = await openapiTS(JSON.parse(spec), { alphabetize: true });
const types = header + astToString(ast);

const outputs = [
  [SPEC, spec],
  [TYPES, types],
];
if (check) {
  const stale = outputs.filter(([file, content]) => !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== content);
  if (stale.length) {
    console.error(`Desactualizado: ${stale.map(([f]) => path.relative(ROOT, f)).join(', ')}. Correr pnpm api:client.`);
    process.exit(1);
  }
  console.log('Cliente /v1 al día.');
} else {
  for (const [file, content] of outputs) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
    console.log(`Escrito: ${path.relative(ROOT, file)}`);
  }
}
