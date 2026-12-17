/**
 * The Cite menu's citation of the book (app/cite.ts): APA 7, Chicago (18th
 * ed.; notes-bibliography, bibliography entry), BibTeX and RIS for one book,
 * from the project's metadata, and the reading of a `citation_bib` file.
 * Requires Node 22.18+ or 23.6+ (type stripping).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  apa,
  bareDoi,
  bibtex,
  bibtexEscape,
  bibtexKey,
  bookCitation,
  chicago,
  citationFileStem,
  initials,
  parseName,
  personName,
  plainText,
  readCitationBib,
  readCitationBibOnce,
  ris,
  sentenceCase,
  yearOf,
} from '../../app/cite.ts';

/** Economic Networks, as mystmd 1.15.0 gives it in the site manifest. */
const networks = {
  title: 'Economic Networks: Theory and Computation',
  authors: [
    {
      name: 'Thomas J. Sargent',
      nameParsed: { literal: 'Thomas J. Sargent', given: 'Thomas J.', family: 'Sargent' },
    },
    { name: 'John Stachurski', nameParsed: { literal: 'John Stachurski', given: 'John', family: 'Stachurski' } },
  ],
  date: '2024-01-01',
  doi: '10.1017/9781009456340',
  venue: { title: 'QuantEcon' },
};
const CUP = { publisher: 'Cambridge University Press' };
const cite = (project, opts = CUP) => bookCitation(project, opts);
/** A project with these authors (names as written in myst.yml, split here). */
const withAuthors = (...names) => ({ ...networks, authors: names.map((name) => ({ name })) });

test('Economic Networks in each style', () => {
  const c = cite(networks);
  assert.equal(
    plainText(apa(c)),
    'Sargent, T. J., & Stachurski, J. (2024). Economic networks: Theory and computation. Cambridge University Press. https://doi.org/10.1017/9781009456340',
  );
  assert.equal(
    plainText(chicago(c)),
    'Sargent, Thomas J., and John Stachurski. Economic Networks: Theory and Computation. Cambridge University Press, 2024. https://doi.org/10.1017/9781009456340.',
  );
  assert.equal(
    bibtex(c),
    [
      '@book{sargent2024economic,',
      '  author    = {Sargent, Thomas J. and Stachurski, John},',
      '  title     = {{Economic Networks: Theory and Computation}},',
      '  publisher = {Cambridge University Press},',
      '  year      = {2024},',
      '  doi       = {10.1017/9781009456340}',
      '}',
      '',
    ].join('\n'),
  );
  assert.equal(
    ris(c),
    [
      'TY  - BOOK',
      'AU  - Sargent, Thomas J.',
      'AU  - Stachurski, John',
      'TI  - Economic Networks: Theory and Computation',
      'PY  - 2024',
      'PB  - Cambridge University Press',
      'DO  - 10.1017/9781009456340',
      'ER  - ',
      '',
    ].join('\r\n'),
  );
  assert.equal(citationFileStem(c), 'economic-networks');
});

test('the title is in italics, and only the title', () => {
  for (const runs of [apa(cite(networks)), chicago(cite(networks))]) {
    const italic = runs.filter((r) => r.italic);
    assert.equal(italic.length, 1);
    assert.match(italic[0].text, /^Economic [Nn]etworks: Theory and [Cc]omputation$/);
  }
  // Without authors the title leads, still in italics.
  const [first, rest] = apa(cite({ ...networks, authors: [] }));
  assert.deepEqual(first, { text: 'Economic networks: Theory and computation', italic: true });
  assert.equal(rest.text, '. (2024). Cambridge University Press. https://doi.org/10.1017/9781009456340');
  assert.equal(
    plainText(chicago(cite({ ...networks, authors: [] }))),
    'Economic Networks: Theory and Computation. Cambridge University Press, 2024. https://doi.org/10.1017/9781009456340.',
  );
});

