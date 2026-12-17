import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouteLoaderData } from 'react-router';
import { useProjectManifest, useSiteManifest } from '@myst-theme/providers';
import {
  apa,
  bibtex,
  bookCitation,
  chicago,
  citationFileStem,
  plainText,
  ris,
  type BookCitation,
  type Run,
} from '~/cite';
import type { BookOptions, BookSiteLoader } from '~/types';
import { Icon } from './BookShell';
import { Disclosure } from './Disclosure';

/** A pair of quotation marks, for the Cite menu. */
export const CITE_ICON = 'M5 17c2-1 3-3 3-6V7H4v5h4M15 17c2-1 3-3 3-6V7h-4v5h4';
/** Two sheets, for Copy; a tick once copied. */
const COPY_ICON = 'M9 9h11v11H9zM5 15H4V4h11v1';
const COPIED_ICON = 'M5 12.5l4.5 4.5L19 7.5';

const BIB_TYPE = 'application/x-bibtex;charset=utf-8';
const RIS_TYPE = 'application/x-research-info-systems;charset=utf-8';

/** How long Copy shows "Copied", in ms. */
const COPIED_FOR = 2000;

/** The book's citation, the book's own BibTeX if it has one, and the downloads' file name. */
export type CiteData = { citation: BookCitation; bib?: string; stem: string };

/**
 * The book's citation (app/cite.ts) from the project's metadata and the
 * `publisher` option, with the text of the `citation_bib` file, which the
 * root loader reads on the server (app/root.tsx). Undefined for a project
 * with no title (the site's own title does not stand in for it, as in
 * `citationMeta()`): then there is no Cite control.
 */
export function useBookCite(): CiteData | undefined {
  const project: any = useProjectManifest();
  const config = useSiteManifest();
  const root = useRouteLoaderData('root') as BookSiteLoader | undefined;
  const publisher = ((config as any)?.options as BookOptions | undefined)?.publisher;
  const bib = root?.CITATION_BIB;
  return useMemo(() => {
    const citation = bookCitation(project, { publisher });
    return citation ? { citation, bib, stem: citationFileStem(citation) } : undefined;
  }, [project, publisher, bib]);
}

type StyleId = 'apa' | 'chicago' | 'bibtex';
const STYLES: { id: StyleId; label: string }[] = [
  { id: 'apa', label: 'APA' },
  { id: 'chicago', label: 'Chicago' },
  { id: 'bibtex', label: 'BibTeX' },
];

/** A citation's runs, the title in italics. */
function Runs({ runs }: { runs: Run[] }) {
  return (
    <>
      {runs.map((r, i) => (r.italic ? <i key={i}>{r.text}</i> : <React.Fragment key={i}>{r.text}</React.Fragment>))}
    </>
  );
}

