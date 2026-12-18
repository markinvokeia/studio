#!/usr/bin/env node
/**
 * Arma el video de la demo a partir de la grabación (record.mjs) y la narración (ElevenLabs).
 *
 *   node scripts/videos/demo-ordenes/make-video.mjs
 *
 * Por escena: toma su tramo de videos/demo-ordenes/clips/recorrido.mp4 sin las esperas marcadas,
 * lo ajusta a la duración de su audio (videos/demo-ordenes/audio/<id>.mp3) acelerándolo hasta
 * MAX_SPEED o congelando el último cuadro, y le pone el título de la escena al empezar.
 * Los capítulos con varios audios (vo es una lista: tramos de narración y frases dictadas) van a
 * velocidad real mientras suena algo, cada audio en el momento que marcó la grabación, y los
 * silencios largos se aceleran. La apertura y el cierre son las placas de cards.mjs
 * (clips/intro.mp4 y outro.mp4) con su narración.
 * Salida: videos/demo-ordenes/out/demo-ordenes-estudio-laboratorio.mp4
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SCENES } from './storyboard.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const BASE = join(ROOT, 'videos', 'demo-ordenes');
const CLIP = join(BASE, 'clips', 'recorrido.mp4');
const INFO = JSON.parse(readFileSync(join(BASE, 'clips', 'recorrido.json'), 'utf8'));
const OUT = join(BASE, 'out');
const TMP = join(OUT, '_scenes');
const FPS = 30;
const LEAD = 0.4;
const TAIL = 0.6;
const MAX_SPEED = 1.75;
/** Escenas con dictado: silencio que se deja entre audios (y al final) y cuánto se puede acelerar. */
const GAP = 1.8;
const GAP_END = 2.4;
const MAX_GAP_SPEED = 4;
const FONT = 'C\\:/Windows/Fonts/segoeuib.ttf';

const run = (args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
const duration = (file) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());

if (!INFO.ok) console.warn('[video] la grabación quedó incompleta: se arma con las escenas que hay');
rmSync(TMP, { recursive: true, force: true });
mkdirSync(TMP, { recursive: true });

