#!/usr/bin/env node
/**
 * Placas de apertura y cierre del video de demo, con el logo de Invoke IA (mismo violeta que las
 * intros de los videos de ayuda y la tipografía de las promos). Cada placa dura lo que su narración
 * (audio/01-apertura.mp3 y audio/10-cierre.mp3) más un margen, y lo que aparece en pantalla va al
 * ritmo de esa narración.
 *
 *   node scripts/videos/demo-ordenes/cards.mjs
 *
 * Se dibuja cuadro a cuadro (la animación se calcula para cada instante, sin depender del reloj),
 * así que sale igual siempre. Salida: videos/demo-ordenes/clips/intro.mp4 y outro.mp4 (sin audio).
 */
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const BASE = join(ROOT, 'videos', 'demo-ordenes');
const CLIPS = join(BASE, 'clips');
const BUILD = join(BASE, 'build');
const FPS = 30;
const W = 1920;
const H = 1080;
/** Lo mismo que usa make-video.mjs alrededor de la voz. */
const LEAD = 0.4;
const TAIL = 1.0;

const duration = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
mkdirSync(BUILD, { recursive: true });
const logo = join(BUILD, 'logo.png');
if (!existsSync(logo)) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', join(ROOT, 'src/assets/brand/invokeia-logo.webp'), '-vf', 'scale=420:-1', logo]);

/** Momento (s) en que la narración dice una palabra, según los tiempos de ElevenLabs; si no los hay, estimado. */
function wordAt(id, word, fallback) {
  const file = join(BASE, 'audio', 'narration.json');
  const entry = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).find((n) => n.name === id) : null;
  const hit = entry?.words?.find((w) => w.type === 'word' && w.text.toLowerCase().startsWith(word));
  return LEAD + (hit ? hit.start : fallback);
}

const STEPS = ['Foto de la orden', 'Revisión', 'Agenda y entrega', 'Laboratorio', 'Producción'];

const CARDS = {
  intro: {
    audio: '01-apertura',
    eyebrow: 'Clínica Imagen · Demo del avance',
    title: 'Órdenes de estudio\ny laboratorio',
    subtitle: 'De la foto de la orden a la producción',
    // Cada paso se enciende cuando la voz lo nombra (la apertura no tiene tiempos por palabra).
    steps: [4.4, 6.5, 8.6, 11.2, 12.2].map((s) => s + LEAD),
  },
  outro: {
    audio: '10-cierre',
    title: 'De la foto a la producción',
    subtitle: 'Sin volver a cargar los datos',
    steps: [0, 0, 0, 0, 0].map(() => 0.5),
    next: [
      ['Firma del acta', wordAt('10-cierre', 'firma', 6.2)],
      ['El laboratorio valida las reglas', wordAt('10-cierre', 'valide', 8.6)],
      ['Equivalencias de productos', wordAt('10-cierre', 'equivalencias', 10)],
    ],
  },
};

const CSS = `
*{box-sizing:border-box}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden;background:#140d2e}
body{font-family:'Plus Jakarta Sans',system-ui,sans-serif;color:#fff;-webkit-font-smoothing:antialiased}
.bg{position:fixed;inset:0;background:linear-gradient(135deg,#1e1b4b 0%,#3b1a7a 48%,#5b21b6 78%,#7c3aed 100%)}
.glow{position:fixed;border-radius:50%;filter:blur(90px);opacity:.55}
.grid{position:fixed;inset:0;background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:64px 64px;mask-image:radial-gradient(ellipse at 50% 45%,#000 30%,transparent 75%)}
.stage{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 160px}
.brand{display:flex;align-items:center;gap:22px}
.brand img{width:118px;height:auto;filter:drop-shadow(0 18px 40px rgba(167,139,250,.55))}
.brand span{font-size:46px;font-weight:800;letter-spacing:-.02em}
.brand span em{font-style:normal;color:#c4b5fd}
.eyebrow{margin-top:44px;font-size:21px;font-weight:700;letter-spacing:.22em;text-transform:uppercase;color:#c4b5fd}
h1{margin:16px 0 0;font-size:92px;line-height:1.02;font-weight:800;letter-spacing:-.04em;white-space:pre-line}
.sub{margin-top:22px;font-size:30px;font-weight:600;color:rgba(255,255,255,.82)}
.rail{display:flex;align-items:center;gap:14px;margin-top:56px}
.rail .step{padding:13px 24px;border-radius:999px;font-size:22px;font-weight:800;background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px rgba(255,255,255,.18);color:rgba(255,255,255,.55)}
.rail .step.on{background:#a78bfa;color:#1e1b4b;box-shadow:0 10px 30px rgba(167,139,250,.45)}
.rail .arrow{width:30px;height:2px;background:rgba(255,255,255,.3)}
.next{margin-top:52px;display:flex;flex-direction:column;align-items:center;gap:14px}
.next small{font-size:18px;font-weight:800;letter-spacing:.2em;text-transform:uppercase;color:#c4b5fd}
.next div{display:flex;gap:14px}
.next span{display:flex;align-items:center;gap:12px;padding:12px 22px;border-radius:16px;background:rgba(8,6,20,.45);box-shadow:inset 0 0 0 1px rgba(196,181,253,.35);font-size:23px;font-weight:700}
.next span b{width:10px;height:10px;border-radius:50%;background:#22d3ee;box-shadow:0 0 0 6px rgba(34,211,238,.2)}
.site{margin-top:46px;font-size:26px;font-weight:800;letter-spacing:.04em;color:#c4b5fd}
.fade{position:fixed;inset:0;background:#0b0818;pointer-events:none}
`;