/** Saves `text` as a file named `name`, from a Blob URL made for it. */
function saveFile(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  // Not at once: some browsers are still reading it after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** The keys that copy a selection: ⌘C on Apple's systems, else Ctrl+C. */
function copyKeys() {
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? '⌘C' : 'Ctrl+C';
}

/**
 * The Cite panel: tabs for APA, Chicago and BibTeX over the citation, then
 * Copy, Download .bib and .ris.
 *
 * The tabs are the WAI-ARIA tabs pattern: a `tablist` of `tab`s, each with
 * `aria-selected` and `aria-controls` naming its `tabpanel`. The selected tab
 * alone is in the tab order; the arrow keys move along the tabs and select
 * as they go (mirrored in a right-to-left edition), Home and End go to the
 * first and the last. The panel, which holds only text, is next in the tab
 * order, so the citation can be read and selected from the keyboard.
 *
 * Copy puts the selected style's citation on the clipboard as plain text
 * (APA's and Chicago's titles are italic on the page only), and a live
 * region says "Copied". Without the Clipboard API (a page served over plain
 * HTTP), or if it refuses, the citation is selected on the page and copied
 * with `execCommand`; failing that it stays selected, and the live region,
 * shown under the buttons this time, says which keys copy it.
 *
 * Download .bib and .ris save the BibTeX (the book's own file, when it has
 * one) and an RIS record, made in the browser as Blob URLs and named from
 * the title, `economic-networks.bib`.
 */
function CitePanel({ data }: { data: CiteData }) {
  const { citation, bib, stem } = data;
  const id = `qb-cite-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [selected, setSelected] = useState<StyleId>('apa');
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('');
  // The status is shown, not only announced: the keys that copy a selection.
  const [hint, setHint] = useState(false);
  const tabs = useRef<Partial<Record<StyleId, HTMLButtonElement | null>>>({});
  const panels = useRef<Partial<Record<StyleId, HTMLElement | null>>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const text = useMemo(() => {
    const apaRuns = apa(citation);
    const chicagoRuns = chicago(citation);
    const bibtexText = bib ?? bibtex(citation);
    return {
      runs: { apa: apaRuns, chicago: chicagoRuns },
      plain: { apa: plainText(apaRuns), chicago: plainText(chicagoRuns), bibtex: bibtexText },
      bibtex: bibtexText,
    };
  }, [citation, bib]);

  const select = (next: StyleId, focus = false) => {
    setSelected(next);
    setHint(false);
    setStatus('');
    if (focus) tabs.current[next]?.focus();
  };

  const onTabKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // A modified arrow is the browser's or the system's (back, a word), not the tabs'.
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const i = STYLES.findIndex((s) => s.id === selected);
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    let next: number;
    if (e.key === 'ArrowRight') next = rtl ? i - 1 : i + 1;
    else if (e.key === 'ArrowLeft') next = rtl ? i + 1 : i - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = STYLES.length - 1;
    else return;
    e.preventDefault();
    select(STYLES[(next + STYLES.length) % STYLES.length].id, true);
  };

  /**
   * Says `message` in the live region, again if it is already there. "Copied"
   * goes after a while, with the button's own "Copied"; the hint to copy the
   * selection by keyboard stays, shown, until the next Copy or tab.
   */
  const announce = (message: string, shown = false) => {
    setStatus('');
    setHint(shown);
    requestAnimationFrame(() => setStatus(message));
    clearTimeout(timer.current);
    if (shown) return;
    timer.current = setTimeout(() => {
      setCopied(false);
      setStatus('');
    }, COPIED_FOR);
  };

  const copy = async () => {
    const value = text.plain[selected];
    let done = false;
    if (navigator.clipboard?.writeText) {
      done = await navigator.clipboard.writeText(value).then(
        () => true,
        () => false,
      );
    }
    if (!done) {
      // Select the citation on the page, and copy that.
      const panel = panels.current[selected];
      const selection = window.getSelection();
      if (panel && selection) {
        selection.selectAllChildren(panel);
        try {
          done = document.execCommand('copy');
        } catch {
          done = false;
        }
      }
    }
    setCopied(done);
    if (done) announce('Copied');
    else announce(`Selected: press ${copyKeys()} to copy`, true);
  };

  return (
    <div className="qb-cite">
      <div className="qb-cite__tabs" role="tablist" aria-label="Citation style" onKeyDown={onTabKey}>
        {STYLES.map((s) => (
          <button
            key={s.id}
            ref={(el) => {
              tabs.current[s.id] = el;
            }}
            type="button"
            role="tab"
            id={`${id}-tab-${s.id}`}
            className="qb-cite__tab"
            aria-selected={selected === s.id}
            aria-controls={`${id}-${s.id}`}
            tabIndex={selected === s.id ? 0 : -1}
            onClick={() => select(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      {STYLES.map((s) => {
        const props = {
          ref: (el: HTMLElement | null) => {
            panels.current[s.id] = el;
          },
          role: 'tabpanel',
          id: `${id}-${s.id}`,
          'aria-labelledby': `${id}-tab-${s.id}`,
          tabIndex: 0,
          hidden: selected !== s.id,
        };
        return s.id === 'bibtex' ? (
          <pre key={s.id} {...props} className="qb-cite__text qb-cite__text--code">
            {text.bibtex.replace(/\s+$/, '')}
          </pre>
        ) : (
          <p key={s.id} {...props} className="qb-cite__text">
            <Runs runs={text.runs[s.id]} />
          </p>
        );
      })}
      <div className="qb-cite__actions">
        <button type="button" className="qb-btn qb-btn--primary qb-cite__btn" onClick={copy}>
          <Icon d={copied ? COPIED_ICON : COPY_ICON} />
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button
          type="button"
          className="qb-btn qb-btn--ghost qb-cite__btn"
          onClick={() => saveFile(text.bibtex, `${stem}.bib`, BIB_TYPE)}
        >
          Download .bib
        </button>
        <button
          type="button"
          className="qb-btn qb-btn--ghost qb-cite__btn"
          onClick={() => saveFile(ris(citation), `${stem}.ris`, RIS_TYPE)}
        >
          <span className="sr-only">Download </span>.ris
        </button>
      </div>
      <p className={hint ? 'qb-cite__hint' : 'sr-only'} role="status">
        {status}
      </p>
    </div>
  );
}

/**
 * The Cite menu: the cover's Cite button (`look="button"`) or the masthead's
 * quotation-mark icon (`look="icon"`, named "Cite this book"), opening the
 * Cite panel. The button has a chevron, as the cover's other menus do; the
 * icon has none, as the masthead's design draws it. Below 600px the
 * masthead's icon gives way to the drawer's item (CiteDrawerItem).
 * Nothing for a book with no title.
 */
export function CiteMenu({ look }: { look: 'button' | 'icon' }) {
  const data = useBookCite();
  if (!data) return null;
  return (
    <Disclosure
      look={look}
      label={look === 'icon' ? 'Cite this book' : 'Cite'}
      icon={CITE_ICON}
      chevron={look === 'button'}
      panelLabel="Cite this book"
      className={look === 'icon' ? 'qb-masthead__link' : undefined}
    >
      <CitePanel data={data} />
    </Disclosure>
  );
}

/**
 * The drawer's "Cite this book", below 600px: a drawer row that opens the
 * same panel in place, under it, in the drawer's width.
 */
export function CiteDrawerItem({ data }: { data: CiteData }) {
  return (
    <Disclosure
      look="button"
      label="Cite this book"
      icon={<Icon className="qb-num" d={CITE_ICON} />}
      triggerClassName="qb-drawer__link"
      className="qb-drawer__cite"
      panelLabel="Cite this book"
    >
      <CitePanel data={data} />
    </Disclosure>
  );
}
