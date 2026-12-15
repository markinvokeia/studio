import { getWebhookBaseUrl } from '@/lib/runtime-config';
import { getAuthToken } from '@/services/auth-token';
import {
    createApiRequestError,
    createTimeoutError,
    errorMessageFrom,
    readErrorBody,
    type ApiRequestError,
} from '@/services/http-errors';
import { resolveLegacyAdapter } from '@/services/legacy-adapters';
import { isSessionRejected, notifySessionExpired } from '@/services/session-events';

export type { ApiRequestError } from '@/services/http-errors';

/** Suggested `timeoutMs` values: CRUD mutations vs. AI flows, exports and bulk operations. */
export const REQUEST_TIMEOUT_MS = {
    mutation: 30_000,
    longRunning: 300_000,
} as const;

export interface ApiRequestOptions {
    /** Aborts the request and throws a timeout error (`isTimeoutError`) after this many ms. */
    timeoutMs?: number;
    /** Caller-controlled cancellation (e.g. component unmount, superseded search). */
    signal?: AbortSignal;
    /** Token a usar en lugar del guardado (el logout lo captura antes de borrar la sesión local). */
    token?: string;
}

/**
 * True when the request was aborted by `timeoutMs`. The backend may still have processed it,
 * so after a timeout on a mutation, refresh data instead of blindly retrying.
 */
export const isTimeoutError = (error: unknown): boolean =>
    !!error && typeof error === 'object' && (error as ApiRequestError).isTimeout === true;

/** True when the request was cancelled through the caller's `signal`. Usually safe to ignore. */
export const isAbortError = (error: unknown): boolean =>
    error instanceof DOMException && error.name === 'AbortError';

const buildUrl = (endpoint: string, params?: Record<string, string>, query?: Record<string, string>): string => {
    let url = endpoint;
    if (params) {
        Object.keys(params).forEach(key => {
            url = url.replace(`:${key}`, params[key]);
        });
    }
    url = getWebhookBaseUrl() + url;
    if (query) {
        const searchParams = new URLSearchParams(query);
        url += '?' + searchParams.toString();
    }
    return url;
};

const apiRequest = async (
    method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH',
    endpoint: string,
    data?: any,
    params?: Record<string, string>,
    query?: Record<string, string>,
    responseType: 'json' | 'blob' = 'json',
    options: ApiRequestOptions = {}
): Promise<any> => {
    // Ruta vieja ya migrada: la atiende el REST nuevo (/v1) a través de su adaptador, que devuelve la misma
    // forma que la página ya usa. Solo si el backend la anuncia en /v1/meta (contra n8n: nunca).
    const adapter = await resolveLegacyAdapter(method, endpoint);
    if (adapter) {
        return adapter.handle({ data, params, query, responseType, options });
    }

    const token = options.token ?? getAuthToken();
    const url = buildUrl(endpoint, params, query);

    const headers: Record<string, string> = {
        'Accept': 'application/json',
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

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

    const config: RequestInit = {
        method,
        headers,
        mode: 'cors',
        cache: 'no-store',
        signal: controller?.signal,
    };

    if (data && (method === 'POST' || method === 'PUT' || method === 'DELETE' || method === 'PATCH')) {
        if (data instanceof FormData) {
            config.body = data;
        } else {
            headers['Content-Type'] = 'application/json';
            config.body = JSON.stringify(data);
        }
    }

    try {
        const response = await fetch(url, config);
        if (!response.ok) {
            // Cuerpo de error de n8n ({ message } / { error } / [{ message }]) o del backend nuevo (RFC 9457:
            // { detail, title, code, request_id, errors }). La página recibe el mismo ApiRequestError.
            const { data: errorData, text: errorText } = await readErrorBody(response);
            // Token vencido o inválido: AuthContext cierra la sesión y lleva al login (U4).
            if (token && isSessionRejected(response.status, errorText)) {
                notifySessionExpired(token);
            }
            const fallback = response.status === 400 ? 'Validation error' : `HTTP error! status: ${response.status}`;
            const body = response.status === 400 && Array.isArray(errorData) ? {} : errorData;
            throw createApiRequestError(errorMessageFrom(body, fallback), response.status, errorData);
        }
        if (responseType === 'blob') {
            return await response.blob();
        }
        // Check if response has content before parsing as JSON
        const text = await response.text();
        if (!text.trim()) {
            return null; // Return null for empty responses
        }
        try {
            return JSON.parse(text);
        } catch (jsonError) {
            console.error('Failed to parse JSON response:', jsonError, 'Response text:', text);
            throw new Error('Invalid JSON response from server');
        }
    } catch (error) {
        if (timedOut && timeoutMs) {
            console.error('API request timed out:', method, endpoint);
            throw createTimeoutError(timeoutMs);
        }
        if (isAbortError(error)) {
            throw error;
        }
        const apiError = error as ApiRequestError;
        if (!apiError.isHttpError || (apiError.status !== undefined && apiError.status >= 500)) {
            console.error('API request failed:', error);
        }
        throw error;
    } finally {
        if (timeoutId) clearTimeout(timeoutId);
        signal?.removeEventListener('abort', abortFromCaller);
    }
};

export const api = {
    get: (endpoint: string, query?: Record<string, string>, params?: Record<string, string>, options?: ApiRequestOptions) =>
        apiRequest('GET', endpoint, undefined, params, query, 'json', options),

    getBlob: (endpoint: string, query?: Record<string, string>, params?: Record<string, string>, options?: ApiRequestOptions) =>
        apiRequest('GET', endpoint, undefined, params, query, 'blob', options),

    post: (endpoint: string, data: any, params?: Record<string, string>, query?: Record<string, string>, options?: ApiRequestOptions) =>
        apiRequest('POST', endpoint, data, params, query, 'json', options),

    postBlob: (endpoint: string, data: any, params?: Record<string, string>, query?: Record<string, string>, options?: ApiRequestOptions) =>
        apiRequest('POST', endpoint, data, params, query, 'blob', options),

    put: (endpoint: string, data: any, params?: Record<string, string>, query?: Record<string, string>, options?: ApiRequestOptions) =>
        apiRequest('PUT', endpoint, data, params, query, 'json', options),

    patch: (endpoint: string, data: any, params?: Record<string, string>, query?: Record<string, string>, options?: ApiRequestOptions) =>
        apiRequest('PATCH', endpoint, data, params, query, 'json', options),

    delete: (endpoint: string, data?: any, params?: Record<string, string>, query?: Record<string, string>, options?: ApiRequestOptions) =>
        apiRequest('DELETE', endpoint, data, params, query, 'json', options),

    getExchangeRateHistory: (query?: {
        start_date?: string;
        end_date?: string;
        page?: number;
        limit?: number;
    }) => {
        const queryParams: Record<string, string> = {};
        if (query?.start_date) queryParams.start_date = query.start_date;
        if (query?.end_date) queryParams.end_date = query.end_date;
        if (query?.page !== undefined) queryParams.page = query.page.toString();
        if (query?.limit !== undefined) queryParams.limit = query.limit.toString();

        return apiRequest('GET', '/cotizaciones-history', undefined, undefined, Object.keys(queryParams).length > 0 ? queryParams : undefined);
    },
};

export default api;