test('the subtitle is `subtitle` if set, else the part after the first colon', () => {
  assert.deepEqual(
    [cite(networks).title, cite(networks).subtitle],
    ['Economic Networks', 'Theory and Computation'],
  );
  // A `subtitle` wins, and the title is kept whole.
  const both = cite({ ...networks, title: 'Economic Networks', subtitle: 'Theory and Computation' });
  assert.deepEqual([both.title, both.subtitle], ['Economic Networks', 'Theory and Computation']);
  assert.match(bibtex(both), /title {5}= \{\{Economic Networks: Theory and Computation\}\}/);
  const colonAndSubtitle = cite({ ...networks, title: 'Networks: A Primer', subtitle: 'Second Edition' });
  assert.equal(colonAndSubtitle.title, 'Networks: A Primer');
  assert.match(ris(colonAndSubtitle), /TI {2}- Networks: A Primer: Second Edition\r\n/);
  // Only the first colon splits.
  const two = cite({ ...networks, title: 'Markets: Theory: Practice' });
  assert.deepEqual([two.title, two.subtitle], ['Markets', 'Theory: Practice']);
  // No subtitle at all.
  const one = cite({ ...networks, title: 'Networks' });
  assert.equal(one.subtitle, undefined);
  assert.equal(plainText(apa(one)).split('(2024). ')[1], 'Networks. Cambridge University Press. https://doi.org/10.1017/9781009456340');
  // A title ending in a question mark takes no colon and no full stop.
  const q = cite({ ...networks, title: 'What Is Money?', subtitle: 'A History' });
  assert.match(plainText(apa(q)), /\(2024\)\. What is money\? A history\. Cambridge/);
  assert.match(plainText(chicago(q)), /Stachurski\. What Is Money\? A History\. Cambridge/);
  const bare = cite({ ...networks, title: 'Why Networks?' });
  assert.match(plainText(apa(bare)), /\(2024\)\. Why networks\? Cambridge/);
  assert.match(plainText(chicago(bare)), /Stachurski\. Why Networks\? Cambridge/);
});

test('one author', () => {
  const c = cite(withAuthors('Thomas J. Sargent'));
  assert.match(plainText(apa(c)), /^Sargent, T\. J\. \(2024\)\. /);
  assert.match(plainText(chicago(c)), /^Sargent, Thomas J\. Economic Networks/);
  assert.match(bibtex(c), /author {4}= \{Sargent, Thomas J\.\},/);
  assert.equal(ris(c).match(/^AU {2}- /gm).length, 1);
});

test('three authors, and more than APA or Chicago lists', () => {
  const c = cite(withAuthors('Thomas J. Sargent', 'John Stachurski', 'Jean-Paul Martin'));
  assert.match(plainText(apa(c)), /^Sargent, T\. J\., Stachurski, J\., & Martin, J\.-P\. \(2024\)\. /);
  assert.match(plainText(chicago(c)), /^Sargent, Thomas J\., John Stachurski, and Jean-Paul Martin\. Economic/);
  assert.match(bibtex(c), /author {4}= \{Sargent, Thomas J\. and Stachurski, John and Martin, Jean-Paul\},/);
  assert.deepEqual(ris(c).match(/^AU {2}- .*$/gm), ['AU  - Sargent, Thomas J.', 'AU  - Stachurski, John', 'AU  - Martin, Jean-Paul']);

  // APA names up to 20; for 21 or more, the first 19, an ellipsis, the last.
  const many = (n) => cite(withAuthors(...Array.from({ length: n }, (_, i) => `Given${i + 1} Family${i + 1}`)));
  const apa20 = plainText(apa(many(20)));
  assert.match(apa20, /Family19, G\., & Family20, G\. \(2024\)/);
  const apa21 = plainText(apa(many(21)));
  assert.match(apa21, /Family19, G\., \. \. \. Family21, G\. \(2024\)/);
  assert.doesNotMatch(apa21, /Family20/);
  // Chicago (18th ed.) names up to six; for more, the first three and "et al.".
  assert.match(plainText(chicago(many(6))), /^Family1, Given1, Given2 Family2, .*Given5 Family5, and Given6 Family6\. Economic/);
  const chicago7 = plainText(chicago(many(7)));
  assert.equal(chicago7.split('. Economic')[0], 'Family1, Given1, Given2 Family2, Given3 Family3, et al');
  assert.doesNotMatch(chicago7, /Family4/);
  // BibTeX and RIS list everyone.
  assert.equal(bibtex(many(21)).split('\n')[1].match(/ and /g).length, 20);
  assert.equal(ris(many(21)).match(/^AU/gm).length, 21);
});

