import { defineConfig } from '@playwright/test';

// Pruebas de humo sobre el sitio ya construido (`npm run build` antes de `npm run e2e`).
export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4322',
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'es-CL',
    trace: 'off',
  },
  webServer: {
    command: 'node e2e/servidor.mjs',
    url: 'http://localhost:4322/',
    reuseExistingServer: !process.env.CI,
  },
});
