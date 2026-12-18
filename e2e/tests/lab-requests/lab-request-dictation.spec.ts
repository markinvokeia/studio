import { type Page } from '@playwright/test';

import { test, expect } from '../../fixtures/test.fixture';

/**
 * Dictado al crear una solicitud de laboratorio, en la pantalla real.
 *
 *   pnpm exec playwright test e2e/tests/lab-requests/lab-request-dictation.spec.ts --project=chromium
 *
 * El reconocimiento de voz se reemplaza por uno falso que "escucha" lo que el test pone en
 * window.__voiceQueue. El catálogo se lee de DEV (Corona, Contención…); cualquier escritura de
 * solicitudes se corta y hace fallar la prueba: el dictado nunca guarda.
 */

function fakeSpeechRecognition() {
  const w = window as unknown as { __voiceQueue: string[][]; __listening: number; webkitSpeechRecognition: unknown; SpeechRecognition?: unknown };
  w.__voiceQueue = [];
  w.__listening = 0;
  class FakeRecognition {
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: unknown) => void) | null = null;
    onend: ((e: unknown) => void) | null = null;
    private timer: ReturnType<typeof setInterval> | null = null;
    private ended = false;
    start() {
      w.__listening++;
      this.timer = setInterval(() => {
        const versions = w.__voiceQueue.shift();
        if (!versions) return;
        const result = Object.assign(versions.map((transcript) => ({ transcript })), { isFinal: true });
        this.onresult?.({ resultIndex: 0, results: [result] });
      }, 50);
    }
    stop() { setTimeout(() => this.end(), 20); }
    abort() { this.end(); }
    private end() {
      if (this.ended) return;
      this.ended = true;
      w.__listening--;
      if (this.timer) clearInterval(this.timer);
      this.onend?.({});
    }
  }
  w.SpeechRecognition = undefined;
  w.webkitSpeechRecognition = FakeRecognition;
}

const say = (page: Page, ...versions: string[]) => page.evaluate((v) => { (window as unknown as { __voiceQueue: string[][] }).__voiceQueue.push(v); }, versions);

test.describe('Solicitudes de laboratorio: dictado', () => {
  const writes: string[] = [];

  test.beforeEach(async ({ page }) => {
    writes.length = 0;
    await page.addInitScript(fakeSpeechRecognition);
    await page.route(/\/lab-requests\/(save|status|assign|attachments\/)/, async (route) => {
      if (route.request().method() === 'OPTIONS') return route.continue();
      writes.push(route.request().url());
      return route.abort();
    });
    await page.route(/\/(notifications|reminders)(\?.*)?$/, (route) => (
      route.request().method() === 'GET' ? route.fulfill({ json: [] }) : route.continue()));
    await page.goto('/es/lab-requests');
    await page.getByRole('button', { name: 'Nueva solicitud' }).first().click();
    await expect(page.getByRole('button', { name: 'Dictar' })).toBeEnabled({ timeout: 30_000 });
  });
  test.afterEach(() => { expect(writes).toEqual([]); });

  test('completa pedido y trabajos, pregunta lo dudoso y deshace', async ({ page }) => {
    const bar = page.getByTestId('lab-request-dictation');
    const result = page.getByTestId('lab-request-dictation-result');
    const field = (name: string) => page.locator(`[data-lab-field="${name}"]`);

    await page.getByRole('button', { name: 'Dictar' }).click();
    await expect(bar).toContainText('Escuchando');

    // Datos del pedido, en el paso Pedido.
    await say(page, 'llegó por WhatsApp');
    await expect(field('channel')).toContainText('WhatsApp');
    await say(page, 'recibido en el laboratorio');
    await expect(field('sede')).toContainText('Laboratorio');

    // Un producto lleva al trabajo, con sus especificaciones en cascada y las piezas.
    await say(page, 'corona de zirconio sobre implante straumann en la 36');
    await expect(page.locator('[data-help-id="lab-requests.field.product"]')).toContainText('Corona');
    await expect(field('spec:Soporte').getByRole('button', { name: 'Sobre implante' })).toHaveAttribute('aria-pressed', 'true');
    await expect(field('spec:Sistema de implante')).toContainText('Straumann');
    await expect(page.getByRole('checkbox', { name: 'Pieza 36' })).toHaveAttribute('aria-checked', 'true');
    await expect(result).toContainText('Pieza 36');

    await say(page, 'indicaciones: hombro en vestibular');
    await expect(field('indications').locator('textarea')).toHaveValue('hombro en vestibular');

    // Otro producto en un trabajo que ya tiene uno: pregunta, y se contesta con un botón.
    await say(page, 'contención');
    await expect(bar.getByRole('group')).toContainText('ya tiene producto');
    await bar.getByRole('button', { name: /Agregar trabajo: Contención/ }).click();
    await expect(page.locator('[data-help-id="lab-requests.field.product"]')).toContainText('Contención');
    await say(page, 'maxilar superior');
    await expect(field('spec:Maxilar').getByRole('button', { name: 'Superior' })).toHaveAttribute('aria-pressed', 'true');

    // Moverse por voz.
    await say(page, 'trabajo 1');
    await expect(page.locator('[data-help-id="lab-requests.field.product"]')).toContainText('Corona');

    // Deshacer vuelve un paso.
    await say(page, 'en la 37');
    await expect(page.getByRole('checkbox', { name: 'Pieza 37' })).toHaveAttribute('aria-checked', 'true');
    await say(page, 'deshacer');
    await expect(page.getByRole('checkbox', { name: 'Pieza 37' })).toHaveAttribute('aria-checked', 'false');
    await expect(page.getByRole('checkbox', { name: 'Pieza 36' })).toHaveAttribute('aria-checked', 'true');

    // Guardar no se hace por voz.
    await say(page, 'guardar');
    await expect(result).toContainText('se guarda con el botón');

    await say(page, 'parar dictado');
    await expect(bar).toContainText('Dictado detenido');
  });

  test('lo que no entiende va al asistente, que propone y se confirma', async ({ page }) => {
    const bar = page.getByTestId('lab-request-dictation');
    const sent: Record<string, unknown>[] = [];
    await page.route(/\/voice\/interpret$/, async (route) => {
      if (route.request().method() !== 'POST') return route.continue();
      sent.push(route.request().postDataJSON());
      return route.fulfill({ json: { domain: 'lab_request', confidence: 0.9, result: { edits: [{ kind: 'channel', channel: 'phone' }], people: [], answers: [], commands: [] } } });
    });

    await page.getByRole('button', { name: 'Dictar' }).click();
    await say(page, 'esto lo pidieron llamando por la mañana');
    await expect(bar.getByRole('group')).toContainText('Teléfono');
    await expect(page.locator('[data-lab-field="channel"]')).not.toContainText('Teléfono');
    await bar.getByRole('button', { name: 'Sí' }).click();
    await expect(page.locator('[data-lab-field="channel"]')).toContainText('Teléfono');

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ domain: 'lab_request', text: 'esto lo pidieron llamando por la mañana' });
    expect(JSON.stringify(sent[0].context)).not.toMatch(/patient|doctor/);
  });
});
