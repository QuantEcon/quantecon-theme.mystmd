/**
 * Unit tests for the social/SEO meta helpers (app/seo.ts). Run with
 * `npm run test:unit` (node --test with type stripping, Node >= 23.6).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getFooterLinks, getProjectHeadings } from '@myst-theme/common';

import {
  absoluteImage,
  canonicalLink,
  mergeMeta,
  normalizeBaseurl,
  ogLocale,
  pageUrl,
  prevNextLinks,
  siteOrigin,
  siteRootUrl,
  sitemapPaths,
  socialMetaTags,
} from '../../seo.ts';

const byKey = (tags) => Object.fromEntries(tags.map((t) => [t.property ?? t.name, t.content]));

test('siteOrigin: site_url wins and is reduced to an origin; domains are the fallback', () => {
  assert.equal(siteOrigin('https://python-programming.quantecon.org/'), 'https://python-programming.quantecon.org');
  assert.equal(siteOrigin('https://quantecon.github.io/lecture-python-programming.fa/'), 'https://quantecon.github.io');
  assert.equal(siteOrigin('example.org'), 'https://example.org');
  assert.equal(siteOrigin(undefined, ['python-programming.quantecon.org']), 'https://python-programming.quantecon.org');
  assert.equal(siteOrigin('', ['', ' example.org/ ']), 'https://example.org');
  assert.equal(siteOrigin(undefined, ['http://localhost:3000']), 'http://localhost:3000');
  assert.equal(siteOrigin(undefined, undefined), undefined);
  assert.equal(siteOrigin('   ', []), undefined);
});

test('siteRootUrl: the site_url origin and the base, once, with no trailing slash', () => {
  const requestOrigin = 'http://pre.render';
  // lecture-wasm: `site_url` names the base path too, and BASE_URL supplies it.
  for (const baseurl of ['/lecture-wasm', '/lecture-wasm/']) {
    assert.equal(
      siteRootUrl({ requestOrigin, siteUrl: 'https://quantecon.github.io/lecture-wasm/', baseurl }),
      'https://quantecon.github.io/lecture-wasm',
    );
  }
  // A site at the root of its own domain.
  assert.equal(
    siteRootUrl({ requestOrigin, siteUrl: 'https://python-programming.quantecon.org/' }),
    'https://python-programming.quantecon.org',
  );
  // The path in `site_url` is not the base: `siteOrigin` drops it, as it does
  // for the canonical link, so the two keep agreeing when BASE_URL is unset.
  assert.equal(
    siteRootUrl({ requestOrigin, siteUrl: 'https://quantecon.github.io/lecture-wasm/' }),
    'https://quantecon.github.io',
  );
});

test('siteRootUrl: without site_url the request origin is kept, under the base', () => {
  const requestOrigin = 'http://localhost:3000';
  assert.equal(siteRootUrl({ requestOrigin }), 'http://localhost:3000');
  assert.equal(siteRootUrl({ requestOrigin, siteUrl: '' }), 'http://localhost:3000');
  assert.equal(siteRootUrl({ requestOrigin, baseurl: '/lecture-wasm/' }), 'http://localhost:3000/lecture-wasm');
  // The `domains` fallback is `siteOrigin`'s, unchanged.
  assert.equal(siteRootUrl({ requestOrigin, domains: ['example.org'] }), 'https://example.org');
});

test('sitemapPaths: the trailing-slash form, with the project root at /', () => {
  // `getSiteSlugs` without a base: the root project's home is '', a project
  // with its own slug has `/<slug>`, and a nested page slug is already a path.
  assert.deepEqual(sitemapPaths(['', '/features', '/tools/status', '/alpha', '/alpha/page1']), [
    '/',
    '/features/',
    '/tools/status/',
    '/alpha/',
    '/alpha/page1/',
  ]);
});

test('siteRootUrl and sitemapPaths: each sitemap entry is the canonical href of the page it names', () => {
  // `createSitemap` writes `<loc>${site}${path}</loc>`; `pageUrl` builds the
  // canonical link from the page's own path, the same origin and the same base.
  const siteUrl = 'https://quantecon.github.io/lecture-wasm/';
  const pages = [
    { slug: '', pathname: '/', projectSlug: undefined },
    { slug: '/features', pathname: '/features', projectSlug: undefined },
    { slug: '/tools/status', pathname: '/tools/status', projectSlug: undefined },
    { slug: '/alpha', pathname: '/alpha', projectSlug: 'alpha' },
    { slug: '/alpha/page1', pathname: '/alpha/page1', projectSlug: 'alpha' },
  ];
  for (const baseurl of [undefined, '/lecture-wasm', '/lecture-wasm/']) {
    const site = siteRootUrl({ requestOrigin: 'http://pre.render', siteUrl, baseurl });
    const locs = sitemapPaths(pages.map((p) => p.slug)).map((path) => `${site}${path}`);
    const canonicals = pages.map(({ pathname, projectSlug }) =>
      pageUrl({ origin: siteOrigin(siteUrl), pathname, baseurl, projectSlug, indexSlug: 'index' }),
    );
    assert.deepEqual(locs, canonicals);
  }
});

test('normalizeBaseurl: no trailing slash survives, and empty means absent', () => {
  // Whoever deploys the site writes BASE_URL by hand, so both spellings arrive.
  // Every consumer joins the result to a path that already starts with a slash
  // -- the head links build `${baseurl}/favicon.ico` and `${baseurl}/myst-theme.css`,
  // and the base-URL provider builds every in-site link -- so a surviving
  // trailing slash would double the separator in all of them.
  assert.equal(normalizeBaseurl('/lecture-wasm'), '/lecture-wasm');
  assert.equal(normalizeBaseurl('/lecture-wasm/'), '/lecture-wasm');
  assert.equal(normalizeBaseurl('/lecture-wasm//'), '/lecture-wasm');
  assert.equal(normalizeBaseurl('  /quantecon-theme.mystmd/pr-preview/pr-9/  '), '/quantecon-theme.mystmd/pr-preview/pr-9');
  // Undefined rather than '' for an absent value, so `baseurl && ...` guards in
  // the Document still tell absent from present.
  assert.equal(normalizeBaseurl(undefined), undefined);
  assert.equal(normalizeBaseurl(''), undefined);
  assert.equal(normalizeBaseurl('   '), undefined);
  assert.equal(normalizeBaseurl('/'), undefined);
});

test('ogLocale: BCP 47 to OpenGraph', () => {
  assert.equal(ogLocale('en'), 'en_US');
  assert.equal(ogLocale('zh-cn'), 'zh_CN');
  assert.equal(ogLocale('fa'), 'fa_IR');
  assert.equal(ogLocale('pt-BR'), 'pt_BR');
  assert.equal(ogLocale('xx'), 'xx');
  assert.equal(ogLocale(undefined), undefined);
});

test('the full set, on a lecture page with the site-level images', () => {
  const tags = byKey(
    socialMetaTags({
      siteTitle: 'Python Programming for Economics and Finance',
      url: 'https://python-programming.quantecon.org/python-by-example/',
      options: {
        site_url: 'https://python-programming.quantecon.org',
        twitter: 'quantecon',
        og_logo_url: 'https://assets.quantecon.org/img/qe-og-logo.png',
        twitter_logo_url: 'https://assets.quantecon.org/img/qe-twitter-logo.png',
        current_language: 'en',
      },
    }),
  );
  assert.deepEqual(tags, {
    'og:type': 'website',
    'og:site_name': 'Python Programming for Economics and Finance',
    'og:url': 'https://python-programming.quantecon.org/python-by-example/',
    'og:image': 'https://assets.quantecon.org/img/qe-og-logo.png',
    'twitter:site': '@quantecon',
    'twitter:card': 'summary',
    'twitter:image': 'https://assets.quantecon.org/img/qe-twitter-logo.png',
    'og:locale': 'en_US',
  });
});

test('a page thumbnail beats the site image for og:image; twitter:image follows the Twitter logo', () => {
  const tags = byKey(
    socialMetaTags({
      url: 'https://example.org/p/',
      pageImage: '/thumb.png',
      options: {
        site_url: 'https://example.org',
        og_logo_url: 'https://x/og.png',
        twitter_logo_url: 'https://x/tw.png',
        twitter: '@qe',
      },
    }),
  );
  // Made absolute: a scraper cannot resolve a root-relative path.
  assert.equal(tags['og:image'], 'https://example.org/thumb.png');
  assert.equal(tags['twitter:image'], 'https://x/tw.png');
  assert.equal(tags['twitter:site'], '@qe');
});

test('nothing configured: only og:type, and no dangling twitter tags', () => {
  const tags = socialMetaTags({});
  assert.deepEqual(tags, [{ property: 'og:type', content: 'website' }]);
});

test('mergeMeta replaces same-key upstream tags and keeps the rest in order', () => {
  const base = [
    { title: 'T' },
    { property: 'og:title', content: 'T' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { property: 'og:image', content: '/old.png' },
  ];
  const merged = mergeMeta(base, [
    { property: 'og:image', content: '/new.png' },
    { name: 'twitter:card', content: 'summary' },
    { property: 'og:type', content: 'website' },
  ]);
  assert.deepEqual(merged, [
    { title: 'T' },
    { property: 'og:title', content: 'T' },
    { property: 'og:image', content: '/new.png' },
    { name: 'twitter:card', content: 'summary' },
    { property: 'og:type', content: 'website' },
  ]);
});

const QE = 'https://quantecon.github.io';

test('pageUrl: the trailing-slash form, with and without a base URL', () => {
  const origin = 'https://python-programming.quantecon.org';
  assert.equal(pageUrl({ origin, pathname: '/about-py' }), `${origin}/about-py/`);
  assert.equal(pageUrl({ origin, pathname: '/about-py/' }), `${origin}/about-py/`);
  assert.equal(
    pageUrl({ origin: QE, pathname: '/short-path', baseurl: '/lecture-wasm' }),
    `${QE}/lecture-wasm/short-path/`,
  );
  // A trailing slash on the base is not doubled.
  assert.equal(
    pageUrl({ origin: QE, pathname: '/short-path', baseurl: '/lecture-wasm/' }),
    `${QE}/lecture-wasm/short-path/`,
  );
});

test('pageUrl: the base appears exactly once, whether or not the path carries it', () => {
  // At render time the path has no base; on the client the router has no
  // basename so it does. Both must give the same URL.
  for (const pathname of ['/short-path', '/lecture-wasm/short-path']) {
    const url = pageUrl({ origin: QE, pathname, baseurl: '/lecture-wasm' });
    assert.equal(url, `${QE}/lecture-wasm/short-path/`);
    assert.equal((url.match(/lecture-wasm/g) ?? []).length, 1);
  }
});

test('pageUrl: a page whose slug equals the base segment is not mistaken for the root', () => {
  // The base is stripped only as a `<base>/` prefix. At render time the path
  // is the bare page path, so an exact match is the page, not the site root.
  assert.equal(
    pageUrl({ origin: QE, pathname: '/notebook', baseurl: '/notebook' }),
    `${QE}/notebook/notebook/`,
  );
  // ...and the client path for that same page agrees.
  assert.equal(
    pageUrl({ origin: QE, pathname: '/notebook/notebook', baseurl: '/notebook' }),
    `${QE}/notebook/notebook/`,
  );
  // The home page of that site still resolves to the root.
  assert.equal(pageUrl({ origin: QE, pathname: '/notebook/', baseurl: '/notebook' }), `${QE}/notebook/`);
});

test('pageUrl: the home page is the site root, named by path or by index slug', () => {
  assert.equal(pageUrl({ origin: QE, pathname: '/', baseurl: '/lecture-wasm' }), `${QE}/lecture-wasm/`);
  // With a base URL the export renders the root index.html by requesting the
  // index slug, so that is the home page's render-time path -- and the slug's
  // own URL is not served.
  assert.equal(
    pageUrl({ origin: QE, pathname: '/intro', baseurl: '/lecture-wasm', indexSlug: 'intro' }),
    `${QE}/lecture-wasm/`,
  );
  assert.equal(pageUrl({ origin: QE, pathname: '/intro', indexSlug: 'intro' }), `${QE}/`);
  // A different page is unaffected by the index slug.
  assert.equal(
    pageUrl({ origin: QE, pathname: '/introduction', indexSlug: 'intro' }),
    `${QE}/introduction/`,
  );
});

test('pageUrl: a project home page resolves to the project root, not the site root', () => {
  // On a site whose projects carry a slug, the export renders the project's
  // own index.html by requesting `<projectSlug>/<indexSlug>` and writes it as
  // `<projectSlug>/index.html`, so the served URL is the project root.
  assert.equal(
    pageUrl({
      origin: QE,
      pathname: '/alpha/index',
      baseurl: '/lecture-wasm',
      projectSlug: 'alpha',
      indexSlug: 'index',
    }),
    `${QE}/lecture-wasm/alpha/`,
  );
  // Without a base URL the same project home is requested at its slug.
  assert.equal(
    pageUrl({ origin: QE, pathname: '/alpha', projectSlug: 'alpha', indexSlug: 'index' }),
    `${QE}/alpha/`,
  );
  // Any other page of that project keeps its own path.
  assert.equal(
    pageUrl({
      origin: QE,
      pathname: '/alpha/page1',
      baseurl: '/lecture-wasm',
      projectSlug: 'alpha',
      indexSlug: 'index',
    }),
    `${QE}/lecture-wasm/alpha/page1/`,
  );
});

test('pageUrl: nothing without an origin, as Sphinx emits nothing without html_baseurl', () => {
  assert.equal(pageUrl({ pathname: '/about-py' }), undefined);
  assert.equal(pageUrl({ origin: undefined, pathname: '/', baseurl: '/x' }), undefined);
});

test('canonicalLink: a link descriptor, or nothing', () => {
  assert.deepEqual(canonicalLink('https://example.org/p/'), [
    { tagName: 'link', rel: 'canonical', href: 'https://example.org/p/' },
  ]);
  assert.deepEqual(canonicalLink(undefined), []);
});

test('absoluteImage: only root-relative paths take the origin', () => {
  assert.equal(absoluteImage('/build/graph.png', 'https://example.org'), 'https://example.org/build/graph.png');
  assert.equal(absoluteImage('https://cdn.example/og.png', 'https://example.org'), 'https://cdn.example/og.png');
  assert.equal(absoluteImage('/build/graph.png', undefined), '/build/graph.png');
  assert.equal(absoluteImage(undefined, 'https://example.org'), undefined);
  // A protocol-relative URL names its own host: it starts with a slash but is
  // not a path on this site, so prefixing the origin would break it.
  assert.equal(absoluteImage('//assets.example.org/og.png', 'https://example.org'), '//assets.example.org/og.png');
});

test('og:url comes from the same URL the canonical link uses', () => {
  const url = pageUrl({
    origin: 'https://quantecon.github.io',
    pathname: '/short-path',
    baseurl: '/lecture-wasm',
  });
  const tags = byKey(socialMetaTags({ url, options: { site_url: 'https://quantecon.github.io' } }));
  assert.equal(tags['og:url'], url);
  assert.equal(canonicalLink(url)[0].href, url);
});

// A lecture site's manifest, shaped like test-lecture-theme-mystmd's: a home
// page at the `index` slug, part titles with no page, numbered lectures, and
// one lecture whose slug is two segments deep.
const LECTURES = {
  projects: [
    {
      index: 'index',
      title: 'Theme Parity Test Lectures',
      pages: [
        { title: 'Text and Structure', level: 1 },
        { slug: 'typography', title: 'Text and Page Structure', enumerator: '1', level: 2 },
        { slug: 'references', title: 'Cross-References and Citations', enumerator: '3', level: 2 },
        { title: 'Executable Content', level: 1 },
        { slug: 'code-cells', title: 'Code Cells', enumerator: '4', level: 2 },
        { slug: 'long-cells', title: 'Long Cells', enumerator: '5', level: 2 },
        { slug: 'tools.status', title: 'Status', enumerator: '16', level: 2 },
      ],
    },
  ],
};

/** The links the lecture routes write for a page, from the loader's own data. */
const linksFor = (slug, site = {}) =>
  prevNextLinks({
    footer: getFooterLinks(LECTURES, undefined, slug),
    headings: getProjectHeadings(LECTURES, undefined),
    indexSlug: 'index',
    ...site,
  });

