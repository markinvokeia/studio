import { test as base } from '@playwright/test';
import { BasePage } from '../pages/base.page';
import { installGlobalAlertHandler } from '../utils/global-alerts';

/**
 * `test` de la suite E2E. Usar este (no el de '@playwright/test') para que cada página cierre sola los
 * avisos globales que dependen de los datos de DEV (ver e2e/utils/global-alerts.ts).
 */
type Fixtures = {
  basePage: BasePage;
};

export const test = base.extend<Fixtures>({
  page: async ({ page }, use) => {
    await installGlobalAlertHandler(page);
    await use(page);
  },
  basePage: async ({ page }, use) => {
    await use(new BasePage(page));
  },
});

export * from '@playwright/test';
