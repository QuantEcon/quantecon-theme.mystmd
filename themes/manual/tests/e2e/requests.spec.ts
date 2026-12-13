import { test, expect, type Page, type Request } from '@playwright/test';
import { DARK_SITE, PAGES, SITE } from './sites';

/** The text faces the theme ships (styles/fonts.css). */
const FACES = ['Atkinson Hyperlegible Next', 'IBM Plex Mono'];
/**
 * KaTeX's faces, which ship with its stylesheet (packages/common/katex.ts):
 * every family its stylesheet declares is named `KaTeX_…`.
 */
const KATEX_FACE = /^KaTeX_/;
/** The text faces' files, which any page may load. */
const TEXT_FONT_FILE = /\/(atkinson-next|plex-mono)-latin/;
/**
 * KaTeX's files, which only a page with maths loads, and only as woff2, the
 * format every browser the theme supports takes first.
 */
const KATEX_FONT_FILE = /\/KaTeX_[\w-]+\.woff2$/;
/** The fixture's one page with maths (elements/reference.md). */
const MATHS_PAGE = '/reference/';
/**
 * The fixture's page of cell outputs (elements/outputs.ipynb), with three
 * Plotly charts: one saved as the HTML of `renderer="notebook_connected"`,
 * whose scripts would load plotly.js from cdn.plot.ly and MathJax from
 * cdnjs.cloudflare.com, and a map, whose land and coasts plotly.js would
 * fetch from cdn.plot.ly.
 */
const OUTPUTS_PAGE = '/outputs/';
/** Their licences, served from public/fonts/. */
const LICENCES = {
  'fonts/OFL-atkinsonhyperlegiblenext.txt': 'The Atkinson Hyperlegible Next Project Authors',
  'fonts/OFL-ibmplexmono.txt': 'IBM Corp.',
};

