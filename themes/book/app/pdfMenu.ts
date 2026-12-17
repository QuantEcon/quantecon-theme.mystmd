/**
 * The PDF menu's data: which language each of the book's PDFs is in, the
 * short tag that names it, and its file size as the menu prints it. Pure
 * TypeScript with no imports at run time, so tests/unit/pdf-menu.test.mjs
 * runs it under `node --test` with type stripping.
 *
 * mystmd gives a download no language field and drops a key it does not
 * know, so the language comes from the file's name: a language code at the
 * end of it, after a hyphen, such as `-zh` (`economic-networks-zh.pdf`) or
 * `-pt-BR` (`book-pt-BR.pdf`). Three rules keep a word that happens to be a
 * code from reading as a language:
 *
 * - the language subtag has two letters, optionally followed by a script
 *   (`Hant`) or a region (`BR`, `419`), and `Intl.DisplayNames` names it;
 * - it is written in its canonical form, case aside: `in`, `iw` and `sh`,
 *   which stand for `id`, `he` and `sr-Latn`, do not count;
 * - taking it off leaves a stem another of the book's PDFs shares, as its
 *   whole name (`economic-networks.pdf`) or as the stem of its own code
 *   (`book-en.pdf` beside `book-zh.pdf`). So `book-vol-i.pdf` and
 *   `book-vol-ii.pdf`, whose stems differ, name no language.
 *
 * A PDF whose name carries no language is in the book's own language, the
 * page's `lang`.
 */
import type { Download } from './citation';

/** One row of the PDF menu (app/components/PdfMenu.tsx). */
export type PdfItem = {
  /** The download, as mystmd gives it. */
  pdf: Download;
  /** The PDF's language, a canonical BCP 47 tag: `en`, `zh`, `pt-BR`. */
  lang: string;
  /** The tag the row shows: `EN`, `PT-BR`; `中文`, `日本語`. */
  chip: string;
  /** The row's text: the download's `title`, else its file name, else its URL's (`pdfLabel`). */
  label: string;
};

/** A language code that a file name may end in, and the stem before it. */
export type LanguageCandidate = { tag: string; stem: string };

/** The name of a language in English, or undefined when the tag names none. */
function languageName(tag: string): string | undefined {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }).of(tag);
  } catch {
    return undefined;
  }
}

/** The tag in canonical form (`zh-Hant`, `pt-BR`), or undefined if it is not well formed. */
function canonical(tag: string): string | undefined {
  try {
    return Intl.getCanonicalLocales(tag)[0];
  } catch {
    return undefined;
  }
}

/** A language tag in canonical form, English when it is empty or not well formed. */
export function canonicalLang(tag?: string): string {
  return (tag && canonical(tag)) || 'en';
}

/**
 * A language tag as the menu accepts it, in canonical form, or undefined.
 * The language subtag is two letters; a second subtag, when given, is a
 * script (`Hant`) or a region (`BR`, `419`); `Intl.DisplayNames` names the
 * whole; and the tag is already canonical, case aside, so a deprecated code
 * that stands for another (`in`, `iw`, `sh`) is refused.
 */
export function languageTag(language: string, sub?: string): string | undefined {
  if (!/^[a-z]{2}$/i.test(language)) return undefined;
  if (sub !== undefined && !/^([a-z]{4}|[a-z]{2}|\d{3})$/i.test(sub)) return undefined;
  const written = sub === undefined ? language : `${language}-${sub}`;
  const tag = canonical(written);
  if (!tag || tag.toLowerCase() !== written.toLowerCase()) return undefined;
  return languageName(tag) ? tag : undefined;
}

/**
 * A file name's stem: its last path segment, without a query or fragment,
 * the content hash mystmd adds to a file it serves (`-` and 32 hex digits)
 * or `.pdf`. Undefined for a name that is not a PDF's.
 */
