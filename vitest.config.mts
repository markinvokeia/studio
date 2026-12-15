import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Tests unitarios del front (servicios, adaptadores del REST nuevo). Los E2E son de Playwright (e2e/).
export default defineConfig({
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    test: {
        include: ['src/**/*.test.ts'],
        environment: 'node',
    },
});
