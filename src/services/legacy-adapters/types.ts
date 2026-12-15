import type { ApiRequestOptions } from '@/services/api';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

/** Lo que la página le pasó a `api.get/post/…` para la ruta vieja. */
export interface LegacyAdapterRequest {
    data?: unknown;
    params?: Record<string, string>;
    query?: Record<string, string>;
    responseType: 'json' | 'blob';
    options: ApiRequestOptions;
}

/**
 * Traduce una ruta vieja de n8n (la que usa la página, de `API_ROUTES`) a una o varias operaciones del REST
 * nuevo y devuelve **la misma forma de respuesta que la página ya usa** (decisión D2).
 */
export interface LegacyAdapter {
    /** operationId de la ruta /v1 (`users.list`). Se enciende solo si `GET /v1/meta` la anuncia. */
    operation: string;
    method: HttpMethod;
    /** La ruta vieja tal como la pasa la página: la plantilla de `API_ROUTES` (`/users/:id`) o un patrón. */
    route: string | RegExp;
    /** Workflow y nodos de n8n que reemplaza (para encontrarlo en las fichas del inventario). */
    replaces: string;
    handle(request: LegacyAdapterRequest): Promise<unknown>;
}
