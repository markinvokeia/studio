import { type Page } from '@playwright/test';

import { test, expect } from '../../fixtures/test.fixture';

/**
 * Dictado al crear una orden de estudio, en la pantalla real.
 *
 *   pnpm exec playwright test e2e/tests/study-orders/study-order-dictation.spec.ts --project=chromium
 *
 * El reconocimiento de voz se reemplaza por uno falso que "escucha" lo que el test pone en
 * window.__voiceQueue. El catálogo y las sedes se leen de DEV; cualquier escritura de órdenes se
 * corta y hace fallar la prueba: el dictado nunca guarda.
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
const listening = (page: Page) => page.evaluate(() => (window as unknown as { __listening: number }).__listening);

test.describe('Órdenes de estudio: dictado', () => {
  const writes: string[] = [];

  test.beforeEach(async ({ page }) => {
    writes.length = 0;
    await page.addInitScript(fakeSpeechRecognition);
    await page.route(/\/study-orders\/(upsert|submit|images\/|delete|cancel|assign$|link)/, async (route) => {
      if (route.request().method() === 'OPTIONS') return route.continue();
      writes.push(route.request().url());
      return route.abort();
    });
    // El agente (voice/interpret, dominio study_order) no se consulta de verdad: lo que el motor
    // local no entiende vuelve "sin entender", como la charla.
    await page.route(/\/voice\/interpret(\?.*)?$/, (route) => (
      route.request().method() === 'POST'
        ? route.fulfill({ json: { domain: 'study_order', confidence: 0.1, result: { edits: [], people: [], answers: [], review: [] } } })
        : route.continue()));
    // Los recordatorios vencidos de DEV abren un aviso que tapa la pantalla; cerrarlo los marcaría como vistos.
    await page.route(/\/(notifications|reminders)(\?.*)?$/, (route) => (
      route.request().method() === 'GET' ? route.fulfill({ json: [] }) : route.continue()));
    await page.goto('/es/study-orders');
    await page.getByRole('button', { name: 'Nueva orden' }).first().click();
    await page.getByRole('button', { name: /crear manualmente/i }).click();
    await expect(page.getByRole('button', { name: 'Dictar' })).toBeEnabled({ timeout: 30_000 });
  });
  test.afterEach(() => { expect(writes).toEqual([]); });

  test('completa el formulario en vivo, corrige, pregunta lo ambiguo y deshace', async ({ page }) => {
    const sheet = page.getByRole('dialog');
    const bar = page.getByTestId('study-order-dictation');
    const result = page.getByTestId('study-order-dictation-result');
    const service = (name: string | RegExp, section: string) => page.getByTestId(`section-${section}`).getByRole('checkbox', { name, exact: typeof name === 'string' });
    const tooth = (number: number) => page.getByTestId(`tooth-rx-intra-${number}`);

    await page.getByRole('button', { name: 'Dictar' }).click();
    await expect(bar).toContainText('Escuchando');
    await expect(page.getByRole('button', { name: 'Detener' })).toBeVisible();

    await say(page, 'periapical del 36 y 37');
    await expect(service('Periapical', 'RX-INTRA')).toBeChecked();
    await expect(tooth(36)).toHaveAttribute('aria-checked', 'true');
    await expect(tooth(37)).toHaveAttribute('aria-checked', 'true');
    await expect(tooth(36)).toBeInViewport();
    await expect(result).toContainText('Piezas 36, 37');

    await say(page, 'no es el 36 es el 46');
    await expect(tooth(36)).toHaveAttribute('aria-checked', 'false');
    await expect(tooth(46)).toHaveAttribute('aria-checked', 'true');

    // El nombre bueno viene en las alternativas.
    await say(page, 'mesita MC', 'mesita Mara', 'MC namara');
    await expect(service('Mcnamara', 'CEFALO')).toBeChecked();

    await say(page, 'radiografía de perfil con plano de Frankfurt');
    await expect(page.getByTestId('section-RX-EXTRA').getByRole('checkbox', { name: 'Plano de Frankfort' })).toBeChecked();

    // Ambiguo: pregunta, y se contesta hablando.
    await say(page, 'ATM');
    await expect(bar.getByRole('group')).toContainText('«atm»: ¿cuál?');
    await expect(service('ATM', 'ECO')).not.toBeChecked();
    await say(page, 'la ecografía');
    await expect(service('ATM', 'ECO')).toBeChecked();
    await expect(bar.getByRole('group')).toHaveCount(0);

    // O con un botón.
    await say(page, 'stranger things');
    await expect(bar.getByRole('group')).toContainText('¿Quisiste decir Steiner Tweed?');
    await bar.getByRole('button', { name: 'Sí' }).click();
    await expect(service('Steiner Tweed', 'CEFALO')).toBeChecked();

    // "14 a 17" pegado: una de las dos lecturas.
    await say(page, 'periapical 1417');
    await bar.getByRole('button', { name: 'Del 14 al 17' }).click();
    for (const n of [14, 15, 16, 17]) await expect(tooth(n)).toHaveAttribute('aria-checked', 'true');

    await say(page, 'se entrega por correo');
    await expect(page.locator('#delivery-email-medio')).toBeChecked();
    await say(page, 'llegó por WhatsApp');
    await expect(page.locator('#so-channel')).toContainText('WhatsApp');
    await say(page, 'sede Carrasco');
    await expect(page.locator('#so-sede')).toContainText('Carrasco');
    await say(page, 'aclaración');
    await expect(result).toContainText('Te escucho');
    await say(page, 'viene con dolor en la 36');
    await expect(page.locator('#so-notes')).toHaveValue('viene con dolor en la 36');

    // Deshacer vuelve un paso y respeta lo que se tocó a mano después.
    await service('Oclusal', 'RX-INTRA').click();
    await say(page, 'deshacer');
    await expect(page.locator('#so-notes')).toHaveValue('');
    await bar.getByRole('button', { name: 'Deshacer' }).click();
    await expect(page.locator('#so-sede')).not.toContainText('Carrasco');
    await expect(service('Oclusal', 'RX-INTRA')).toBeChecked();
    await expect(service('Periapical', 'RX-INTRA')).toBeChecked();

    // La charla, los datos de personas y "guardar" no cambian nada.
    const count = await sheet.getByRole('checkbox', { checked: true }).count();
    for (const phrase of ['buenos días tome asiento por favor', 'la paciente es Ximena Etcheverry', 'guardar la orden']) await say(page, phrase);
    await expect(result).toContainText('La orden se guarda con el botón');
    expect(await sheet.getByRole('checkbox', { checked: true }).count()).toBe(count);

    await page.screenshot({ path: test.info().outputPath('dictado.png') });

    await page.getByRole('button', { name: 'Detener' }).click();
    await expect(bar).toContainText('Dictado detenido');
    await expect.poll(() => listening(page)).toBe(0);
    await bar.getByRole('button', { name: 'Cerrar' }).click();
    await expect(bar).toHaveCount(0);
  });

  test('paciente y doctor por voz: pregunta entre parecidos, la cédula elige sola y se deshace', async ({ page }) => {
    // Personas inventadas, buscadas como lo hace el servidor (ILIKE).
    const patients = [
      { id: 'p1', name: 'Ximena Etcheverry', identity_document: '11111111', phone_number: '099000001', email: 'x1@example.com' },
      { id: 'p2', name: 'Echeverri Ximena', identity_document: '22222222', phone_number: '099000002', email: '' },
      { id: 'p3', name: 'Bruno Prueba', identity_document: '33333333', phone_number: '099000003', email: '' },
    ];
    const doctors = [{ id: 'd1', name: 'JANINA BETANCUR' }, { id: 'd2', name: 'Juan Gómez' }];
    const search = (url: string, rows: { name: string; identity_document?: string }[]) => {
      const term = new URL(url).searchParams.get('search') ?? '';
      const pattern = new RegExp(term.replace(/%/g, '.*').replace(/_/g, '.'), 'i');
      return rows.filter((row) => pattern.test(row.name) || pattern.test(row.identity_document ?? ''));
    };
    await page.route(/\/webhook\/users\?/, (route) => route.fulfill({ json: [{ data: search(route.request().url(), patients) }] }));
    await page.route(/\/webhook\/users\/doctors\?/, (route) => route.fulfill({ json: search(route.request().url(), doctors) }));

    const bar = page.getByTestId('study-order-dictation');
    const question = bar.getByRole('group');
    const patient = page.locator('#so-patient');
    const doctor = page.locator('#so-doctor');
    const periapical = page.getByTestId('section-RX-INTRA').getByRole('checkbox', { name: 'Periapical', exact: true });
    await page.getByRole('button', { name: 'Dictar' }).click();

    // Por nombre siempre pregunta, y la pregunta espera aunque se siga con los estudios.
    await say(page, 'la paciente es Ximena echeverry');
    await expect(question).toContainText('¿qué paciente es?');
    await expect(question.getByRole('button', { name: /Ximena/ })).toHaveCount(2);
    await expect(patient).not.toContainText('Ximena');
    await say(page, 'periapical');
    await expect(periapical).toBeChecked();
    await expect(question).toContainText('¿qué paciente es?');
    await page.screenshot({ path: test.info().outputPath('paciente.png') });
    await question.getByRole('button', { name: /11111111/ }).click();
    await expect(patient).toContainText('Ximena Etcheverry');
    await expect(patient).toContainText('11111111');

    // La cédula es de uno solo: lo elige, con sus datos y no los del anterior.
    await say(page, 'paciente cédula 3 3 3 3 3 3 3 3');
    await expect(patient).toContainText('Bruno Prueba');
    await expect(patient).not.toContainText('099000001');
    await say(page, 'deshacer');
    await expect(patient).toContainText('Ximena Etcheverry');
    await expect(patient).toContainText('099000001');

    // Doctor: suena parecido pregunta; suena igual, lo elige.
    await say(page, 'la doctora Yanina Betancourt');
    await expect(question).toContainText('¿qué doctor es?');
    await say(page, 'sí');
    await expect(doctor).toContainText('JANINA BETANCUR');
    await say(page, 'no es la doctora Betancourt es el doctor Juan Gómez');
    await expect(doctor).toContainText('Juan Gómez');
    await say(page, 'sin doctor');
    await expect(page.locator('#so-without-doctor')).toBeChecked();

    // No está: ofrece registrarlo, con la cédula dicha ya cargada.
    await say(page, 'saca el paciente');
    await expect(patient).not.toContainText('Ximena');
    await say(page, 'cédula 4 4 4 4 4 4 4 4');
    await expect(question).toContainText('No encontré al paciente');
    await page.screenshot({ path: test.info().outputPath('no-encontrado.png') });
    await question.getByRole('button', { name: 'Registrar paciente' }).click();
    await expect(patient.locator('input[name="identity_document"]')).toHaveValue(/4.?444.?444.?4/);
  });

  test('al cerrar la orden se apaga el micrófono', async ({ page }) => {
    await page.getByRole('button', { name: 'Dictar' }).click();
    await say(page, 'panorámica');
    await expect(page.getByTestId('section-RX-EXTRA').getByRole('checkbox', { name: /panorámica/i })).toBeChecked();
    expect(await listening(page)).toBe(1);
    await page.getByRole('dialog').getByRole('button', { name: /cancelar|close|cerrar/i }).last().click();
    await page.getByRole('alertdialog').getByRole('button').last().click();
    await expect.poll(() => listening(page)).toBe(0);
  });
});
