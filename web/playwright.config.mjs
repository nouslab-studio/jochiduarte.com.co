import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const PHONE = { viewport: { width: 375, height: 667 } };

/** The browser tests, on dist/publish as GitHub Pages gives it. They run in GitHub: npm run e2e */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 30_000,
  use: { baseURL: `http://localhost:${PORT}`, locale: 'en-US', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'phone', use: { ...devices['iPhone 13'], ...PHONE } },
  ],
  webServer: { command: `node e2e/server.mjs ${PORT}`, port: PORT, reuseExistingServer: false },
});