test('prevNextLinks: a middle page names both neighbours, numbered as the Sphinx builds title them', () => {
  // Sphinx writes, for code_cells.html:
  //   <link rel="prev" title="3. Cross-References and Citations" href="references.html">
  //   <link rel="next" title="5. Long Cells" href="long_cells.html">
  // The part title between them ("Executable Content") has no page, so it is
  // not a neighbour.
  assert.deepEqual(linksFor('code-cells'), [
    { tagName: 'link', rel: 'prev', href: '/references/', title: '3. Cross-References and Citations' },
    { tagName: 'link', rel: 'next', href: '/long-cells/', title: '5. Long Cells' },
  ]);
});

test('prevNextLinks: the home page has only a next, and the first lecture points back at the site root', () => {
  assert.deepEqual(linksFor('index'), [
    { tagName: 'link', rel: 'next', href: '/typography/', title: '1. Text and Page Structure' },
  ]);
  // The home page is named by the root, never by its index slug (`/index/`
  // is not served), and carries the project's title unnumbered, as Sphinx's
  // `title="Theme Parity Test Lectures" href="intro.html"`.
  assert.deepEqual(linksFor('typography')[0], {
    tagName: 'link',
    rel: 'prev',
    href: '/',
    title: 'Theme Parity Test Lectures',
  });
});

