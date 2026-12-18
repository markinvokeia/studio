#!/usr/bin/env node
/**
 * Graba la demo en el DEV de Clínica Imagen, en capítulos (storyboard.mjs): bandeja, orden desde las
 * fotos, revisión contra el papel, carga manual, dictado, confirmación con derivación al laboratorio,
 * agenda y estados hasta la entrega (por voz), y la solicitud de laboratorio hasta la orden de trabajo.
 *
 * ESCRIBE DATOS REALES en el backend al que apunta la app (orden entregada, cita, solicitud validada y
 * orden de trabajo, que no se puede cancelar) y ANULA la orden DEMO_CANCEL. Cada corrida crea registros nuevos.
 *
 *   node scripts/videos/demo-ordenes/record.mjs
 *
 * Variables:
 *   DEMO_BASE_URL   app (por defecto http://localhost:3000)
 *   DEMO_PHOTOS     carpeta con las fotos de la orden (por defecto ~/Downloads/fotos orden de estudios)
 *   DEMO_DATE       día de la cita, aaaa-mm-dd (por defecto hoy: así los cambios de estado no piden confirmar el día)
 *   DEMO_TIME       hora de la cita (por defecto 18:30; la cita dura 80 min y tiene que entrar en el horario de Carrasco)
 *   DEMO_CANCEL     orden de prueba que se anula en el capítulo 7 (por defecto OE-2026-000020; none = no anula)
 *   DEMO_HEADED=1   ver el navegador mientras graba
 *
 * La lectura de la foto (IA) cambia de una vez a otra. Si existe videos/demo-ordenes/assets/lectura.json
 * (lo guarda capture-read.mjs con una lectura real del flujo), se responde con esa lectura para que el
 * video muestre siempre el mismo resultado; sin el archivo, se lee en vivo.
 *
 * Requiere una sesión en e2e/.auth/user.json. Captura cuadro a cuadro (CDP screencast) a 1920×1080.
 * Salida: videos/demo-ordenes/clips/recorrido.mp4 + recorrido.json (inicio de cada escena y
 * tramos de espera que el montaje corta).
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { speechShim } from './speech-shim.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const OUT = join(ROOT, 'videos', 'demo-ordenes', 'clips');
const BASE = (process.env.DEMO_BASE_URL ?? 'http://localhost:3000') + '/es';
const PHOTOS = process.env.DEMO_PHOTOS ?? join(homedir(), 'Downloads', 'fotos orden de estudios');
const FRONT = join(PHOTOS, 'Emily salinas front.jpeg');
const BACK = join(PHOTOS, 'emily salinas back.jpeg');
const STL = join(ROOT, 'videos', 'demo-ordenes', 'assets', 'escaneo-intraoral-emily-salinas.stl');
const today = new Date();
const DATE = process.env.DEMO_DATE ?? `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
const TIME = process.env.DEMO_TIME ?? '18:30';
const CANCEL_ORDER = process.env.DEMO_CANCEL ?? 'OE-2026-000020';
const PATIENT_DOC = '61390739';
/** Ids en DEV (los selectores de cmdk llevan `nombre id` en data-value: hay dos "Emily Salinas"). */
const PATIENT_ID = '89d0af47-294e-40ab-a375-66ad71cec22a';
const DOCTOR_ID = '7378d647-10f1-4a0d-ba44-11c37866e342';
const DOCTOR = 'Reyane';
const RESPONSIBLE = 'Betiana Moron';
const VIEWPORT = { width: 1600, height: 900 };
const SCALE = 1.2;
const SIZE = { width: 1920, height: 1080 };
const FPS = 30;

mkdirSync(OUT, { recursive: true });

