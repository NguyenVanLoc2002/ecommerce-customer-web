import { defineConfig } from '@playwright/test';
import base from '../../playwright.config';

export default defineConfig({
  ...base,
  testDir: '../../e2e',
  testMatch: 'mock-payment-purchase.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  globalTimeout: 120_000,
  outputDir: process.env.INTEGRATION_PLAYWRIGHT_OUTPUT,
  reporter: [['json', { outputFile: process.env.INTEGRATION_PLAYWRIGHT_REPORT }]],
  projects: base.projects?.map((project) => ({
    ...project,
    use: {
      ...project.use,
      trace: 'off',
      screenshot: 'off',
      video: 'off',
      launchOptions: { executablePath: process.env.INTEGRATION_CHROMIUM_EXECUTABLE },
    },
  })),
  webServer: base.webServer && !Array.isArray(base.webServer)
    ? { ...base.webServer, reuseExistingServer: false, timeout: 45_000 }
    : base.webServer,
});
