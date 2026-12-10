/** The document title (app/title.ts). Requires Node 22.18+ or 23.6+ (type stripping). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { brandOf, documentTitle, pageName } from '../../app/title.ts';

const SITE = 'QuantEcon Translation Manual';

test("a page's title, then the manual's", () => {
  assert.equal(documentTitle({ title: 'Reviewing on GitHub' }, SITE), 'Reviewing on GitHub · QuantEcon Translation Manual');
});

test('the short title, when the page has one', () => {
  assert.equal(
    documentTitle({ title: 'Translating QuantEcon lectures', short_title: 'Welcome' }, SITE),
    'Welcome · QuantEcon Translation Manual',
  );
});

test('one name when the page is named as the manual, or either is missing', () => {
  assert.equal(documentTitle({ title: SITE }, SITE), SITE);
  assert.equal(documentTitle({ title: 'Vocabulary' }, undefined), 'Vocabulary');
  assert.equal(documentTitle({}, SITE), SITE);
  assert.equal(documentTitle(undefined, undefined), '');
});

test('surrounding space is ignored', () => {
  assert.equal(documentTitle({ title: ' Vocabulary ' }, ` ${SITE} `), 'Vocabulary · QuantEcon Translation Manual');
});

test("a page's name: its short title, else its title", () => {
  assert.equal(pageName({ title: 'Translating QuantEcon lectures', short_title: 'Welcome' }), 'Welcome');
  assert.equal(pageName({ title: ' Vocabulary ' }), 'Vocabulary');
  assert.equal(pageName(undefined), '');
});

test('the brand: QuantEcon, then the manual\'s name', () => {
  assert.deepEqual(brandOf('QuantEcon Translation Manual'), { org: 'QuantEcon', name: 'Translation Manual' });
  assert.deepEqual(brandOf('QuantEcon Operations Manual'), { org: 'QuantEcon', name: 'Operations Manual' });
  assert.deepEqual(brandOf('Field Manual'), { org: 'QuantEcon', name: 'Field Manual' });
  assert.deepEqual(brandOf('QuantEcon'), { name: 'QuantEcon' });
});
