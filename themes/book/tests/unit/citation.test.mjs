/**
 * citation_* meta and the book's PDF (app/citation.ts). Requires Node 22.18+
 * or 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bookPdf, citationMeta } from '../../app/citation.ts';

const project = {
  title: 'Economic Networks: Theory and Computation',
  authors: [{ name: 'Thomas J. Sargent' }, { name: 'John Stachurski' }],
  doi: '10.1017/9781009456340',
  venue: { title: 'QuantEcon' },
  downloads: [{ url: '/economic-networks.pdf', format: 'pdf' }],
};
const pairs = (tags) => tags.map((t) => `${t.name}=${t.content}`);

test('the cover cites the book', () => {
  assert.deepEqual(pairs(citationMeta({ project, origin: 'https://example.org' })), [
    'citation_title=Economic Networks: Theory and Computation',
    'citation_author=Thomas J. Sargent',
    'citation_author=John Stachurski',
    'citation_publisher=QuantEcon',
    'citation_doi=10.1017/9781009456340',
    'citation_pdf_url=https://example.org/economic-networks.pdf',
  ]);
});

test('a chapter cites itself in the book', () => {
  const tags = pairs(citationMeta({ project, chapterTitle: 'Production', url: 'https://example.org/ch-production/' }));
  assert.equal(tags[0], 'citation_title=Production');
  assert.equal(tags[1], 'citation_inbook_title=Economic Networks: Theory and Computation');
  assert.ok(tags.includes('citation_public_url=https://example.org/ch-production/'));
  // No origin: the PDF path is left as the site gives it.
  assert.ok(tags.includes('citation_pdf_url=/economic-networks.pdf'));
});

test('nothing without a title', () => {
  assert.deepEqual(citationMeta({ project: {} }), []);
});

// The cover's button, the masthead's and the drawer's links and
// citation_pdf_url all take the PDF from bookPdf, so a book without one
// shows no Download PDF anywhere.
test("the book's PDF: the first PDF download, by its format or its URL", () => {
  const byFormat = { url: '/_public/book-1a2b', format: 'pdf', filename: 'book.pdf' };
  const byUrl = { url: '/_public/book-1a2b.PDF' };
  assert.equal(bookPdf({ downloads: [{ url: '/data.zip', format: 'zip' }, byFormat, byUrl] }), byFormat);
  assert.equal(bookPdf({ downloads: [{ url: '/data.zip' }, byUrl] }), byUrl);
});

test("no PDF download, no book's PDF", () => {
  assert.equal(bookPdf(undefined), undefined);
  assert.equal(bookPdf(null), undefined);
  assert.equal(bookPdf({}), undefined);
  assert.equal(bookPdf({ downloads: [] }), undefined);
  assert.equal(bookPdf({ downloads: [{ url: '/data.zip', format: 'zip' }, { title: 'Slides' }] }), undefined);
  assert.ok(!pairs(citationMeta({ project: { title: 'A book' } })).some((t) => t.startsWith('citation_pdf_url')));
});