export function pdfStem(name?: string): string | undefined {
  if (!name) return undefined;
  const file = name.split(/[?#]/)[0].split('/').pop() ?? '';
  return /^(.*?)(-[0-9a-f]{32})?\.pdf$/i.exec(file)?.[1] || undefined;
}

/**
 * The language codes a file name may end in, each with the stem before it:
 * a two-part code (`pt-BR`, `zh-Hant`) first, then a one-part one. Whether
 * one counts depends on the book's other PDFs (`pdfLanguages`).
 */
export function languageCandidates(name?: string): LanguageCandidate[] {
  const stem = pdfStem(name);
  if (!stem) return [];
  const parts = stem.split('-');
  const out: LanguageCandidate[] = [];
  if (parts.length >= 3) {
    const tag = languageTag(parts[parts.length - 2], parts[parts.length - 1]);
    if (tag) out.push({ tag, stem: parts.slice(0, -2).join('-') });
  }
  if (parts.length >= 2) {
    const tag = languageTag(parts[parts.length - 1]);
    if (tag) out.push({ tag, stem: parts.slice(0, -1).join('-') });
  }
  return out;
}

/** The name a PDF's language is read from: its file name, else its URL. */
function nameOf(pdf: Download): string | undefined {
  return pdfStem(pdf.filename) ? pdf.filename : pdf.url;
}

/**
 * Each PDF's language, in order: the code its name ends in when taking it
 * off leaves a stem another PDF shares, as its whole stem or as the stem of
 * its own code; else the book's own language.
 */
export function pdfLanguages(pdfs: Download[], bookLang = 'en'): string[] {
  const own = canonicalLang(bookLang);
  const names = pdfs.map(nameOf);
  const stems = names.map((n) => pdfStem(n)?.toLowerCase());
  const candidates = names.map(languageCandidates);
  return pdfs.map((_, i) => {
    const shared = (stem: string) =>
      pdfs.some(
        (__, j) => j !== i && (stems[j] === stem || candidates[j].some((c) => c.stem.toLowerCase() === stem)),
      );
    return candidates[i].find((c) => shared(c.stem.toLowerCase()))?.tag ?? own;
  });
}

/** Scripts whose letters have case, so a language's own name takes a first capital. */
const CASED_SCRIPTS = new Set(['Armn', 'Cyrl', 'Grek']);

/**
 * The short tag that names a language in the menu: its code in capitals for
 * a language written in Latin script (`EN`, `FR`, `PT-BR`), else the
 * language's own name for itself, from `Intl.DisplayNames` (`中文`, `日本語`,
 * `Русский`): the language and any script, never the region, so `zh-CN` is
 * `中文`. The code in capitals too when the runtime has no data for the
 * language. That does not keep the server and a browser from disagreeing:
 * Node with full ICU data and a browser with a trimmed set can name a
 * language differently (`bo` is བོད་སྐད་ on one and BO on the other), so the
 * chips carry `suppressHydrationWarning` (app/components/PdfMenu.tsx) and
 * keep the server's text.
 */
export function languageChip(tag: string): string {
  const code = tag.toUpperCase();
  let locale: Intl.Locale;
  let script: string | undefined;
  try {
    locale = new Intl.Locale(tag);
    script = locale.maximize().script;
  } catch {
    return code;
  }
  if (!script || script === 'Latn') return code;
  const named = locale.script ? `${locale.language}-${locale.script}` : locale.language;
  let own: string | undefined;
  try {
    const names = new Intl.DisplayNames([named], { type: 'language', fallback: 'none' });
    if (new Intl.Locale(names.resolvedOptions().locale).language !== locale.language) return code;
    own = names.of(named);
  } catch {
    return code;
  }
  if (!own) return code;
  return CASED_SCRIPTS.has(script) ? own.charAt(0).toLocaleUpperCase(tag) + own.slice(1) : own;
}

/**
 * A row's text: the download's `title`, else its `filename`, else the name of
 * the file its URL ends in, decoded, without mystmd's content hash or `.pdf`
 * (`/_public/appendix-<hash>.pdf` is `appendix`), so two PDFs that carry
 * neither still read apart; "PDF" only when the URL names no file.
 */
export function pdfLabel(pdf: Download): string {
  if (pdf.title) return pdf.title;
  if (pdf.filename) return pdf.filename;
  const file = (pdf.url ?? '').split(/[?#]/)[0].split('/').pop() ?? '';
  const stem = /^(.*?)(-[0-9a-f]{32})?(\.pdf)?$/i.exec(file)?.[1] ?? '';
  let name = stem;
  try {
    name = decodeURIComponent(stem);
  } catch {
    // A malformed escape: the name as it is written.
  }
  return name.trim() || 'PDF';
}

/** The menu's rows: one per PDF, in the order of the project's `downloads`. */
export function pdfItems(pdfs: Download[], bookLang = 'en'): PdfItem[] {
  const langs = pdfLanguages(pdfs, bookLang);
  return pdfs.map((pdf, i) => ({
    pdf,
    lang: langs[i],
    chip: languageChip(langs[i]),
    label: pdfLabel(pdf),
  }));
}

/**
 * A file size as the menu prints it, in decimal units: `609 B`, `48 KB`,
 * `7.1 MB`, `1.2 GB`. Undefined for a size that is not a positive number,
 * and then the row shows none.
 */
export function formatFileSize(bytes?: number): string | undefined {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return undefined;
  if (bytes < 1e3) return `${Math.round(bytes)} B`;
  const kb = Math.round(bytes / 1e3);
  if (kb < 1e3) return `${kb} KB`;
  const mb = Math.round(bytes / 1e5) / 10;
  if (mb < 1e3) return `${mb} MB`;
  return `${Math.round(bytes / 1e8) / 10} GB`;
}

/**
 * The size a `HEAD` response gives for a file: its `Content-Length`, when the
 * response is a success and the body is not compressed (a compressed length
 * is not the file's). Undefined otherwise.
 */
export function sizeFromHead(res: { ok: boolean; headers: { get(name: string): string | null } }): number | undefined {
  if (!res.ok) return undefined;
  const encoding = res.headers.get('content-encoding');
  if (encoding && encoding.toLowerCase() !== 'identity') return undefined;
  const length = Number(res.headers.get('content-length'));
  return Number.isFinite(length) && length > 0 ? length : undefined;
}

/**
 * Whether a file's size may be asked for from this page: a URL on the page's
 * own origin. A file on another (GitHub Releases, say) would need CORS, and
 * the browser reports the refused request as an error, so it shows no size.
 */
export function sameOrigin(url: string, page: string): boolean {
  try {
    return new URL(url, page).origin === new URL(page).origin;
  } catch {
    return false;
  }
}
