/**
 * The PDF menu's data: which language each of the book's PDFs is in, the
 * short tag that names it, and its file size as the menu prints it. Pure
 * TypeScript with no imports at run time, so tests/unit/pdf-menu.test.mjs
 * runs it under `node --test` with type stripping.
 *
 * mystmd gives a download no language field and drops a key it does not
 * know, so the language comes from the file's name: a BCP 47 tag after the
 * last hyphen before `.pdf` (`economic-networks-zh.pdf` is Chinese,
 * `book-pt-BR.pdf` Brazilian Portuguese). A PDF whose name carries no tag is
 * in the book's own language, the page's `lang`.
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
  /** The row's text: the download's `title`, else its file name. */
  label: string;
};

/** Language codes that name no one language (ISO 639-2): never a PDF's. */
const NOT_A_LANGUAGE = new Set(['mis', 'mul', 'und', 'zxx']);

/** The name of a language in English, or undefined when the tag names none. */
function languageName(tag: string): string | undefined {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }).of(tag);
  } catch {
    return undefined;
  }
}

/** The tag in canonical case (`zh-Hant`, `pt-BR`), or undefined if it is not well formed. */
function canonical(tag: string): string | undefined {
  try {
    return Intl.getCanonicalLocales(tag)[0];
  } catch {
    return undefined;
  }
}

/**
 * A language tag of the form the menu accepts, or undefined. The language
 * subtag is two or three letters and must be a language `Intl.DisplayNames`
 * knows; a second subtag, when given, is a script (`Hant`) or a region (`BR`,
 * `419`). So `zh`, `pt-BR` and `zh-Hant` are tags, and `2`, `final`, `print`
 * and `web` are not.
 */
export function languageTag(language: string, sub?: string): string | undefined {
  if (!/^[a-z]{2,3}$/i.test(language) || NOT_A_LANGUAGE.has(language.toLowerCase())) return undefined;
  if (sub !== undefined && !/^([a-z]{4}|[a-z]{2}|\d{3})$/i.test(sub)) return undefined;
  const base = canonical(language);
  if (!base || !languageName(base)) return undefined;
  if (sub === undefined) return base;
  const tag = canonical(`${language}-${sub}`);
  return tag && languageName(tag) ? tag : undefined;
}

/**
 * The language a file name or URL names, or undefined: the BCP 47 tag after
 * the last hyphen before `.pdf`. A two-part tag (`pt-BR`, `zh-Hant`) is tried
 * before a one-part one, so `book-pt-BR.pdf` is `pt-BR`, not a region alone.
 * Only the last path segment counts, a query or fragment is ignored, and so
 * is the content hash mystmd adds to the name of a file it serves.
 */
export function languageFromName(name?: string): string | undefined {
  if (!name) return undefined;
  const file = name.split(/[?#]/)[0].split('/').pop() ?? '';
  // mystmd serves a file as `<name>-<32 hex digits>.pdf`: the hash goes first.
  const stem = /^(.*?)(-[0-9a-f]{32})?\.pdf$/i.exec(file)?.[1];
  if (!stem) return undefined;
  const parts = stem.split('-');
  if (parts.length >= 3) {
    const tag = languageTag(parts[parts.length - 2], parts[parts.length - 1]);
    if (tag) return tag;
  }
  if (parts.length >= 2) return languageTag(parts[parts.length - 1]);
  return undefined;
}

/**
 * A PDF's language: the tag in its file name (`filename`, then its URL),
 * else the book's own language.
 */
export function pdfLanguage(pdf: Download, bookLang = 'en'): string {
  return languageFromName(pdf.filename) ?? languageFromName(pdf.url) ?? (canonical(bookLang) || 'en');
}

/**
 * The short tag that names a language in the menu: its code in capitals for
 * a language written in Latin script (`EN`, `FR`, `PT-BR`), else the
 * language's own name for itself (`中文`, `日本語`, `Русский`), from
 * `Intl.DisplayNames`, with a first capital where the script has one.
 */
export function languageChip(tag: string): string {
  let script: string | undefined;
  try {
    script = new Intl.Locale(tag).maximize().script;
  } catch {
    return tag.toUpperCase();
  }
  if (!script || script === 'Latn') return tag.toUpperCase();
  let own: string | undefined;
  try {
    own = new Intl.DisplayNames([tag], { type: 'language', fallback: 'none' }).of(tag);
  } catch {
    own = undefined;
  }
  if (!own) return tag.toUpperCase();
  return own.charAt(0).toLocaleUpperCase(tag) + own.slice(1);
}

/** The menu's rows: one per PDF, in the order of the project's `downloads`. */
export function pdfItems(pdfs: Download[], bookLang = 'en'): PdfItem[] {
  return pdfs.map((pdf) => {
    const lang = pdfLanguage(pdf, bookLang);
    return { pdf, lang, chip: languageChip(lang), label: pdf.title || pdf.filename || 'PDF' };
  });
}

/**
 * A file size as the menu prints it, in decimal units: `609 B`, `48 KB`,
 * `7.1 MB`. Undefined for a size that is not a positive number, and then the
 * row shows none.
 */
export function formatFileSize(bytes?: number): string | undefined {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return undefined;
  if (bytes < 1e3) return `${Math.round(bytes)} B`;
  const kb = Math.round(bytes / 1e3);
  if (kb < 1e3) return `${kb} KB`;
  const one = (n: number) => String(Math.round(n * 10) / 10);
  if (bytes < 1e9) return `${one(bytes / 1e6)} MB`;
  return `${one(bytes / 1e9)} GB`;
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
