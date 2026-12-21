// Colores del visor por número FDI: el mismo diente tiene el mismo color en el CBCT, en el STL y en las raíces.

/** Color por cuadrante, más claro hacia los molares (raíz: la misma tonalidad, más oscura). */
export function toothColor(fdi: number, root = false): string {
  const hue = [0, 200, 140, 30, 280][Math.floor(fdi / 10)] ?? 0;
  return root ? `hsl(${hue} 45% ${34 + (fdi % 10) * 2}%)` : `hsl(${hue} 70% ${52 + (fdi % 10) * 3}%)`;
}

export const GINGIVA_COLOR = '#d9a3a0';
