import { defineConfig, devices } from '@playwright/test';
import { BASE_PATH, BASE_PORT, BASE_SITE, PORT, SITE } from './tests/e2e/sites';

/**
 * Behavioural tests for the book theme: a static build of the fixture book
 * (tests/fixture) served by tests/serve.sh, with the theme under test chosen
 * by THEME_TEMPLATE. Assertions only, no pixel snapshots: the page types, the
 * navigation, the environments, the code cards, the colour-scheme default and
 * a clean hydration.
 *
 * Two servers (tests/e2e/sites.ts): the fixture built for the host's root,
 * and the fixture built for a base URL and served under it, for the link
 * checks.
 */
const timeout = 300 * 1000;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: SITE, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 900 } } }],
  webServer: [
    {
      command: `PORT=${PORT} bash tests/serve.sh`,
      // A built page, not the bare port: the server is up only once the build is done.
      url: `${SITE}/contents/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
    {
      command: `PORT=${BASE_PORT} BASE_URL=${BASE_PATH} bash tests/serve.sh`,
      url: `${BASE_SITE}${BASE_PATH}/contents/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
  ],
});