test("names: mystmd's parts, or split here; single names; particles and suffixes", () => {
  // As mystmd parses them.
  assert.deepEqual(personName(networks.authors[0]), { given: 'Thomas J.', family: 'Sargent' });
  assert.deepEqual(
    personName({ name: 'Ludwig van Beethoven', nameParsed: { given: 'Ludwig', non_dropping_particle: 'van', family: 'Beethoven' } }),
    { given: 'Ludwig', non_dropping_particle: 'van', family: 'Beethoven' },
  );
  assert.deepEqual(personName({ name: 'Plato', nameParsed: { literal: 'Plato', family: 'Plato' } }), { family: 'Plato' });
  assert.deepEqual(personName({ nameParsed: { literal: 'World Bank' } }), { family: 'World Bank' });
  // Split here, from `name`.
  assert.deepEqual(parseName('John Stachurski'), { given: 'John', family: 'Stachurski' });
  assert.deepEqual(parseName('Stachurski, John'), { given: 'John', family: 'Stachurski' });
  assert.deepEqual(parseName('King, Martin Luther, Jr.'), { given: 'Martin Luther', family: 'King', suffix: 'Jr.' });
  assert.deepEqual(parseName('Plato'), { family: 'Plato' });
  assert.deepEqual(parseName('Ludwig van Beethoven'), { given: 'Ludwig', non_dropping_particle: 'van', family: 'Beethoven' });
  assert.equal(parseName('  '), undefined);
  // Initials.
  assert.equal(initials('Thomas J.'), 'T. J.');
  assert.equal(initials('Jean-Paul'), 'J.-P.');
  assert.equal(initials('J.R.R.'), 'J. R. R.');
  assert.equal(initials('émile'), 'É.');

  const c = cite(withAuthors('Plato', 'Ludwig van Beethoven', 'King, Martin Luther, Jr.'));
  assert.match(plainText(apa(c)), /^Plato, van Beethoven, L\., & King, M\. L\., Jr\. \(2024\)\. /);
  assert.match(plainText(chicago(c)), /^Plato, Ludwig van Beethoven, and Martin Luther King Jr\. Economic/);
  assert.match(bibtex(c), /author {4}= \{\{Plato\} and van Beethoven, Ludwig and King, Jr\., Martin Luther\},/);
  assert.match(ris(c), /AU {2}- Plato\r\nAU {2}- van Beethoven, Ludwig\r\nAU {2}- King, Martin Luther, Jr\.\r\n/);
  // Chicago inverts the first author only, the particle after the given name.
  assert.match(plainText(chicago(cite(withAuthors('Ludwig van Beethoven')))), /^Beethoven, Ludwig van\. /);
  // A single name alone ends in its own full stop.
  assert.match(plainText(apa(cite(withAuthors('Plato')))), /^Plato\. \(2024\)\. /);
  assert.match(plainText(chicago(cite(withAuthors('Plato')))), /^Plato\. Economic/);
});

