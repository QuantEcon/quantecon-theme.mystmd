/**
 * The PDF menu's data (app/pdfMenu.ts): each PDF's language from its file
 * name, the tag that names it, and its file size. Requires Node 22.18+ or
 * 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  canonicalLang,
  formatFileSize,
  languageCandidates,
  languageChip,
  pdfItems,
  pdfLabel,
  pdfLanguages,
  pdfStem,
  sameOrigin,
  sizeFromHead,
} from '../../app/pdfMenu.ts';

/** The languages of PDFs by these file names, served as mystmd serves them. */
const langs = (names, bookLang) =>
  pdfLanguages(
    names.map((filename) => ({ url: `/_public/${filename.replace(/\.pdf$/, '')}-956f67323664fd3783cfae4648e73fc5.pdf`, filename })),
    bookLang,
  );

test("a file name's stem: no path, query, content hash or .pdf", () => {
  assert.equal(pdfStem('economic-networks-zh.pdf'), 'economic-networks-zh');
  assert.equal(pdfStem('/some/base/build/economic-networks-zh.PDF?v=2'), 'economic-networks-zh');
  assert.equal(pdfStem('/_public/economic-networks-zh-956f67323664fd3783cfae4648e73fc5.pdf'), 'economic-networks-zh');
  assert.equal(pdfStem('book-zh.txt'), undefined);
  assert.equal(pdfStem('/_public/book-1a2b3c'), undefined);
  assert.equal(pdfStem(''), undefined);
  assert.equal(pdfStem(undefined), undefined);
});

test('the codes a name may end in: two letters, with a script or region, canonical', () => {
  assert.deepEqual(languageCandidates('economic-networks-zh.pdf'), [{ tag: 'zh', stem: 'economic-networks' }]);
  // A two-part code first, then the last part alone if that is a code too
  // (`BR` is Breton's `br`); which counts is the stems' to say.
  assert.deepEqual(languageCandidates('book-pt-BR.pdf'), [
    { tag: 'pt-BR', stem: 'book' },
    { tag: 'br', stem: 'book-pt' },
  ]);
  assert.deepEqual(languageCandidates('book-zh-hant.pdf'), [{ tag: 'zh-Hant', stem: 'book' }]);
  assert.deepEqual(languageCandidates('book-es-419.pdf'), [{ tag: 'es-419', stem: 'book' }]);
  assert.deepEqual(languageCandidates('book-zh-tw.pdf'), [
    { tag: 'zh-TW', stem: 'book' },
    { tag: 'tw', stem: 'book-zh' },
  ]);
  // No hyphen, no code.
  assert.deepEqual(languageCandidates('zh.pdf'), []);
});

test('a deprecated code, a three-letter one or a word is never a language', () => {
  // The review's list: codes that stand for others, three-letter codes
  // that are English words, and words that are no code at all.
  for (const word of ['in', 'iw', 'sh', 'per', 'may', 'mar', 'cat', 'new', 'alt', 'min', 'sat', 'nov', 'fin', 'und', 'zxx']) {
    assert.deepEqual(languageCandidates(`book-${word}.pdf`), [], word);
    // Even beside a PDF that shares the stem.
    assert.deepEqual(langs(['book.pdf', `book-${word}.pdf`]), ['en', 'en'], word);
  }
  for (const word of ['2', 'final', 'print', 'web', 'v2', '2024', 'i']) {
    assert.deepEqual(langs(['book.pdf', `book-${word}.pdf`]), ['en', 'en'], word);
  }
});

test('a code counts only where another PDF shares the stem it leaves', () => {
  // The review's two-letter codes, which are languages: on their own, beside
  // a PDF of another name, they name none.
  for (const code of ['ii', 'vi', 'uk', 'sm', 'lg', 'hi', 'lo', 'id', 'se', 'ch', 'tw', 'kr', 'ms']) {
    assert.deepEqual(langs([`book-${code}.pdf`, 'other.pdf']), ['en', 'en'], code);
  }
  // Two volumes: `book-vol` and `book-vol-i` differ, so `ii` is no language.
  assert.deepEqual(langs(['book-vol-i.pdf', 'book-vol-ii.pdf']), ['en', 'en']);
  // The stem shared as another PDF's whole name.
  assert.deepEqual(langs(['economic-networks.pdf', 'economic-networks-zh.pdf']), ['en', 'zh']);
  assert.deepEqual(langs(['book-pt-BR.pdf', 'book.pdf']), ['pt-BR', 'en']);
  assert.deepEqual(langs(['book.pdf', 'book-zh-Hant.pdf']), ['en', 'zh-Hant']);
  // Or as the stem of its own code: both read.
  assert.deepEqual(langs(['book-en.pdf', 'book-zh.pdf']), ['en', 'zh']);
  assert.deepEqual(langs(['book-zh.pdf', 'book-zh-tw.pdf']), ['zh', 'zh-TW']);
  assert.deepEqual(langs(['book-pt.pdf', 'book-pt-BR.pdf']), ['pt', 'pt-BR']);
  // The edge the README warns of: two-letter edition words that are also
  // languages, sharing a stem, read as languages (Samoan, Ganda).
  assert.deepEqual(langs(['book-sm.pdf', 'book-lg.pdf']), ['sm', 'lg']);
});

