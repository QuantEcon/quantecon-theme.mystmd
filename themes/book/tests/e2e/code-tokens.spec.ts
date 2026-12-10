import { test, expect, type Browser } from '@playwright/test';

/**
 * Code tokens. Every highlight.js token in a code card takes the colour the
 * theme gives its kind, never upstream's XCode (light) or VS 2015 (dark)
 * ones, and passes WCAG AA (4.5:1) on the code ground and on an emphasised
 * line, as do the line numbers. The fixture's second chapter has enough code
 * blocks that every kind of token the book's grammars emit appears at least
 * once.
 *
 * A span carries the classes of the kinds around it before its own, so its
 * own kind is its last class, and the rule order in book.css has to give
 * that kind's colour. Checking each span against its kind's colour holds
 * that order.
 */

/** The colour each kind takes: every kind the book's nine grammars emit (highlight.js 10). */
const COLOURS: Record<string, string> = {
  attr: '--qb-code-clay',
  built_in: '--qb-c-theorem',
  bullet: '--qb-code-muted',
  class: '--qb-ink-soft',
  comment: '--qb-code-muted',
  doctag: '--qb-code-muted',
  function: '--qb-ink-soft',
  keyword: '--qb-c-theorem',
  link: '--qb-link',
  literal: '--qb-code-clay',
  meta: '--qb-code-meta',
  'meta-keyword': '--qb-code-meta',
  number: '--qb-code-clay',
  params: '--qb-ink-soft',
  regexp: '--qb-code-clay',
  string: '--qb-code-string',
  subst: '--qb-ink-soft',
  'template-variable': '--qb-code-clay',
  title: '--qb-code-name',
  type: '--qb-c-theorem',
  variable: '--qb-code-clay',
};

/** Spans whose colour depends on the rule order, each in the fixture. */
const NESTED = [
  'hljs-function hljs-title',
  'hljs-class hljs-title',
  'hljs-function hljs-params hljs-number',
  'hljs-string hljs-subst',
  'hljs-string hljs-subst hljs-literal',
  'hljs-string hljs-variable',
  'hljs-comment hljs-doctag',
  'hljs-comment hljs-doctag hljs-type',
  'hljs-comment hljs-meta-keyword',
];

type Token = {
  classes: string;
  kind: string;
  color: string;
  expected: string;
  background: string;
  weight: string;
  style: string;
};

async function readTokens(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext();
  await ctx.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
  const page = await ctx.newPage();
  await page.goto('/ch-two/');
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
  await expect(page.locator('.qb-codecard pre .hljs-regexp')).toHaveCount(1);
  const result = await page.evaluate((colours) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const resolve = (n: string) => {
      probe.style.color = `var(${n})`;
      return getComputedStyle(probe).color;
    };
    const codeBg = resolve('--qb-code-bg');
    // Paints each colour over the last, as the page composites them, and
    // reads back the pixel: an emphasised line's tint is translucent.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const g = canvas.getContext('2d', { willReadFrequently: true })!;
    const paint = (...layers: string[]) => {
      g.clearRect(0, 0, 1, 1);
      for (const c of layers) {
        g.fillStyle = c;
        g.fillRect(0, 0, 1, 1);
      }
      const [r, gr, b] = g.getImageData(0, 0, 1, 1).data;
      return `rgb(${r}, ${gr}, ${b})`;
    };
    const card = document.querySelector('.qb-codecard') as HTMLElement;
    const ground = getComputedStyle(card).backgroundColor;
    const lines = [...document.querySelectorAll('.qb-codecard pre [data-highlight]')];
    const tint = lines.length ? getComputedStyle(lines[0]).backgroundColor : '';
    const emphasised = lines.length ? paint(ground, tint) : '';
    const overlay = lines.length ? getComputedStyle(lines[0], '::after').content : '';
    const numbers = [...document.querySelectorAll('.qb-codecard pre .linenumber')].map(
      (el) => getComputedStyle(el).color,
    );
    const muted = resolve('--qb-code-muted');
    const pres = [...document.querySelectorAll('.qb-codecard pre')].map((p) => getComputedStyle(p).backgroundColor);
    const tokens = [...document.querySelectorAll('.qb-codecard pre [class*="hljs-"]')].map((el) => {
      const cs = getComputedStyle(el);
      const classes = (el.getAttribute('class') ?? '').trim();
      const own = classes.split(/\s+/).pop() ?? '';
      const kind = own.replace(/^hljs-/, '');
      return {
        classes,
        kind,
        color: cs.color,
        expected: kind in colours ? resolve(colours[kind]) : `no colour for hljs-${kind}`,
        background: cs.backgroundColor,
        weight: cs.fontWeight,
        style: cs.fontStyle,
      };
    });
    probe.remove();
    return {
      ground,
      codeBg,
      emphasised,
      emphasisedLines: lines.length,
      overlay,
      numbers,
      muted,
      pres,
      tokens,
    };
  }, COLOURS);
  await ctx.close();
  return { ...result, tokens: result.tokens as Token[] };
}

/** WCAG 2 contrast ratio between two `rgb()` colours. */
function contrast(a: string, b: string) {
  const lum = (c: string) => {
    const [r, g, bl] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map((v) => {
      const s = Number(v) / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test.describe('code tokens', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`every token takes its kind's colour, at the regular weight (${scheme})`, async ({ browser }) => {
      const { ground, codeBg, overlay, numbers, muted, pres, tokens } = await readTokens(browser, scheme);
      // The card's own ground, not upstream's dark #1e1e1e on `pre.hljs`.
      expect(ground).toBe(codeBg);
      for (const bg of pres) expect(bg).toBe('rgba(0, 0, 0, 0)');
      // The book's own tint for an emphasised line, without upstream's overlay.
      expect(overlay).toBe('none');
      expect(numbers.length, 'line numbers in the fixture').toBeGreaterThan(0);
      for (const c of numbers) expect(c, 'line number colour').toBe(muted);
      expect([...new Set(tokens.map((t) => t.kind))].sort()).toEqual(Object.keys(COLOURS).sort());
      const seen = [...new Set(tokens.map((t) => t.classes))];
      for (const classes of NESTED) expect(seen, classes).toContain(classes);
      for (const t of tokens) {
        expect(t.color, `${t.classes} colour`).toBe(t.expected);
        expect(t.background, `${t.classes} background`).toBe('rgba(0, 0, 0, 0)');
        const bold = t.kind === 'keyword' || t.kind === 'built_in';
        expect(t.weight, `${t.classes} weight`).toBe(bold ? '600' : '400');
        const italic = t.classes.split(/\s+/).includes('hljs-comment');
        expect(t.style, `${t.classes} style`).toBe(italic ? 'italic' : 'normal');
      }
    });

    test(`every token passes WCAG AA on the code ground and on an emphasised line (${scheme})`, async ({ browser }) => {
      const { ground, emphasised, emphasisedLines, numbers, tokens } = await readTokens(browser, scheme);
      expect(emphasisedLines, 'emphasised lines in the fixture').toBeGreaterThan(0);
      expect(emphasised).not.toBe(ground);
      for (const c of numbers) {
        expect(contrast(c, ground), `line number ${c} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(c, emphasised), `line number ${c} on ${emphasised}`).toBeGreaterThanOrEqual(4.5);
      }
      for (const t of tokens) {
        expect(contrast(t.color, ground), `${t.classes} ${t.color} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.color, emphasised), `${t.classes} ${t.color} on ${emphasised}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
