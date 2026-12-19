import { defineConfig } from '@playwright/test';
export const origin = process.env.PREVIEW_IPV6 === '1' ? 'http://[::1]' : 'http://127.0.0.1';
const baseURL = origin + ':' + (process.env.PREVIEW_PORT ?? 4208);
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 2,
  retries: 0,
  timeout: 20000,
  expect: { timeout: 5000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce'
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1280, height: 720 } } },
    {
      name: 'mobile',
      use: {
        viewport: { width: 375, height: 667 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true
      }
    }
  ],
  webServer: {
    command: 'node scripts/serve-preview.mjs',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 15000
  }
});