/** Cursor visible y ocultar la franja de "ambiente de pruebas" (no es parte de lo que se muestra). */
function decorate() {
  try { localStorage.setItem('invoke-help:automation', '1'); } catch {}
  const install = () => {
    if (document.getElementById('__demo-cursor')) return;
    const style = document.createElement('style');
    style.textContent = `
      div[role=status].bg-yellow-400 { display: none !important; }
      #__demo-cursor { position: fixed; left: 0; top: 0; width: 22px; height: 22px; z-index: 2147483647; pointer-events: none;
        transform: translate(-3px, -2px); transition: transform 0.04s linear; filter: drop-shadow(0 1px 2px rgba(0,0,0,.35)); }
      #__demo-click { position: fixed; width: 34px; height: 34px; margin: -17px 0 0 -17px; border-radius: 50%; z-index: 2147483646;
        pointer-events: none; border: 3px solid rgba(124, 58, 237, .85); opacity: 0; }
      #__demo-click.on { animation: __demo-pulse .45s ease-out; }
      @keyframes __demo-pulse { from { opacity: 1; transform: scale(.4); } to { opacity: 0; transform: scale(1.4); } }`;
    document.head.appendChild(style);
    const cursor = document.createElement('div');
    cursor.id = '__demo-cursor';
    cursor.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2 L4 20 L9 15.5 L12.5 22.5 L15.5 21 L12 14 L19 14 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const ring = document.createElement('div');
    ring.id = '__demo-click';
    document.body.append(cursor, ring);
    const pos = (window.__demoPos ??= { x: 800, y: 450 });
    cursor.style.left = pos.x + 'px';
    cursor.style.top = pos.y + 'px';
    addEventListener('mousemove', (e) => { pos.x = e.clientX; pos.y = e.clientY; cursor.style.left = e.clientX + 'px'; cursor.style.top = e.clientY + 'px'; }, true);
    addEventListener('mousedown', (e) => {
      ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
      ring.classList.remove('on'); void ring.offsetWidth; ring.classList.add('on');
    }, true);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', install); else install();
}

const browser = await chromium.launch({ headless: process.env.DEMO_HEADED !== '1' });
const context = await browser.newContext({
  viewport: VIEWPORT, deviceScaleFactor: SCALE, locale: 'es-UY',
  storageState: join(ROOT, 'e2e/.auth/user.json'),
});
await context.addInitScript(decorate);
await context.addInitScript(speechShim);
const page = await context.newPage();
page.on('dialog', (d) => d.accept().catch(() => {}));
const READ = join(ROOT, 'videos', 'demo-ordenes', 'assets', 'lectura.json');
if (existsSync(READ)) {
  const saved = JSON.parse(readFileSync(READ, 'utf8'));
  console.log('[demo] lectura: la guardada en assets/lectura.json');
  await page.route('**/study-orders/extract**', async (route) => {
    await new Promise((r) => setTimeout(r, 6000));
    await route.fulfill({ status: saved.status, headers: saved.headers, body: saved.body });
  });
}

// ---------- captura ----------
const frameDir = join(OUT, '_frames');
rmSync(frameDir, { recursive: true, force: true });
mkdirSync(frameDir, { recursive: true });
const frames = [];
let capturing = false;
let t0 = 0;
const cdp = await context.newCDPSession(page);
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  if (capturing) {
    const file = join(frameDir, `${String(frames.length).padStart(6, '0')}.jpg`);
    writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, ts: metadata.timestamp });
  }
  void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const now = () => Math.round((Date.now() / 1000 - t0) * 1000);
const marks = {};
let spliceAt = null;
const cuts = [];
let holdFrom = null;
const scene = (id) => { marks[id] = now(); console.log(`[demo] ${id} @${marks[id]}ms`); };
/** Lo que pasa entre hold() y release() es espera (lecturas, guardados): el montaje lo corta. */
const hold = () => { holdFrom ??= now(); };
const release = () => { if (holdFrom != null) { cuts.push([holdFrom, now()]); holdFrom = null; } };

// ---------- acciones con el cursor ----------
const wait = (ms) => page.waitForTimeout(ms);
let cursor = { x: 800, y: 450 };
async function moveTo(x, y, ms = 550) {
  const steps = Math.max(8, Math.round(ms / 16));
  const from = { ...cursor };
  for (let i = 1; i <= steps; i++) {
    const p = i / steps;
    const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
    await page.mouse.move(from.x + (x - from.x) * e, from.y + (y - from.y) * e);
  }
  cursor = { x, y };
}
async function point(locator, { ms = 550, dx = 0.5, dy = 0.5 } = {}) {
  // Sin esto, señalar algo opcional que no está espera 60 s.
  await locator.waitFor({ state: 'visible', timeout: 5000 });
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  // El formulario se desplaza con animación: se mide cuando ya está quieto.
  let b = await locator.boundingBox();
  for (let i = 0; i < 25; i++) {
    await wait(80);
    const next = await locator.boundingBox();
    const still = b && next && Math.abs(next.y - b.y) < 1 && Math.abs(next.x - b.x) < 1;
    b = next;
    if (still) break;
  }
  if (!b) throw new Error('sin caja para el elemento');
  await moveTo(b.x + b.width * dx, b.y + b.height * dy, ms);
  return b;
}
async function click(locator, opts = {}) {
  await locator.waitFor({ state: 'visible', timeout: opts.timeout ?? 30_000 });
  await point(locator, opts);
  await wait(opts.before ?? 120);
  await locator.click({ timeout: 10_000 });
  await wait(opts.after ?? 350);
}
async function type(text, delay = 55) { await page.keyboard.type(text, { delay }); }
/** Espera (cortada en el montaje) a que la búsqueda traiga la opción y la elige. */
async function pick(option, fallback) {
  hold();
  const found = await option.first().waitFor({ state: 'visible', timeout: fallback ? 8000 : 20_000 }).then(() => true, () => false);
  if (!found) {
    if (!fallback) throw new Error('la búsqueda no trajo la opción');
    await wait(2500);
    option = fallback;
    await option.first().waitFor({ state: 'visible', timeout: 15_000 });
  }
  await wait(300);
  release();
  await wait(400);
  await click(option.first());
  await wait(700);
}
// ---------- voz: narración y frases dictadas con tiempo real ----------
const AUDIO = join(ROOT, 'videos', 'demo-ordenes', 'audio');
const voices = [];
const audioLength = (id) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(AUDIO, `${id}.mp3`)]).toString().trim());
/** Marca dónde empieza un audio de narración y resuelve cuando termina (se hacen cosas mientras habla). */
function narrate(id) {
  const length = audioLength(id);
  voices.push({ t: now(), id });
  return wait(length * 1000 + 250);
}
/** "Dice" una frase al dictado: su audio va en ese momento y el reconocimiento simulado la escribe. */
async function say(id, text) {
  const length = audioLength(id);
  voices.push({ t: now(), id });
  await page.evaluate(([phrase, ms]) => window.__say(phrase, ms), [text, Math.round(length * 900)]);
  await wait(Math.max(0, length * 1000 - length * 900) + 200);
}
const help = (id) => page.locator(`[data-help-id="${id}"]:visible`).first();
const visible = (loc) => loc.first().isVisible().catch(() => false);
/** Pestaña por nombre: role=tab si lo tiene, si no el botón o el texto. */
async function tabLoc(name) {
  for (const loc of [page.getByRole('tab', { name }), page.getByRole('button', { name }), page.getByText(name)]) {
    if (await visible(loc)) return loc.first();
  }
  return page.getByText(name).first();
}
async function closeReminders() {
  for (let i = 0; i < 3; i++) {
    const b = page.getByRole('button', { name: 'Cerrar todas' });
    if (await visible(b)) { await b.first().click().catch(() => {}); await wait(400); } else break;
  }
}

