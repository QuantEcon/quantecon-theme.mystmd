/**
 * The Cite menu's citation of the book (app/components/CiteMenu.tsx): one
 * entry, for the book as a whole, in APA 7, Chicago (18th ed.;
 * notes-bibliography, the bibliography entry), BibTeX and RIS, from the
 * project's metadata. A small formatter for one kind of entry, not a
 * citation library.
 *
 * - The title is `title` with `subtitle`, or else the parts of `title`
 *   either side of its first colon: "Economic Networks: Theory and
 *   Computation".
 * - The authors are the project's, as mystmd parses each name
 *   (`nameParsed`: given, family, particles, suffix), or split here from
 *   `name` when it has not. A suffix after a name in its natural order
 *   ("John Smith Jr.", "John Smith, Jr."), which mystmd 1.15.0 reads as the
 *   family or given name, is put back as the suffix.
 * - The year is the first four digits of the project's `date`. mystmd 1.15.0
 *   passes a `date` as `YYYY-MM-DD`, a bare year included ("2024" becomes
 *   2024-01-01); an unquoted `date: 2024` is a number, which it rejects, so
 *   the project has no date. Without one there is no year: APA and Chicago
 *   say "n.d.", BibTeX and RIS leave the field out.
 * - The DOI is the bare `10.…` form, whatever form the project gives.
 * - The publisher is the `publisher` site option, else `venue.title`, as
 *   `citation_publisher` is (app/citation.ts).
 *
 * APA and Chicago are returned as runs of text, the title's run in italics,
 * so a page can set it in `<i>` and the clipboard can take the plain text
 * (`plainText`). No module imports: the unit tests load it as it is.
 */

/** A name's parts, as mystmd's `nameParsed` has them (CSL's). */
export type PersonName = {
  literal?: string;
  given?: string;
  family?: string;
  non_dropping_particle?: string;
  dropping_particle?: string;
  suffix?: string;
};

/** What the citation reads from the project (the site manifest's project). */
export type CiteProject = {
  title?: string;
  subtitle?: string;
  authors?: { name?: string; nameParsed?: PersonName }[];
  date?: string | number;
  doi?: string;
  venue?: { title?: string };
};

/** One book, ready to format. */
export type BookCitation = {
  /** The title before the subtitle. */
  title: string;
  subtitle?: string;
  authors: PersonName[];
  year?: string;
  /** The bare DOI, `10.1017/9781009456340`. */
  doi?: string;
  publisher?: string;
};

/** A stretch of citation text; the title's is italic. */
export type Run = { text: string; italic?: boolean };

const squash = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();

/**
 * The book's citation, or undefined for a project with no title (then there
 * is no Cite control). `publisher` is the site option of that name.
 */
export function bookCitation(project?: CiteProject | null, opts: { publisher?: string } = {}): BookCitation | undefined {
  const full = squash(project?.title);
  if (!full) return undefined;
  let title = full;
  let subtitle = squash(project?.subtitle) || undefined;
  if (!subtitle) {
    const colon = full.indexOf(':');
    if (colon > 0 && squash(full.slice(colon + 1))) {
      title = squash(full.slice(0, colon));
      subtitle = squash(full.slice(colon + 1));
    }
  }
  const authors = (project?.authors ?? [])
    .map((a) => personName(a))
    .filter((n): n is PersonName => !!n);
  return {
    title,
    subtitle,
    authors,
    year: yearOf(project?.date),
    doi: bareDoi(project?.doi),
    publisher: squash(opts.publisher) || squash(project?.venue?.title) || undefined,
  };
}

/** The year of a mystmd date (`2024-05-17`), or undefined. */
export function yearOf(date?: string | number | null): string | undefined {
  return /^\s*(\d{4})(?!\d)/.exec(String(date ?? ''))?.[1];
}

/** A DOI without its resolver or `doi:` prefix. */
export function bareDoi(doi?: string | null): string | undefined {
  const bare = squash(doi).replace(/^(?:https?:\/\/(?:dx\.)?doi\.org\/|doi:\s*)/i, '');
  return bare || undefined;
}