test('prevNextLinks: the last page has only a prev; a nested slug keeps its path', () => {
  assert.deepEqual(linksFor('tools.status'), [
    { tagName: 'link', rel: 'prev', href: '/long-cells/', title: '5. Long Cells' },
  ]);
  assert.equal(linksFor('long-cells')[1].href, '/tools/status/');
});

test('prevNextLinks: under a base URL, applied once whether or not it ends in a slash', () => {
  for (const baseurl of ['/lecture-wasm', '/lecture-wasm/']) {
    assert.deepEqual(
      linksFor('code-cells', { baseurl }).map((l) => l.href),
      ['/lecture-wasm/references/', '/lecture-wasm/long-cells/'],
    );
    // The home page is the base itself, slashed: what the host serves.
    assert.equal(linksFor('typography', { baseurl })[0].href, '/lecture-wasm/');
    assert.equal(linksFor('index', { baseurl })[0].href, '/lecture-wasm/typography/');
  }
});

test('prevNextLinks: a neighbour whose slug equals the base segment is not taken for the root', () => {
  // The footer's urls never carry the base, so nothing is stripped from them:
  // `/notebook` under base `/notebook` is the page, not the site root.
  const footer = { navigation: { next: { title: 'Notebook', url: '/notebook' } } };
  assert.equal(prevNextLinks({ footer, baseurl: '/notebook' })[0].href, '/notebook/notebook/');
});