/** Clic con el mouse en el centro del elemento (para los que Playwright no da por "accionables"). */
async function clickAt(locator, opts = {}) {
  await locator.waitFor({ state: 'visible', timeout: opts.timeout ?? 30_000 });
  const b = await point(locator, opts);
  await wait(opts.before ?? 120);
  await page.mouse.click(b.x + b.width * (opts.dx ?? 0.5), b.y + b.height * (opts.dy ?? 0.5));
  await wait(opts.after ?? 350);
}
const viewerButton = (name) => page.locator(`button[aria-label="${name}"], button[title="${name}"]`).locator('visible=true').first();
const nextPoint = () => page.locator('button[aria-label="Punto siguiente"]').locator('visible=true').first();
/** Va al punto n de la revisión (con sus flechas). Al resolver un punto el visor salta solo al siguiente pendiente. */
async function goToPoint(n) {
  for (let i = 0; i < 40; i++) {
    const at = await page.locator('button[aria-label="Punto siguiente"]').locator('visible=true').first()
      .evaluate((b) => Number((b.parentElement.textContent.match(/(\d+)\/\d+/) ?? [])[1]), undefined, { timeout: 5000 });
    if (at === n) {
      await wait(500); // que no esté a mitad de un salto
      const still = await page.locator('button[aria-label="Punto siguiente"]').locator('visible=true').first()
        .evaluate((b) => Number((b.parentElement.textContent.match(/(\d+)\/\d+/) ?? [])[1]));
      if (still === n) return;
      continue;
    }
    await page.locator(`button[aria-label="Punto ${at < n ? 'siguiente' : 'anterior'}"]`).locator('visible=true').first().click({ timeout: 2000 }).catch(() => {});
    await wait(400);
  }
  throw new Error(`no se llegó al punto ${n}`);
}
/** El globo de revisión es modal: se cierra con su X (arriba a la derecha) antes de usar el resto. */
async function closePopover() {
  const box = await nextPoint().evaluate((b) => {
    let c = b;
    for (let i = 0; i < 8 && c; i++) {
      c = c.parentElement;
      const r = c?.getBoundingClientRect();
      if (r && r.width > 200 && r.height > 120) return { x: r.right, y: r.top };
    }
    return null;
  }).catch(() => null);
  if (box) { await moveTo(box.x - 18, box.y + 18, 400); await page.mouse.click(box.x - 18, box.y + 18); await wait(400); }
  if (await visible(nextPoint())) { await page.keyboard.press('Escape'); await wait(300); }
}
/** Tarjeta de comandos de voz (abajo). */
const voiceCard = page.locator('[data-voice-card]');
/**
 * Después de un comando de voz que cambia el estado: si abrió un diálogo (cita de otro día, asignar…)
 * lo confirma con `confirm`; si la tarjeta pide confirmar de palabra, toca su botón.
 */
async function settleVoice(confirmName = /Cambiar estado|Confirmar|Validar/) {
  await wait(2200);
  const dialogButton = page.locator('[role=alertdialog], [role=dialog]').getByRole('button', { name: confirmName }).locator('visible=true').last();
  if (await visible(dialogButton)) { await click(dialogButton); return; }
  const yes = voiceCard.getByRole('button', { name: /^Sí/ });
  if (await visible(yes)) await click(yes.first());
}
/** Ensayo de los capítulos 7 y 8 sobre una orden ya confirmada: no anula ni crea la orden de trabajo. */
// DEMO_REHEARSE=OE-…,NP-…  y DEMO_SCHEDULED=1 si ya tiene cita, DEMO_COMPLETED=1 si el estudio ya está completado.
const REHEARSAL = process.env.DEMO_REHEARSE ?? '';
let [ORDER, REQUEST] = REHEARSAL ? REHEARSAL.split(',') : ['', ''];

