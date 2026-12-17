import { slugToUrl } from 'myst-common';
import React, { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { useLinkProvider, useProjectManifest, useSiteManifest, useThemeSwitcher } from '@myst-theme/providers';
import { MyST } from 'myst-to-react';
import { Search } from '@quantecon/theme-common/components/Search';
import { MadeWithMyst } from '@quantecon/theme-common/components/MadeWithMyst';
import { QuantEconLogo } from '@quantecon/theme-common/components/QuantEconLogo';
import { buildBook, hasContentsPage, CONTENTS_SLUG, type Book } from '~/bookNav';
import { bookPdf, type Download } from '~/citation';
import type { BookOptions } from '~/types';
import { Breadcrumbs, type Section } from './Breadcrumbs';
import { CodeDrawerLinks, CodeMenu, useCodeLinks } from './CodeMenu';
import { PdfDrawerLinks, PdfMenu, usePdfItems } from './PdfMenu';
import { CiteDrawerItem, CiteMenu, useBookCite } from './CiteMenu';

/** The masthead's height in px: the scroll offset for anchors (`top`). */
export const MASTHEAD_HEIGHT = 58;

export type PageType = 'cover' | 'contents' | 'chapter';

/** The project title before any colon: "Economic Networks". */
export function shortTitle(title?: string, options?: BookOptions) {
  if (options?.masthead_title) return options.masthead_title;
  return (title ?? '').split(':')[0].trim();
}

export function useBook(): Book {
  const project = useProjectManifest();
  return useMemo(() => buildBook(project as any), [project]);
}

/** Where "Contents" links go: the contents page if the book has one, else the cover's list. */
export function useContentsHref() {
  const project = useProjectManifest();
  return hasContentsPage(project as any) ? `/${CONTENTS_SLUG}` : '/#contents';
}

/** A 16px line icon, drawn from one path in a 24px box, in the text colour. */
export function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

/** A download arrow, for the book's PDF. */
export const PDF_ICON = 'M12 3v12M7 11l5 5 5-5M5 21h14';
/** The GitHub mark, for the book's source. */
export const SOURCE_ICON =
  'M9 19c-5 1.5-5-2.5-7-3m14 6v-3.9a3.4 3.4 0 0 0-.9-2.6c3-.3 6.2-1.5 6.2-6.7A5.2 5.2 0 0 0 20 4.8 4.9 4.9 0 0 0 19.9 1S18.7.6 16 2.5a13.4 13.4 0 0 0-7 0C6.3.6 5.1 1 5.1 1A4.9 4.9 0 0 0 5 4.8 5.2 5.2 0 0 0 3.7 8.4c0 5.2 3.2 6.4 6.2 6.7a3.4 3.4 0 0 0-.9 2.6V22';

/**
 * The book's PDF and its repository (`downloads` and `github` in myst.yml),
 * which the cover offers as buttons and every page's masthead as icons. Either
 * is undefined when the book has none, and then nothing links to it.
 */
export function useBookLinks(): { pdf?: Download; github?: string } {
  const project: any = useProjectManifest();
  return { pdf: bookPdf(project), github: project?.github || undefined };
}

function ThemeToggle() {
  const { nextTheme } = useThemeSwitcher();
  // Both icons are rendered and CSS shows the right one (`.dark` on <html>):
  // the server cannot know the reader's scheme, so markup that depended on it
  // would not match at hydration.
  return (
    <button type="button" className="qb-icon" onClick={nextTheme} aria-label="Toggle dark mode" title="Toggle dark mode">
      <svg className="qb-ico-sun" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" />
      </svg>
      <svg className="qb-ico-moon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
    </button>
  );
}

/**
 * The masthead's links to the book's PDF and its source, beside the theme
 * toggle: icons the toggle's size, each with a tooltip and a name. The PDF
 * downloads under its own file name, as the cover's button does; the source
 * leaves the book, so it opens in a new tab and says so in its name, "Source
 * (opens in a new tab)". Between them, the Cite menu's quotation-mark icon;
 * with a `code` part, the Code menu stands in for the source. Below 600px
 * they give way to the drawer's links.
 */
function MastheadLinks({ pdf, github }: { pdf?: Download; github?: string }) {
  // Two or more PDFs: the icon opens a menu of them (PdfMenu.tsx).
  const pdfs = usePdfItems();
  // A `code` part: the Code menu in place of the source (CodeMenu.tsx).
  const code = useCodeLinks();
  return (
    <>
      {pdfs.length > 1 ? (
        <PdfMenu look="icon" items={pdfs} />
      ) : (
        pdf && (
          <a className="qb-icon qb-masthead__link" href={pdf.url} download={pdf.filename} title="Download PDF">
            <Icon d={PDF_ICON} />
            <span className="sr-only">Download PDF</span>
          </a>
        )
      )}
      {/* The Cite menu, for a book with a title (CiteMenu.tsx). */}
      <CiteMenu look="icon" />
      {code.length > 0 ? (
        <CodeMenu look="icon" links={code} github={github} />
      ) : (
        github && (
          <a className="qb-icon qb-masthead__link" href={github} target="_blank" rel="noreferrer" title="Source">
            <Icon d={SOURCE_ICON} />
            <span className="sr-only">Source (opens in a new tab)</span>
          </a>
        )
      )}
    </>
  );
}

/**
 * The contents drawer: the whole book, opened from the masthead's burger. It
 * opens with a link to the contents page (or, without one, the cover's
 * list), the book's one full table of contents. Below 600px, where the
 * masthead leaves them out to keep a phone's masthead uncluttered, the
 * book's PDF, "Cite this book" and the source (or the `code` part's links)
 * follow it. None changes the page, so following one leaves the drawer
 * open, with the focus on it.
 */
function Drawer({
  book,
  slug,
  open,
  onClose,
  pdf,
  github,
}: {
  book: Book;
  slug?: string;
  open: boolean;
  onClose: () => void;
  pdf?: Download;
  github?: string;
}) {
  const Link = useLinkProvider();
  const contentsHref = useContentsHref();
  const pdfs = usePdfItems();
  const cite = useBookCite();
  const code = useCodeLinks();
  return (
    <>
      <nav
        id="qb-drawer"
        className="qb-drawer"
        aria-label="Book contents"
        data-open={open ? '' : undefined}
        // Closed, the drawer is off-canvas: keep its links out of the tab order.
        inert={!open}
      >
        <Link
          to={contentsHref}
          className="qb-drawer__link qb-drawer__contents"
          {...({ 'aria-current': slug === CONTENTS_SLUG ? 'page' : undefined } as any)}
          onClick={onClose}
        >
          <svg className="qb-num" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h10" />
          </svg>
          <span>Contents</span>
        </Link>
        {(pdf || cite || github || code.length > 0) && (
          <div className="qb-drawer__more">
            {/* Two or more PDFs: each on its own line, with its language. */}
            {pdfs.length > 1 ? (
              <PdfDrawerLinks items={pdfs} />
            ) : (
              pdf && (
                <a className="qb-drawer__link" href={pdf.url} download={pdf.filename}>
                  <Icon className="qb-num" d={PDF_ICON} />
                  <span>Download PDF</span>
                </a>
              )
            )}
            {/* "Cite this book": the Cite panel opens under it (CiteMenu.tsx). */}
            {cite && <CiteDrawerItem data={cite} />}
            {/* A `code` part: its links, then the website's source. */}
            {code.length > 0 ? (
              <CodeDrawerLinks links={code} github={github} />
            ) : (
              github && (
                <a className="qb-drawer__link" href={github} target="_blank" rel="noreferrer">
                  <Icon className="qb-num" d={SOURCE_ICON} />
                  <span>
                    Source<span className="sr-only"> (opens in a new tab)</span>
                  </span>
                </a>
              )
            )}
          </div>
        )}
        {book.groups.map((group) => (
          <div className="qb-drawer__group" key={group.id}>
            {(group.label || group.title) && (
              <p className="qb-kicker">{[group.label, group.title].filter(Boolean).join(' · ')}</p>
            )}
            <ul>
              {group.chapters.map((c) => (
                <li key={c.slug}>
                  <Link
                    to={`/${slugToUrl(c.slug)}`}
                    className="qb-drawer__link"
                    {...({ 'aria-current': c.slug === slug ? 'page' : undefined } as any)}
                    onClick={onClose}
                  >
                    <span className="qb-num">{c.num}</span>
                    <span>{c.title}</span>
                  </Link>
                  {c.children.length > 0 && (
                    <ul className="qb-drawer__sub">
                      {c.children.map((s) => (
                        <li key={s.slug}>
                          <Link to={`/${slugToUrl(s.slug)}`} className="qb-drawer__link" onClick={onClose}>
                            <span className="qb-num">{s.num}</span>
                            <span>{s.title}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
      {open && <div className="qb-scrim" onClick={onClose} aria-hidden="true" />}
    </>
  );
}

/**
 * The page frame shared by every page type: the masthead (burger, title,
 * breadcrumb, search, the book's PDF and source, theme toggle), the contents
 * drawer, the page itself and the colophon. The contents page is reached
 * from the drawer's first link and from the cover.
 */
export function BookShell({
  type,
  slug,
  sections,
  children,
}: {
  type: PageType;
  slug?: string;
  sections?: Section[];
  children: React.ReactNode;
}) {
  const config = useSiteManifest();
  const project = useProjectManifest();
  const options: BookOptions = ((config as any)?.options ?? {}) as BookOptions;
  const book = useBook();
  const { pdf, github } = useBookLinks();
  const Link = useLinkProvider();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  // Close the drawer on navigation and on Escape. An Escape in an open menu
  // in the drawer (the Cite panel) closes that menu alone.
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) =>
      e.key === 'Escape' && !(e.target as Element | null)?.closest?.('.qb-disclosure[data-open]') && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const footer = (config as any)?.parts?.footer?.mdast;
  return (
    <div className="qb-shell" data-page={type}>
      <header className="qb-masthead">
        <button
          type="button"
          className="qb-burger"
          aria-label={open ? 'Close the contents' : 'Open the contents'}
          aria-expanded={open}
          aria-controls="qb-drawer"
          onClick={() => setOpen(!open)}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
        <Link to="/" className="qb-masthead__title">
          {options.logo && (
            <>
              <img className="qb-logo qb-logo--light" src={options.logo} alt={options.logo_alt ?? ''} />
              <img
                className="qb-logo qb-logo--dark"
                src={options.logo_dark ?? options.logo}
                alt={options.logo_alt ?? ''}
              />
            </>
          )}
          <span className="qb-masthead__text">
            {options.logo_text ?? (
              <>
                <b>QuantEcon</b> · {shortTitle(project?.title ?? config?.title, options)}
              </>
            )}
          </span>
        </Link>
        <Breadcrumbs book={book} type={type} slug={slug} sections={sections} />
        <div className="qb-masthead__spacer" />
        {!options.hide_search && (
          <div className="qb-masthead__search">
            <Search trigger="field" />
          </div>
        )}
        <MastheadLinks pdf={pdf} github={github} />
        <ThemeToggle />
      </header>
      <Drawer book={book} slug={slug} open={open} onClose={() => setOpen(false)} pdf={pdf} github={github} />
      <div className="qb-page">{children}</div>
      <footer className="qb-colophon">
        <div className="qb-colophon__text">{footer ? <MyST ast={footer} /> : <p>{project?.title}</p>}</div>
        <div className="qb-colophon__credits">
          {/* The theme's credit, as the manual theme has it: "A theme by" and
              QuantEcon's logo, one link to quantecon.org. It leaves the book,
              so it opens in a new tab and says so in its name, "A theme by
              QuantEcon (opens in a new tab)": the logo is hidden from
              assistive technology and the rest of the name is hidden text. */}
          <a className="qb-colophon__credit" href="https://quantecon.org" target="_blank" rel="noreferrer">
            <span className="qb-colophon__credit-words">A theme by</span>
            <QuantEconLogo />
            <span className="sr-only"> QuantEcon (opens in a new tab)</span>
          </a>
          {/* Then MyST's credit, as plain text after a middot. */}
          <span className="qb-colophon__sep" aria-hidden="true">
            ·
          </span>
          <MadeWithMyst className="qb-colophon__myst" />
        </div>
      </footer>
    </div>
  );
}
