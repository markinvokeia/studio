#!/usr/bin/env node
/**
 * Verifica que cada `error_code` que devuelven los flujos de n8n tenga su texto en
 * `ApiErrors.<CODE>` de todos los src/messages/*.json (ver src/lib/api-error-translation.ts).
 *
 *   node scripts/i18n/check-api-error-codes.mjs
 *
 * Busca los códigos en n8n-workflows/*.json y en los generadores de scripts/n8n/:
 *   __error_code: 'CODIGO'   (nodos Code)
 *   errorCode: 'CODIGO'      (parámetro de plantilla de un generador)
 *
 * Un código sin texto no rompe la pantalla (se muestra el mensaje en español del servidor),
 * pero en inglés se vería en español: por eso bloquea el commit.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const CODE_RX = /(?:__error_code|errorCode):\s*'([A-Z][A-Z0-9_]*)'/g;

function walk(dir, filter, out = []) {
    const abs = path.join(ROOT, dir);
    if (!fs.existsSync(abs)) return out;
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
        const rel = path.join(dir, e.name);
        if (e.isDirectory()) walk(rel, filter, out);
        else if (filter(e.name)) out.push(rel);
    }
    return out;
}

const sources = [
    ...walk('n8n-workflows', (n) => n.endsWith('.json')),
    ...walk('scripts/n8n', (n) => n.endsWith('.mjs')),
];

/** código -> archivos donde aparece */
const used = new Map();
for (const rel of sources) {
    const text = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    for (const m of text.matchAll(CODE_RX)) {
        if (!used.has(m[1])) used.set(m[1], new Set());
        used.get(m[1]).add(rel.split(path.sep).join('/'));
    }
}

const messagesDir = path.join(ROOT, 'src/messages');
const locales = fs.readdirSync(messagesDir).filter((f) => f.endsWith('.json')).sort();
const errors = [];
for (const file of locales) {
    const json = JSON.parse(fs.readFileSync(path.join(messagesDir, file), 'utf8').replace(/^﻿/, ''));
    const known = json.ApiErrors ?? {};
    const missing = [...used.keys()].filter((c) => typeof known[c] !== 'string').sort();
    if (missing.length) {
        errors.push(`src/messages/${file}: faltan ${missing.length} texto(s) en ApiErrors:\n${missing
            .map((c) => `      ${c}  (${[...used.get(c)].slice(0, 2).join(', ')}${used.get(c).size > 2 ? ', …' : ''})`)
            .join('\n')}`);
    }
}

if (errors.length) {
    console.error('\n✖ Códigos de error de n8n sin traducción:');
    for (const e of errors) console.error(`  • ${e}`);
    console.error('\nAgregá ApiErrors.<CODE> en todos los src/messages/*.json (mismos placeholders que los params del flujo).');
    process.exit(1);
}

console.log(`✔ Códigos de error de n8n OK — ${used.size} código(s) con texto en ${locales.length} locales.`);
