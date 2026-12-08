import { defineConfig, devices } from '@playwright/test';

/**
 * Behavioural tests for the manual theme: the fixture manual (tests/fixture)
 * served by `myst start` through tests/serve.sh, with the theme under test
 * chosen by THEME_TEMPLATE. Assertions only, no pixel snapshots.
 */
const PORT = process.env.PORT || '3131';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }],
  webServer: {
    command: `PORT=${PORT} bash tests/serve.sh`,
    // The theme server starts only once `myst start` has built the fixture.
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 300 * 1000,
  },
});
