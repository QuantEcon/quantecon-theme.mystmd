import { defineConfig, devices } from '@playwright/test';

/**
 * Tests for the book theme: a static build of the fixture book
 * (tests/fixture) served by tests/serve.sh, with the theme under test chosen
 * by THEME_TEMPLATE. Behavioural assertions (the page types, the navigation,
 * the environments, the code cards, the colour-scheme default and a clean
 * hydration) and full-page pixel snapshots of each page type
 * (tests/e2e/snapshots.spec.ts).
 */
const PORT = process.env.PORT || '3121';

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  // Baselines are platform-suffixed, as the lecture theme's are: CI compares
  // against `chromium-linux`, rendered on its own ubuntu-24.04 image. In CI a
  // missing baseline fails the test rather than being written and passing on
  // the retry; `--update-snapshots` (and /update-snapshots on a PR) still
  // writes them.
  snapshotPathTemplate: '{testDir}/__snapshots__/{projectName}-{platform}/{arg}{ext}',
  updateSnapshots: process.env.CI ? 'none' : 'missing',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 900 } } }],
  webServer: {
    command: `PORT=${PORT} bash tests/serve.sh`,
    // A built page, not the bare port: the server is up only once the build is done.
    url: `http://localhost:${PORT}/contents/`,
    reuseExistingServer: !process.env.CI,
    timeout: 300 * 1000,
  },
});
