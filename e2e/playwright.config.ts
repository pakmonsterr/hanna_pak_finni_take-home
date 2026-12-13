/**
 * The one local end-to-end test (D-049): not run in CI. `npm run test:e2e` starts the
 * emulators and the web app with `npm run dev` (or reuses ones already running), and the
 * global setup seeds them with `--small` if the database is empty.
 */
import { defineConfig, devices } from '@playwright/test';

const APP_URL = 'http://localhost:5173';

export default defineConfig({
  testDir: '.',
  globalSetup: './global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL: APP_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run dev',
    cwd: '..',
    // Through Vite's proxy, so this answers only once both the app and the API are up.
    url: `${APP_URL}/api/v1/patients/stats`,
    reuseExistingServer: true,
    timeout: 180_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
  },
});
