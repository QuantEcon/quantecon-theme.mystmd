import { defineConfig, devices } from '@playwright/test';
import {
  DARK_PORT,
  DARK_SITE,
  NOINDEX,
  NOINDEX_PORT,
  NOINDEX_SITE,
  NOINDEX_STATIC_PORT,
  NOINDEX_STATIC_SITE,
  PORT,
  SITE,
} from './tests/e2e/sites';

/**
 * Behavioural tests for the manual theme: the fixture manual (tests/fixture)
 * served through tests/serve.sh, with the theme under test chosen by
 * THEME_TEMPLATE. Assertions only, no pixel snapshots.
 *
 * Four servers (tests/e2e/sites.ts): the fixture under `myst start`; a
 * static build of it whose site default is dark, for the colour-scheme tests
 * and for the request checks on what a static host serves; and the fixture
 * with folder URLs and `noindex` prefixes, under `myst start` and as a static
 * build, for the noindex tests.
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
    {
      command: `PORT=${NOINDEX_PORT} FOLDERS=1 NOINDEX='${NOINDEX}' bash tests/serve.sh`,
      url: `${NOINDEX_SITE}/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
    {
      command: `PORT=${NOINDEX_STATIC_PORT} FOLDERS=1 NOINDEX='${NOINDEX}' STATIC=1 bash tests/serve.sh`,
      url: `${NOINDEX_STATIC_SITE}/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
  ],
});
