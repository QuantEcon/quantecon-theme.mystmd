import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BASE_PATH, BASE_SITE, DARK_SITE, FAVICON, NOINDEX_STATIC_SITE, SITE } from './sites';

/**
 * The favicon (app/routes/[favicon.ico].tsx): the theme's manual icon on a
 * site that sets no `favicon` option, served from the theme's own build, and
 * the site's file on one that sets it (NOINDEX_STATIC_SITE).
 */

/** A file of the theme's, from this spec's folder (tests/e2e). */
const file = (path: string) => readFileSync(join(test.info().project.testDir, '../..', path));

test.describe('the favicon', () => {
  test("with no favicon option, it is the theme's manual icon, under myst start and in a static build", async ({
    request,
  }) => {
    const icon = file('app/favicon.ico');
    for (const url of [`${SITE}/favicon.ico`, `${DARK_SITE}/favicon.ico`, `${BASE_SITE}${BASE_PATH}/favicon.ico`]) {
      const response = await request.get(url);
      expect(response.status(), url).toBe(200);
      expect(response.headers()['content-type'], url).toContain('image/x-icon');
      expect(Buffer.from(await response.body()).equals(icon), `${url} is app/favicon.ico`).toBe(true);
    }
  });

  test("a site's favicon option wins over it", async ({ request }) => {
    const response = await request.get(`${NOINDEX_STATIC_SITE}/favicon.ico`);
    expect(response.status()).toBe(200);
    const own = file(`tests/fixture/${FAVICON}`);
    expect(Buffer.from(await response.body()).equals(own), `favicon.ico is ${FAVICON}`).toBe(true);
  });
});
