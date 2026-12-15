/**
 * Sesión rechazada por el backend (token vencido, inválido o revocado): la detectan `api.ts` y el cliente
 * `/v1`, y la atiende `AuthContext`, que cierra la sesión y lleva al login. Corrección de seguridad U4
 * (docs/backend-migration/03): el token ahora vence, y el front tiene que salir solo cuando pasa.
 */
const EVENT = 'invokeia:session-expired';
const RETURN_TO_KEY = 'auth:return-to';

/**
 * Respuestas que significan «este token no sirve» (no «no tenés permiso»):
 * - 401 (n8n sin token; backend nuevo con token inválido o vencido).
 * - 403 de n8n con el texto plano de su validación JWT (`jwt expired`, `invalid signature`…). Los 403 de
 *   permisos de n8n son JSON, no entran acá.
 */
const N8N_AUTH_TEXT =
    /^\s*(jwt (expired|malformed|must be provided|signature is required|not active)|invalid (signature|token|algorithm)|no token provided|authorization (data is wrong|is required))/i;

export function isSessionRejected(status: number, bodyText: string): boolean {
    if (status === 401) return true;
    return status === 403 && N8N_AUTH_TEXT.test(bodyText);
}

let lastNotifiedToken: string | null = null;

/** Avisa una sola vez por token (varias llamadas fallan juntas al vencer). */
export function notifySessionExpired(token: string): void {
    if (typeof window === 'undefined' || token === lastNotifiedToken) return;
    lastNotifiedToken = token;
    window.dispatchEvent(new CustomEvent(EVENT));
}

export function onSessionExpired(handler: () => void): () => void {
    if (typeof window === 'undefined') return () => {};
    window.addEventListener(EVENT, handler);
    return () => window.removeEventListener(EVENT, handler);
}

/** Ruta en la que estaba el usuario cuando venció la sesión, para volver ahí después del login. */
export function rememberReturnTo(path: string): void {
    if (typeof window === 'undefined') return;
    try {
        sessionStorage.setItem(RETURN_TO_KEY, path);
    } catch {
        // sessionStorage no disponible: se vuelve al inicio.
    }
}

export function consumeReturnTo(): string | null {
    if (typeof window === 'undefined') return null;
    try {
        const path = sessionStorage.getItem(RETURN_TO_KEY);
        sessionStorage.removeItem(RETURN_TO_KEY);
        // Solo rutas internas de la app.
        return path && path.startsWith('/') && !path.startsWith('//') ? path : null;
    } catch {
        return null;
    }
}