/** Tramos de [from, to] (ms) sin las esperas cortadas. */
function keep(from, to) {
  const spans = [];
  let cur = from;
  for (const [a, b] of [...INFO.cuts].sort((x, y) => x[0] - y[0])) {
    if (b <= cur || a >= to) continue;
    if (a > cur) spans.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (cur < to) spans.push([cur, to]);
  return spans.filter(([a, b]) => b - a > 80);
}

const ENC = ['-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2'];
const audioPath = (id) => join(BASE, 'audio', `${id}.mp3`);
const CARDS = { '01-apertura': 'intro.mp4', '10-cierre': 'outro.mp4' };

/** Placa (apertura o cierre) con su narración. */
function cardPart(id) {
  const video = join(BASE, 'clips', CARDS[id]);
  const total = duration(video);
  const part = join(TMP, `${id}.mp4`);
  run(['-i', video, '-i', audioPath(id), '-filter_complex',
    `[1:a]adelay=${Math.round(LEAD * 1000)}:all=1,apad,atrim=0:${total.toFixed(3)},aformat=sample_rates=48000:channel_layouts=stereo[a]`,
    '-map', '0:v', '-map', '[a]', '-t', total.toFixed(3), ...ENC, part]);
  console.log(`[video] ${id}: placa ${total.toFixed(1)} s`);
  return part;
}

/** Tiempo (s) dentro de la escena ya sin esperas para un instante t (ms) de la grabación. */
function mapped(spans, t) {
  let out = 0;
  for (const [a, b] of spans) {
    if (t >= b) out += b - a;
    else { if (t > a) out += t - a; break; }
  }
  return out / 1000;
}

const parts = [];
const ids = SCENES.map((s) => s.id).filter((id) => INFO.marks[id] != null || CARDS[id]);
const recorded = ids.filter((id) => !CARDS[id] && INFO.marks[id] != null);
const sceneEnd = (id) => {
  const later = Object.entries(INFO.marks).map(([, t]) => t).filter((t) => t > INFO.marks[id]);
  return later.length ? Math.min(...later) : INFO.end;
};
ids.forEach((id) => {
  if (CARDS[id]) {
    if (existsSync(join(BASE, 'clips', CARDS[id]))) parts.push(cardPart(id));
    return;
  }
  if (!recorded.includes(id)) return;
  const scene = SCENES.find((s) => s.id === id);
  const from = INFO.marks[id];
  const to = sceneEnd(id);
  const spans = keep(from, to);
  const visual = spans.reduce((t, [a, b]) => t + (b - a), 0) / 1000;

  // Audios de la escena: la narración de la escena, o los marcados en la grabación (escenas timed).
  let clips;
  let speed;
  let pieces = null;
  if (Array.isArray(scene.vo)) {
    // Velocidad real mientras suena algo; los silencios largos (la app reaccionando) se aceleran
    // hasta dejar GAP segundos, para que se vea el resultado sin esperas.
    const events = (INFO.voices ?? []).filter((v) => v.t >= from && v.t < to)
      .map((v) => { const file = audioPath(v.id); const at = mapped(spans, v.t); return { file, at, end: at + duration(file) }; })
      .sort((x, y) => x.at - y.at);
    pieces = [];
    let cur = 0;
    const gapPiece = (a, b, keepEnd) => {
      if (b - a <= 0.05) return;
      const speedUp = Math.min(MAX_GAP_SPEED, Math.max(1, (b - a) / (keepEnd ? GAP_END : GAP)));
      pieces.push({ a, b, speed: speedUp });
    };
    events.forEach((e, i) => {
      if (e.at > cur) gapPiece(cur, e.at, false);
      const a = Math.min(Math.max(cur, e.at), visual - 0.1);
      // Si una espera cortada cae en medio de una frase, el siguiente audio empezaría encima: la
      // imagen se queda quieta (`hold`) hasta que termina la frase.
      const limit = Math.min(e.end, events[i + 1]?.at ?? visual, visual);
      const b = Math.max(a + 0.05, limit);
      const hold = Math.max(0, duration(e.file) - (b - a));
      if (hold > 0.1) console.log(`[video]   ${id}: cuadro quieto ${hold.toFixed(1)} s`);
      pieces.push({ a, b, speed: 1, event: e, hold });
      cur = b;
    });
    if (cur < visual) gapPiece(cur, visual, true);
    let out = LEAD;
    clips = [];
    for (const piece of pieces) {
      if (piece.event) clips.push({ file: piece.event.file, at: out });
      out += (piece.b - piece.a) / piece.speed + (piece.hold ?? 0);
    }
    speed = 1;
  } else {
    const file = audioPath(id);
    clips = existsSync(file) ? [{ file, at: LEAD }] : [];
    const slot = (clips.length ? duration(file) : 0) + LEAD + TAIL;
    speed = visual > slot ? Math.min(visual / slot, MAX_SPEED) : 1;
  }
  const voiceEnd = Math.max(0, ...clips.map((c) => c.at + duration(c.file))) + TAIL;
  const shown = pieces ? pieces.reduce((t, p) => t + (p.b - p.a) / p.speed + (p.hold ?? 0), 0) + LEAD : visual / speed;
  const total = Math.max(shown, voiceEnd);
  const freeze = Math.max(0, total - shown);
  console.log(`[video] ${id}: imagen ${visual.toFixed(1)} s, ${clips.length} audio(s) hasta ${voiceEnd.toFixed(1)} s → x${speed.toFixed(2)}, ${total.toFixed(1)} s`);

  const titleFile = join(TMP, `${id}.txt`);
  writeFileSync(titleFile, scene.title);
  const cuts = spans.map(([a, b], k) => `[0:v]trim=start=${(a / 1000).toFixed(3)}:end=${(b / 1000).toFixed(3)},setpts=PTS-STARTPTS[p${k}]`);
  const joined = `${spans.map((_, k) => `[p${k}]`).join('')}concat=n=${spans.length}:v=1:a=0[j]`;
  const title = `drawtext=fontfile='${FONT}':textfile='${titleFile.replace(/\\/g, '/').replace(':', '\\:')}':fontsize=40:fontcolor=white:`
    + `box=1:boxcolor=0x4c1d95@0.88:boxborderw=22:x=(w-text_w)/2:y=h-130:enable='lt(t,3.2)':alpha='if(lt(t,0.3),t/0.3,if(gt(t,2.8),(3.2-t)/0.4,1))'`;
  const filters = [...cuts, joined];
  if (pieces) {
    // LEAD al principio: el primer cuadro quieto mientras entra la voz.
    const real = pieces.filter((p) => p.b - p.a > 0.02);
    filters.push(`[j]split=${real.length}${real.map((_, k) => `[s${k}]`).join('')}`);
    real.forEach((p, k) => filters.push(`[s${k}]trim=start=${p.a.toFixed(3)}:end=${p.b.toFixed(3)},setpts=(PTS-STARTPTS)/${p.speed.toFixed(4)}${p.hold ? `,tpad=stop_mode=clone:stop_duration=${p.hold.toFixed(3)}` : ''}[q${k}]`));
    filters.push(`${real.map((_, k) => `[q${k}]`).join('')}concat=n=${real.length}:v=1:a=0,tpad=start_mode=clone:start_duration=${LEAD}[k]`);
    filters.push(`[k]fps=${FPS},tpad=stop_mode=clone:stop_duration=${freeze.toFixed(3)},${title}[v]`);
  } else {
    filters.push(`[j]setpts=PTS/${speed.toFixed(4)},fps=${FPS},tpad=stop_mode=clone:stop_duration=${freeze.toFixed(3)},${title}[v]`);
  }
  const args = ['-i', CLIP];
  clips.forEach((c, k) => {
    args.push('-i', c.file);
    filters.push(`[${k + 1}:a]adelay=${Math.round(c.at * 1000)}:all=1,aformat=sample_rates=48000:channel_layouts=stereo[c${k}]`);
  });
  filters.push(`anullsrc=r=48000:cl=stereo,atrim=0:${total.toFixed(3)}[silence]`);
  filters.push(`[silence]${clips.map((_, k) => `[c${k}]`).join('')}amix=inputs=${clips.length + 1}:normalize=0:duration=first[a]`);
  const part = join(TMP, `${id}.mp4`);
  run([...args, '-filter_complex', filters.join(';'), '-map', '[v]', '-map', '[a]', '-t', total.toFixed(3), ...ENC, part]);
  parts.push(part);
});

const list = join(TMP, 'list.txt');
writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, '/')}'`).join('\n'));
const joinedFile = join(TMP, 'joined.mp4');
run(['-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', joinedFile]);
const len = duration(joinedFile);
const final = join(OUT, 'demo-ordenes-estudio-laboratorio.mp4');
run(['-i', joinedFile, '-vf', `fade=t=in:st=0:d=0.5,fade=t=out:st=${(len - 0.8).toFixed(2)}:d=0.8`,
  '-af', `afade=t=in:st=0:d=0.3,afade=t=out:st=${(len - 0.8).toFixed(2)}:d=0.8`,
  '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', final]);
rmSync(TMP, { recursive: true, force: true });
console.log(`[video] listo: ${final} (${Math.floor(len / 60)}:${String(Math.round(len % 60)).padStart(2, '0')})`);