/** Opens `url` and returns every request the page made, once its fonts have loaded. */
async function load(page: Page, url: string) {
  const requests: Request[] = [];
  page.on('request', (r) => requests.push(r));
  await page.goto(url, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return requests;
}

const ofType = (requests: Request[], ...types: string[]) =>
  requests.filter((r) => types.includes(r.resourceType()));

for (const [name, site] of [
  ['myst start', SITE],
  ['static build', DARK_SITE],
] as const) {
  test.describe(`requests (${name})`, () => {
    test('no font or stylesheet request leaves the site, on any page', async ({ page }) => {
      const origin = new URL(site).origin;
      const offOrigin: string[] = [];
      for (const path of PAGES) {
        const requests = await load(page, `${site}${path}`);
        const assets = ofType(requests, 'font', 'stylesheet');
        offOrigin.push(...assets.filter((r) => new URL(r.url()).origin !== origin).map((r) => r.url()));
        // The text face loads on every page, so the check is not vacuous.
        const fonts = ofType(requests, 'font').map((r) => new URL(r.url()).pathname);
        expect(fonts.some((f) => /atkinson-next-latin-normal/.test(f)), `${path}: fonts ${fonts}`).toBe(true);
        // Only the shipped files: no other face, and no Malayalam font.
        // KaTeX's only where there is maths, in the static build a reader
        // gets. Under `myst start` the page after the maths page
        // (/diagrams/) can load a KaTeX face too, so there KaTeX's woff2
        // files are allowed on any page.
        const katexHere = path === MATHS_PAGE || name === 'myst start';
        for (const f of fonts) {
          const allowed = TEXT_FONT_FILE.test(f) || (katexHere && KATEX_FONT_FILE.test(f));
          expect(allowed, `${path}: ${f}`).toBe(true);
        }
      }
      expect(offOrigin).toEqual([]);
    });

    test('every stylesheet declares only the shipped faces and KaTeX\'s, from the same origin', async ({ page, request }) => {
      const requests = await load(page, `${site}/`);
      const sheets = ofType(requests, 'stylesheet').map((r) => r.url());
      expect(sheets.length).toBeGreaterThan(0);
      const families = new Set<string>();
      for (const sheet of sheets) {
        const css = await (await request.get(sheet)).text();
        // No @import or url() that names another host.
        expect(css, sheet).not.toMatch(/url\(\s*['"]?(https?:)?\/\//);
        expect(css, sheet).not.toMatch(/@import\s+(url\()?\s*['"]?(https?:)?\/\//);
        for (const face of css.match(/@font-face\s*\{[^}]*\}/g) ?? []) {
          const family = face.match(/font-family:\s*["']?([^;"']+)/)?.[1];
          if (family) families.add(family.trim());
        }
      }
      const text = [...families].filter((family) => !KATEX_FACE.test(family));
      expect(text.sort()).toEqual([...FACES].sort());
      // KaTeX's stylesheet is in the page's CSS, with its faces.
      expect([...families].filter((family) => KATEX_FACE.test(family)).length).toBeGreaterThan(5);
    });

    test("a page with maths loads KaTeX's fonts from the site", async ({ page }) => {
      const origin = new URL(site).origin;
      const requests = await load(page, `${site}${MATHS_PAGE}`);
      const katex = ofType(requests, 'font').filter((r) => /\/KaTeX_/.test(r.url()));
      expect(katex.length).toBeGreaterThan(0);
      for (const r of katex) {
        expect(new URL(r.url()).origin, r.url()).toBe(origin);
        expect((await r.response())?.status(), r.url()).toBe(200);
      }
    });

    test('the page of cell outputs, its charts drawn, asks no other site for anything', async ({ page }) => {
      const requests = await load(page, `${site}${OUTPUTS_PAGE}`);
      const charts = page.locator('main .qm-output--plotly .qm-output__chart');
      await expect(charts).toHaveCount(3);
      for (const chart of await charts.all()) {
        await expect(chart.locator('.main-svg').first()).toBeVisible({ timeout: 30_000 });
      }
      // The map's land and coasts are drawn once its topojson has loaded.
      await expect
        .poll(() => requests.some((r) => r.url().endsWith('/plotly-topojson/world_110m.json')), { timeout: 30_000 })
        .toBe(true);
      const urls = requests.map((r) => r.url()).filter((url) => !url.startsWith('data:'));
      // plotly.js came from the site, as a script of the theme's own, and the
      // map's topojson from the site's own folder, not from cdn.plot.ly.
      expect(urls.some((url) => /\/_assets\/plotly-[\w-]+\.js$/.test(new URL(url).pathname)), 'plotly.js').toBe(true);
      const topojson = requests.filter((r) => /\/plotly-topojson\/world_110m\.json$/.test(r.url()));
      expect((await topojson[0].response())?.status(), 'the topojson file is served').toBe(200);
      if (name === 'static build') {
        // A static build serves every file itself.
        const origin = new URL(site).origin;
        expect(urls.filter((url) => new URL(url).origin !== origin)).toEqual([]);
      } else {
        // mystmd serves the content's files, the PNG among them, and its
        // reload socket from a content server on another local port.
        expect(urls.filter((url) => new URL(url).hostname !== 'localhost')).toEqual([]);
      }
    });

    test('the font licences are served beside the site', async ({ request }) => {
      for (const [path, holder] of Object.entries(LICENCES)) {
        const res = await request.get(`${site}/${path}`);
        expect(res.status(), path).toBe(200);
        const text = await res.text();
        expect(text, path).toContain('SIL OPEN FONT LICENSE Version 1.1');
        expect(text, path).toContain(holder);
      }
    });
  });
}

test.describe('type', () => {
  test('text is set in Atkinson Hyperlegible Next and code in IBM Plex Mono', async ({ page }) => {
    await load(page, '/');
    const body = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
    expect(body).toMatch(/^"Atkinson Hyperlegible Next"/);
    const code = await page.locator('main code').first().evaluate((el) => getComputedStyle(el).fontFamily);
    expect(code).toMatch(/^"IBM Plex Mono"/);
    expect(await page.evaluate(() => document.fonts.check('17px "Atkinson Hyperlegible Next"'))).toBe(true);
    expect(await page.evaluate(() => document.fonts.check('17px "IBM Plex Mono"'))).toBe(true);
  });
});
