/**
 * Las acciones de estado que el detalle abierto ofrece ahora mismo, para los comandos de voz
 * (commands/detail-status.ts). Sin React: el detalle las publica con useVoiceDetailActions y el
 * comando las lee al momento de correr, así la voz hace exactamente lo que harían sus botones (con
 * sus permisos, sus reglas por estado y sus diálogos).
 */

/**
 * `direct`: cambia el estado al toque (la voz pregunta antes "¿confirmo?").
 * `dialog`: abre el diálogo de siempre, donde se confirma o se completa el motivo.
 * `navigate`: lleva a otra pantalla (p. ej. la agenda para dar el turno).
 */
export type VoiceDetailActionMode = 'direct' | 'dialog' | 'navigate';

export interface VoiceDetailAction {
  /** Qué es, para la voz ('validate', 'arrive'…). Puede repetirse: una por cita. */
  key: string;
  /** Como dice el botón. */
  label: string;
  mode: VoiceDetailActionMode;
  /**
   * Hace lo mismo que el botón. Una promesa con `false` (o sin valor) avisa que no se aplicó: el
   * error ya lo mostró la pantalla.
   */
  run: () => unknown;
  /** Está a la vista pero no se puede usar: por qué. */
  disabledReason?: string;
}

export interface VoiceDetailTarget {
  /** Qué registro es (id): dos fuentes del mismo detalle se juntan. */
  targetId: string;
  /** Cómo se lo nombra en la tarjeta y en voz alta ("la orden OE-2026-000014"). */
  title: string;
  actions: VoiceDetailAction[];
}

interface Entry extends VoiceDetailTarget {
  at: number;
}

const sources = new Map<string, Map<string, Entry>>();
let clock = 0;

/** Publica (o con null, retira) las acciones de una parte del detalle. */
export function setVoiceDetailSource(domain: string, sourceId: string, target: VoiceDetailTarget | null) {
  let byDomain = sources.get(domain);
  if (!target) {
    byDomain?.delete(sourceId);
    return;
  }
  if (!byDomain) {
    byDomain = new Map();
    sources.set(domain, byDomain);
  }
  const previous = byDomain.get(sourceId);
  // Las mismas acciones de nuevo no cuentan como "el último detalle abierto".
  byDomain.set(sourceId, { ...target, at: previous?.targetId === target.targetId ? previous.at : ++clock });
}

/** El detalle abierto más reciente del módulo, con las acciones de todas sus partes. */
export function getVoiceDetail(domain: string): VoiceDetailTarget | null {
  const entries = Array.from(sources.get(domain)?.values() ?? []);
  if (entries.length === 0) return null;
  const latest = entries.reduce((a, b) => (b.at > a.at ? b : a));
  const same = entries.filter((e) => e.targetId === latest.targetId);
  return {
    targetId: latest.targetId,
    title: same.find((e) => e.title)?.title ?? latest.title,
    actions: same.flatMap((e) => e.actions),
  };
}