const PARTICLES = new Set(['da', 'das', 'de', 'del', 'della', 'der', 'den', 'di', 'do', 'dos', 'du', 'la', 'le', 'ten', 'ter', 'van', 'von', 'zu']);

/**
 * A generational suffix: Jr., Sr. (with or without the stop), II, III, IV.
 * The numerals in capitals only: "Iv" is a name ("John Iv", "Petrov, Iv").
 */
const SUFFIX = /^(?:[JjSs]r\.?|II|III|IV)$/;
const isSuffix = (s?: string) => !!s && SUFFIX.test(squash(s));

/** An author's name parts: mystmd's `nameParsed`, or `name` split here. */
export function personName(author?: { name?: string; nameParsed?: PersonName } | null): PersonName | undefined {
  const parsed = author?.nameParsed;
  if (parsed && squash(parsed.family)) {
    const out: PersonName = {};
    for (const key of ['given', 'family', 'non_dropping_particle', 'dropping_particle', 'suffix'] as const) {
      const value = squash(parsed[key]);
      if (value) out[key] = value;
    }
    // mystmd 1.15.0 reads a suffix after a name in its natural order as the
    // family name ("John Smith Jr.": family "Jr.") or, after a comma, as the
    // given name ("John Smith, Jr."; "King, Martin Luther, Jr."): split the
    // name as written again, here.
    if ((out.given && isSuffix(out.family)) || isSuffix(out.given)) {
      return parseName(parsed.literal || author?.name) ?? out;
    }
    return out;
  }
  // A name mystmd kept whole (`literal` only), such as an organisation's, is
  // one name, as "Plato" is.
  if (parsed && squash(parsed.literal)) return { family: squash(parsed.literal) };
  return parseName(author?.name);
}

/**
 * A name split into its parts when mystmd has not:
 *
 * - "Family, Suffix, Given", BibTeX's order and mystmd's ("King, Jr., Martin
 *   Luther"), or "Family, Given, Suffix" when only the last is a suffix
 *   ("King, Martin Luther, Jr.");
 * - "Family, Given" ("Stachurski, John"), or a name in its natural order and
 *   a suffix ("John Smith, Jr.");
 * - "Given Family", with any lower-case particles before the family name
 *   ("Ludwig van Beethoven") and any suffix after it ("John Smith Jr.",
 *   "Henry Ford III");
 * - a single name ("Plato"), kept whole.
 */
export function parseName(name?: string): PersonName | undefined {
  const s = squash(name);
  if (!s) return undefined;
  const parts = s.split(',').map(squash).filter(Boolean);
  if (parts.length >= 3) {
    const [family, a, b] = parts;
    const [suffix, given] = isSuffix(b) && !isSuffix(a) ? [b, a] : [a, b];
    return { family, given, suffix };
  }
  if (parts.length === 2) {
    if (isSuffix(parts[1])) return { ...naturalName(parts[0]), suffix: parts[1] };
    return { family: parts[0], given: parts[1] };
  }
  return naturalName(s);
}

/** "Given Family", with particles before the family name and a suffix after it. */
function naturalName(s: string): PersonName {
  const words = s.split(' ');
  const suffix = words.length > 1 && isSuffix(words[words.length - 1]) ? words.pop() : undefined;
  const withSuffix = suffix ? { suffix } : {};
  if (words.length === 1) return { family: words[0], ...withSuffix };
  const family = words.pop()!;
  const particles: string[] = [];
  while (words.length > 1 && PARTICLES.has(words[words.length - 1])) particles.unshift(words.pop()!);
  return {
    given: words.join(' '),
    family,
    ...(particles.length ? { non_dropping_particle: particles.join(' ') } : {}),
    ...withSuffix,
  };
}

/** "Thomas J." → "T. J."; "Jean-Paul" → "J.-P."; "J.R.R." → "J. R. R.". */
export function initials(given: string): string {
  return given
    .split(/[\s.]+/)
    .filter(Boolean)
    .map((word) =>
      word
        .split('-')
        .filter(Boolean)
        .map((part) => `${Array.from(part)[0].toLocaleUpperCase()}.`)
        .join('-'),
    )
    .join(' ');
}

