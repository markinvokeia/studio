import { getEnabledOperations } from './capabilities';
import type { HttpMethod, LegacyAdapter } from './types';

export type { LegacyAdapter, LegacyAdapterRequest } from './types';

/**
 * Adaptadores de las rutas viejas ya migradas al REST nuevo (decisión D2, docs/backend-migration/05).
 *
 * `api.ts` pregunta acá antes de cada llamada: si la ruta tiene adaptador y el backend anuncia su operación
 * en `/v1/meta`, la atiende el adaptador (que llama a `/v1` y devuelve la forma de siempre); si no, la
 * llamada sigue a `/webhook` como hasta ahora. Cada módulo migrado agrega sus adaptadores a ADAPTERS.
 */
const ADAPTERS: LegacyAdapter[] = [
    // Ola 1 en adelante: ...authAdapters, ...
];

const exact = new Map<string, LegacyAdapter>();
const patterns: LegacyAdapter[] = [];

const keyOf = (method: HttpMethod, route: string) => `${method} ${route}`;

export function registerLegacyAdapter(adapter: LegacyAdapter): void {
    if (typeof adapter.route === 'string') {
        const key = keyOf(adapter.method, adapter.route);
        if (exact.has(key)) throw new Error(`Ya hay un adaptador para ${key}`);
        exact.set(key, adapter);
    } else {
        patterns.push(adapter);
    }
}

/** Solo para tests. */
export function clearLegacyAdapters(): void {
    exact.clear();
    patterns.length = 0;
}

export function findLegacyAdapter(method: HttpMethod, route: string): LegacyAdapter | null {
    return (
        exact.get(keyOf(method, route)) ??
        patterns.find((a) => a.method === method && (a.route as RegExp).test(route)) ??
        null
    );
}

/** El adaptador de la ruta, si existe y su operación está encendida; si no, `null` (va a n8n). */
export async function resolveLegacyAdapter(method: HttpMethod, route: string): Promise<LegacyAdapter | null> {
    const adapter = findLegacyAdapter(method, route);
    if (!adapter) return null;
    const enabled = await getEnabledOperations();
    return enabled.has(adapter.operation) ? adapter : null;
}

ADAPTERS.forEach(registerLegacyAdapter);
