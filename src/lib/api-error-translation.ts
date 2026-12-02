/**
 * Traducción de los errores del backend.
 *
 * Los flujos de n8n responden los errores con un código estable además del texto en español:
 *
 *     { code: 409, message: 'La orden no se puede confirmar: …', error_code: 'STUDY_ORDER_NO_ITEMS', params: { … } }
 *
 * El texto de cada `error_code` vive en `ApiErrors.<CODE>` de `src/messages/*.json`. La capa de
 * API (`api.ts`, `unwrap()` de los servicios) no tiene acceso a next-intl, así que el layout
 * registra acá un traductor con el idioma activo (`ApiErrorTranslatorInitializer`). Sin traductor,
 * o con un código que no tiene texto, se muestra el `message` del servidor como hasta ahora: los
 * flujos se pueden migrar de a uno.
 */

export type ApiErrorParams = Record<string, string | number | boolean | null | undefined>;

type ApiErrorTranslator = (code: string, params: ApiErrorParams) => string | null;

let translator: ApiErrorTranslator | null = null;

export function setApiErrorTranslator(fn: ApiErrorTranslator | null): void {
    translator = fn;
}

/** Código y parámetros de un cuerpo de error del backend (objeto suelto o primer elemento de un array). */
export function readApiErrorCode(body: unknown): { code: string; params: ApiErrorParams } | null {
    const payload = (Array.isArray(body) ? body[0] : body) as { error_code?: unknown; params?: unknown } | null | undefined;
    if (!payload || typeof payload !== 'object' || typeof payload.error_code !== 'string' || !payload.error_code) {
        return null;
    }
    const params = payload.params && typeof payload.params === 'object' ? (payload.params as ApiErrorParams) : {};
    return { code: payload.error_code, params };
}

/** Texto del error en el idioma activo, o `fallback` (el mensaje del servidor) si no hay traducción. */
export function localizeApiError(body: unknown, fallback: string): string {
    const parsed = readApiErrorCode(body);
    if (!parsed || !translator) return fallback;
    try {
        return translator(parsed.code, parsed.params) ?? fallback;
    } catch {
        return fallback;
    }
}