const familyWithParticle = (n: PersonName) => [n.non_dropping_particle, n.family].filter(Boolean).join(' ');

/** The whole title: "Economic Networks: Theory and Computation". */
export function fullTitle(c: BookCitation): string {
  if (!c.subtitle) return c.title;
  return /[?!]$/.test(c.title) ? `${c.title} ${c.subtitle}` : `${c.title}: ${c.subtitle}`;
}

/** Text ending in one full stop: none added after `.`, `?` or `!`. */
const stop = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);

// Words a title-case title leaves in lower case (APA's minor words, and a
// few more), which say nothing about whether a title is in title case.
const MINOR = new Set(
  'a an and as at but by for from in into nor of off on onto or over per so than the to up upon via vs with yet'.split(' '),
);

/**
 * A title in sentence case, as APA sets titles: "Economic networks: Theory
 * and computation". Proper nouns cannot be told from other words, so:
 *
 * - A title that is already in sentence case is left as it is, its proper
 *   nouns with it ("Dynamic programming with Python"); only its first word
 *   and the subtitle's are capitalised. The evidence is a word all in lower
 *   case other than a minor word ("programming"), and not the first of the
 *   title or the subtitle; a word with a capital inside it ("iPhone") is no
 *   evidence. A proper noun all in lower case ("pandas") is: "Data Science
 *   with pandas" reads as sentence case and stays as it is.
 * - In a title in title case, a word that is only capitalised ("Networks")
 *   is put in lower case. Acronyms and words with other capitals ("GDP",
 *   "JAX", "McKay"), words with digits and single letters ("Plan A") keep
 *   theirs. A proper noun that is only capitalised ("Python" in "Dynamic
 *   Programming with Python") is put in lower case too.
 *
 * The first word, and the first after a colon, question mark, exclamation
 * mark or em dash, is capitalised. Each part of a hyphenated word counts as
 * a word.
 */
