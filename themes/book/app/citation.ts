import type { MetaDescriptor } from 'react-router';

/**
 * Highwire Press `citation_*` meta tags, which Google Scholar and reference
 * managers read (https://scholar.google.com/intl/en/scholar/inclusion.html).
 * The Sphinx and stock book-theme editions emit none.
 *
 * The cover is described as the book; a chapter as a part of it
 * (`citation_inbook_title`), so a citation to a chapter names the book.
 * Only fields the project actually has are emitted.
 */
type Author = { name?: string; affiliations?: unknown[] };
/** One of the project's `downloads`, as mystmd gives it in the site manifest. */
export type Download = { url?: string; format?: string; filename?: string; title?: string };
type ProjectLike = {
  title?: string;
  authors?: Author[];
  doi?: string;
  date?: string;
  venue?: { title?: string };
  downloads?: Download[];
  keywords?: string[];
};

/**
 * The book's PDF: the first of the project's `downloads` that is a PDF, by
 * its format or its URL's extension. Undefined for a book with none. The
 * cover's Download PDF button, the masthead's and the drawer's Download PDF
 * links (app/components/BookShell.tsx) and `citation_pdf_url` below all take
 * it from here; a book with several PDFs offers them all (`bookPdfs`), and
 * `citation_pdf_url` keeps this one.
 */
export function bookPdf(project?: { downloads?: Download[] } | null): Download | undefined {
  return bookPdfs(project)[0];
}

/**
 * Every PDF among the project's `downloads`, in their order: the book's PDF
 * first. With two or more, the cover's Download PDF button and the
 * masthead's icon open a menu of them, and the drawer lists each
 * (app/components/PdfMenu.tsx); with one, they download it.
 */
export function bookPdfs(project?: { downloads?: Download[] } | null): Download[] {
  return (project?.downloads ?? []).filter((d) => d.format === 'pdf' || /\.pdf$/i.test(d.url ?? ''));
}

export function citationMeta({
  project,
  chapterTitle,
  url,
  origin,
  publisher,
}: {
  project?: ProjectLike;
  chapterTitle?: string;
  /** The `publisher` site option: the book's publisher, over `venue.title`. */
  publisher?: string;
  /** The page's public URL, when the site sets `site_url`. */
  url?: string;
  /** The site origin, for an absolute PDF URL. */
  origin?: string;
}): MetaDescriptor[] {
  if (!project?.title) return [];
  const tags: MetaDescriptor[] = [];
  const add = (name: string, content?: string) => {
    if (content) tags.push({ name, content });
  };
  if (chapterTitle) {
    add('citation_title', chapterTitle);
    add('citation_inbook_title', project.title);
  } else {
    add('citation_title', project.title);
  }
  for (const a of project.authors ?? []) add('citation_author', a.name);
  // The Cite menu's publisher too (app/cite.ts): the site option, else the venue.
  add('citation_publisher', publisher?.trim() || project.venue?.title);
  if (project.date) add('citation_publication_date', project.date.slice(0, 10).replace(/-/g, '/'));
  add('citation_doi', project.doi);
  if (url) add('citation_public_url', url);
  const pdf = bookPdf(project);
  if (pdf?.url) add('citation_pdf_url', /^https?:/.test(pdf.url) || !origin ? pdf.url : `${origin}${pdf.url}`);
  if (project.keywords?.length) add('citation_keywords', project.keywords.join('; '));
  return tags;
}