test('a suffix, after the name or after a comma, in either comma order', () => {
  // Split here, from `name`.
  assert.deepEqual(parseName('John Smith Jr.'), { given: 'John', family: 'Smith', suffix: 'Jr.' });
  assert.deepEqual(parseName('Henry Ford III'), { given: 'Henry', family: 'Ford', suffix: 'III' });
  assert.deepEqual(parseName('John Smith, Jr.'), { given: 'John', family: 'Smith', suffix: 'Jr.' });
  assert.deepEqual(parseName('King, Jr., Martin Luther'), { family: 'King', suffix: 'Jr.', given: 'Martin Luther' });
  assert.deepEqual(parseName('King, Martin Luther, Jr.'), { family: 'King', given: 'Martin Luther', suffix: 'Jr.' });
  // A numeral is a suffix in capitals only: "Iv" is a name.
  assert.deepEqual(parseName('John Iv'), { given: 'John', family: 'Iv' });
  assert.deepEqual(parseName('Petrov, Iv'), { family: 'Petrov', given: 'Iv' });
  assert.deepEqual(personName({ name: 'John Iv', nameParsed: { literal: 'John Iv', given: 'John', family: 'Iv' } }), {
    given: 'John',
    family: 'Iv',
  });
  assert.deepEqual(parseName('Jean Dupont jr'), { given: 'Jean', family: 'Dupont', suffix: 'jr' });
  // As mystmd 1.15.0 parses them: a suffix taken for the family or the
  // given name is put back.
  const mystmd = [
    { name: 'John Smith Jr.', nameParsed: { literal: 'John Smith Jr.', given: 'John Smith', family: 'Jr.' } },
    { name: 'John Smith, Jr.', nameParsed: { literal: 'John Smith, Jr.', given: 'Jr.', family: 'John Smith' } },
    { name: 'Henry Ford III', nameParsed: { literal: 'Henry Ford III', given: 'Henry Ford', family: 'III' } },
    {
      name: 'King, Martin Luther, Jr.',
      nameParsed: { literal: 'King, Martin Luther, Jr.', given: 'Jr.', family: 'King', suffix: 'Martin Luther' },
    },
  ];
  assert.deepEqual(
    mystmd.map(personName),
    [
      { given: 'John', family: 'Smith', suffix: 'Jr.' },
      { given: 'John', family: 'Smith', suffix: 'Jr.' },
      { given: 'Henry', family: 'Ford', suffix: 'III' },
      { family: 'King', given: 'Martin Luther', suffix: 'Jr.' },
    ],
  );
  // mystmd's reading of BibTeX's order is right, and kept.
  assert.deepEqual(
    personName({ name: 'King, Jr., Martin Luther', nameParsed: { given: 'Martin Luther', family: 'King', suffix: 'Jr.' } }),
    { given: 'Martin Luther', family: 'King', suffix: 'Jr.' },
  );
  // In each style.
  const c = cite({ ...networks, authors: [mystmd[0], { name: 'Jane Doe' }] });
  assert.match(plainText(apa(c)), /^Smith, J\., Jr\., & Doe, J\. \(2024\)/);
  assert.match(plainText(chicago(c)), /^Smith, John, Jr\., and Jane Doe\. Economic/);
  assert.match(plainText(chicago(cite({ ...networks, authors: [{ name: 'Jane Doe' }, mystmd[0]] }))), /^Doe, Jane, and John Smith Jr\. Economic/);
  assert.match(bibtex(c), /author {4}= \{Smith, Jr\., John and Doe, Jane\},/);
  assert.match(ris(c), /AU {2}- Smith, John, Jr\.\r\nAU {2}- Doe, Jane\r\n/);
  assert.equal(bibtexKey(c), 'smith2024economic');
});

test('the year is the date’s, and without one none is guessed', () => {
  assert.equal(yearOf('2024-01-01'), '2024');
  assert.equal(yearOf('2024'), '2024');
  assert.equal(yearOf(2024), '2024');
  assert.equal(yearOf('Sat, 1 Jan 2000'), undefined);
  assert.equal(yearOf(undefined), undefined);
  assert.equal(yearOf(''), undefined);

  const c = cite({ ...networks, date: undefined });
  assert.equal(c.year, undefined);
  assert.match(plainText(apa(c)), /^Sargent, T\. J\., & Stachurski, J\. \(n\.d\.\)\. Economic/);
  assert.match(plainText(chicago(c)), /Cambridge University Press, n\.d\. https:/);
  assert.doesNotMatch(bibtex(c), /year/);
  assert.match(bibtex(c), /^@book\{sargenteconomic,/);
  assert.doesNotMatch(ris(c), /PY/);
});

test('the DOI: as a doi.org link in APA and Chicago, bare in BibTeX and RIS, from any form', () => {
  for (const doi of ['10.1017/9781009456340', 'https://doi.org/10.1017/9781009456340', 'doi:10.1017/9781009456340', 'http://dx.doi.org/10.1017/9781009456340']) {
    assert.equal(bareDoi(doi), '10.1017/9781009456340', doi);
  }
  const c = cite({ ...networks, doi: undefined });
  assert.match(plainText(apa(c)), /Cambridge University Press\.$/);
  assert.match(plainText(chicago(c)), /Cambridge University Press, 2024\.$/);
  assert.doesNotMatch(bibtex(c), /doi/);
  assert.match(bibtex(c), /year {6}= \{2024\}\n\}\n$/);
  assert.doesNotMatch(ris(c), /DO {2}-/);
  // A DOI's underscore is part of it: not escaped. Braces, which would
  // unbalance the field, are percent-encoded.
  assert.match(bibtex(cite({ ...networks, doi: '10.1000/a_b' })), /doi {7}= \{10\.1000\/a_b\}/);
  assert.match(bibtex(cite({ ...networks, doi: '10.1000/a{b}' })), /doi {7}= \{10\.1000\/a%7Bb%7D\}/);
});

