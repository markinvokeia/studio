#!/usr/bin/env node
/**
 * Lee la orden de las fotos con el flujo real (Study Orders - Extract) y guarda la respuesta en
 * videos/demo-ordenes/assets/lectura.json, con una captura del formulario para revisarla. No guarda
 * ninguna orden. record.mjs reutiliza esa respuesta para que el video muestre siempre la misma lectura
 * (la lectura con IA varía de una vez a otra).
 *
 *   node scripts/videos/demo-ordenes/capture-read.mjs
 */
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const BASE = (process.env.DEMO_BASE_URL ?? 'http://localhost:3000') + '/es';
const PHOTOS = process.env.DEMO_PHOTOS ?? join(homedir(), 'Downloads', 'fotos orden de estudios');
const ASSETS = join(ROOT, 'videos', 'demo-ordenes', 'assets');

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, storageState: join(ROOT, 'e2e/.auth/user.json') });
await context.addInitScript(() => { try { localStorage.setItem('invoke-help:automation', '1'); } catch {} });
const page = await context.newPage();
let saved = false;
page.on('response', async (response) => {
  if (!response.url().includes('/study-orders/extract')) return;
  const body = await response.text().catch(() => '');
  const good = response.ok() && !/problem executing|"success"\s*:\s*false|"error"\s*:\s*true/i.test(body);
  if (good) {
    writeFileSync(join(ASSETS, 'lectura.json'), JSON.stringify({ status: response.status(), headers: response.headers(), body }, null, 1));
    saved = true;
  } else console.log('lectura fallida:', response.status(), body.slice(0, 200));
});
await page.goto(`${BASE}/study-orders`, { waitUntil: 'domcontentloaded' });
await page.locator('[data-help-id="study-orders.btn.new"]').waitFor({ timeout: 60_000 });
await page.waitForTimeout(3000);
const closeAll = page.getByRole('button', { name: 'Cerrar todas' });
if (await closeAll.isVisible().catch(() => false)) await closeAll.click();
await page.locator('[data-help-id="study-orders.btn.new"]').click();
await page.locator('[role=dialog] input[type=file]:not([capture])').nth(0).setInputFiles(join(PHOTOS, 'Emily salinas front.jpeg'));
await page.waitForTimeout(1200);
await page.locator('[role=dialog] input[type=file]:not([capture])').nth(1).setInputFiles(join(PHOTOS, 'emily salinas back.jpeg'));
await page.waitForTimeout(1200);
await page.locator('[data-help-id="study-orders.btn.continue-with-photos"]').click();
await page.getByText(/Extrayendo/).first().waitFor({ timeout: 30_000 });
await page.getByText(/Extrayendo/).first().waitFor({ state: 'hidden', timeout: 180_000 });
await page.waitForTimeout(1500);
await page.getByText('Datos de la orden').first().click();
await page.waitForTimeout(1000);
await page.screenshot({ path: join(ASSETS, 'lectura-datos.png') });
await page.getByText('Resumen').last().click();
await page.waitForTimeout(1200);
await page.screenshot({ path: join(ASSETS, 'lectura-resumen.png') });
console.log(saved ? 'lectura guardada' : 'NO se interceptó la lectura');
await browser.close();
