/**
 * Finding a page's diagrams, reading their files from the content server
 * and placing them inline, or leaving them as images (app/diagrams.ts).
 * Requires Node 22.18+ or 23.6+ (type stripping).
 *
 * The nodes are as mystmd 1.15 writes them: `:::{figure} diagrams/x.svg`
 * with `:class: diagram` is a `container` of kind `figure` with the class,
 * holding an `image` whose `url` is the copied file's and whose `urlSource`
 * is the author's path. The page loader has pointed `url` at the content
 * server, or at the static folder in a static build.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DIAGRAM_FIELD,
  DIAGRAM_MAX_BYTES,
  contentUrl,
  diagramImages,
  diagramParts,
  fromOtherSite,
  inlineDiagrams,
  isDiagramFigure,
  isSvgUrl,
  readSvg,
} from '../../app/diagrams.ts';
import { prefixSvg, sanitizeSvg } from '../../app/svg.ts';

const CDN = 'http://localhost:3100/';
const ROOTS = { content: CDN, public: '/_public/' };
const SVG = '<svg viewBox="0 0 10 10"><marker id="arrow"/><line class="d-flow" marker-end="url(#arrow)"/></svg>';

const image = (url, extra = {}) => ({ type: 'image', url, alt: `Alt for ${url}`, ...extra });
const caption = { type: 'caption', children: [{ type: 'paragraph', children: [{ type: 'text', value: 'A caption' }] }] };
const figure = (cls, ...children) => ({ type: 'container', kind: 'figure', ...(cls ? { class: cls } : {}), children });
const root = (...children) => ({ type: 'root', children: [{ type: 'block', children }] });

/** A fetch that answers from `files` (URL to body), with a 404 for any other URL. */
function serve(files, seen = []) {
  return async (url, init) => {
    seen.push(url);
    assert.ok(init.signal instanceof AbortSignal, 'every request has a time limit');
    if (url in files) return new Response(files[url]);
    return new Response('not found', { status: 404 });
  };
}

test('a diagram figure is a figure with the class `diagram`, among any others', () => {
  assert.equal(isDiagramFigure(figure('diagram')), true);
  assert.equal(isDiagramFigure(figure('wide diagram')), true);
  assert.equal(isDiagramFigure(figure(undefined)), false);
  assert.equal(isDiagramFigure(figure('diagrams')), false);
  assert.equal(isDiagramFigure({ type: 'image', class: 'diagram' }), false);
});

test("the images of a page's diagram figures, and of no other figure", () => {
  const a = image(`${CDN}a.svg`);
  const b = image(`${CDN}b.svg`);
  const plain = image(`${CDN}plain.svg`);
  const nested = image(`${CDN}nested.svg`);
  const tree = root(
    figure('diagram', a, caption),
    figure(undefined, plain, caption),
    { type: 'admonition', children: [figure('diagram', b)] },
    figure('diagram', figure(undefined, nested)),
  );
  assert.deepEqual(diagramImages(tree), [a, b, nested]);
});

test("an image in a diagram figure's caption or legend is inline, not a diagram", () => {
  const own = image(`${CDN}own.svg`);
  const sub = image(`${CDN}sub.svg`);
  const icon = image(`${CDN}icon.svg`);
  const legendIcon = image(`${CDN}legend-icon.svg`);
  const subIcon = image(`${CDN}sub-icon.svg`);
  const text = (type, img) => ({ type, children: [{ type: 'paragraph', children: [{ type: 'text', value: 'See ' }, img] }] });
  const tree = root(
    figure('diagram', own, text('caption', icon), text('legend', legendIcon)),
    figure('diagram', figure(undefined, sub, text('caption', subIcon))),
  );
  assert.deepEqual(diagramImages(tree), [own, sub]);
});

test('an SVG URL ends in .svg, before any query or fragment, in any case', () => {
  assert.equal(isSvgUrl('/_public/x-0a1b.svg'), true);
  assert.equal(isSvgUrl('http://localhost:3100/X.SVG?v=1#top'), true);
  assert.equal(isSvgUrl('/_public/x.png'), false);
  assert.equal(isSvgUrl('/_public/x.svg.png'), false);
});

