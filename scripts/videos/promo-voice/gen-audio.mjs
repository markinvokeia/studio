#!/usr/bin/env node
/**
 * Genera con ElevenLabs la voz de cada frase de la promo (lo que «dice» el doctor), en es y en.
 *
 *   ELEVENLABS_API_KEY=… node scripts/videos/promo-voice/gen-audio.mjs [es|en|all]
 *
 * La clave nunca va al repo: se pasa por variable de entorno. Salida:
 * videos/promo-voice/audio/<locale>/<clave>.mp3 (una por frase del guion, script.mjs).
 *
 * Otro guion: PROMO=<carpeta> (scripts/videos/<carpeta>/script.mjs → videos/<carpeta>/audio/).
 * Otra voz (por ejemplo, un clon): ELEVENLABS_VOICE_ID=… reemplaza la del guion. ONLY=clave1,clave2
 * genera solo esas frases (con FORCE=1 las rehace).
 */
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const PROMO = process.env.PROMO ?? 'promo-voice';
const { INTRO_LINES = {}, LINES, VOICES = {}, VOICE_SETTINGS, MODEL = 'eleven_multilingual_v2', CONTEXT = true } = await import(pathToFileURL(join(ROOT, 'scripts', 'videos', PROMO, 'script.mjs')).href);
/** Lo que dice el audio: con el tono entre corchetes (Eleven v3/v4 lo interpretan y no lo leen). */
const spoken = (line) => `${line.tone ? `[${line.tone}] ` : ''}${line.voice ?? line.say}`;
const KEY = process.env.ELEVENLABS_API_KEY;
if (!KEY) throw new Error('Falta ELEVENLABS_API_KEY');
const LOCALES = process.argv[2] && process.argv[2] !== 'all' ? [process.argv[2]] : Object.keys(LINES);
const FORCE = process.env.FORCE === '1';
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;

for (const locale of LOCALES) {
  const voice = process.env.ELEVENLABS_VOICE_ID ?? VOICES[locale];
  if (!voice) throw new Error(`Falta la voz de ${locale}: pasá ELEVENLABS_VOICE_ID=…`);
  const dir = join(ROOT, 'videos', PROMO, 'audio', locale);
  mkdirSync(dir, { recursive: true });
  const lines = [...Object.entries(LINES[locale]), ...(INTRO_LINES[locale] ? [['intro', { say: INTRO_LINES[locale] }]] : [])];
  for (const [index, [key, line]] of lines.entries()) {
    if (ONLY && !ONLY.includes(key)) continue;
    const file = join(dir, `${key}.mp3`);
    if (existsSync(file) && !FORCE) continue;
    // Lo de antes y lo de después (sin decirlo): cada frase suena como parte de la misma charla. Un
    // guion puede pedir frases sueltas (CONTEXT = false): con la siguiente, la voz cierra en suspenso.
    const previous = CONTEXT ? lines[index - 1]?.[1] : null;
    const next = CONTEXT ? lines[index + 1]?.[1] : null;
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': KEY, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
      body: JSON.stringify({
        text: spoken(line),
        model_id: MODEL,
        voice_settings: VOICE_SETTINGS ?? { stability: 0.45, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 1.0 },
        ...(previous && key !== 'intro' ? { previous_text: previous.voice ?? previous.say } : {}),
        ...(next && key !== 'intro' ? { next_text: next.voice ?? next.say } : {}),
      }),
    });
    if (!res.ok) throw new Error(`ElevenLabs ${res.status} en ${locale}/${key}: ${(await res.text()).slice(0, 200)}`);
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    console.log(`[audio] ${locale}/${key}.mp3`);
  }
}
