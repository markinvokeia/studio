/**
 * Licencias del lado del servidor (corrección de seguridad U6, docs/backend-migration/03).
 *
 * Antes la clave de cifrado (NEXT_PUBLIC_LICENSE_KEY) y la contraseña maestra (NEXT_PUBLIC_MASTER_SEC)
 * llegaban al navegador: cualquiera podía descifrarlas del HTML y generarse una licencia. Ahora solo las
 * leen las rutas /api/license/* en el servidor de Next. Se aceptan los nombres viejos para no romper los
 * despliegues mientras se renombran a LICENSE_KEY y LICENSE_MASTER_SEC (sin NEXT_PUBLIC_).
 */
import { createHash, timingSafeEqual } from 'node:crypto';

import { getApiUrl } from '@/lib/runtime-config';

export function serverLicenseKey(): string {
    return (process.env.LICENSE_KEY || process.env.NEXT_PUBLIC_LICENSE_KEY || '').trim();
}

export function serverMasterSec(): string {
    return (process.env.LICENSE_MASTER_SEC || process.env.NEXT_PUBLIC_MASTER_SEC || '').trim();
}

/** Comparación en tiempo constante (sobre los sha256, para no filtrar el largo). */
export function safeEqual(a: string, b: string): boolean {
    const ha = createHash('sha256').update(a).digest();
    const hb = createHash('sha256').update(b).digest();
    return timingSafeEqual(ha, hb);
}

interface AuthMe {
    roles_and_permissions?: Array<{ permissions?: Array<{ code?: string }> }>;
}

/**
 * Permisos del usuario del token, preguntándole al backend (/auth/me), o `null` si el token no sirve.
 * El servidor de Next no tiene el secreto del JWT: la validación la hace quien lo emitió.
 */
export async function sessionPermissions(authorization: string | null): Promise<string[] | null> {
    if (!authorization || !/^Bearer\s+\S+/i.test(authorization)) return null;
    try {
        const response = await fetch(`${getApiUrl()}/webhook/auth/me`, {
            headers: { Authorization: authorization, Accept: 'application/json' },
            cache: 'no-store',
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) return null;
        const me = (await response.json()) as AuthMe;
        return (me.roles_and_permissions ?? []).flatMap((r) => (r.permissions ?? []).map((p) => p.code ?? ''));
    } catch {
        return null;
    }
}

/** Freno a la fuerza bruta de la contraseña maestra: 5 intentos fallidos por IP cada 15 minutos. */
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60_000;

export function tooManyFailures(ip: string): boolean {
    const entry = failures.get(ip);
    if (!entry || entry.until < Date.now()) return false;
    return entry.count >= MAX_FAILURES;
}

export function recordFailure(ip: string): void {
    const now = Date.now();
    const entry = failures.get(ip);
    if (!entry || entry.until < now) failures.set(ip, { count: 1, until: now + WINDOW_MS });
    else entry.count += 1;
}

export function clientIp(request: Request): string {
    return (request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local';
}
