import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { api, type ApiRequestError } from '@/services/api';
import { applyOverride, resetCapabilitiesCache } from '@/services/legacy-adapters/capabilities';
import { clearLegacyAdapters, registerLegacyAdapter } from '@/services/legacy-adapters';
import { callV1, v1Client } from '@/services/v1/client';

const API = 'http://api.test';

type Handler = (url: string, init: RequestInit | undefined, request?: Request) => Response;

function mockFetch(handler: Handler) {
    const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const request = input instanceof Request ? input : undefined;
        const url = request ? request.url : String(input);
        return handler(url, init, request);
    });
    vi.stubGlobal('fetch', fn);
    return fn;
}

const json = (body: unknown, status = 200, type = 'application/json') =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': type } });

const meta = (operations: string[]) => json({ api: 'invokeia', version: '0.1.0', operations });

beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_API_URL', API);
    vi.stubEnv('NEXT_PUBLIC_V1_ADAPTERS', '');
    resetCapabilitiesCache();
    clearLegacyAdapters();
    // Adaptador de prueba: la ruta vieja GET /pacientes pasa a /v1 y vuelve con la forma vieja.
    registerLegacyAdapter({
        operation: 'test.patients',
        method: 'GET',
        route: '/pacientes',
        replaces: 'Prueba',
        handle: async ({ options }) => {
            const body = await callV1((signal) => v1Client().GET('/v1/meta', { signal }), options);
            return { data: body?.operations ?? [], total: body?.operations.length ?? 0 };
        },
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe('adaptadores de rutas viejas', () => {
    it('contra el backend nuevo, la ruta migrada va a /v1 y devuelve la forma vieja', async () => {
        const fetch = mockFetch((url) => (url === `${API}/v1/meta` ? meta(['test.patients']) : json({}, 404)));
        await expect(api.get('/pacientes')).resolves.toEqual({ data: ['test.patients'], total: 1 });
        const urls = fetch.mock.calls.map(([input]) => (input instanceof Request ? input.url : String(input)));
        expect(urls.every((u) => u.startsWith(`${API}/v1/`))).toBe(true);
        expect(urls.some((u) => u.includes('/webhook/'))).toBe(false);
    });

    it('contra n8n (sin /v1/meta) todo sigue yendo a /webhook', async () => {
        const fetch = mockFetch((url) =>
            url.startsWith(`${API}/webhook/pacientes`) ? json([{ id: 1 }]) : new Response('Not Found', { status: 404 }),
        );
        await expect(api.get('/pacientes')).resolves.toEqual([{ id: 1 }]);
        const urls = fetch.mock.calls.map(([input]) => String(input instanceof Request ? input.url : input));
        expect(urls).toContain(`${API}/webhook/pacientes`);
    });

    it('si el backend apaga la operación, la ruta vuelve a n8n', async () => {
        mockFetch((url) => {
            if (url === `${API}/v1/meta`) return meta([]);
            if (url.startsWith(`${API}/webhook/pacientes`)) return json({ desde: 'n8n' });
            return json({}, 404);
        });
        await expect(api.get('/pacientes')).resolves.toEqual({ desde: 'n8n' });
    });

    it('rutas sin adaptador no consultan /v1/meta', async () => {
        const fetch = mockFetch(() => json({ ok: true }));
        await api.get('/otra-ruta');
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(String(fetch.mock.calls[0][0])).toBe(`${API}/webhook/otra-ruta`);
    });

    it('freno de emergencia en el front', async () => {
        expect([...applyOverride(['a.b', 'c.d'], '-a.b')]).toEqual(['c.d']);
        expect(applyOverride(['a.b'], 'off').size).toBe(0);
        vi.stubEnv('NEXT_PUBLIC_V1_ADAPTERS', 'off');
        const fetch = mockFetch((url) => (url.includes('/webhook/') ? json({ desde: 'n8n' }) : meta(['test.patients'])));
        await expect(api.get('/pacientes')).resolves.toEqual({ desde: 'n8n' });
        expect(fetch).toHaveBeenCalledTimes(1);
    });

    it('un error RFC 9457 de /v1 llega a la página como el ApiRequestError de siempre', async () => {
        mockFetch((url, _init, request) => {
            if (url === `${API}/v1/meta` && !request) return meta(['test.patients']);
            return json(
                { type: 'about:blank', title: 'Prohibido', status: 403, detail: 'Sin permiso para ver pacientes', code: 'auth.forbidden', request_id: 'r-9', message: 'Sin permiso para ver pacientes' },
                403,
                'application/problem+json',
            );
        });
        const error = (await api.get('/pacientes').catch((e: unknown) => e)) as ApiRequestError;
        expect(error.message).toBe('Sin permiso para ver pacientes');
        expect(error.status).toBe(403);
        expect(error.isHttpError).toBe(true);
        expect(error.code).toBe('auth.forbidden');
        expect(error.requestId).toBe('r-9');
    });

    it('el cliente /v1 manda el token del usuario', async () => {
        vi.stubGlobal('window', {});
        vi.stubGlobal('localStorage', { getItem: (k: string) => (k === 'token' ? 'tok-123' : null) });
        const seen: string[] = [];
        mockFetch((url, _init, request) => {
            if (request) seen.push(request.headers.get('Authorization') ?? '');
            return meta(['test.patients']);
        });
        await callV1((signal) => v1Client().GET('/v1/meta', { signal }));
        expect(seen).toEqual(['Bearer tok-123']);
    });

    it('api.ts usa el token explícito aunque la sesión local ya se haya borrado (logout)', async () => {
        vi.stubGlobal('window', {});
        vi.stubGlobal('localStorage', { getItem: () => null });
        const seen: string[] = [];
        mockFetch((url, init) => {
            if (url.endsWith('/v1/meta')) return new Response('', { status: 404 });
            seen.push(new Headers(init?.headers).get('Authorization') ?? '');
            return json({ ok: true });
        });
        await api.post('/api/auth/logout', {}, undefined, undefined, { token: 'tok-capturado' });
        await api.post('/api/auth/logout', {});
        expect(seen).toEqual(['Bearer tok-capturado', '']);
    });

    it('timeout del adaptador = el mismo error isTimeout de api.ts', async () => {
        mockFetch(() => meta(['test.patients']));
        vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
            if (!(input instanceof Request)) return Promise.resolve(meta(['test.patients']));
            // Como el fetch real: si la señal ya llegó abortada, rechaza en el acto.
            const aborted = () => new DOMException('aborted', 'AbortError');
            if (input.signal.aborted) return Promise.reject(aborted());
            return new Promise((_, reject) => input.signal.addEventListener('abort', () => reject(aborted())));
        });
        const error = (await api.get('/pacientes', undefined, undefined, { timeoutMs: 20 }).catch((e: unknown) => e)) as ApiRequestError;
        expect(error.isTimeout).toBe(true);
    });
});