/** Dibuja la placa en el instante t (s). Corre en la página. */
function paint({ card, t, total }) {
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const easeOut = (p) => 1 - (1 - p) ** 3;
  const spring = (p) => (p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(9 * p));
  const rise = (from, d = 0.7) => { const p = easeOut(clamp((t - from) / d)); return `opacity:${p};transform:translateY(${(1 - p) * 26}px)`; };
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  const lp = clamp((t - 0.15) / 0.8);
  const outro = !!card.next;
  const g = (x, y, r, c, sp) => `<div class="glow" style="left:${x + Math.sin(t * sp) * 60}px;top:${y + Math.cos(t * sp * 0.8) * 40}px;width:${r}px;height:${r}px;background:${c}"></div>`;
  const steps = card.steps.map((at, i) => `${i ? '<i class="arrow"></i>' : ''}<span class="step${t >= at ? ' on' : ''}" style="${rise(outro ? 1.6 + i * 0.12 : 2.2 + i * 0.12, 0.5)}">${esc(STEPS_[i])}</span>`).join('');
  document.getElementById('root').innerHTML = `
    <div class="bg"></div>
    ${g(-200, -260, 900, '#7c3aed', 0.35)}${g(1250, 560, 820, '#22d3ee55', 0.28)}${g(980, -300, 620, '#a78bfa88', 0.22)}
    <div class="grid"></div>
    <div class="stage">
      <div class="brand" style="opacity:${lp};transform:scale(${0.6 + 0.4 * spring(lp)}) rotate(${(1 - easeOut(lp)) * -24}deg)"><img src="logo.png" alt="" /><span>Invoke <em>IA</em></span></div>
      ${card.eyebrow ? `<div class="eyebrow" style="${rise(0.8)}">${esc(card.eyebrow)}</div>` : ''}
      <h1 style="${rise(outro ? 0.6 : 1.1, 0.8)}">${esc(card.title)}</h1>
      <div class="sub" style="${rise(outro ? 1.1 : 1.7)}">${esc(card.subtitle)}</div>
      <div class="rail">${steps}</div>
      ${outro ? `<div class="next"><small style="${rise(card.next[0][1] - 0.6)}">Próximos pasos</small><div>${card.next.map(([label, at]) => `<span style="${rise(at - 0.2, 0.5)}"><b></b>${esc(label)}</span>`).join('')}</div></div>
      <div class="site" style="${rise(total - 2.6)}">www.invokeia.com</div>` : ''}
    </div>
    <div class="fade" style="opacity:${Math.max(clamp(1 - t / 0.45), clamp((t - (total - 0.6)) / 0.6))}"></div>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
for (const [name, card] of Object.entries(CARDS)) {
  const total = duration(join(BASE, 'audio', `${card.audio}.mp3`)) + LEAD + TAIL;
  const html = join(BUILD, `${name}.html`);
  const { writeFileSync } = await import('node:fs');
  writeFileSync(html, `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body><div id="root"></div><script>const STEPS_=${JSON.stringify(STEPS)};</script></body></html>`);
  await page.goto(pathToFileURL(html).href, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const frames = join(BUILD, `${name}-frames`);
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  const count = Math.round(total * FPS);
  for (let i = 0; i < count; i++) {
    await page.evaluate(paint, { card, t: i / FPS, total });
    await page.screenshot({ path: join(frames, `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 92 });
  }
  const out = join(CLIPS, `${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', join(frames, '%05d.jpg'),
    '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', out]);
  rmSync(frames, { recursive: true, force: true });
  console.log(`[cards] ${name}: ${total.toFixed(1)} s → ${out}`);
}
await browser.close();