async function run() {
  // Antes de grabar: bandeja cargada y sin recordatorios.
  await page.goto(`${BASE}/study-orders`, { waitUntil: 'domcontentloaded' });
  await help('study-orders.btn.new').waitFor({ timeout: 60_000 });
  await wait(4000);
  await closeReminders();
  await wait(800);
  await page.mouse.move(cursor.x, cursor.y);

  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: SIZE.width, maxHeight: SIZE.height, everyNthFrame: 1 });
  t0 = Date.now() / 1000;
  capturing = true;

  if (REHEARSAL) {
    await page.getByText(process.env.DEMO_DELIVERED || ORDER).first().click(); // entregada ya no está en la lista: se abre otra
    await page.getByTestId('study-order-next-step').waitFor({ timeout: 30_000 });
    return clinicAndLab();
  }

  // 0 · Apertura: es una placa (cards.mjs). La grabación empieza en la bandeja.
  scene('01-apertura');

  // ── 1 · La bandeja ────────────────────────────────────────────────────────
  scene('02-bandeja');
  let v = narrate('c1-a');
  await point(page.getByRole('button', { name: /En curso/ }).or(page.getByText('En curso', { exact: true })).first());
  await v;
  v = narrate('c1-b');
  await click(page.getByRole('button', { name: /En curso/ }).or(page.getByRole('combobox').filter({ hasText: 'En curso' })).first());
  await wait(1800);
  await page.keyboard.press('Escape');
  await wait(300);
  await click(help('study-orders.filter.channel'));
  await wait(1300);
  await page.keyboard.press('Escape');
  await wait(300);
  await point(help('study-orders.btn.filters'));
  await wait(700);
  await click(page.getByRole('button', { name: /Prioridad/ }).or(page.getByRole('combobox').filter({ hasText: 'Prioridad' })).first());
  await wait(1500);
  await page.keyboard.press('Escape');
  await v;
  v = narrate('c1-c');
  const search = page.locator('[data-help-id="study-orders.filter.search"] input, input[data-help-id="study-orders.filter.search"]').first();
  await click(search);
  await type('Celestino', 70);
  await wait(2200);
  await page.keyboard.press('Control+A');
  await type(PATIENT_DOC, 70);
  await wait(2200);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await v;
  v = narrate('c1-d');
  await wait(800);
  const rowWithDate = page.locator('[data-help-id="study-orders.section.row"], [data-help-id="study-orders.section.first-row"]').filter({ hasText: 'Agenda pendiente' }).first();
  await point(rowWithDate.getByText(/\d\d\/\d\d\/\d{4} \d\d:\d\d/).first()).catch(() => {});
  await wait(1600);
  const rowRevisada = page.locator('[data-help-id="study-orders.section.row"], [data-help-id="study-orders.section.first-row"]').filter({ hasText: 'Revisada' }).first();
  await point(rowRevisada.getByRole('button', { name: /Agendar/ }).first()).catch(() => {});
  await wait(900);
  await point(rowRevisada.getByRole('button', { name: /Anular/ }).first()).catch(() => {});
  await v;
  v = narrate('c1-e');
  await click(page.getByRole('button', { name: 'Tablero', exact: true }).first());
  await wait(2500);
  await moveTo(900, 520, 700);
  await page.mouse.wheel(0, 500);
  await wait(1200);
  await page.mouse.wheel(0, -500);
  await wait(800);
  await v;
  await click(page.getByRole('button', { name: 'Lista', exact: true }).first());
  await wait(1200);

  // ── 2 · Nueva orden desde la foto ─────────────────────────────────────────
  scene('03-foto');
  v = narrate('c2-a');
  await click(help('study-orders.btn.new'));
  await wait(600);
  const modal = page.locator('[role=dialog]').last();
  const dropzones = modal.getByText(/^Frente|^Dorso/);
  await point(dropzones.first(), { dy: 6 });
  await modal.locator('input[type=file]:not([capture])').nth(0).setInputFiles(FRONT);
  await wait(1300);
  await point(dropzones.nth(1), { dy: 6 });
  await modal.locator('input[type=file]:not([capture])').nth(1).setInputFiles(BACK);
  await wait(1300);
  await point(modal.getByRole('button', { name: /cámara|Sacar/i }).first()).catch(() => {});
  await wait(700);
  await point(modal.getByRole('button', { name: /Intercambiar|invertir/i }).first()).catch(() => {});
  await wait(700);
  await point(modal.getByText(/manual/i).first()).catch(() => {});
  await v;
  v = narrate('c2-b');
  await click(help('study-orders.btn.continue-with-photos'));
  await page.getByText(/Extrayendo/).first().waitFor({ timeout: 30_000 });
  await wait(1200);
  // Mientras lee, se escribe la aclaración: la lectura no la pisa.
  const notes = page.getByRole('textbox', { name: /Aclaración/ }).or(page.locator('textarea[name*="note" i], textarea[name*="clarif" i]')).first();
  if (await visible(notes)) { await click(notes); await type('Paciente con ortodoncia fija.', 45); }
  await wait(600);
  hold();
  await page.getByText(/Extrayendo/).first().waitFor({ state: 'hidden', timeout: 120_000 });
  await wait(500);
  release();
  await v;
  v = narrate('c2-c');
  await point(page.getByText(/dudosos?/).first());
  await wait(1200);
  await point(page.getByText('Problemas a corregir').first()).catch(() => {});
  await v;

  // ── 3 · Revisar contra el papel ───────────────────────────────────────────
  scene('04-revision');
  v = narrate('c3-a');
  // "Siguiente" de la barra de lectura (arriba): abre el primer punto en el visor.
  const readNext = page.locator('button').filter({ hasText: /^Siguiente$/ }).locator('visible=true');
  const tops = await readNext.evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().top));
  await click(readNext.nth(tops.indexOf(Math.min(...tops))));
  await nextPoint().waitFor({ timeout: 15_000 });
  await wait(800);
  await click(viewerButton('Maximizar'));
  await wait(1500);
  await v;
  v = narrate('c3-b');
  await clickAt(page.getByText('Nombre y apellido').locator('visible=true').last());
  await type(PATIENT_DOC, 80);
  await pick(page.locator(`[cmdk-item][data-value*="${PATIENT_ID}"]:visible`), page.locator('[cmdk-item]:visible').filter({ hasText: 'Emily Salinas' }));
  await v;
  v = narrate('c3-c');
  if (!(await visible(page.getByText('Elegir doctor')))) await click(nextPoint());
  await wait(900);
  await clickAt(page.getByText('Elegir doctor').locator('visible=true').last());
  await type(DOCTOR, 80);
  await pick(page.locator(`[cmdk-item][data-value*="${DOCTOR_ID}"]:visible`), page.locator('[cmdk-item]:visible').filter({ hasText: /REYANE/i }));
  await v;
  v = narrate('c3-d');
  hold();
  await goToPoint(9); // la pieza 23, en el dorso
  await wait(700);
  const reopen = page.locator('button[aria-label="Volver a pendiente"], button[aria-label="Reabrir"]').locator('visible=true').first();
  if (await visible(reopen)) { await reopen.click(); await wait(600); }
  release();
  await wait(1500);
  await point(page.locator('button[aria-label="Descartar"]').locator('visible=true').first());
  await wait(600);
  await point(page.locator('button[aria-label="Nota"]').locator('visible=true').first());
  await wait(700);
  await click(page.locator('button[aria-label="Está bien"]').locator('visible=true').first());
  await v;
  hold();
  await goToPoint(9);
  await wait(500);
  release();
  v = narrate('c3-e');
  await wait(6500);
  await closePopover();
  await click(viewerButton('Acercar'), { after: 150 });
  await click(viewerButton('Alejar'), { after: 150 });
  await click(page.locator('button[aria-label^="Abrir: emily salinas back" i], button[title^="Abrir: emily salinas back" i]').locator('visible=true').first());
  await wait(1300);
  await click(page.locator('button[aria-label^="Abrir: Emily salinas front" i], button[title^="Abrir: Emily salinas front" i]').locator('visible=true').first());
  await v;
  await click(viewerButton('Restaurar tamaño'));
  await wait(800);

  // ── 4 · Completar a mano ──────────────────────────────────────────────────
  scene('05-manual');
  v = narrate('c4-a');
  await click(page.getByText('Tomografía computarizada volumétrica Cone Beam', { exact: true }).first());
  await wait(1000);
  await wait(700);
  await click(page.locator('label').filter({ hasText: /^1 a 3 piezas$/ }).first());
  await wait(700);
  if (!(await visible(page.getByText('6 estudios seleccionados')))) throw new Error('no se agregó «1 a 3 piezas»');
  // La pieza 23 de esta sección (hay un odontograma por sección).
  const teeth = page.locator('button[aria-label="Pieza 23"]');
  for (let i = 0; i < await teeth.count(); i++) {
    const box = await teeth.nth(i).boundingBox();
    if (box && box.y > 130 && box.y < 780) { await point(teeth.nth(i)); break; }
  }
  await v;
  v = narrate('c4-b');
  await click(page.locator('input[placeholder^="Buscar un estudio"]').first());
  await type('modelos', 90);
  await wait(900);
  await click(page.locator('[cmdk-item]:visible, [role=option]:visible').filter({ hasText: 'Impresión de modelos de trabajo' }).first());
  await wait(1200);
  await v;
  v = narrate('c4-c');
  await click(page.getByText('Resumen', { exact: true }).locator('visible=true').first());
  await wait(1000);
  await point(page.getByText(/Falta para confirmar/).first()).catch(() => {});
  await v;
  v = narrate('c4-d');
  await wait(1200);
  await point(help('study-orders.btn.dictate'));
  await v;

  // ── 5 · Dictar ────────────────────────────────────────────────────────────
  scene('06-dictado');
  v = narrate('c5-a');
  await click(help('study-orders.btn.dictate'));
  await v;
  await say('say-sede', 'sede Carrasco y canal presencial');
  await wait(1800);
  await say('say-pano', 'panorámica indicación ortodoncia');
  await wait(1600);
  v = narrate('c5-b');
  await point(page.getByText('Ortodoncia', { exact: true }).locator('visible=true').first()).catch(() => {});
  await v;
  await say('say-deshacer', 'deshacer');
  await wait(1300);
  await say('say-pano2', 'indicación de la panorámica ortodoncia');
  await wait(1800);
  await say('say-siguiente', 'siguiente problema');
  await wait(1500);
  await narrate('c5-c');
  await say('say-quitar', 'quitar Medcloud');
  await wait(1600);
  v = narrate('c5-d');
  await v;
  await say('say-guardar', 'guardar borrador');

  // ── 6 · Confirmar y derivar ───────────────────────────────────────────────
  scene('07-confirmar');
  const saving = await page.getByRole('button', { name: 'Confirmar', exact: true }).or(page.getByRole('button', { name: 'Guardar igual' })).or(page.getByText(/Guardando/))
    .first().waitFor({ timeout: 5000 }).then(() => true, () => false);
  if (!saving) await click(page.getByRole('button', { name: 'Guardar borrador' }).last());
  hold();
  const anyway = page.getByRole('button', { name: 'Guardar igual' });
  const confirm = page.getByRole('button', { name: 'Confirmar', exact: true }).first();
  await confirm.or(anyway).first().waitFor({ timeout: 120_000 });
  if (await visible(anyway)) { release(); await click(anyway); hold(); }
  await confirm.waitFor({ timeout: 120_000 });
  await wait(1500);
  release();
  ORDER = (await page.getByText(/^OE-\d{4}-\d{6}$/).locator('visible=true').first().innerText().catch(() => '')).trim();
  console.log(`[demo] orden ${ORDER}`);
  v = narrate('c6-a');
  await point(page.getByText('Borrador', { exact: true }).first());
  await wait(1200);
  await click(confirm);
  await wait(1600);
  await click(page.locator('[role=alertdialog], [role=dialog]').getByRole('button', { name: 'Confirmar' }).last());
  hold();
  await page.getByText('Derivada al laboratorio').first().waitFor({ timeout: 60_000 });
  await wait(800);
  release();
  await point(page.getByText('Revisada').last());
  await v;
  v = narrate('c6-b');
  await point(page.getByText('Derivada al laboratorio').first());
  REQUEST = (await page.getByText(/^NP-\d{4}-\d{6}$/).locator('visible=true').first().innerText().catch(() => '')).trim();
  console.log(`[demo] solicitud ${REQUEST}`);
  await wait(5500);
  await click(help('study-orders.btn.open-lab-request'));
  hold();
  await help('lab-requests.section.progress').waitFor({ timeout: 60_000 });
  await wait(1200);
  release();
  await point(help('lab-requests.section.detail-items')).catch(() => {});
  await v;
  v = narrate('c6-c');
  await point(help('lab-requests.section.progress'), { dx: 0.15 });
  await wait(2500);
  await point(page.getByText(/Derivación de Clínica Imagen/).first()).catch(() => {});
  await v;
  // De vuelta a la orden.
  hold();
  await page.goBack();
  await help('study-orders.btn.new').waitFor({ timeout: 60_000 });
  await wait(2500);
  await closeReminders();
  if (!(await visible(help('study-order-next-step'))) && !(await visible(page.getByTestId('study-order-next-step')))) {
    await page.getByText(ORDER).first().click();
    await page.getByTestId('study-order-next-step').waitFor({ timeout: 30_000 });
  }
  await wait(1000);
  release();

  await clinicAndLab();
}

