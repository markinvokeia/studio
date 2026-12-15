import { API_ROUTES } from '@/constants/routes';
import { normalizeApiResponse } from '@/lib/api-utils';
import { MiscellaneousCategory, Service, UserServicesEntry } from '@/lib/types';
import { api, REQUEST_TIMEOUT_MS } from './api';
import { getClinicCurrency } from '@/stores/clinic-info-store';

export interface ServicesResponse {
    items: Service[];
    total: number;
    total_pages: number;
}

export interface GetServicesParams {
    is_sales?: boolean;
    search?: string;
    page?: number;
    limit?: number;
    /** true: solo trabajos de laboratorio; false: solo los que no lo son. */
    is_lab?: boolean;
}

/**
 * Obtiene servicios desde la API
 * @param params - Parámetros de filtrado y paginación
 * @returns Lista de servicios con metadatos de paginación
 */
export async function getServices(params: GetServicesParams = {}): Promise<ServicesResponse> {
    try {
        const queryParams: Record<string, string> = {};

        if (params.is_sales !== undefined) {
            queryParams.is_sales = String(params.is_sales);
        }

        if (params.search) {
            queryParams.search = params.search;
        }

        if (params.page) {
            queryParams.page = String(params.page);
        }

        if (params.limit) {
            queryParams.limit = String(params.limit);
        }

        if (params.is_lab !== undefined) {
            queryParams.is_lab = String(params.is_lab);
        }

        // Fuera de los catálogos de Ventas/Compras el resto de la app solo debe ver
        // servicios activos, así que el filtro se fuerza aquí y no es configurable.
        // Esas dos pantallas consultan el endpoint directamente con su propio filtro.
        queryParams.is_active = 'true';

        const data = await api.get(API_ROUTES.SERVICES, queryParams);

        // El endpoint retorna un array con la estructura [response]
        // normalizeApiResponse ahora maneja correctamente este formato
        const normalized = normalizeApiResponse(data);

        // normalizeApiResponse devuelve: { items: [...], total: X }
        const items = (normalized.items || []) as Service[];
        const total = normalized.total || 0;
        const total_pages = Math.ceil(total / (params.limit || 50)) || 1;

        // Mapear los servicios para asegurar que id sea string
        const mappedServices = items.map((service: any) => ({
            ...service,
            id: String(service.id),
            currency: service.currency || getClinicCurrency(),
            category_id: service.category_id ? String(service.category_id) : undefined,
            category_name: service.category_name || service.category || '',
        }));

        return {
            items: mappedServices,
            total,
            total_pages,
        };
    } catch (error) {
        console.error('Failed to fetch services:', error);
        return { items: [], total: 0, total_pages: 1 };
    }
}

/**
 * Obtiene servicios de venta (clínica)
 */
export async function getSalesServices(params: Omit<GetServicesParams, 'is_sales'> = {}): Promise<ServicesResponse> {
    return getServices({ ...params, is_sales: true });
}

const CATALOG_FIRST_LOAD = 500;

/**
 * Catálogo completo, sin importar cuántos servicios tenga. Usarlo cuando la pantalla filtra
 * o resuelve ids en memoria: con un límite fijo, lo que queda afuera desaparece sin error.
 *
 * Si no entra en la primera carga se pide entero de una vez: el endpoint ordena por fecha de
 * alta, que tiene empates (importaciones), y paginar podría saltear o repetir filas.
 */
export async function getAllServices(params: Omit<GetServicesParams, 'page' | 'limit'> = {}): Promise<Service[]> {
    const first = await getServices({ ...params, limit: CATALOG_FIRST_LOAD });
    if (first.total <= first.items.length) return first.items;
    const all = await getServices({ ...params, limit: first.total });
    return all.items.length > 0 ? all.items : first.items;
}

/**
 * Prende o apaga la agenda online de un servicio.
 *
 * Endpoint propio porque `/catalogoservicios/upsert` no persiste
 * `bookable_online`: este es el único escritor de esa columna. Se llama siempre
 * al crear un servicio, y al editar **sólo si el flag cambió** — ver
 * `src/app/[locale]/sales/services/page.tsx`.
 *
 * Nunca lanza: devuelve `false` si no se pudo aplicar. Quien llama ya guardó el
 * servicio, así que el fallo se avisa sin deshacer lo que sí se guardó.
 */
