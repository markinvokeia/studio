/**
 * Reconocimiento de voz simulado para grabar el dictado sin micrófono: reemplaza SpeechRecognition
 * del navegador y entrega, palabra por palabra, lo que el grabador "dice" con window.__say(texto, ms).
 * Todo lo demás del dictado (interpretar la frase, el agente, completar el formulario) es el real.
 * Va como init script (antes de que cargue la app).
 */
export function speechShim() {
  const active = new Set();
  const result = (text, isFinal) => {
    const r = { 0: { transcript: text, confidence: 0.95 }, length: 1, isFinal };
    r.item = (i) => r[i];
    return r;
  };
  class FakeSpeechRecognition extends EventTarget {
    constructor() {
      super();
      Object.assign(this, { continuous: false, interimResults: false, maxAlternatives: 1, lang: 'es-UY',
        onresult: null, onerror: null, onend: null, onstart: null, onspeechstart: null, onaudiostart: null });
      this._finals = [];
    }
    start() {
      active.add(this);
      setTimeout(() => { this.onstart?.(new Event('start')); this.onaudiostart?.(new Event('audiostart')); }, 0);
    }
    stop() { this._end(); }
    abort() { this._end(); }
    _end() {
      if (!active.has(this)) return;
      active.delete(this);
      setTimeout(() => this.onend?.(new Event('end')), 60);
    }
    _emit(text, isFinal) {
      const list = [...this._finals, result(text, isFinal)];
      const event = new Event('result');
      Object.assign(event, { resultIndex: this._finals.length, results: Object.assign(list, { item: (i) => list[i] }) });
      if (isFinal) this._finals.push(list[list.length - 1]);
      this.onresult?.(event);
      if (isFinal && !this.continuous) this._end();
    }
  }
  // Lo que la app "dice" en voz alta (tarjeta de voz): sin audio, termina según el largo del texto.
  if (window.speechSynthesis) {
    const synth = window.speechSynthesis;
    const timers = new Set();
    const fire = (u, type) => { try { u.dispatchEvent(new Event(type)); } catch { u[`on${type}`]?.(new Event(type)); } };
    Object.defineProperty(synth, 'speaking', { get: () => timers.size > 0, configurable: true });
    synth.speak = (u) => {
      setTimeout(() => fire(u, 'start'), 10);
      const id = setTimeout(() => { timers.delete(id); fire(u, 'end'); }, Math.min(2500, 200 + 45 * (u.text?.length ?? 0)));
      timers.add(id);
    };
    synth.cancel = () => { timers.forEach(clearTimeout); timers.clear(); };
    synth.pause = () => {};
    synth.resume = () => {};
  }
  window.SpeechRecognition = FakeSpeechRecognition;
  window.webkitSpeechRecognition = FakeSpeechRecognition;
  window.__listening = () => active.size;
  window.__say = async (text, ms = 1500) => {
    const words = text.split(/\s+/).filter(Boolean);
    const step = Math.max(60, ms / Math.max(1, words.length));
    const targets = [...active];
    targets.forEach((r) => r.onspeechstart?.(new Event('speechstart')));
    for (let i = 1; i <= words.length; i++) {
      await new Promise((res) => setTimeout(res, step));
      [...active].forEach((r) => r.interimResults && r._emit(words.slice(0, i).join(' '), false));
    }
    await new Promise((res) => setTimeout(res, 250));
    [...active].forEach((r) => r._emit(text, true));
  };
}