export function sentenceCase(title: string): string {
  const tokens = squash(title).split(' ');
  const starts = tokens.map((_, i) => i === 0 || /[:?!—]$/.test(tokens[i - 1]) || tokens[i - 1] === '-');
  const core = (t: string) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  // In title case unless a word that would be capitalised there is not.
  const titleCase = !tokens.some((t, i) =>
    core(t)
      .split('-')
      .some((part, j) => !(starts[i] && j === 0) && part.length > 1 && !MINOR.has(part) && /^\p{Ll}+$/u.test(part)),
  );
  return tokens
    .map((t, i) => {
      const parts = t.split('-');
      return parts
        .map((part, j) => {
          const first = starts[i] && j === 0;
          if (first) return part.replace(/\p{L}/u, (ch) => ch.toLocaleUpperCase());
          if (!titleCase) return part;
          const word = core(part);
          return /^\p{Lu}\p{Ll}+(?:['’]\p{Ll}+)?$/u.test(word) ? part.replace(word, word.toLocaleLowerCase()) : part;
        })
        .join('-');
    })
    .join(' ');
}

// ---------------------------------------------------------------- APA 7

function apaName(n: PersonName): string {
  const family = familyWithParticle(n);
  if (!n.given) return family;
  let out = `${family}, ${initials(n.given)}`;
  if (n.dropping_particle) out += ` ${n.dropping_particle}`;
  if (n.suffix) out += `, ${n.suffix}`;
  return out;
}

/**
 * APA's author list: "A, & B" for two, a comma between each and "&" before
 * the last up to 20, and for 21 or more the first 19, an ellipsis and the
 * last.
 */
function apaAuthors(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length > 20) return `${names.slice(0, 19).join(', ')}, . . . ${names[names.length - 1]}`;
  return `${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]}`;
}

/**
 * APA 7, a whole authored book: "Sargent, T. J., & Stachurski, J. (2024).
 * *Economic networks: Theory and computation*. Cambridge University Press.
 * https://doi.org/10.1017/9781009456340". Without authors the title takes
 * their place; without a year, "(n.d.)".
 */
export function apa(c: BookCitation): Run[] {
  const date = `(${c.year ?? 'n.d.'}).`;
  const title = sentenceCase(fullTitle(c));
  const tail = [c.publisher && stop(c.publisher), c.doi && `https://doi.org/${c.doi}`].filter(Boolean).join(' ');
  const runs: Run[] = [];
  if (c.authors.length) {
    runs.push({ text: `${stop(apaAuthors(c.authors.map(apaName)))} ${date} ` });
    runs.push({ text: title, italic: true });
    runs.push({ text: `${/[.?!]$/.test(title) ? '' : '.'}${tail ? ` ${tail}` : ''}` });
  } else {
    runs.push({ text: title, italic: true });
    runs.push({ text: `${/[.?!]$/.test(title) ? '' : '.'} ${date}${tail ? ` ${tail}` : ''}` });
  }
  return runs;
}

// -------------------------------------------- Chicago, 18th edition (N-B)

/** "Sargent, Thomas J."; "Beethoven, Ludwig van"; "King, Martin Luther, Jr." */
function chicagoInverted(n: PersonName): string {
  if (!n.given) return familyWithParticle(n);
  const given = [n.given, n.dropping_particle, n.non_dropping_particle].filter(Boolean).join(' ');
  return `${n.family}, ${given}${n.suffix ? `, ${n.suffix}` : ''}`;
}

/** "John Stachurski"; "Martin Luther King Jr." */
function chicagoNatural(n: PersonName): string {
  return [n.given, n.dropping_particle, n.non_dropping_particle, n.family, n.suffix].filter(Boolean).join(' ');
}

/**
 * Chicago's author list for a bibliography entry, in the 18th edition: the
 * first inverted, the rest in their natural order; "A, and B" for two; up to
 * six all named, "and" before the last; for more than six, the first three
 * and "et al." (13.23 and 13.107, as "What's New in the 18th Edition" lists
 * them: https://www.chicagomanualofstyle.org/help-tools/what-s-new.html).
 */
function chicagoAuthors(authors: PersonName[]): string {
  const names = authors.map((n, i) => (i === 0 ? chicagoInverted(n) : chicagoNatural(n)));
  if (names.length <= 1) return names[0] ?? '';
  if (names.length > 6) return `${names.slice(0, 3).join(', ')}, et al.`;
  return `${names.slice(0, -1).join(', ')}, and ${names[names.length - 1]}`;
}

/**
 * Chicago, 18th edition, notes-bibliography style, a book's bibliography
 * entry:
 * "Sargent, Thomas J., and John Stachurski. *Economic Networks: Theory and
 * Computation*. Cambridge University Press, 2024.
 * https://doi.org/10.1017/9781009456340." The title keeps the project's own
 * capitalisation (headline style). There is no place of publication: the
 * 18th edition no longer requires one in a book's citation (14.30), and the
 * project names none. Without a year, "n.d.".
 */
export function chicago(c: BookCitation): Run[] {
  const title = fullTitle(c);
  const facts = stop([c.publisher, c.year ?? 'n.d.'].filter(Boolean).join(', '));
  const tail = `${/[.?!]$/.test(title) ? '' : '.'} ${facts}${c.doi ? ` https://doi.org/${c.doi}.` : ''}`;
  const runs: Run[] = [];
  if (c.authors.length) runs.push({ text: `${stop(chicagoAuthors(c.authors))} ` });
  runs.push({ text: title, italic: true }, { text: tail });
  return runs;
}

/** The runs as plain text, for the clipboard. */
export function plainText(runs: Run[]): string {
  return runs.map((r) => r.text).join('');
}

// --------------------------------------------------------------- BibTeX

/**
 * A BibTeX field's text: TeX's special characters escaped. Braces become
 * `\textbraceleft{}` and `\textbraceright{}`, since BibTeX counts a brace
 * after a backslash as a brace and `\{` alone would unbalance the field.
 * Letters beyond ASCII are left as they are: the file is UTF-8, which biber
 * and BibTeX 0.99d+ read.
 */
export function bibtexEscape(s: string): string {
  return s.replace(/[\\{}&%$#_~^]/g, (ch) => {
    switch (ch) {
      case '\\':
        return '\\textbackslash{}';
      case '{':
        return '\\textbraceleft{}';
      case '}':
        return '\\textbraceright{}';
      case '~':
        return '\\textasciitilde{}';
      case '^':
        return '\\textasciicircum{}';
      default:
        return `\\${ch}`;
    }
  });
}

/** "Sargent, Thomas J."; "van Beethoven, Ludwig"; "{Plato}" (one name, kept whole). */
function bibtexName(n: PersonName): string {
  const family = bibtexEscape([n.non_dropping_particle, n.dropping_particle, n.family].filter(Boolean).join(' '));
  if (!n.given) return `{${family}}`;
  return `${family}, ${n.suffix ? `${bibtexEscape(n.suffix)}, ` : ''}${bibtexEscape(n.given)}`;
}

const FOLD: Record<string, string> = { ß: 'ss', æ: 'ae', œ: 'oe', ø: 'o', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i' };

/** Lower-case ASCII letters and digits only: "Martínez-Ruiz" → "martinezruiz". */
function asciiWord(s?: string): string {
  return (s ?? '')
    .toLocaleLowerCase()
    .replace(/[ßæœøłđðþı]/g, (ch) => FOLD[ch])
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '');
}

const KEY_SKIP = new Set(['a', 'an', 'the', 'on', 'of', 'in', 'to', 'for', 'and', 'with']);

/**
 * The entry's key, as Google Scholar makes one: the first author's family
 * name, the year and the title's first word that is not an article or a
 * preposition, in lower-case ASCII: `sargent2024economic`.
 */
export function bibtexKey(c: BookCitation): string {
  const word = c.title
    .split(/\s+/)
    .map(asciiWord)
    .find((w) => w && !KEY_SKIP.has(w));
  return `${asciiWord(c.authors[0]?.family)}${c.year ?? ''}${word ?? ''}` || 'book';
}

/**
 * The book as a BibTeX `@book` entry, ending in a newline. The title is in
 * a second pair of braces, so a style that sets titles in sentence case
 * keeps its capitals. The DOI is written as it is (biblatex reads it
 * verbatim, so a `_` is part of it), but for braces, which would unbalance
 * the field and are percent-encoded, as a DOI's URL has them.
 */
export function bibtex(c: BookCitation): string {
  const fields: [string, string][] = [];
  if (c.authors.length) fields.push(['author', c.authors.map(bibtexName).join(' and ')]);
  fields.push(['title', `{${bibtexEscape(fullTitle(c))}}`]);
  if (c.publisher) fields.push(['publisher', bibtexEscape(c.publisher)]);
  if (c.year) fields.push(['year', c.year]);
  if (c.doi) fields.push(['doi', c.doi.replace(/[{}]/g, (ch) => (ch === '{' ? '%7B' : '%7D'))]);
  const width = Math.max(...fields.map(([k]) => k.length));
  const body = fields.map(([k, v]) => `  ${k.padEnd(width)} = {${v}}`).join(',\n');
  return `@book{${bibtexKey(c)},\n${body}\n}\n`;
}

// ------------------------------------------------------------------ RIS

/** "Sargent, Thomas J."; "van Beethoven, Ludwig"; "King, Martin Luther, Jr."; "Plato". */
function risName(n: PersonName): string {
  const family = [n.non_dropping_particle, n.dropping_particle, n.family].filter(Boolean).join(' ');
  if (!n.given) return family;
  return `${family}, ${n.given}${n.suffix ? `, ${n.suffix}` : ''}`;
}

/**
 * The book as an RIS record: `TY  - BOOK`, an `AU` line per author, the
 * title, year, publisher and DOI, then `ER  - `. Each line is a tag, two
 * spaces, a hyphen and a space, then the value, and ends in CR LF, as the
 * format's specification has it.
 */
export function ris(c: BookCitation): string {
  const lines: [string, string | undefined][] = [
    ['TY', 'BOOK'],
    ...c.authors.map((n): [string, string] => ['AU', risName(n)]),
    ['TI', fullTitle(c)],
    ['PY', c.year],
    ['PB', c.publisher],
    ['DO', c.doi],
  ];
  return [...lines.filter(([, v]) => v), ['ER', '']].map(([tag, v]) => `${tag}  - ${v}\r\n`).join('');
}

// ------------------------------------------------------------ the files

/**
 * The downloads' file name, before `.bib` or `.ris`: the title before the
 * subtitle in lower-case ASCII words joined by hyphens, "economic-networks";
 * "citation" for a title with no such letters.
 */
export function citationFileStem(c: BookCitation): string {
  const stem = c.title
    .split(/\s+/)
    .map(asciiWord)
    .filter(Boolean)
    .join('-')
    .slice(0, 60)
    .replace(/-+$/, '');
  return stem || 'citation';
}

/** The largest `citation_bib` file the theme reads, in bytes. */
export const CITATION_BIB_MAX_BYTES = 32 * 1024;
/** How long the theme waits for the `citation_bib` file, in ms. */
export const CITATION_BIB_TIMEOUT = 5000;

type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  status: number;
  headers?: { get(name: string): string | null };
  body?: { cancel(): Promise<void> } | null;
  text(): Promise<string>;
}>;