async function clinicAndLab() {
  let v;
  // ── 7 · De la agenda a la entrega ─────────────────────────────────────────
  scene('08-clinica');
  if (!process.env.DEMO_SCHEDULED) {
  v = narrate('c7-a');
  await click(page.getByRole('button', { name: 'Agendar', exact: true }).first());
  hold();
  await page.getByText('Nueva cita').first().waitFor({ timeout: 60_000 });
  await wait(2500);
  await closeReminders();
  release();
  const form = page.locator('text=Nueva cita').locator('xpath=ancestor::div[.//button[normalize-space()="Guardar"]][1]');
  await point(form.locator('input[type=date]'));
  await form.locator('input[type=date]').fill(DATE);
  await wait(1200);
  await click(form.getByRole('button', { name: /^\d\d:\d\d$/ }).first());
  await click(page.getByRole('option', { name: TIME, exact: true }).first());
  await wait(1000);
  await click(form.getByRole('button', { name: 'Guardar', exact: true }));
  hold();
  const created = page.getByText('Cita creada para la orden').first();
  const another = page.getByRole('alertdialog').getByRole('button', { name: 'Sí', exact: true })
    .or(page.getByRole('dialog').getByRole('button', { name: 'Sí', exact: true }));
  await created.or(another).first().waitFor({ timeout: 60_000 });
  if (await visible(another.first())) { release(); await wait(1200); await click(another.first()); hold(); }
  await created.waitFor({ timeout: 60_000 });
  await wait(1000);
  release();
  await v;
  v = narrate('c7-b');
  await wait(1500);
  await click(page.getByRole('button', { name: 'Volver a órdenes' }));
  hold();
  await page.getByTestId('study-order-next-step').waitFor({ timeout: 60_000 });
  await wait(1500);
  release();
  await point(page.getByText('Agenda pendiente').last()).catch(() => {});
  await wait(1500);
  await point(page.getByText(/\d\d\/\d\d\/\d{4} \d\d:\d\d/).locator('visible=true').first()).catch(() => {});
  await v;
  }
  const nextStep = page.getByTestId('study-order-next-step');
  if (!process.env.DEMO_COMPLETED) {
  v = narrate('c7-c');
  await point(nextStep);
  await wait(2000);
  await point(help('study-orders.btn.voice'));
  await v;
  for (const [id, phrase, after] of [
    ['say-llego', 'llegó la paciente', /Iniciar estudio/],
    ['say-empezar', 'empezar el estudio', /Completar estudio/],
    ['say-terminar', 'terminar el estudio', /Entregar/],
  ]) {
    await click(help('study-orders.btn.voice'));
    await wait(500);
    await say(id, phrase);
    await settleVoice();
    hold();
    await nextStep.filter({ hasText: after }).waitFor({ timeout: 30_000 });
    await wait(600);
    release();
    await point(nextStep);
    await wait(900);
  }
  }
  if (!process.env.DEMO_DELIVERED) {
  v = narrate('c7-d');
  await click(nextStep);
  await wait(1200);
  await click(page.locator('[role=alertdialog], [role=dialog]').getByRole('button', { name: 'Marcar como entregada' }).locator('visible=true').last());
  hold();
  await page.getByText('Entregada').last().waitFor({ timeout: 30_000 });
  await wait(800);
  release();
  await point(page.getByText('Entregada').last());
  await v;
  }
  v = narrate('c7-e');
  await click(await tabLoc(/^Actividad$/));
  await wait(2500);
  await click(await tabLoc(/^Orden$/));
  await wait(500);
  await click(help('study-orders.btn.open-patient'));
  hold();
  await help('app.tab.study-orders').waitFor({ timeout: 30_000 });
  await wait(1200);
  release();
  await click(help('app.tab.study-orders'));
  hold();
  await wait(3000);
  release();
  await wait(2200);
  await v;
  await page.keyboard.press('Escape');
  await wait(800);
  v = narrate('c7-f');
  // Una orden de prueba (sin cita, con su solicitud en Pipeline) se anula desde la lista.
  // La X del detalle (no tiene nombre accesible): a la derecha del encabezado.
  await moveTo(1483, 57);
  await page.mouse.click(1483, 57);
  await wait(1000);
  spliceAt = now(); // con DEMO_CANCEL=none, acá se empalma la anulación de otra toma
  if (CANCEL_ORDER !== 'none') {
  const search = page.locator('[data-help-id="study-orders.filter.search"] input, input[data-help-id="study-orders.filter.search"]').first();
  await click(search);
  await type(CANCEL_ORDER, 60);
  hold();
  const cancelRow = page.locator('[data-help-id="study-orders.section.row"], [data-help-id="study-orders.section.first-row"]').filter({ hasText: CANCEL_ORDER }).first();
  await cancelRow.waitFor({ timeout: 30_000 });
  await wait(800);
  release();
  await click(cancelRow.getByRole('button', { name: /Anular/ }));
  await wait(800);
  const cancelDialog = page.getByRole('alertdialog').or(page.getByRole('dialog')).last();
  await click(cancelDialog.locator('textarea').first());
  await type('Orden cargada dos veces.', 45);
  await click(cancelDialog.getByRole('button', { name: REHEARSAL ? 'Volver' : 'Anular', exact: true }));
  hold();
  await page.getByText('¿Anular la orden?').waitFor({ state: 'hidden', timeout: 30_000 });
  await wait(1200);
  release();
  await v;
  await click(search);
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  }

  // ── 8 · Laboratorio (adelanto) ────────────────────────────────────────────
  scene('09-laboratorio');
  hold();
  await page.goto(`${BASE}/lab-requests`, { waitUntil: 'domcontentloaded' });
  await help('lab-requests.btn.new').waitFor({ timeout: 60_000 });
  await wait(2500);
  await closeReminders();
  release();
  v = narrate('c8-a');
  await click(page.getByText(REQUEST || 'Emily Salinas').first());
  hold();
  await help('lab-requests.section.progress').waitFor({ timeout: 60_000 });
  await wait(1000);
  release();
  await point(help('lab-requests.section.progress'), { dx: 0.35 });
  await v;
  v = narrate('c8-b');
  await point(help('lab-requests.section.pending'));
  await wait(1500);
  await click(help('lab-requests.btn.complete-missing'));
  hold();
  await help('lab-requests.section.specifications').waitFor({ timeout: 30_000 });
  await wait(800);
  release();
  await click(help('lab-requests.btn.dictate'));
  await v;
  await say('say-bimaxilar', 'bimaxilar');
  await wait(1500);
  await say('say-indicaciones', 'indicaciones modelos de estudio para planificar la ortodoncia');
  await wait(1700);
  await say('say-entrega', 'entrega para el 29 de diciembre');
  await wait(1700);
  await click(help('lab-requests.btn.dictate')); // deja de escuchar
  v = narrate('c8-c');
  await point(help('lab-requests.btn.add-item-file'));
  const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 10_000 }), help('lab-requests.btn.add-item-file').click()]);
  await chooser.setFiles(STL);
  await wait(1500);
  await point(help('lab-requests.section.articles'));
  await v;
  await click(help('lab-requests.btn.save'));
  hold();
  await page.locator('[data-help-id="lab-requests.btn.save"]').waitFor({ state: 'hidden', timeout: 60_000 });
  await help('lab-requests.section.progress').waitFor({ timeout: 30_000 });
  await wait(1200);
  release();
  v = narrate('c8-d');
  const clarify = help('lab-requests.btn.clarify');
  if (await visible(clarify)) {
    await click(clarify);
    await wait(1200);
    await point(page.locator('[role=alertdialog], [role=dialog]').last().locator('textarea').first()).catch(() => {});
    await wait(1200);
    await page.keyboard.press('Escape');
    await wait(500);
  }
  await point(help('lab-requests.btn.voice'));
  await v;
  await click(help('lab-requests.btn.voice'));
  await wait(500);
  await say('say-validar', 'validala');
  await settleVoice(/Validar|Confirmar/);
  hold();
  await page.getByText('Validada').last().waitFor({ timeout: 30_000 });
  await wait(800);
  release();
  v = narrate('c8-e');
  await point(page.getByText('Validada').last());
  await wait(2000);
  await point(help('lab-requests.btn.voice'));
  await v;
  await click(help('lab-requests.btn.voice'));
  await wait(500);
  await say('say-asignar', 'asignala a producción');
  await help('lab-requests.field.responsible').waitFor({ timeout: 15_000 });
  await wait(700);
  await click(help('lab-requests.field.responsible'));
  await click(page.locator('[role=option]:visible, [cmdk-item]:visible').filter({ hasText: RESPONSIBLE }).first());
  await wait(700);
  if (REHEARSAL) return;
  await click(help('lab-requests.btn.assign-confirm'));
  hold();
  await help('lab-requests.btn.work-order').waitFor({ timeout: 60_000 });
  await wait(1000);
  release();
  v = narrate('c8-f');
  await point(help('lab-requests.section.work-order')).catch(() => {});
  await wait(1500);
  await click(help('lab-requests.btn.work-order'));
  hold();
  await help('lab-work-orders.section.detail').waitFor({ timeout: 60_000 });
  await wait(1200);
  release();
  await point(help('lab-work-orders.section.data'));
  await wait(1500);
  await click(help('lab-work-orders.filter.view').getByText('Tablero'));
  hold();
  await wait(3500);
  release();
  await v;

  // 9 · Cierre
  scene('10-cierre');
  await wait(500);
}

