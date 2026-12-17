/**
 * The PDF menu's data (app/pdfMenu.ts): each PDF's language from its file
 * name, the tag that names it, and its file size. Requires Node 22.18+ or
 * 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatFileSize,
  languageChip,
  languageFromName,
  pdfItems,
  pdfLanguage,
  sizeFromHead,
} from '../../app/pdfMenu.ts';

test('the language is the BCP 47 tag after the last hyphen before .pdf', () => {
  assert.equal(languageFromName('economic-networks-zh.pdf'), 'zh');
  assert.equal(languageFromName('economic-networks-ja.PDF'), 'ja');
  assert.equal(languageFromName('book-fr.pdf'), 'fr');
  // Only the last path segment counts, and a query is ignored.
  assert.equal(languageFromName('/some/base/build/economic-networks-zh.pdf?v=2'), 'zh');
  // So is the content hash on the name of a file mystmd serves.
  assert.equal(languageFromName('/_public/economic-networks-zh-956f67323664fd3783cfae4648e73fc5.pdf'), 'zh');
  assert.equal(languageFromName('/_public/economic-networks-b30f3be116690b3f74d46172364e08a8.pdf'), undefined);
  // The tag comes back in canonical case.
  assert.equal(languageFromName('book-ZH.pdf'), 'zh');
});

test('a two-part tag, a language with its region or script, is read whole', () => {
  assert.equal(languageFromName('book-pt-BR.pdf'), 'pt-BR');
  assert.equal(languageFromName('book-zh-hant.pdf'), 'zh-Hant');
  assert.equal(languageFromName('book-es-419.pdf'), 'es-419');
  // A region with no language before it is the language alone: `de`, not `art-DE`.
  assert.equal(languageFromName('the-art-de.pdf'), 'de');
});

test('a name with no language tag names no language', () => {
  for (const name of [
    'economic-networks.pdf',
    'chapter-2.pdf',
    'book-final.pdf',
    'book-print.pdf',
    'book-web.pdf',
    'book-v2.pdf',
    'book-2024.pdf',
    'zh.pdf',
    'book-und.pdf',
    'book-zxx.pdf',
    'book-zh.txt',
    '/_public/book-1a2b3c',
    '',
    undefined,
  ]) {
    assert.equal(languageFromName(name), undefined, String(name));
  }
});

test("a PDF's language: its file name, then its URL, then the book's own", () => {
  assert.equal(pdfLanguage({ url: '/build/x-1a2b.pdf', filename: 'economic-networks-zh.pdf' }), 'zh');
  assert.equal(pdfLanguage({ url: '/build/economic-networks-zh.pdf' }), 'zh');
  assert.equal(pdfLanguage({ url: '/build/economic-networks.pdf', filename: 'economic-networks.pdf' }), 'en');
  assert.equal(pdfLanguage({ url: '/build/economic-networks.pdf' }, 'fr'), 'fr');
});

test('the tag: capitals for a Latin-script language, its own name otherwise', () => {
  assert.equal(languageChip('en'), 'EN');
  assert.equal(languageChip('fr'), 'FR');
  assert.equal(languageChip('pt-BR'), 'PT-BR');
  assert.equal(languageChip('zh'), '中文');
  assert.equal(languageChip('ja'), '日本語');
  assert.equal(languageChip('ar'), 'العربية');
  // A first capital where the script has capitals.
  assert.equal(languageChip('ru'), 'Русский');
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

test('a file size in decimal units, and none for a size that is not one', () => {
  assert.equal(formatFileSize(609), '609 B');
  assert.equal(formatFileSize(48_123), '48 KB');
  assert.equal(formatFileSize(999_600), '1 MB');
  assert.equal(formatFileSize(7_100_000), '7.1 MB');
  assert.equal(formatFileSize(6_049_999), '6 MB');
  assert.equal(formatFileSize(12_345_678), '12.3 MB');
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