/**
 * A read of the `citation_bib` file: its text, if any, and whether that
 * answer holds for as long as the file has this URL. A file read, empty or
 * too large does; a failed request (an error status, the server down, the
 * time limit) may not.
 */
type BibRead = { text?: string; lasting: boolean };

async function readBib(
  url: string,
  fetchImpl: FetchLike,
  { timeout = CITATION_BIB_TIMEOUT, maxBytes = CITATION_BIB_MAX_BYTES } = {},
): Promise<BibRead> {
  const tooLarge = (bytes: number): BibRead => {
    console.warn(`The citation_bib file is ${bytes} bytes, over the ${maxBytes} the theme reads: the BibTeX is generated.`);
    return { lasting: true };
  };
  try {
    const response = await fetchImpl(url, { signal: AbortSignal.timeout(timeout) });
    if (!response.ok) {
      console.warn(`The citation_bib file could not be read (HTTP ${response.status}).`);
      return { lasting: false };
    }
    const declared = Number(response.headers?.get('content-length'));
    if (declared > maxBytes) {
      // Not read: the connection is let go.
      response.body?.cancel().catch(() => {});
      return tooLarge(declared);
    }
    const text = await response.text();
    const bytes = new TextEncoder().encode(text).length;
    if (bytes > maxBytes) return tooLarge(bytes);
    return { text: text.trim() ? text : undefined, lasting: true };
  } catch (error) {
    console.warn(`The citation_bib file could not be read: ${error instanceof Error ? error.message : String(error)}`);
    return { lasting: false };
  }
}

