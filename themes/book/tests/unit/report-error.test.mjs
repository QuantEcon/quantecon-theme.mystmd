/**
 * The "Report it" link's address, from the `report_error_url` option
 * (app/reportError.ts). Requires Node 22.18+ or 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pagePath, reportErrorHref } from '../../app/reportError.ts';
import { pageUrl } from '../../../../packages/common/seo.ts';

// Economic Networks' template, for its GitHub issue form (`erratum.yml`,
// whose fields are `page`, `edition` and `what`).
const NETWORKS =
  'https://github.com/QuantEcon/book-networks.myst/issues/new?template=erratum.yml&page={url}&title=Error:%20{title}';

test('the placeholders are filled, each value encoded', () => {
  assert.equal(
    reportErrorHref(NETWORKS, { url: 'https://book-networks.quantecon.org/ch_production/', title: 'Production' }),
    'https://github.com/QuantEcon/book-networks.myst/issues/new?template=erratum.yml' +
      '&page=https%3A%2F%2Fbook-networks.quantecon.org%2Fch_production%2F&title=Error:%20Production',
  );
});

test('a # in the URL, and & and : in the title, stay inside their parameters', () => {
  const href = reportErrorHref(NETWORKS, {
    url: 'https://example.org/ch-one/#sec-metric',
    title: 'Markets & Networks: An Introduction',
  });
  assert.equal(
    href,
    'https://github.com/QuantEcon/book-networks.myst/issues/new?template=erratum.yml' +
      '&page=https%3A%2F%2Fexample.org%2Fch-one%2F%23sec-metric&title=Error:%20Markets%20%26%20Networks%3A%20An%20Introduction',
  );
  // Read back as a form would: the values whole, and no fragment.
  const parsed = new URL(href);
  assert.equal(parsed.hash, '');
  assert.equal(parsed.searchParams.get('page'), 'https://example.org/ch-one/#sec-metric');
  assert.equal(parsed.searchParams.get('title'), 'Error: Markets & Networks: An Introduction');
  assert.equal(parsed.searchParams.get('template'), 'erratum.yml');
});

test('a $ in a title is text, not a replacement pattern', () => {
  assert.equal(reportErrorHref('?t={title}', { title: "$& and $'" }), `?t=${encodeURIComponent("$& and $'")}`);
});

test('a template with neither placeholder is left as it is', () => {
  const template = 'https://example.org/errata?form=1&subject=Error%3A%20a%20page';
  assert.equal(reportErrorHref(template, { url: 'https://example.org/ch-one/', title: 'Operators' }), template);
});

test('a placeholder that appears twice is filled both times', () => {
  assert.equal(
    reportErrorHref('https://example.org/new?page={url}&ref={url}&title={title}&body={title}', {
      url: 'https://example.org/a/',
      title: 'A & B',
    }),
    'https://example.org/new?page=https%3A%2F%2Fexample.org%2Fa%2F&ref=https%3A%2F%2Fexample.org%2Fa%2F' +
      '&title=A%20%26%20B&body=A%20%26%20B',
  );
});

test('an empty or unknown URL leaves {url} empty, and the rest is filled', () => {
  const expected =
    'https://github.com/QuantEcon/book-networks.myst/issues/new?template=erratum.yml&page=&title=Error:%20Production';
  assert.equal(reportErrorHref(NETWORKS, { url: '', title: 'Production' }), expected);
  assert.equal(reportErrorHref(NETWORKS, { title: 'Production' }), expected);
  assert.equal(
    reportErrorHref(NETWORKS, {}),
    'https://github.com/QuantEcon/book-networks.myst/issues/new?template=erratum.yml&page=&title=Error:%20',
  );
});

test('only the two placeholders are filled: others, and other cases, are text', () => {
  assert.equal(reportErrorHref('?a={page}&b={URL}&c={url}', { url: 'x y' }), '?a={page}&b={URL}&c=x%20y');
});

// The theme's box and the cover's line render only with an href, so a site
// without the option shows no link anywhere (book-v0.1.2's pages).
test('no option, no link', () => {
  for (const template of [undefined, null, '', '   ']) {
    assert.equal(reportErrorHref(template, { url: 'https://example.org/', title: 'A book' }), undefined);
  }
});

test('surrounding space is trimmed', () => {
  assert.equal(reportErrorHref('  https://example.org/?p={url}\n', { url: '/a' }), 'https://example.org/?p=%2Fa');
});

test("a page's path comes from its slug", () => {
  assert.equal(pagePath('ch-one'), '/ch-one');
  assert.equal(pagePath('part.ch-one'), '/part/ch-one');
  // A folder's index page is served at the folder (`slugToUrl` drops `.index`).
  assert.equal(pagePath('sec.index'), '/sec');
  assert.equal(pagePath('index'), '/index');
  assert.equal(pagePath('ch-one', 'networks'), '/networks/ch-one');
  assert.equal(pagePath(undefined), '/');
});

// What the "Report it" link does with the page's path (ReportError.tsx):
// `pageUrl`, as the canonical link is built, on `site_url`'s origin or,
// without one, the browser's. The path is the slug's, never the address the
// reader arrived at (`/ch-one`, `/ch-one/`, `/ch-one/index.html`), so every
// report of a page names it the same way, in the canonical link's shape.
test("the page's URL, on the browser's origin as on site_url's, has the canonical link's shape", () => {
  const site = { indexSlug: 'index' };
  for (const origin of ['https://example.org', 'https://reader.example:8080']) {
    assert.equal(pageUrl({ origin, pathname: pagePath('ch-one'), ...site }), `${origin}/ch-one/`);
    assert.equal(pageUrl({ origin, pathname: pagePath('index'), ...site }), `${origin}/`);
    assert.equal(
      pageUrl({ origin, pathname: pagePath('ch-one'), baseurl: '/some/base/', ...site }),
      `${origin}/some/base/ch-one/`,
    );
    assert.equal(pageUrl({ origin, pathname: pagePath('index'), baseurl: '/some/base', ...site }), `${origin}/some/base/`);
  }
  // No origin yet (no site_url, before the page has hydrated): no URL, so
  // {url} is left empty.
  assert.equal(pageUrl({ pathname: pagePath('ch-one'), ...site }), undefined);
  assert.equal(
    reportErrorHref(NETWORKS, { url: pageUrl({ pathname: pagePath('ch-one'), ...site }), title: 'Operators' }),
    'https://github.com/QuantEcon/book-networks.myst/issues/new?template=erratum.yml&page=&title=Error:%20Operators',
  );
});
