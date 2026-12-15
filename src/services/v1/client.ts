import createClient, { type Client, type Middleware } from 'openapi-fetch';

import { getApiUrl } from '@/lib/runtime-config';
import type { ApiRequestOptions } from '@/services/api';
import { getAuthToken } from '@/services/auth-token';
import { createApiRequestError, createTimeoutError, errorMessageFrom } from '@/services/http-errors';

import type { paths } from './schema';

/**
 * Cliente del REST nuevo (/v1), tipado desde el OpenAPI del backend (`pnpm api:client` regenera
 * `schema.d.ts`). Lo usan los adaptadores de `src/services/legacy-adapters/`; las páginas no lo llaman
 * directo (decisión D2: las páginas no cambian).
 */
export type V1Client = Client<paths>;

const auth: Middleware = {
    onRequest({ request }) {
        const token = getAuthToken();
        if (token) request.headers.set('Authorization', `Bearer ${token}`);
        return request;
    },
};

let cached: { baseUrl: string; client: V1Client } | null = null;

/** El cliente para la URL del backend actual (`NEXT_PUBLIC_API_URL`; los paths ya incluyen `/v1`). */
export function v1Client(): V1Client {
    const baseUrl = getApiUrl();
    if (!cached || cached.baseUrl !== baseUrl) {
        // fetch se resuelve en cada llamada (no se captura al crear el cliente).
        const client = createClient<paths>({ baseUrl, cache: 'no-store', fetch: (request) => globalThis.fetch(request) });
        client.use(auth);
        cached = { baseUrl, client };
    }
    return cached.client;
}

interface FetchResult<T> {
    data?: T;
    error?: unknown;
    response: Response;
}

/**
 * Ejecuta una llamada del cliente con las mismas reglas que `api.ts`: `timeoutMs` (error `isTimeout`),
 * cancelación por `signal`, y los errores (RFC 9457) como el mismo `ApiRequestError` que ya manejan las
 * páginas (`message` = `detail`, más `status`, `code`, `requestId` y `problem`).
 */
export async function callV1<T>(
    run: (signal: AbortSignal | undefined) => Promise<FetchResult<T>>,
    options: ApiRequestOptions = {},
): Promise<T | null> {
    const { timeoutMs, signal } = options;
    const controller = timeoutMs || signal ? new AbortController() : null;
    let timedOut = false;
    const timeoutId = timeoutMs
        ? setTimeout(() => {
              timedOut = true;
              controller?.abort();
          }, timeoutMs)
        : undefined;
    const abortFromCaller = () => controller?.abort();
    if (signal) {
        if (signal.aborted) controller?.abort();
        else signal.addEventListener('abort', abortFromCaller, { once: true });
    }
    try {
        const { data, error, response } = await run(controller?.signal);
        if (!response.ok) {
            throw createApiRequestError(
                errorMessageFrom(error, `HTTP error! status: ${response.status}`),
                response.status,
                error ?? {},
            );
        }
        return data ?? null;
    } catch (error) {
        if (timedOut && timeoutMs) throw createTimeoutError(timeoutMs);
        throw error;
    } finally {
        if (timeoutId) clearTimeout(timeoutId);
        signal?.removeEventListener('abort', abortFromCaller);
    }
}