test("a file's content server URL, from the content server or the static folder", () => {
  assert.equal(contentUrl(image(`${CDN}x.svg`, { urlSource: 'diagrams/x.svg' }), ROOTS), `${CDN}x.svg`);
  assert.equal(contentUrl(image('/_public/x.svg'), ROOTS), `${CDN}x.svg`);
  // A site under a sub-path.
  assert.equal(contentUrl(image('/docs/_public/x.svg'), { ...ROOTS, public: '/docs/_public/' }), `${CDN}x.svg`);
});

test('a remote file is not one of the site\'s own, even when mystmd copied it', () => {
  assert.equal(contentUrl(image('https://example.org/x.svg'), ROOTS), null);
  assert.equal(contentUrl(image(`${CDN}x.svg`, { urlSource: 'https://example.org/x.svg' }), ROOTS), null);
  assert.equal(contentUrl(image('/elsewhere/x.svg'), ROOTS), null);
  assert.equal(contentUrl({ type: 'image' }, ROOTS), null);
});

test('readSvg reads a file, and says why when it cannot', async () => {
  const fetch = serve({ [`${CDN}x.svg`]: SVG });
  assert.deepEqual(await readSvg(`${CDN}x.svg`, { fetch }), { ok: true, text: SVG });
  assert.deepEqual(await readSvg(`${CDN}gone.svg`, { fetch }), {
    ok: false,
    reason: 'the content server answered 404',
  });
  const refused = async () => {
    throw new TypeError('fetch failed');
  };
  assert.deepEqual(await readSvg(`${CDN}x.svg`, { fetch: refused }), {
    ok: false,
    reason: 'it could not be read (fetch failed)',
  });
});