test('the publisher: the option, else the venue, else none', () => {
  assert.equal(cite(networks).publisher, 'Cambridge University Press');
  assert.equal(cite(networks, {}).publisher, 'QuantEcon');
  assert.equal(cite(networks, { publisher: '  ' }).publisher, 'QuantEcon');
  const none = cite({ ...networks, venue: undefined }, {});
  assert.equal(none.publisher, undefined);
  assert.equal(
    plainText(apa(none)),
    'Sargent, T. J., & Stachurski, J. (2024). Economic networks: Theory and computation. https://doi.org/10.1017/9781009456340',
  );
  assert.match(plainText(chicago(none)), /Theory and Computation\. 2024\. https:/);
  assert.doesNotMatch(bibtex(none), /publisher/);
  assert.doesNotMatch(ris(none), /PB/);
  // Nothing but a title.
  const bare = cite({ title: 'Networks' }, {});
  assert.equal(plainText(apa(bare)), 'Networks. (n.d.).');
  assert.equal(plainText(chicago(bare)), 'Networks. n.d.');
  assert.equal(bibtex(bare), '@book{networks,\n  title = {{Networks}}\n}\n');
  assert.equal(ris(bare), 'TY  - BOOK\r\nTI  - Networks\r\nER  - \r\n');
});

test('no title, no citation', () => {
  assert.equal(bookCitation({ ...networks, title: '' }), undefined);
  assert.equal(bookCitation({ ...networks, title: undefined }), undefined);
  assert.equal(bookCitation(undefined), undefined);
});

test('APA sets the title in sentence case, and keeps what it cannot tell is a common word', () => {
  // Title case: a word that is only capitalised is put in lower case; the
  // first word, and the first after a colon, is capitalised.
  assert.equal(sentenceCase('Economic Networks: Theory and Computation'), 'Economic networks: Theory and computation');
  assert.equal(sentenceCase('A Fixture Book: Theory and Practice'), 'A fixture book: Theory and practice');
  // Acronyms, inner capitals, digits and single letters keep theirs.
  assert.equal(sentenceCase('Growth Models for GDP and the McKay Approach'), 'Growth models for GDP and the McKay approach');
  assert.equal(sentenceCase('Plan A for 2024 Macro Models'), 'Plan A for 2024 macro models');
  assert.equal(sentenceCase('Self-Organizing Maps'), 'Self-organizing maps');
  // A title already in sentence case keeps its proper nouns.
  assert.equal(sentenceCase('Dynamic programming with Python'), 'Dynamic programming with Python');
  // Only a word all in lower case says a title is in sentence case: one
  // with a capital inside it does not.
  assert.equal(sentenceCase('A Primer on iPhone Markets'), 'A primer on iPhone markets');
  // So a proper noun all in lower case reads as sentence case: the title is
  // left as written.
  assert.equal(sentenceCase('Data Science with pandas'), 'Data Science with pandas');
  assert.equal(sentenceCase('Networks: an introduction for Economists'), 'Networks: An introduction for Economists');
  // The known limit: a proper noun that is only capitalised, in a title in
  // title case, cannot be told from a common word.
  assert.equal(sentenceCase('Dynamic Programming with Python'), 'Dynamic programming with python');
  // After a question mark, an exclamation mark or an em dash, a capital.
  assert.equal(sentenceCase('What Is Money? A History'), 'What is money? A history');
  assert.equal(sentenceCase('Networks \u2014 The Basics'), 'Networks \u2014 The basics');
  // Chicago keeps the title as the project writes it.
  assert.match(plainText(chicago(cite(networks))), /Economic Networks: Theory and Computation\./);
});

test('the BibTeX key: family name, year, first word of substance, in ASCII', () => {
  assert.equal(bibtexKey(cite(networks)), 'sargent2024economic');
  assert.equal(bibtexKey(cite({ ...withAuthors('Nicolás Martínez-Ruiz'), title: 'The Theory of Markets' })), 'martinezruiz2024theory');
  assert.equal(bibtexKey(cite({ ...withAuthors('Ludwig van Beethoven'), title: 'On the Symphony' })), 'beethoven2024symphony');
  assert.equal(bibtexKey(cite({ ...withAuthors('Jürgen Straße'), title: 'A Fixture Book' })), 'strasse2024fixture');
  assert.equal(bibtexKey(cite({ ...networks, authors: [] })), '2024economic');
  assert.equal(bibtexKey(cite({ ...withAuthors('张三'), title: '经济网络', date: undefined })), 'book');
});

