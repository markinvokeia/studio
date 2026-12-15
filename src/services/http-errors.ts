import type { ProblemDetails } from '@/lib/types';

/** Error de una llamada al backend: misma forma venga de n8n (`/webhook`) o del REST nuevo (`/v1`). */
export interface ApiRequestError extends Error {
    status?: number;
    data?: unknown;
    isHttpError?: boolean;
    isTimeout?: boolean;
    /** Si el backend respondió RFC 9457 (backend nuevo): el problema completo. */
    problem?: ProblemDetails;
    /** Código estable del error (`problem.code`), si lo hay. */
    code?: string;
    /** Id del request para buscarlo en los logs y en el registro de ejecución del backend. */
    requestId?: string;
}

export const createApiRequestError = (message: string, status: number, data: unknown): ApiRequestError => {
    const error = new Error(message) as ApiRequestError;
    error.status = status;
    error.data = data;
    error.isHttpError = true;
    const problem = asProblem(data);
    if (problem) {
        error.problem = problem;
        error.code = problem.code;
        error.requestId = problem.request_id;
    }
    return error;
};

export const createTimeoutError = (timeoutMs: number): ApiRequestError => {
    const error = new Error(`Request timed out after ${timeoutMs}ms`) as ApiRequestError;
    error.isTimeout = true;
    return error;
};

/** El cuerpo es un problema RFC 9457 del backend nuevo (tiene `status` y `title` o `detail`). */
export const asProblem = (data: unknown): ProblemDetails | undefined => {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined;
    const d = data as Record<string, unknown>;
    if (typeof d.status !== 'number' || (typeof d.title !== 'string' && typeof d.detail !== 'string')) return undefined;
    return d as ProblemDetails;
};

/** Mensaje legible de un cuerpo de error: RFC 9457 (`detail`/`title`) o las formas de n8n (`message`/`error`). */
export const errorMessageFrom = (data: unknown, fallback: string): string => {
    if (Array.isArray(data)) {
        const first = data[0] as Record<string, unknown> | undefined;
        if (typeof first?.message === 'string' && first.message) return first.message;
        if (typeof first?.error === 'string' && first.error) return first.error;
        return fallback;
    }
    if (!data || typeof data !== 'object') return fallback;
    const d = data as Record<string, unknown>;
    for (const key of ['message', 'detail', 'error', 'title'] as const) {
        if (typeof d[key] === 'string' && d[key]) return d[key] as string;
    }
    return fallback;
};

/** Cuerpo de una respuesta de error: el texto tal cual y, si es JSON, ya parseado (si no, `{}`). */
export const readErrorBody = async (response: Response): Promise<{ data: unknown; text: string }> => {
    const text = await response.text();
    try {
        return { data: text.trim() ? JSON.parse(text) : {}, text };
    } catch {
        return { data: {}, text };
    }
};
