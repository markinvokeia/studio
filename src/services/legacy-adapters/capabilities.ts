import { getApiUrl, getV1AdaptersOverride } from '@/lib/runtime-config';

/**
 * Qué operaciones del REST nuevo están encendidas, según `GET /v1/meta` del backend.
 *
 * - Contra n8n la ruta no existe: ninguna operación, todo sigue yendo a `/webhook` (solo cambia la URL).
 * - El backend apaga una operación con `V1_DISABLED_OPERATIONS` (vuelta atrás sin tocar el front).
 * - `NEXT_PUBLIC_V1_ADAPTERS`: `off` apaga todas; `-users.list,-x.y` apaga esas (freno de emergencia).
 *
 * Se consulta una vez y se guarda 5 minutos (1 minuto si falló), así que un apagado en el backend se ve
 * en las pestañas abiertas en ese plazo.
 */
const OK_TTL_MS = 5 * 60_000;
const FAIL_TTL_MS = 60_000;
const META_TIMEOUT_MS = 3_000;

interface Cache {
    baseUrl: string;
    until: number;
    operations: Promise<ReadonlySet<string>>;
}

let cache: Cache | null = null;
const NONE: ReadonlySet<string> = new Set();

export function applyOverride(operations: Iterable<string>, override: string): ReadonlySet<string> {
    const value = override.trim();
    if (value.toLowerCase() === 'off') return NONE;
    const disabled = new Set(
        value
            .split(',')
            .map((s) => s.trim())
            .filter((s) => s.startsWith('-'))
            .map((s) => s.slice(1)),
    );
    return new Set([...operations].filter((op) => !disabled.has(op)));
}

async function fetchOperations(baseUrl: string, entry: Cache): Promise<ReadonlySet<string>> {
    try {
        const response = await fetch(`${baseUrl}/v1/meta`, {
            cache: 'no-store',
            signal: AbortSignal.timeout(META_TIMEOUT_MS),
        });
        if (!response.ok) throw new Error(`meta ${response.status}`);
        const body = (await response.json()) as { api?: unknown; operations?: unknown };
        if (body?.api !== 'invokeia' || !Array.isArray(body.operations)) throw new Error('not the new backend');
        return new Set(body.operations.filter((op): op is string => typeof op === 'string'));
    } catch {
        entry.until = Date.now() + FAIL_TTL_MS;
        return NONE;
    }
}

export async function getEnabledOperations(): Promise<ReadonlySet<string>> {
    const override = getV1AdaptersOverride();
    if (override.toLowerCase() === 'off') return NONE;
    const baseUrl = getApiUrl();
    if (!cache || cache.baseUrl !== baseUrl || Date.now() > cache.until) {
        const entry: Cache = { baseUrl, until: Date.now() + OK_TTL_MS, operations: Promise.resolve(NONE) };
        entry.operations = fetchOperations(baseUrl, entry);
        cache = entry;
    }
    return applyOverride(await cache.operations, override);
}

/** Solo para tests: olvida lo consultado. */
export function resetCapabilitiesCache(): void {
    cache = null;
}
