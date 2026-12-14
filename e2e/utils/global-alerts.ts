import type { Page } from '@playwright/test';

/**
 * Avisos globales que se abren solos sobre cualquier pantalla (GlobalNotificationAlerts): solicitudes
 * de atención humana de WhatsApp, recordatorios vencidos, citas nuevas… Dependen de los datos de DEV, no
 * del test, y tapan los clics. Cerrarlos los marca como vistos en localStorage (`notifications:seen-ids`),
 * así que no vuelven a abrirse en la misma sesión.
 */
const ALERT = '[data-testid="global-notification-alert"]';
const DISMISS = '[data-testid="global-notification-dismiss"]';

/** Cierra el aviso global si está abierto (o si se abre dentro de `waitMs`). */
export async function dismissGlobalAlerts(page: Page, waitMs = 0): Promise<void> {
  const alert = page.locator(ALERT);
  if (waitMs > 0) await alert.waitFor({ state: 'visible', timeout: waitMs }).catch(() => {});
  for (let i = 0; i < 5 && (await alert.isVisible().catch(() => false)); i++) {
    await page.locator(DISMISS).click();
    await alert.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
  }
}

/**
 * Registra el cierre automático: cada vez que el aviso aparece y una acción del test lo iba a chocar,
 * Playwright lo cierra antes y sigue. Lo instala el fixture `page` de `e2e/fixtures/test.fixture.ts`.
 */
export async function installGlobalAlertHandler(page: Page): Promise<void> {
  await page.addLocatorHandler(page.locator(ALERT), async () => {
    await page.locator(DISMISS).click();
  }, { noWaitAfter: false });
}
