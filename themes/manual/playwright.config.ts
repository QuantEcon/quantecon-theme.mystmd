import { defineConfig, devices } from '@playwright/test';
import { DARK_PORT, DARK_SITE, PORT, SITE } from './tests/e2e/sites';

/**
 * Behavioural tests for the manual theme: the fixture manual (tests/fixture)
 * served through tests/serve.sh, with the theme under test chosen by
 * THEME_TEMPLATE. Assertions only, no pixel snapshots.
 *
 * Two servers (tests/e2e/sites.ts): the fixture under `myst start`, and a
 * static build of it whose site default is dark, for the colour-scheme tests
 * and for the request checks on what a static host serves.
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
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } }],
  webServer: [
    {
      command: `PORT=${PORT} bash tests/serve.sh`,
      // The theme server starts only once `myst start` has built the fixture.
      url: `${SITE}/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
    {
      command: `PORT=${DARK_PORT} DEFAULT_COLOR_SCHEME=dark STATIC=1 bash tests/serve.sh`,
      // The file server starts only once the static build is done.
      url: `${DARK_SITE}/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
  ],
});
