/**
 * Unit tests for the warning about site-only options set in a page's front
 * matter (app/siteOnlyOptions.server.ts), which mystmd validates and the
 * theme then ignores. Plain TypeScript with no React, run under `node --test`
 * with type stripping like toc-tree.test.mjs.
 *
 * Run with: npm run test:unit
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  siteOnlyOptionWarner,
  siteOnlyOptionWarning,
  siteOnlyOptionsOnPage,
} from '../../app/siteOnlyOptions.server.ts';

test('a page that sets persistent_sidebar under site: is caught, whatever the value', () => {
  assert.deepEqual(siteOnlyOptionsOnPage({ site: { persistent_sidebar: true } }), ['persistent_sidebar']);
  assert.deepEqual(siteOnlyOptionsOnPage({ site: { persistent_sidebar: false } }), ['persistent_sidebar']);
});

test('page-level options and pages without site: are not', () => {
  assert.deepEqual(siteOnlyOptionsOnPage({ site: { hide_toc: true, hide_search: true } }), []);
  assert.deepEqual(siteOnlyOptionsOnPage({ title: 'Outline page' }), []);
  assert.deepEqual(siteOnlyOptionsOnPage({ site: null }), []);
  assert.deepEqual(siteOnlyOptionsOnPage(undefined), []);
});

test('the warning names the page and points to site.options in myst.yml', () => {
  const message = siteOnlyOptionWarning('/outline.md', 'persistent_sidebar');
  assert.match(message, /\/outline\.md/);
  assert.match(message, /site-wide option only/);
  assert.match(message, /`site\.options` in myst\.yml/);
  // myst reads a line of the theme server's output with "http://" in it as
  // the server announcing its port, and under `myst build --html` hides
  // renderer stderr with any of these words in it as npm noise.
  assert.doesNotMatch(message, /http:\/\//);
  assert.doesNotMatch(message, /WARN/);
  assert.doesNotMatch(
    message.toLowerCase(),
    /deprecated|no longer supported|do not need|please use|functionality|has been moved/
  );
});

test('each page warns once, however often it is loaded', () => {
  const messages = [];
  const warn = siteOnlyOptionWarner((message) => messages.push(message));
  const outline = { location: '/outline.md', slug: 'outline', frontmatter: { site: { persistent_sidebar: true } } };
  const notebook = { location: '/notebook.ipynb', slug: 'notebook', frontmatter: { site: { persistent_sidebar: true } } };
  warn(outline);
  warn(outline);
  warn(notebook);
  warn(outline);
  assert.deepEqual(messages, [
    siteOnlyOptionWarning('/outline.md', 'persistent_sidebar'),
    siteOnlyOptionWarning('/notebook.ipynb', 'persistent_sidebar'),
  ]);
});

test('a page that adds the option later, under myst start, still warns', () => {
  const messages = [];
  const warn = siteOnlyOptionWarner((message) => messages.push(message));
  warn({ location: '/outline.md', frontmatter: {} });
  assert.deepEqual(messages, []);
  warn({ location: '/outline.md', frontmatter: { site: { persistent_sidebar: true } } });
  assert.equal(messages.length, 1);
});

test('no page, or one with neither location nor slug', () => {
  const messages = [];
  const warn = siteOnlyOptionWarner((message) => messages.push(message));
  warn(undefined);
  warn({ frontmatter: { site: { persistent_sidebar: true } } });
  assert.deepEqual(messages, [siteOnlyOptionWarning('a page', 'persistent_sidebar')]);
});
