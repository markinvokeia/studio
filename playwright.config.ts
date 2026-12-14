import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '.env.local') });
// Respaldo: lo que no esté en .env.local (por ejemplo E2E_USER/E2E_PASS) se toma de .env.
dotenv.config({ path: path.resolve(__dirname, '.env') });

const BASE_URL = process.env.E2E_BASE_URL || 'http://localhost:3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 1,
  workers: 1,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],

  timeout: 90_000,

  use: {
    baseURL: `${BASE_URL}/es`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'on-first-retry',
    locale: 'es',
  },

  projects: [
    // Auth setup — corre primero, guarda el token en e2e/.auth/user.json
    {
      name: 'setup',
      testMatch: /fixtures\/auth\.setup\.ts/,
    },

    // Desktop Chrome — suite principal
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'e2e/.auth/user.json',
      },
      dependencies: ['setup'],
      testMatch: /tests\/.*\.spec\.ts/,
    },

    // Videos demo del asistente (Fase 3): graba las guías del catálogo en el tenant demo.
    // pnpm videos:record — ver docs/onboarding-asistente.md
    {
      name: 'help-videos',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'e2e/.auth/user.json',
        viewport: { width: 1280, height: 720 },
        video: { mode: 'on', size: { width: 1280, height: 720 } },
      },
      dependencies: ['setup'],
      retries: 0,
      testMatch: /videos\/.*\.video\.ts/,
    },

    // Mobile — tests responsive
    {
      name: 'mobile-chrome',
      use: {
        ...devices['Pixel 5'],
        storageState: 'e2e/.auth/user.json',
      },
      dependencies: ['setup'],
      testMatch: /tests\/.*\.spec\.ts/,
    },
  ],

  webServer: {
    command: 'npm run dev',
    url: `${BASE_URL}/es/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