test("a PDF without a language is in the book's own, and the URL serves when the file name does not", () => {
  assert.deepEqual(langs(['book.pdf', 'book-print.pdf'], 'fr'), ['fr', 'fr']);
  assert.deepEqual(langs(['book.pdf', 'book-zh.pdf'], 'zh-hans'), ['zh-Hans', 'zh']);
  // No file name: the URL, without mystmd's hash.
  assert.deepEqual(
    pdfLanguages([
      { url: '/_public/economic-networks-b30f3be116690b3f74d46172364e08a8.pdf' },
      { url: '/_public/economic-networks-zh-956f67323664fd3783cfae4648e73fc5.pdf' },
    ]),
    ['en', 'zh'],
  );
  assert.equal(canonicalLang('EN'), 'en');
  assert.equal(canonicalLang(''), 'en');
  assert.equal(canonicalLang('not a tag'), 'en');
});

test('the tag: capitals for a Latin-script language, its own name otherwise', () => {
  assert.equal(languageChip('en'), 'EN');
  assert.equal(languageChip('fr'), 'FR');
  assert.equal(languageChip('pt-BR'), 'PT-BR');
  assert.equal(languageChip('zh'), '中文');
  assert.equal(languageChip('ja'), '日本語');
  assert.equal(languageChip('ar'), 'العربية');
  // The language and its script, never its region.
  assert.equal(languageChip('zh-CN'), '中文');
  assert.equal(languageChip('zh-Hant'), '繁體中文');
  // A first capital only where the script has case: Cyrillic, not Georgian.
  assert.equal(languageChip('ru'), 'Русский');
  assert.equal(languageChip('ka'), 'ქართული');
});

test("the menu's rows: one per PDF, in order, titled by the download", () => {
  const items = pdfItems([
    { url: '/build/economic-networks.pdf', filename: 'economic-networks.pdf', title: 'PDF version' },
    { url: '/build/economic-networks-zh.pdf', filename: 'economic-networks-zh.pdf', title: '中文版 PDF' },
    { url: '/build/appendix.pdf', filename: 'appendix.pdf' },
  ]);
  assert.deepEqual(
    items.map(({ lang, chip, label }) => [lang, chip, label]),
    [
      ['en', 'EN', 'PDF version'],
      ['zh', '中文', '中文版 PDF'],
      // No title: the file name.
      ['en', 'EN', 'appendix.pdf'],
    ],
  );
});

test("a row's text: the title, the file name, then the URL's file, decoded", () => {
  assert.equal(pdfLabel({ url: '/book.pdf', filename: 'book.pdf', title: 'PDF version' }), 'PDF version');
  assert.equal(pdfLabel({ url: '/_public/book-956f67323664fd3783cfae4648e73fc5.pdf', filename: 'book.pdf' }), 'book.pdf');
  // A download with a URL alone: its file's name, so two such read apart.
  assert.equal(pdfLabel({ url: '/book.pdf' }), 'book');
  assert.equal(pdfLabel({ url: '/appendix.pdf' }), 'appendix');
  assert.equal(pdfLabel({ url: '/_public/appendix-956f67323664fd3783cfae4648e73fc5.pdf' }), 'appendix');
  assert.equal(pdfLabel({ url: 'https://example.org/files/%E4%B8%AD%E6%96%87%20edition.PDF?dl=1' }), '中文 edition');
  // A malformed escape is shown as written.
  assert.equal(pdfLabel({ url: '/book%E4.pdf' }), 'book%E4');
  // A URL that names no file: the generic label.
  assert.equal(pdfLabel({ url: 'https://example.org/' }), 'PDF');
  assert.equal(pdfLabel({}), 'PDF');
});

test('a file size in decimal units, and none for a size that is not one', () => {
  assert.equal(formatFileSize(609), '609 B');
  assert.equal(formatFileSize(48_123), '48 KB');
  assert.equal(formatFileSize(999_600), '1 MB');
  assert.equal(formatFileSize(7_100_000), '7.1 MB');
  assert.equal(formatFileSize(6_049_999), '6 MB');
  assert.equal(formatFileSize(12_345_678), '12.3 MB');
  assert.equal(formatFileSize(999_960_000), '1 GB');
  assert.equal(formatFileSize(2_500_000_000), '2.5 GB');
  for (const bad of [undefined, 0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(formatFileSize(bad), undefined, String(bad));
  }
});

test("a HEAD response's size: its Content-Length, unless it failed or is compressed", () => {
  const res = (ok, headers) => ({ ok, headers: { get: (n) => headers[n.toLowerCase()] ?? null } });
  assert.equal(sizeFromHead(res(true, { 'content-length': '7100000' })), 7_100_000);
  assert.equal(sizeFromHead(res(true, { 'content-length': '609', 'content-encoding': 'identity' })), 609);
  assert.equal(sizeFromHead(res(false, { 'content-length': '7100000' })), undefined);
  assert.equal(sizeFromHead(res(true, {})), undefined);
  assert.equal(sizeFromHead(res(true, { 'content-length': '0' })), undefined);
  assert.equal(sizeFromHead(res(true, { 'content-length': '2100', 'content-encoding': 'gzip' })), undefined);
});

test("a size is asked for only on the page's own origin", () => {
  const page = 'https://networks.quantecon.org/ch-production/';
  assert.equal(sameOrigin('/_public/economic-networks.pdf', page), true);
  assert.equal(sameOrigin('https://networks.quantecon.org/a.pdf', page), true);
  assert.equal(sameOrigin('https://github.com/QuantEcon/x/releases/download/v1/a.pdf', page), false);
  assert.equal(sameOrigin('http://networks.quantecon.org/a.pdf', page), false);
});