test('readSvg gives up on a server that does not answer in time', async () => {
  const silent = (url, { signal }) =>
    new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const read = await readSvg(`${CDN}x.svg`, { fetch: silent, timeoutMs: 20 });
  assert.equal(read.ok, false);
  assert.match(read.reason, /^it could not be read \(.*time/i);
});

test('readSvg reads a file of the size limit, and stops at the first byte over it', async () => {
  const limit = 1024;
  const exact = 'x'.repeat(limit);
  const over = 'x'.repeat(limit + 1);
  const fetch = serve({ [`${CDN}exact.svg`]: exact, [`${CDN}over.svg`]: over });
  assert.deepEqual(await readSvg(`${CDN}exact.svg`, { fetch, maxBytes: limit }), { ok: true, text: exact });
  assert.deepEqual(await readSvg(`${CDN}over.svg`, { fetch, maxBytes: limit }), {
    ok: false,
    reason: 'it is larger than 1 KiB',
  });
  // A declared length over the limit is refused before the body is read,
  // and the body is cancelled, so its connection is not held open.
  const { body, seen } = watchedBody();
  const declared = async () => new Response(body, { headers: { 'content-length': String(limit + 1) } });
  assert.equal((await readSvg(`${CDN}x.svg`, { fetch: declared, maxBytes: limit })).ok, false);
  assert.deepEqual(seen, { pulled: false, cancelled: true });
});

/** A body that records whether it was read and whether it was cancelled. */
function watchedBody() {
  const seen = { pulled: false, cancelled: false };
  const body = new ReadableStream(
    {
      pull(controller) {
        seen.pulled = true;
        controller.close();
      },
      cancel() {
        seen.cancelled = true;
      },
    },
    // Pulled only when read.
    { highWaterMark: 0 },
  );
  return { body, seen };
}

test('readSvg cancels the body of an answer it refuses, so the connection is not held open', async () => {
  const { body, seen } = watchedBody();
  const fetch = async () => new Response(body, { status: 404 });
  assert.deepEqual(await readSvg(`${CDN}x.svg`, { fetch }), { ok: false, reason: 'the content server answered 404' });
  assert.deepEqual(seen, { pulled: false, cancelled: true });
  // A body that fails to cancel does not change the reason.
  const failing = new ReadableStream({
    cancel() {
      throw new Error('cancel failed');
    },
  });
  const refused = await readSvg(`${CDN}x.svg`, { fetch: async () => new Response(failing, { status: 500 }) });
  assert.deepEqual(refused, { ok: false, reason: 'the content server answered 500' });
});

test('the size limit is 256 KiB', () => {
  assert.equal(DIAGRAM_MAX_BYTES, 256 * 1024);
});

test('a UTF-8 file is read as UTF-8, with any byte-order mark removed', async () => {
  const bytes = new Uint8Array([0xef, 0xbb, 0xbf, ...new TextEncoder().encode('<svg><text>Ōmi — 近江</text></svg>')]);
  const read = await readSvg(`${CDN}x.svg`, { fetch: async () => new Response(bytes) });
  assert.deepEqual(read, { ok: true, text: '<svg><text>Ōmi — 近江</text></svg>' });
});

test('inlineDiagrams places each diagram that can be, and warns once for each that cannot', async () => {
  const good = image(`${CDN}good.svg`, { urlSource: 'diagrams/good.svg' });
  const again = image('/_public/good.svg', { urlSource: 'diagrams/good.svg' });
  const broken = image(`${CDN}broken.svg`, { urlSource: 'diagrams/broken.svg' });
  const missing = image(`${CDN}missing.svg`, { urlSource: 'diagrams/missing.svg' });
  const big = image(`${CDN}big.svg`, { urlSource: 'diagrams/big.svg' });
  const styled = image(`${CDN}styled.svg`, { urlSource: 'diagrams/styled.svg' });
  const remote = image('https://example.org/remote.svg');
  const raster = image(`${CDN}photo.png`, { urlSource: 'photo.png' });
  const plain = image(`${CDN}good.svg`, { urlSource: 'diagrams/good.svg' });
  const icon = image(`${CDN}icon.svg`, { urlSource: 'icon.svg' });
  const tree = root(
    figure('diagram', good, { type: 'caption', children: [{ type: 'paragraph', children: [icon] }] }),
    figure('diagram', again),
    figure('diagram', broken),
    figure('diagram', missing),
    figure('diagram', big),
    figure('diagram', styled),
    figure('diagram', remote),
    figure('diagram', raster),
    figure(undefined, plain),
  );
  const seen = [];
  const warnings = [];
  await inlineDiagrams(tree, {
    roots: ROOTS,
    fetch: serve(
      {
        [`${CDN}good.svg`]: SVG,
        [`${CDN}broken.svg`]: '<svg><g></svg>',
        [`${CDN}big.svg`]: `<svg>${' '.repeat(2048)}</svg>`,
        [`${CDN}styled.svg`]: '<svg><style>rect { fill: red }</style></svg>',
      },
      seen,
    ),
    sanitize: sanitizeSvg,
    warn: (message) => warnings.push(message),
    maxBytes: 1024,
  });

  for (const placed of [good, again]) {
    assert.equal(
      prefixSvg(diagramParts(placed), 'p-'),
      `<svg viewBox="0 0 10 10" role="img" aria-label="${placed.alt}"><marker id="p-arrow"/><line class="d-flow" marker-end="url(#p-arrow)"/></svg>`,
    );
  }
  for (const left of [broken, missing, big, styled, remote, raster, plain, icon]) {
    assert.equal(left[DIAGRAM_FIELD], undefined, left.url);
    assert.equal(diagramParts(left), undefined);
  }
  assert.deepEqual(warnings.sort(), [
    'The diagram diagrams/big.svg is shown as an image: it is larger than 1 KiB.',
    'The diagram diagrams/broken.svg is shown as an image: its markup does not parse: </svg> closes <g> (at character 14).',
    'The diagram diagrams/missing.svg is shown as an image: the content server answered 404.',
    'The diagram diagrams/styled.svg is shown as an image: it has a <style> element, whose rules would apply to the whole page.',
    "The diagram https://example.org/remote.svg is shown as an image: it is not one of the site's own files.",
  ]);
  // No request for a remote file, a raster image, a figure that is not a
  // diagram or an icon in a diagram's caption.
  assert.deepEqual(seen.sort(), [
    `${CDN}big.svg`,
    `${CDN}broken.svg`,
    `${CDN}good.svg`,
    `${CDN}good.svg`,
    `${CDN}missing.svg`,
    `${CDN}styled.svg`,
  ]);
});

test('a diagram whose sanitising throws is left an image, with a warning, and the rest are placed', async () => {
  const bad = image(`${CDN}bad.svg`, { urlSource: 'diagrams/bad.svg' });
  const good = image(`${CDN}good.svg`, { urlSource: 'diagrams/good.svg' });
  const warnings = [];
  await inlineDiagrams(root(figure('diagram', bad), figure('diagram', good)), {
    roots: ROOTS,
    fetch: serve({ [`${CDN}bad.svg`]: '<svg id="boom"/>', [`${CDN}good.svg`]: SVG }),
    sanitize: (markup, opts) => {
      if (markup.includes('boom')) throw new RangeError('Maximum call stack size exceeded');
      return sanitizeSvg(markup, opts);
    },
    warn: (message) => warnings.push(message),
  });
  assert.equal(diagramParts(bad), undefined);
  assert.ok(diagramParts(good));
  assert.deepEqual(warnings, [
    'The diagram diagrams/bad.svg is shown as an image: it could not be sanitised (Maximum call stack size exceeded).',
  ]);
});

test('inlineDiagrams removes markup the page already carried, wherever it is', async () => {
  const carried = () => ({ [DIAGRAM_FIELD]: ['<svg onload="alert(1)">', '</svg>'] });
  const placed = image(`${CDN}good.svg`, { urlSource: 'diagrams/good.svg', ...carried() });
  const remote = image('https://example.org/remote.svg', carried());
  const missing = image(`${CDN}missing.svg`, { urlSource: 'diagrams/missing.svg', ...carried() });
  const plain = image(`${CDN}plain.svg`, carried());
  const elsewhere = { type: 'paragraph', ...carried() };
  const tree = root(
    figure('diagram', placed),
    figure('diagram', remote),
    figure('diagram', missing),
    figure(undefined, plain),
    elsewhere,
  );
  await inlineDiagrams(tree, { roots: ROOTS, fetch: serve({ [`${CDN}good.svg`]: SVG }), sanitize: sanitizeSvg, warn: () => {} });
  assert.ok(!diagramParts(placed).join('').includes('alert'), 'the placed diagram has its own markup');
  for (const node of [remote, missing, plain, elsewhere]) assert.equal(DIAGRAM_FIELD in node, false);
});

test('a tree from another site is drawn with no diagram markup', () => {
  const node = { [DIAGRAM_FIELD]: ['<svg>', '</svg>'] };
  // Not in a preview, or in a preview of this site's own pages.
  for (const source of [{}, { inCrossRef: true, remote: false }, { remote: true, url: '/diagrams', dataUrl: '/diagrams.json' }]) {
    assert.equal(fromOtherSite(source), false, JSON.stringify(source));
    assert.deepEqual(diagramParts(node, source), ['<svg>', '</svg>']);
  }
  // A preview of another project, whose page the browser fetches from that project's site.
  for (const source of [
    { remote: true, remoteBaseUrl: 'https://other.example', url: '/page', dataUrl: '/page.json' },
    { remote: true, url: '/page', dataUrl: 'https://other.example/page.json' },
    { remote: true, url: '/page', dataUrl: '//other.example/page.json' },
    { remote: true, url: 'HTTPS://other.example/page' },
  ]) {
    assert.equal(fromOtherSite(source), true, JSON.stringify(source));
    assert.equal(diagramParts(node, source), undefined);
  }
});

test('diagramParts reads only a list of strings', () => {
  assert.deepEqual(diagramParts({ [DIAGRAM_FIELD]: ['<svg>', '</svg>'] }), ['<svg>', '</svg>']);
  assert.equal(diagramParts({ [DIAGRAM_FIELD]: '<svg/>' }), undefined);
  assert.equal(diagramParts({ [DIAGRAM_FIELD]: [1] }), undefined);
  assert.equal(diagramParts({}), undefined);
});