test('prevNextLinks: a project with its own slug keeps its links inside the project', () => {
  const config = {
    projects: [
      {
        slug: 'alpha',
        index: 'index',
        title: 'Alpha',
        pages: [
          { slug: 'page1', title: 'One', level: 1 },
          { slug: 'page2', title: 'Two', level: 1 },
        ],
      },
    ],
  };
  const links = (slug) =>
    prevNextLinks({
      footer: getFooterLinks(config, 'alpha', slug),
      headings: getProjectHeadings(config, 'alpha'),
      baseurl: '/lecture-wasm',
      projectSlug: 'alpha',
      indexSlug: 'index',
    });
  assert.deepEqual(
    links('page1').map(({ rel, href }) => [rel, href]),
    [
      ['prev', '/lecture-wasm/alpha/'],
      ['next', '/lecture-wasm/alpha/page2/'],
    ],
  );
});

test('prevNextLinks: no neighbours, no footer, or no headings to number them', () => {
  assert.deepEqual(prevNextLinks({ footer: { navigation: {} } }), []);
  assert.deepEqual(prevNextLinks({ footer: {} }), []);
  assert.deepEqual(prevNextLinks({}), []);
  // A page the toc does not list gets no footer from getFooterLinks.
  assert.deepEqual(linksFor('not-in-the-toc'), []);
  // Without headings the titles are unnumbered, and the links still render.
  const footer = getFooterLinks(LECTURES, undefined, 'code-cells');
  assert.deepEqual(
    prevNextLinks({ footer }).map((l) => l.title),
    ['Cross-References and Citations', 'Long Cells'],
  );
});
