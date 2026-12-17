import { normalizeSpeech } from '@/lib/voice/parse';
import { soundKey, soundSimilarity } from '@/lib/voice/study-order-dictation';

/**
 * Buscar a una persona por el nombre dicho. El navegador escribe los apellidos como le suenan
 * ("Echeverri" por "Etcheverry", "Yanina" por "Janina"), así que se piden al servidor los nombres
 * parecidos y acá se ordenan por cómo suenan.
 */

const CONNECTORS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'da', 'do', 'dos', 'di', 'dr', 'dra', 'sr', 'sra']);

const nameWords = (name: string): string[] => {
  const words = normalizeSpeech(name).split(' ').filter((w) => /^[a-z]+$/.test(w));
  const significant = words.filter((w) => w.length > 1 && !CONNECTORS.has(w));
  return significant.length > 0 ? significant : words;
};

/**
 * Una palabra como patrón para el ILIKE de los buscadores: lo que se escribe de más de una forma
 * queda como comodín (`_` una letra, `%` las que sean). "echeverry" → "e%e_er%_", que también
 * encuentra "Etcheverry" y "Echeverri". `accents`: ese buscador distingue las tildes.
 */
function wordPattern(word: string, accents: boolean, length?: number): string {
  const pattern = word
    .replace(/[sz]$/, '%')
    .replace(/t?ch/g, '%')
    .replace(/qu|ck/g, '_%')
    .replace(/(.)\1/g, '$1%')
    .replace(/h/g, '%')
    .replace(/[bvwszcxgjkyi]/g, '_')
    .replace(/[aeoun]/g, (letter) => (accents ? '_' : letter));
  return length ? pattern.slice(0, length) : pattern;
}

/**
 * Las búsquedas para un nombre, de la más parecida a la más amplia: en cada ronda, dos palabras en
 * los dos órdenes ("Ximena Pérez" y "Pérez Ximena"). Se pasa a la siguiente si no apareció nadie.
 */
export function nameSearchRounds(names: string[], { accents = false }: { accents?: boolean } = {}): string[][] {
  const pair = (words: string[], a: number, b: number, length?: number) => {
    const [first, second] = [wordPattern(words[a], accents, length), wordPattern(words[b], accents, length)];
    return [`${first}%${second}`, `${second}%${first}`];
  };
  const all = names.map(nameWords).filter((words) => words.length > 0);
  if (all.length === 0) return [];
  const [heard] = all;
  if (heard.length === 1) return [[wordPattern(heard[0], accents)], all.slice(1, 3).map((words) => wordPattern(words[words.length - 1], accents))];
  const several = all.filter((words) => words.length > 1).slice(0, 3);
  return [
    pair(heard, 0, heard.length - 1),
    // Dos apellidos dichos y uno solo en la ficha, u otra versión de lo que se oyó; solo el comienzo.
    several.flatMap((words) => pair(words, 0, 1, 4)),
  ].map((round) => [...new Set(round)]);
}

/** Qué tan parecido suena un nombre de la ficha a lo dicho: 1 si todo lo dicho suena igual. */
export function nameScore(said: string, name: string): number {
  const words = nameWords(said);
  const tokens = nameWords(name).map(soundKey);
  if (words.length === 0 || tokens.length === 0) return 0;
  const total = words.reduce((sum, word) => sum + Math.max(...tokens.map((token) => soundSimilarity(soundKey(word), token))), 0);
  return total / words.length;
}

const MIN_NAME_SCORE = 0.78;

/** Los que suenan parecido a alguna versión de lo dicho, del más al menos parecido. */
export function rankByName<T extends { id: string; name: string }>(names: string[], people: T[]): { person: T; score: number }[] {
  const unique = [...new Map(people.map((person) => [person.id, person])).values()];
  return unique
    .map((person) => ({ person, score: Math.max(...names.map((name) => nameScore(name, person.name))) }))
    .filter(({ score }) => score >= MIN_NAME_SCORE)
    // Con el mismo parecido, primero el que no tiene otros nombres además de los dichos.
    .sort((a, b) => b.score - a.score || a.person.name.length - b.person.name.length);
}

/** El índice del que se nombró entre los mostrados, si es claramente uno ("Ximena Pérez" · "la Pérez"). */
export function pickByName(said: string, names: string[]): number | null {
  const scored = names.map((name, index) => ({ index, score: nameScore(said, name) })).sort((a, b) => b.score - a.score);
  if (!scored[0] || scored[0].score < 0.85) return null;
  return scored[1] && scored[0].score - scored[1].score < 0.1 ? null : scored[0].index;
}