export async function setServiceBookableOnline(serviceId: string, bookableOnline: boolean): Promise<boolean> {
    if (!serviceId) return false;
    try {
        const response = await api.post(
            API_ROUTES.SERVICE_BOOKABLE_ONLINE,
            { service_id: Number(serviceId), bookable_online: bookableOnline },
            undefined,
            undefined,
            { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
        );
        const result = Array.isArray(response) ? (response[0]?.json ?? response[0]) : response;
        if (result?.error || (result?.code && result.code >= 400)) return false;
        return true;
    } catch (error) {
        console.error('Failed to update the online booking flag:', error);
        return false;
    }
}

/**
 * Marca o desmarca un servicio como trabajo de laboratorio.
 *
 * Igual que `setServiceBookableOnline`: endpoint propio porque
 * `/catalogoservicios/upsert` no persiste `is_lab`. Se llama al crear un
 * servicio, y al editar **sólo si el flag cambió**.
 *
 * `labCategoryId` (script 170): `undefined` no la toca; `null` la borra. Sin
 * `is_lab` el backend la borra siempre.
 *
 * Nunca lanza: devuelve `false` si no se pudo aplicar.
 */
export async function setServiceIsLab(serviceId: string, isLab: boolean, labCategoryId?: string | null): Promise<boolean> {
    if (!serviceId) return false;
    try {
        const response = await api.post(
            API_ROUTES.SERVICE_LAB_WORK,
            {
                service_id: Number(serviceId),
                is_lab: isLab,
                ...(labCategoryId !== undefined ? { lab_category_id: labCategoryId } : {}),
            },
            undefined,
            undefined,
            { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
        );
        const result = Array.isArray(response) ? (response[0]?.json ?? response[0]) : response;
        if (result?.error || (result?.code && result.code >= 400)) return false;
        return true;
    } catch (error) {
        console.error('Failed to update the lab work flag:', error);
        return false;
    }
}

export interface QuickSalesServiceInput {
    name: string;
    categoryId: string;
    categoryName: string;
    price: number;
    durationMinutes: number;
}

/**
 * Alta rápida de un servicio de venta (lo mínimo del formulario de Ventas → Servicios:
 * nombre, categoría, precio y duración, en la moneda de la clínica). Mismo endpoint que esa
 * pantalla; `is_lab` y demás flags van aparte (ver `setServiceIsLab`). Devuelve el id nuevo,
 * o `null` si el backend no lo devolvió (el servicio igual quedó creado). Lanza si falla.
 */
export async function createSalesService(input: QuickSalesServiceInput): Promise<string | null> {
    const response = await api.post(
        API_ROUTES.PURCHASES.SERVICES_UPSERT,
        {
            name: input.name.trim(),
            category_id: input.categoryId,
            category: input.categoryName,
            price: input.price,
            currency: getClinicCurrency(),
            duration_minutes: input.durationMinutes,
            description: '',
            indications: '',
            color: '',
            is_active: true,
            service_type: 'single',
            treatment_steps: [],
            is_sales: true,
        },
        undefined,
        undefined,
        { timeoutMs: REQUEST_TIMEOUT_MS.mutation },
    );
    // n8n devuelve indistintamente `{...}`, `[{...}]` o `[{ json: {...} }]`.
    const row: any = Array.isArray(response) ? (response[0]?.json ?? response[0]) : response;
    if (row?.error || (typeof row?.code === 'number' && row.code >= 400)) {
        throw new Error(row.message || row.error || 'Failed to save service');
    }
    const id = row?.id ?? row?.service_id ?? row?.data?.id ?? row?.service?.id;
    return id != null && String(id).trim() ? String(id) : null;
}

/** Categorías de ingreso (las de los servicios de venta). */
export async function getIncomeCategories(): Promise<MiscellaneousCategory[]> {
    const data = await api.get(API_ROUTES.PURCHASES.MISC_CATEGORIES, { limit: '1000', type: 'income' });
    return normalizeApiResponse<any>(data).items
        .filter((c: any) => c?.id != null)
        .map((c: any) => ({ ...c, id: String(c.id), type: c.category_type || c.type }));
}

/**
 * Obtiene los servicios de venta que corresponden a los IDs indicados.
 * Útil para resolver IDs detectados por la IA sin depender del catálogo en memoria.
 */
export async function fetchServicesByIds(ids: string[]): Promise<Service[]> {
    if (ids.length === 0) return [];
    const idSet = new Set(ids.map(String));
    const pick = (items: Service[]) => items.filter((s) => idSet.has(String(s.id)));

    // Con la primera carga suele alcanzar; solo si falta alguno se pide el resto.
    const { items, total } = await getSalesServices({ limit: CATALOG_FIRST_LOAD });
    const found = pick(items);
    if (found.length === idSet.size || total <= items.length) return found;
    return pick(await getAllServices({ is_sales: true }));
}

/**
 * Obtiene servicios de compra (proveedores)
 */
export async function getPurchaseServices(params: Omit<GetServicesParams, 'is_sales'> = {}): Promise<ServicesResponse> {
    return getServices({ ...params, is_sales: false });
}

/**
 * Obtiene servicios asignados a un doctor/usuario específico
 */
export async function getUserServices(userId: string): Promise<Service[]> {
    try {
        const data = await api.get(API_ROUTES.USER_SERVICES, { user_id: userId });
        const userServicesData = Array.isArray(data) ? data : (data.user_services || data.data || []);
        return userServicesData.map((s: any) => ({
            ...s,
            id: String(s.id),
            currency: s.currency || getClinicCurrency(),
        }));
    } catch (error) {
        console.error('Failed to fetch user services:', error);
        return [];
    }
}

/**
 * Obtiene servicios asignados a múltiples doctores/usuarios en una sola petición
 * @param userIds - Lista de IDs de usuarios
 * @returns Map con user_id como clave y sus servicios como valor
 */
export async function getUsersServicesBatch(userIds: string[]): Promise<Map<string, Service[]>> {
    const serviceMap = new Map<string, Service[]>();
    if (userIds.length === 0) return serviceMap;

    try {
        const data = await api.get(API_ROUTES.USERS_SERVICES, {
            users_ids: userIds.join(','),
        });

        const entries: UserServicesEntry[] = Array.isArray(data) ? data : (data.data || []);

        for (const entry of entries) {
            const services = (entry.services || []).map((s: any) => ({
                ...s,
                id: String(s.id),
                currency: s.currency || getClinicCurrency(),
                duration_minutes: s.duration_minutes || 30,
            }));
            serviceMap.set(String(entry.user_id), services);
        }

        // Asegurar que todos los userIds solicitados tengan una entrada (aunque sea vacía)
        for (const userId of userIds) {
            const key = String(userId);
            if (!serviceMap.has(key)) {
                serviceMap.set(key, []);
            }
        }

        return serviceMap;
    } catch (error) {
        console.error('Failed to fetch users services batch:', error);
        // Retornar map vacío con entradas para cada userId
        for (const userId of userIds) {
            serviceMap.set(userId, []);
        }
        return serviceMap;
    }
}
