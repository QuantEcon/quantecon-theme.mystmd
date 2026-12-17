import { defineConfig, devices } from '@playwright/test';
import {
  BASE_PATH,
  BASE_PORT,
  BASE_SITE,
  NO_CODE_PORT,
  NO_CODE_SITE,
  ONE_PDF_PORT,
  ONE_PDF_SITE,
  PORT,
  SITE,
} from './tests/e2e/sites';

/**
 * Tests for the book theme: a static build of the fixture book
 * (tests/fixture) served by tests/serve.sh, with the theme under test chosen
 * by THEME_TEMPLATE. Behavioural assertions (the page types, the navigation,
 * the environments, the code cards, a copy of inline maths, the colour-scheme
 * default and a clean hydration) and full-page pixel snapshots of each page
 * type (tests/e2e/snapshots.spec.ts).
 *
 * Fixture servers (tests/e2e/sites.ts): the fixture built for the host's
 * root; the fixture built for a base URL and served under it, for the link
 * checks; the fixture without its `code` part, for the Source button and
 * GitHub icon a book without one keeps; and the fixture with one PDF, whose
 * Download PDF is a direct link.
 *
 * The `harness` project tests the shared colour-scheme toggle with Auto on,
 * which no theme turns on yet, on a page of its own (tests/harness), served
 * on the next port.
 */
const timeout = 300 * 1000;
const HARNESS_PORT = process.env.HARNESS_PORT || String(Number(PORT) + 1);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  // On CI, `github` too: each failure becomes an annotation on the check
  // run, readable without the job's log or the uploaded report.
  reporter: process.env.CI
    ? [['list'], ['github'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  // Baselines are platform-suffixed, as the lecture theme's are: CI compares
  // against `chromium-linux`, rendered on its own ubuntu-24.04 image. A
  // missing baseline fails its test, without a retry, and its render is left
  // in test-results as `<name>-actual.png` (CI uploads that directory when the
  // job fails); `--update-snapshots` (and /update-snapshots on a PR) writes
  // baselines.
  snapshotPathTemplate: '{testDir}/__snapshots__/{projectName}-{platform}/{arg}{ext}',
  use: { baseURL: SITE, trace: 'on-first-retry' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 900 } } },
    {
      name: 'harness',
      testDir: './tests/harness',
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${HARNESS_PORT}` },
    },
  ],
  webServer: [
    {
      command: `PORT=${PORT} bash tests/serve.sh`,
      // A built page, not the bare port: the server is up only once the build is done.
      url: `${SITE}/contents/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
    {
      // With the book's own BibTeX file too (tests/e2e/cite.spec.ts).
      command: `PORT=${BASE_PORT} BASE_URL=${BASE_PATH} CITATION_BIB=1 bash tests/serve.sh`,
      url: `${BASE_SITE}${BASE_PATH}/contents/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
    {
      command: `PORT=${NO_CODE_PORT} NO_CODE=1 bash tests/serve.sh`,
      url: `${NO_CODE_SITE}/contents/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
    {
      command: `PORT=${HARNESS_PORT} node tests/harness/serve.mjs`,
      url: `http://localhost:${HARNESS_PORT}/`,
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
    },
    {
      command: `PORT=${ONE_PDF_PORT} ONE_PDF=1 bash tests/serve.sh`,
      url: `${ONE_PDF_SITE}/contents/`,
      reuseExistingServer: !process.env.CI,
      timeout,
    },
  ],
});
