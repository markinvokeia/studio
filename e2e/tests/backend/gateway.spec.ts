import { test, expect, type Response } from '../../fixtures/test.fixture';

/**
 * Backend local (apps/api): el front habla solo con el backend y nunca directo con n8n.
 * Corre únicamente en modo local (`pnpm test:e2e:local`, o con `pnpm dev:local` levantado);
 * en modo n8n se saltea.
 *
 * Cada respuesta del backend trae `X-Served-By`: `api` si la atendió Python, `n8n` si se reenvió.
 */
const LOCAL_API = 'http://localhost:8000';
const isLocalMode = (process.env.NEXT_PUBLIC_API_URL || '').startsWith(LOCAL_API);

test.describe('Backend local · gateway', () => {
  test.skip(!isLocalMode, 'Solo en modo local (NEXT_PUBLIC_API_URL=http://localhost:8000)');

  const pages = ['/', '/appointments', '/patients', '/sales/quotes', '/config/clinics'];

  for (const route of pages) {
    test(`${route}: todas las llamadas a la API pasan por el backend local`, async ({ page }) => {
      const apiResponses: Response[] = [];
      const directToN8n: string[] = [];
      page.on('response', (res) => {
        const url = res.url();
        if (url.includes('/webhook/')) {
          if (url.startsWith(LOCAL_API)) apiResponses.push(res);
          else directToN8n.push(url);
        }
      });

      await page.goto(route, { waitUntil: 'load' });
      // No se usa 'networkidle': la app mantiene abierta la conexión SSE de eventos.
      // Se deja una ventana fija para que la página haga sus llamadas iniciales.
      await page.waitForTimeout(6_000);

      expect(directToN8n, 'llamadas que no pasaron por el backend local').toEqual([]);
      expect(apiResponses.length, 'la página no llamó a la API').toBeGreaterThan(0);
      for (const res of apiResponses) {
        if (res.request().method() === 'OPTIONS') continue;
        const servedBy = res.headers()['x-served-by'];
        expect(servedBy, `sin X-Served-By: ${res.url()}`).toBeTruthy();
        expect(['api', 'n8n', 'n8n (forzado)']).toContain(servedBy);
        expect(res.status(), `error 5xx en ${res.url()}`).toBeLessThan(500);
      }
    });
  }
});
