import { test, expect, type Browser } from '@playwright/test';

/**
 * Code tokens (QuantEcon/quantecon-theme.mystmd#336). The book keeps the
 * Manuscript design's code colours and does not import the shared palette,
 * so every highlight.js token in a code card has to take one of the design's
 * colours, never upstream's XCode (light) or VS 2015 (dark) ones. The
 * fixture's second chapter has a block per grammar, so every kind of token
 * the book's grammars emit appears at least once.
 */

/** The Manuscript colours a token may take. */
const PALETTE = [
  '--qb-ink',
  '--qb-ink-soft',
  '--qb-muted',
  '--qb-faint',
  '--qb-c-theorem',
  '--qb-c-definition',
  '--qb-c-proof',
  '--qb-c-example',
  '--qb-c-remark',
  '--qb-clay',
  '--qb-link',
];

/** Every kind of token the book's nine grammars emit (highlight.js 10), all in the fixture. */
const KINDS = [
  'attr',
  'built_in',
  'bullet',
  'class',
  'comment',
  'doctag',
  'function',
  'keyword',
  'link',
  'literal',
  'meta',
  'meta-keyword',
  'number',
  'params',
  'regexp',
  'string',
  'subst',
  'template-variable',
  'title',
  'type',
  'variable',
];

/** The kinds this theme colours beyond the design's own list: each must pass WCAG AA. */
const ADDED = [
  'function',
  'class',
  'params',
  'meta',
  'subst',
  'variable',
  'template-variable',
  'regexp',
  'meta-keyword',
  'bullet',
  'doctag',
  'link',
];

type Token = {
  kind: string;
  color: string;
  background: string;
  weight: string;
  ratio: number;
};

async function readTokens(browser: Browser, scheme: 'light' | 'dark') {
  const ctx = await browser.newContext();
  await ctx.addInitScript((s) => localStorage.setItem('myst:theme', s), scheme);
  const page = await ctx.newPage();
  await page.goto('/ch-two/');
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${scheme}\\b`));
  await expect(page.locator('.qb-codecard pre .hljs-regexp')).toHaveCount(1);
  const result = await page.evaluate((names) => {
    const probe = document.createElement('span');
    document.body.append(probe);
    const resolve = (n: string) => {
      probe.style.color = `var(${n})`;
      return getComputedStyle(probe).color;
    };
    const palette = names.map(resolve);
    const codeBg = resolve('--qb-code-bg');
    probe.remove();
    const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lum = (c: string) => {
      const [r, g, b] = rgb(c).map((v) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: string, b: string) => {
      const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    const card = document.querySelector('.qb-codecard') as HTMLElement;
    const ground = getComputedStyle(card).backgroundColor;
    const pres = [...document.querySelectorAll('.qb-codecard pre')].map((p) => getComputedStyle(p).backgroundColor);
    const tokens = [...document.querySelectorAll('.qb-codecard pre [class*="hljs-"]')].map((el) => {
      const cs = getComputedStyle(el);
      // Spans carry their enclosing kinds' classes too; the last is the token's own.
      const kind = [...el.classList]
        .filter((c) => c.startsWith('hljs-'))
        .pop()!
        .slice(5);
      return {
        kind,
        color: cs.color,
        background: cs.backgroundColor,
        weight: cs.fontWeight,
        ratio: ratio(cs.color, ground),
      };
    });
    return { palette, ground, codeBg, pres, tokens };
  }, PALETTE);
  await ctx.close();
  return { ...result, tokens: result.tokens as Token[] };
}

test.describe('code tokens', () => {
  for (const scheme of ['light', 'dark'] as const) {
    test(`every token takes a Manuscript colour, at the regular weight (${scheme})`, async ({ browser }) => {
      const { palette, ground, codeBg, pres, tokens } = await readTokens(browser, scheme);
      // The card's own ground, not upstream's dark #1e1e1e on `pre.hljs`.
      expect(ground).toBe(codeBg);
      for (const bg of pres) expect(bg).toBe('rgba(0, 0, 0, 0)');
      expect([...new Set(tokens.map((t) => t.kind))].sort()).toEqual([...KINDS].sort());
      for (const t of tokens) {
        expect(palette, `hljs-${t.kind} is ${t.color}`).toContain(t.color);
        expect(t.background, `hljs-${t.kind} background`).toBe('rgba(0, 0, 0, 0)');
        const bold = t.kind === 'keyword' || t.kind === 'built_in';
        expect(t.weight, `hljs-${t.kind} weight`).toBe(bold ? '600' : '400');
      }
    });

    test(`each kind the theme adds passes WCAG AA on the code ground (${scheme})`, async ({ browser }) => {
      const { tokens } = await readTokens(browser, scheme);
      for (const kind of ADDED) {
        const found = tokens.filter((t) => t.kind === kind);
        expect(found.length, `hljs-${kind} in the fixture`).toBeGreaterThan(0);
        for (const t of found) expect(t.ratio, `hljs-${kind} ${t.color}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