let ok = false;
try {
  await run();
  ok = true;
} catch (error) {
  await page.screenshot({ path: join(OUT, 'error.png') }).catch(() => {});
  console.error(`[demo] falló: ${String(error.message).split('\n')[0]}`);
}
const end = now();
capturing = false;
await cdp.send('Page.stopScreencast').catch(() => {});
if (holdFrom != null) release();

if (frames.length) {
  const lines = [];
  frames.forEach((f, i) => {
    const next = frames[i + 1]?.ts ?? t0 + end / 1000;
    lines.push(`file '${f.file.replace(/\\/g, '/')}'`, `duration ${Math.max(0.001, next - Math.max(f.ts, t0)).toFixed(4)}`);
  });
  lines.push(`file '${frames[frames.length - 1].file.replace(/\\/g, '/')}'`);
  writeFileSync(join(frameDir, 'list.txt'), lines.join('\n'));
  console.log(`[demo] armando el clip (${frames.length} cuadros)`);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(frameDir, 'list.txt'),
    '-vf', `fps=${FPS},scale=${SIZE.width}:${SIZE.height}:flags=lanczos`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p',
    join(OUT, 'recorrido.mp4')]);
  rmSync(frameDir, { recursive: true, force: true });
}
writeFileSync(join(OUT, 'recorrido.json'), JSON.stringify({ ok, size: [SIZE.width, SIZE.height], end, marks, cuts, voices, spliceAt }, null, 2));
console.log(`[demo] ${ok ? 'listo' : 'INCOMPLETO'}: ${join(OUT, 'recorrido.mp4')}`);
await browser.close();
process.exit(ok ? 0 : 1);
