import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:4173';
const apiBaseUrl = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080/api/v1';

const suite = process.env.CUSTOMER_E2E_SUITE;
const liveSpec = '**/mock-payment-purchase.spec.ts';

export default defineConfig({
  testDir: './e2e',
  testMatch: suite === 'live' ? liveSpec : undefined,
  testIgnore: suite === 'mocked' ? liveSpec : undefined,
  outputDir: suite ? `test-results/${suite}` : undefined,
  workers: suite === 'live' ? 1 : suite === 'mocked' ? 2 : undefined,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: suite ? 0 : process.env.CI ? 2 : 0,
  reporter: suite ? [['./ci/e2e-reporter.ts', { suite }]] : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: suite ? 'retain-on-failure' : 'on-first-retry',
    screenshot: suite === 'live' ? 'off' : 'only-on-failure',
    video: suite ? 'off' : 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: !process.env.CI && !suite,
    env: {
      ...process.env,
      VITE_API_BASE_URL: apiBaseUrl,
      VITE_E2E: 'true',
      VITE_SITE_URL: baseURL,
      VITE_USE_MOCK_DATA: 'false',
    },
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
