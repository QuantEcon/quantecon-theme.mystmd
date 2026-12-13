import { defineConfig, devices } from '@playwright/test';
import {
  BASE_NOINDEX,
  BASE_PATH,
  BASE_PORT,
  BASE_SITE,
  CONTENTS_OPEN,
  CONTENTS_PORT,
  CONTENTS_SITE,
  DARK_PORT,
  DARK_SITE,
  FAVICON,
  LOGO_NO_ALT,
  LOGO_ONLY,
  MISSPELT_PORT,
  MISSPELT_SCHEME,
  MISSPELT_SITE,
  NOINDEX,
  NOINDEX_PORT,
  NOINDEX_SITE,
  NOINDEX_STATIC_PORT,
  NOINDEX_STATIC_SITE,
  NO_LEDE,
  NO_LOGO,
  PORT,
  SITE,
  SITE_URL,
  SYSTEM_NOINDEX,
  SYSTEM_PORT,
  SYSTEM_SITE,
  UNGROUPED,
} from './tests/e2e/sites';

/**
 * Behavioural tests for the manual theme: the fixture manual (tests/fixture)
 * served through tests/serve.sh, with the theme under test chosen by
 * THEME_TEMPLATE. Assertions only, no pixel snapshots.
 *
 * Eight servers (tests/e2e/sites.ts): the fixture under `myst start`;
 * three static builds of it whose site default is dark, `system` and a
 * misspelt value, for the colour-scheme tests, the dark one also for the
 * request checks on what a static host serves, the `system` one also with
 * every page under `noindex`, for the "In development" chip, the misspelt
 * one also with no project date and a dated page with no lede, for the
 * page-date tests, and with a page in no toc group, for the page bar; a
 * static build for a base URL, served under it, for the
 * link checks, and with a `noindex` prefix that starts with the base URL;
 * the fixture with folder URLs and `noindex` prefixes, under `myst start`
 * and as a static build, for the noindex tests, the static one also with a
 * `favicon` of its own; and the fixture with `contents_open` under
 * `myst start`, for the contents rail's groups. Each shows the fixture's
 * logo at the foot of the contents, but for the `system` site, which drops
 * its dark logo and its link, the base URL's, which drops its alt text, and
 * the misspelt one, which has no logo.
 */
const timeout = 300 * 1000;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  // In CI the `github` reporter also turns each failing test into an
  // annotation on the check run, which names the test and its error.
  reporter: [['list'], ['html', { open: 'never' }], ...(process.env.CI ? [['github'] as const] : [])],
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
    // The file servers start only once their static build is done.
    ...(
      [
        [DARK_PORT, 'dark', DARK_SITE, ''],
        [SYSTEM_PORT, 'system', SYSTEM_SITE, `NOINDEX='${SYSTEM_NOINDEX}' DROP_OPTIONS='${LOGO_ONLY}' `],
        [
          MISSPELT_PORT,
          MISSPELT_SCHEME,
          MISSPELT_SITE,
          `NO_PROJECT_DATE=1 NO_LEDE=${NO_LEDE.file} UNGROUPED=${UNGROUPED.file} DROP_OPTIONS='${NO_LOGO}' `,
        ],
      ] as const
    ).map(([port, scheme, site, env]) => ({
      command: `${env}PORT=${port} DEFAULT_COLOR_SCHEME=${scheme} STATIC=1 bash tests/serve.sh`,
      url: `${site}/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    })),
    {
      command: `PORT=${BASE_PORT} BASE_URL=${BASE_PATH} NOINDEX='${BASE_NOINDEX.option}' SITE_URL=${SITE_URL} DROP_OPTIONS='${LOGO_NO_ALT}' STATIC=1 bash tests/serve.sh`,
      url: `${BASE_SITE}${BASE_PATH}/`,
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
      command: `PORT=${NOINDEX_STATIC_PORT} FOLDERS=1 NOINDEX='${NOINDEX}' FAVICON=${FAVICON} STATIC=1 bash tests/serve.sh`,
      url: `${NOINDEX_STATIC_SITE}/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
    {
      command: `PORT=${CONTENTS_PORT} CONTENTS_OPEN='${CONTENTS_OPEN}' bash tests/serve.sh`,
      url: `${CONTENTS_SITE}/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
  ],
});