test('BibTeX escapes TeX’s special characters, keeps braces balanced and letters as they are', () => {
  assert.equal(bibtexEscape('Profit & Loss'), 'Profit \\& Loss');
  assert.equal(bibtexEscape('100% Growth'), '100\\% Growth');
  assert.equal(bibtexEscape('$5 #1 a_b'), '\\$5 \\#1 a\\_b');
  assert.equal(bibtexEscape('{Sets}'), '\\textbraceleft{}Sets\\textbraceright{}');
  assert.equal(bibtexEscape('a\\b ~ ^'), 'a\\textbackslash{}b \\textasciitilde{} \\textasciicircum{}');
  const c = cite({
    ...withAuthors('Nicolás Martínez-Ruiz', 'Zoë Brontë'),
    title: 'Profit & Loss: 100% of {Everything}',
  }, { publisher: 'Smith & Sons' });
  const bib = bibtex(c);
  assert.match(bib, /author {4}= \{Martínez-Ruiz, Nicolás and Brontë, Zoë\},/);
  assert.match(bib, /title {5}= \{\{Profit \\& Loss: 100\\% of \\textbraceleft\{\}Everything\\textbraceright\{\}\}\},/);
  assert.match(bib, /publisher = \{Smith \\& Sons\},/);
  // Every field's braces balance, and so does the entry's.
  let depth = 0;
  for (const ch of bib) {
    if (ch === '{') depth++;
    if (ch === '}') depth--;
    assert.ok(depth >= 0);
  }
  assert.equal(depth, 0);
  // RIS carries the text as it is.
  assert.match(ris(c), /TI {2}- Profit & Loss: 100% of \{Everything\}\r\n/);
  assert.match(ris(c), /AU {2}- Martínez-Ruiz, Nicolás\r\n/);
});

test('RIS: one tag per line, CR LF throughout, TY first and ER last', () => {
  for (const project of [networks, withAuthors('Plato'), { title: 'Networks' }, { ...networks, date: undefined, doi: undefined }]) {
    const record = ris(cite(project));
    assert.ok(record.endsWith('\r\n'));
    const lines = record.slice(0, -2).split('\r\n');
    for (const line of lines) assert.match(line, /^[A-Z][A-Z0-9] {2}- /);
    assert.ok(!/[^\r]\n/.test(record), 'no bare LF');
    assert.equal(lines[0], 'TY  - BOOK');
    assert.equal(lines[lines.length - 1], 'ER  - ');
  }
  // A title over several lines in myst.yml is one line here.
  assert.match(ris(cite({ ...networks, title: 'Economic\n  Networks' })), /TI {2}- Economic Networks\r\n/);
});

test('the files are named from the title before the subtitle', () => {
  assert.equal(citationFileStem(cite({ title: 'A Fixture Book: Theory and Practice' })), 'a-fixture-book');
  assert.equal(citationFileStem(cite({ title: 'Économie des réseaux' })), 'economie-des-reseaux');
  assert.equal(citationFileStem(cite({ title: '经济网络' })), 'citation');
  assert.ok(citationFileStem(cite({ title: 'word '.repeat(40) })).length <= 60);
});

test("a citation_bib file is read as it is; one that can't be read is none", async () => {
  const BIB = '@book{Sargent_Stachurski_2024, title={Economic Networks}}\n';
  const served = (status, body) => async (url) => {
    served.urls.push(url);
    return { ok: status >= 200 && status < 300, status, text: async () => body };
  };
  served.urls = [];
  assert.equal(await readCitationBib('http://localhost:3100/citation-abc.bib', served(200, BIB)), BIB);
  assert.deepEqual(served.urls, ['http://localhost:3100/citation-abc.bib']);
  // No option: nothing is fetched.
  served.urls = [];
  assert.equal(await readCitationBib(undefined, served(200, BIB)), undefined);
  assert.equal(await readCitationBib('', served(200, BIB)), undefined);
  assert.deepEqual(served.urls, []);
  // Missing, empty, or the server down: none, with a warning.
  const warn = console.warn;
  const warnings = [];
  console.warn = (m) => warnings.push(m);
  try {
    assert.equal(await readCitationBib('http://localhost:3100/x.bib', served(404, 'Not found')), undefined);
    assert.equal(await readCitationBib('http://localhost:3100/x.bib', served(200, '  \n')), undefined);
    assert.equal(
      await readCitationBib('http://localhost:3100/x.bib', async () => {
        throw new Error('fetch failed');
      }),
      undefined,
    );
  } finally {
    console.warn = warn;
  }
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /HTTP 404/);
  assert.match(warnings[1], /fetch failed/);
});

