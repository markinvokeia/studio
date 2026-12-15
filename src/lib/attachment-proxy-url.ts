/**
 * Hosts que puede descargar `/api/attachment-proxy`. La ruta existe para abrir adjuntos de Google Drive
 * (que no se pueden incrustar directo); sin esta lista era un proxy abierto (SSRF): cualquiera podía hacer
 * que el servidor del front pidiera URLs internas o los metadatos de la nube.
 */
const ALLOWED_HOSTS = new Set(['drive.google.com', 'lh3.googleusercontent.com']);
/** Adonde redirige Drive al descargar (`uc?export=download` → drive.usercontent.google.com). */
const ALLOWED_REDIRECT_HOSTS = new Set(['drive.usercontent.google.com']);
const ALLOWED_REDIRECT_SUFFIX = '.googleusercontent.com';

/** La URL pedida, si es https y de un host permitido; si no, `null`. */
export function allowedAttachmentUrl(raw: string): URL | null {
    let url: URL;
    try {
        url = new URL(raw);
    } catch {
        return null;
    }
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    return ALLOWED_HOSTS.has(url.hostname) ? url : null;
}

/** El destino final (después de las redirecciones) también tiene que ser de Google. */
export function isAllowedFinalUrl(raw: string): boolean {
    try {
        const url = new URL(raw);
        return (
            url.protocol === 'https:' &&
            (ALLOWED_HOSTS.has(url.hostname) ||
                ALLOWED_REDIRECT_HOSTS.has(url.hostname) ||
                url.hostname.endsWith(ALLOWED_REDIRECT_SUFFIX))
        );
    } catch {
        return false;
    }
}