/**
 * The text of the book's own BibTeX file (the `citation_bib` site option),
 * read when the page is rendered: `url` is where the content server has it.
 * Undefined when the option is unset, or the file cannot be read within
 * CITATION_BIB_TIMEOUT, or it is larger than CITATION_BIB_MAX_BYTES (one
 * book's entry is a few hundred bytes); the BibTeX tab is then generated
 * from the metadata, as without the option, and the server says why. A
 * response without a Content-Length is measured once read; the time limit
 * bounds its reading.
 */
export async function readCitationBib(
  url: unknown,
  fetchImpl: FetchLike = fetch,
  opts: { timeout?: number; maxBytes?: number } = {},
): Promise<string | undefined> {
  if (typeof url !== 'string' || !url) return undefined;
  return (await readBib(url, fetchImpl, opts)).text;
}

const bibReads = new Map<string, Promise<BibRead>>();

/**
 * `readCitationBib`, once per URL while the server runs, rather than for
 * every page it renders. mystmd names the copy it serves by a hash of the
 * file's path, modification time and size, so an edited file has a new URL.
 * A file too large stays too large at its URL, and is not read again; a
 * failed request is not kept, so it is tried again.
 */
export async function readCitationBibOnce(url: string, fetchImpl: FetchLike = fetch): Promise<string | undefined> {
  let read = bibReads.get(url);
  if (!read) {
    read = readBib(url, fetchImpl);
    bibReads.set(url, read);
    read.then((r) => {
      if (!r.lasting) bibReads.delete(url);
    });
  }
  return (await read).text;
}