test('a citation_bib read has a time limit and a size limit', async () => {
  // The request carries a timeout signal.
  let init;
  await readCitationBib('http://localhost:3100/x.bib', async (_url, i) => {
    init = i;
    return { ok: true, status: 200, text: async () => '@book{a, title={A}}' };
  });
  assert.ok(init?.signal instanceof AbortSignal);
  // A request that takes too long is given up.
  const warn = console.warn;
  const warnings = [];
  console.warn = (m) => warnings.push(m);
  try {
    const slow = (_url, i) =>
      new Promise((resolve, reject) => {
        i.signal.addEventListener('abort', () => reject(i.signal.reason));
      });
    assert.equal(await readCitationBib('http://localhost:3100/x.bib', slow, { timeout: 20 }), undefined);
    // Over 32 KB, by its Content-Length or by its text: none.
    const big = 'x'.repeat(32 * 1024 + 1);
    const headers = (n) => ({ get: (h) => (h.toLowerCase() === 'content-length' ? String(n) : null) });
    let read = false;
    let cancelled = false;
    const declared = async () => ({
      ok: true,
      status: 200,
      headers: headers(40000),
      body: { cancel: async () => void (cancelled = true) },
      text: async () => ((read = true), big),
    });
    assert.equal(await readCitationBib('http://localhost:3100/x.bib', declared), undefined);
    // Not read, and the connection let go.
    assert.equal(read, false);
    assert.equal(cancelled, true);
    const undeclared = async () => ({ ok: true, status: 200, text: async () => big });
    assert.equal(await readCitationBib('http://localhost:3100/x.bib', undeclared), undefined);
    // Just under the limit, in bytes (ñ is two): read.
    const near = 'ñ'.repeat(16 * 1024);
    assert.equal(await readCitationBib('http://localhost:3100/x.bib', async () => ({ ok: true, status: 200, text: async () => near })), near);
  } finally {
    console.warn = warn;
  }
  assert.equal(warnings.length, 3);
  assert.match(warnings[1], /40000 bytes/);
  assert.match(warnings[2], /32769 bytes/);
});

test('a citation_bib file is read once per URL, and a failed read is tried again', async () => {
  let calls = 0;
  const served = async () => {
    calls++;
    return { ok: true, status: 200, text: async () => '@book{a, title={A}}' };
  };
  const url = `http://localhost:3100/once-${Date.now()}.bib`;
  assert.equal(await readCitationBibOnce(url, served), '@book{a, title={A}}');
  assert.equal(await readCitationBibOnce(url, served), '@book{a, title={A}}');
  assert.equal(calls, 1);
  // Another URL, as an edited file has: read.
  await readCitationBibOnce(`${url}?2`, served);
  assert.equal(calls, 2);
  // A file too large is not read again at its URL.
  const warn = console.warn;
  console.warn = () => {};
  let bigCalls = 0;
  const big = async () => {
    bigCalls++;
    return { ok: true, status: 200, text: async () => 'x'.repeat(40000) };
  };
  try {
    assert.equal(await readCitationBibOnce(`${url}?big`, big), undefined);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(await readCitationBibOnce(`${url}?big`, big), undefined);
  } finally {
    console.warn = warn;
  }
  assert.equal(bigCalls, 1);
  // A failed read is not kept.
  console.warn = () => {};
  let fails = 0;
  const down = async () => {
    fails++;
    return { ok: false, status: 503, text: async () => '' };
  };
  const other = `${url}?down`;
  try {
    assert.equal(await readCitationBibOnce(other, down), undefined);
    await new Promise((r) => setTimeout(r, 0));
    assert.equal(await readCitationBibOnce(other, down), undefined);
  } finally {
    console.warn = warn;
  }
  assert.equal(fails, 2);
});
