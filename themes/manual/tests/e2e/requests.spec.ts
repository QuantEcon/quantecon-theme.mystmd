import { test, expect, type Page, type Request } from '@playwright/test';
import { DARK_SITE, PAGES, SITE } from './sites';

/** The only faces the theme ships (styles/fonts.css). */
const FACES = ['Atkinson Hyperlegible Next', 'IBM Plex Mono'];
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
        // Only the shipped files: no other face, and no Malayalam or KaTeX font.
        for (const f of fonts) expect(f, path).toMatch(/\/(atkinson-next|plex-mono)-latin/);
      }
      expect(offOrigin).toEqual([]);
    });

    test('every stylesheet declares only the shipped faces, from the same origin', async ({ page, request }) => {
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
      expect([...families].sort()).toEqual([...FACES].sort());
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

  // Stock MyST cannot mark a span's language yet, so the spans are added to
  // the rendered page: what is under test is the stylesheet's `:lang()` rules.
  test("text marked with another language takes that language's system fonts, and nothing is downloaded for it", async ({
    page,
  }) => {
    await load(page, '/');
    const fonts: string[] = [];
    page.on('request', (r) => {
      if (r.resourceType() === 'font') fonts.push(r.url());
    });
    const families = await page.evaluate(async () => {
      const samples = { ja: '日本語', 'zh-CN': '简体中文', ml: 'മലയാളം', fa: 'فارسی' };
      const out: Record<string, string> = {};
      for (const [lang, text] of Object.entries(samples)) {
        const span = document.createElement('span');
        span.lang = lang;
        span.textContent = text;
        document.querySelector('main p')!.append(' ', span);
        out[lang] = getComputedStyle(span).fontFamily;
      }
      await document.fonts.ready;
      return out;
    });
    expect(families.ja).toMatch(/^"Atkinson Hyperlegible Next", "Hiragino Sans"/);
    expect(families['zh-CN']).toMatch(/^"Atkinson Hyperlegible Next", "PingFang SC"/);
    expect(families.ml).toMatch(/^"Atkinson Hyperlegible Next", "Noto Sans Malayalam"/);
    expect(families.fa).toMatch(/^Vazirmatn, Tahoma/);
    expect(fonts).toEqual([]);
  });
});
