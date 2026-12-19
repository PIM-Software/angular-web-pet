import { defineConfig } from '@playwright/test';
import normal, { origin } from './playwright.config.mjs';

const port = process.env.INTEGRATION_PORT ?? '4209';
const baseURL = origin + ':' + port + '/integration/';
export default defineConfig({
  ...normal,
  testDir: './integration/tests',
  outputDir: 'test-results/external-host',
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'playwright-report/external-host' }]
  ],
  use: { ...normal.use, baseURL },
  webServer: {
    command: 'node scripts/serve-preview.mjs',
    env: {
      PREVIEW_ROOT: 'dist/integration-host/browser',
      PREVIEW_BASE: '/integration/',
      PREVIEW_PORT: port
    },
    url: baseURL,
    reuseExistingServer: false,
    timeout: 15000
  }
});
