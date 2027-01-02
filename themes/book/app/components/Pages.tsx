import React, { useMemo } from 'react';
import { useLoaderData } from 'react-router';
import type { PageLoader } from '@myst-theme/common';
import type { SiteManifest } from 'myst-config';
import {
  ArticleProvider,
  GridSystemProvider,
  ProjectProvider,
  useBaseurl,
  useLinkProvider,
  useProjectManifest,
  useSiteManifest,
} from '@myst-theme/providers';
import { Bibliography } from '@myst-theme/site';
import {
  BusyScopeProvider,
  ComputeOptionsProvider,
  ExecuteScopeProvider,
  ThebeLoaderAndServer,
} from '@myst-theme/jupyter';
import { Notes } from './Notes';
import { MyST } from 'myst-to-react';
import { copyNode, slugToUrl, toText, type GenericNode, type GenericParent } from 'myst-common';
import { PageProvider } from '@quantecon/theme-common/components/PageProvider';
import { usePrinting } from '@quantecon/theme-common/print';
import { CONTENTS_SLUG, hasContentsPage, locate, neighbours, type Book, type BookChapter } from '~/bookNav';
import type { BookOptions } from '~/types';
import { PrintEdition } from './PrintEdition';
import { showsPrintEditionCell } from '~/printEdition';
import { BookShell, useBook, useBookLinks, useContentsHref } from './BookShell';
import { Icon, PDF_ICON, SOURCE_ICON } from './Icon';
import { ReportErrorBox, ReportErrorLine } from './ReportError';
import type { Section } from './Breadcrumbs';
import { CodeMenu, useCodeLinks } from './CodeMenu';
import { PdfMenu, usePdfItems } from './PdfMenu';
import { CiteMenu } from './CiteMenu';
import { SkipTarget } from './SkipTarget';

type ManifestProject = Required<SiteManifest>['projects'][0];
type LoaderData = { page: PageLoader; project: ManifestProject; config: SiteManifest };

/** The grid that places body and margin content (styles/book.css `.qb-grid`). */
const GRID = 'qb-grid';

/** Numbered level-2 headings: the chapter's sections, for the breadcrumb. */
export function sectionsOf(mdast?: GenericParent): Section[] {
  const out: Section[] = [];
  const walk = (node: GenericNode) => {
    if (node.type === 'heading' && node.depth === 2 && (node.html_id || node.identifier)) {
      out.push({ id: node.html_id || node.identifier, num: node.enumerator, title: toText(node.children) });
      return;
    }
    node.children?.forEach(walk);
  };
  if (mdast) walk(mdast);
  return out;
}

/** No live compute in a book: notebook outputs are shown as built. */
const NO_COMPUTE = { notebookCompute: false, figureCompute: false, launchBinder: false };

/**
 * A page's article context. Notebook outputs render through
 * @myst-theme/jupyter, whose components need its execution scope (and that
 * scope, Thebe's loader and server) even when nothing executes; without
 * them any page with an output fails to render. The lecture theme sets up
 * the same chain in PageContent.tsx and Page.tsx.
 */
function Article({ page, children }: { page: PageLoader; children: React.ReactNode }) {
  const baseurl = useBaseurl();
  return (
    <GridSystemProvider gridSystem={GRID}>
      <ArticleProvider
        references={{ ...page.references, article: page.mdast }}
        kind={page.kind}
        frontmatter={page.frontmatter}
      >
        <ComputeOptionsProvider features={NO_COMPUTE}>
          <ThebeLoaderAndServer baseurl={baseurl}>
            <BusyScopeProvider>
              <ExecuteScopeProvider enable={false} contents={page}>
                {children}
              </ExecuteScopeProvider>
            </BusyScopeProvider>
          </ThebeLoaderAndServer>
        </ComputeOptionsProvider>
      </ArticleProvider>
    </GridSystemProvider>
  );
}

function ChapterNav({ book, slug }: { book: Book; slug?: string }) {
  const Link = useLinkProvider();
  const { prev, next } = neighbours(book, slug);
  if (!prev && !next) return null;
  const label = (c: BookChapter) => (c.num && c.num !== '·' ? `${c.num} · ${c.title}` : c.title);
  return (
    <nav className="qb-chap-nav" aria-label="Previous and next">
      {prev ? (
        <Link to={`/${slugToUrl(prev.slug)}`} className="qb-chap-nav__prev">
          <span className="qb-chap-nav__dir">← Previous</span>
          <span className="qb-chap-nav__ttl">{label(prev)}</span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link to={`/${slugToUrl(next.slug)}`} className="qb-chap-nav__next">
          <span className="qb-chap-nav__dir">Next →</span>
          <span className="qb-chap-nav__ttl">{label(next)}</span>
        </Link>
      )}
    </nav>
  );
}

/**
 * Upstream's references under the theme's notes rules. With
 * `numbered_references` on, a citation prints its entry's number, so the
 * list is numbered too (styles/book.css `.qb-bibliography--numbered`). A
 * list over 15 entries is cut short behind "Show all" on screen; paper gets
 * all of it.
 */
function References() {
  const config = useSiteManifest();
  const options = ((config as any)?.options ?? {}) as BookOptions;
  const numbered = options.numbered_references ? ' qb-bibliography--numbered' : '';
  const printing = usePrinting();
  return (
    <Bibliography
      containerClassName={`qb-notes qb-bibliography${numbered}`}
      hideLongBibliography={printing ? false : undefined}
    />
  );
}

/* ------------------------------------------------------------------ chapter */

function Chapter({ page }: { page: PageLoader }) {
  const book = useBook();
  const tree = useMemo(() => copyNode(page.mdast) as GenericParent, [page]);
  const sections = useMemo(() => sectionsOf(page.mdast as GenericParent), [page]);
  const { group, chapter } = locate(book, page.slug) as ReturnType<typeof locate>;
  const fm = page.frontmatter;
  const num = chapter?.num && chapter.num !== '·' ? chapter.num : undefined;
  const eyebrow = group ? [group.label, group.title].filter(Boolean).join(' · ') : undefined;
  return (
    <BookShell type="chapter" slug={page.slug} sections={sections}>
      <main className="qb-reading">
        <SkipTarget />
        <Article page={page}>
          <article className={`qb-article ${GRID}`}>
            <header className="qb-chapter-head">
              {eyebrow && <p className="qb-eyebrow">{eyebrow}</p>}
              {num && (
                <div className="qb-ch-num" aria-hidden="true">
                  {num}
                </div>
              )}
              <h1>
                {num && <span className="sr-only">{num} </span>}
                {fm.title}
              </h1>
              {fm.subtitle && <p className="qb-lede">{fm.subtitle}</p>}
              {!fm.subtitle && fm.description && <p className="qb-lede">{fm.description}</p>}
            </header>
            <MyST ast={tree} />
            <Notes containerClassName="qb-notes qb-footnotes" />
            <References />
            <ReportErrorBox title={fm.title} slug={page.slug} />
            <ChapterNav book={book} slug={page.slug} />
          </article>
        </Article>
      </main>
    </BookShell>
  );
}

/* ----------------------------------------------------------------- contents */

function ContentsList({ book }: { book: Book }) {
  const Link = useLinkProvider();
  return (
    <div className="qb-toc">
      {book.groups.map((g) => (
        <section className="qb-toc__part" id={g.id} key={g.id} aria-labelledby={`${g.id}-label`}>
          <h2 className="qb-toc__part-label" id={`${g.id}-label`}>
            {g.label && <span className="qb-toc__part-num">{g.label}</span>}
            {g.title && (
              <span className={g.kind === 'part' ? 'qb-toc__part-title' : 'qb-toc__part-num'}>{g.title}</span>
            )}
            <span className="qb-toc__part-rule" aria-hidden="true" />
          </h2>
          <ul>
            {g.chapters.map((c) => (
              <li key={c.slug}>
                <Link
                  to={`/${slugToUrl(c.slug)}`}
                  className={`qb-toc__item${g.kind === 'matter' ? ' qb-toc__item--minor' : ''}`}
                >
                  <span className="qb-toc__num">{c.num}</span>
                  <span>
                    <span className="qb-toc__name">{c.title}</span>
                    {c.description && <span className="qb-toc__desc">{c.description}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Contents({ page }: { page: PageLoader }) {
  const book = useBook();
  const project = useProjectManifest();
  const tree = useMemo(() => copyNode(page.mdast) as GenericParent, [page]);
  const hasBody = (tree.children ?? []).length > 0;
  return (
    <BookShell type="contents" slug={page.slug}>
      <main className="qb-wrap">
        <SkipTarget />
        <header className="qb-toc-head">
          <p className="qb-eyebrow">Table of Contents</p>
          <h1>{project?.title}</h1>
          {project?.description && <p>{project.description}</p>}
        </header>
        {hasBody && (
          <Article page={page}>
            <div className="qb-toc-intro">
              <MyST ast={tree} />
              <Notes containerClassName="qb-notes qb-footnotes" />
              <References />
            </div>
          </Article>
        )}
        <ContentsList book={book} />
        <ReportErrorBox title={page.frontmatter?.title} slug={page.slug} />
      </main>
    </BookShell>
  );
}

/* -------------------------------------------------------------------- cover */

function affiliationNames(project: any, author: any): string[] {
  const affs: any[] = project?.affiliations ?? [];
  return (author?.affiliations ?? []).map((a: any) => {
    if (typeof a !== 'string') return a?.name ?? '';
    return affs.find((x) => x.id === a)?.name ?? a;
  });
}

function Cover({ page }: { page: PageLoader }) {
  const book = useBook();
  const config = useSiteManifest();
  const project: any = useProjectManifest();
  const options = ((config as any)?.options ?? {}) as BookOptions;
  const Link = useLinkProvider();
  const contentsHref = useContentsHref();
  const hasContents = hasContentsPage(project);
  const tree = useMemo(() => copyNode(page.mdast) as GenericParent, [page]);
  // The same PDF and repository the masthead links to on every page.
  const { pdf, github } = useBookLinks();
  const pdfs = usePdfItems();
  const code = useCodeLinks();

  const [main, ...rest] = String(project?.title ?? config?.title ?? '').split(':');
  const subtitle = rest.join(':').trim() || project?.subtitle;
  const authors: any[] = project?.authors ?? [];
  const series = options.series ?? project?.venue?.title ?? 'QuantEcon';
  const chapters = book.groups.filter((g) => g.kind === 'part').reduce((n, g) => n + g.chapters.length, 0);
  const license = project?.license?.content?.name ?? project?.license?.content?.id ?? options.license_label;
  const doi = project?.doi;
  // The printed book's card (site part `print_edition`), under the buttons.
  const printPart = (config as any)?.parts?.print_edition?.mdast;
  const first = book.order[0];
  // The project's thumbnail, when it has one, is the art on the drawn book.
  const art: string | undefined = project?.thumbnailOptimized || project?.thumbnail || undefined;

  return (
    <BookShell type="cover" slug={page.slug}>
      <main className="qb-wrap">
        <SkipTarget />
        <section className="qb-hero">
          <div className="qb-hero__meta">
            <p className="qb-hero__series">
              {[series, project?.subject].filter(Boolean).join(' · ')}
            </p>
            <h1>
              {main.trim()}
              {subtitle && (
                <>
                  <br />
                  <span className="qb-hero__vol">{subtitle}</span>
                </>
              )}
            </h1>
            {project?.description && <p className="qb-hero__sub">{project.description}</p>}
            {authors.length > 0 && (
              <ul className="qb-hero__authors" aria-label="Authors">
                {authors.map((a) => (
                  <li className="qb-hero__author" key={a.id ?? a.name}>
                    <b>{a.name}</b>
                    {affiliationNames(project, a).map((aff) => (
                      <span key={aff}>{aff}</span>
                    ))}
                  </li>
                ))}
              </ul>
            )}
            <div className="qb-hero__actions">
              {/* As in the design: to the contents page when the book has one,
                  else into the first page. */}
              <Link
                to={hasContents || !first ? contentsHref : `/${slugToUrl(first.slug)}`}
                className="qb-btn qb-btn--primary"
              >
                <Icon d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M4 19.5V5a2 2 0 0 1 2-2h14v14M6.5 17H20" />
                Read online
              </Link>
              {/* Two or more PDFs: a menu of them (PdfMenu.tsx). */}
              {pdfs.length > 1 ? (
                <PdfMenu look="button" items={pdfs} />
              ) : (
                pdf && (
                  <a className="qb-btn qb-btn--ghost" href={pdf.url} download={pdf.filename}>
                    <Icon d={PDF_ICON} />
                    Download PDF
                  </a>
                )
              )}
              {/* Cite: the book's citation, to copy or download (CiteMenu.tsx). */}
              <CiteMenu look="button" />
              {/* The source leaves the book, so it opens in a new tab and
                  says so in its name, as every link off the site does. */}
              {/* A `code` part: the Code menu in its place (CodeMenu.tsx). */}
              {code.length > 0 ? (
                <CodeMenu look="button" links={code} github={github} />
              ) : (
                github && (
                  <a className="qb-btn qb-btn--ghost" href={github} target="_blank" rel="noreferrer">
                    <Icon d={SOURCE_ICON} />
                    Source
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                )
              )}
            </div>
            {/* The printed book, under the buttons: nothing without the part. */}
            <PrintEdition part={printPart} label={options.print_edition_label} />
          </div>
          <div className="qb-bookwrap" aria-hidden="true">
            <div className="qb-bookcover">
              <div className="qb-bookcover__top">{series}</div>
              {art && (
                <div className="qb-bookcover__art">
                  <img src={art} alt="" />
                </div>
              )}
              <div className="qb-bookcover__title">{main.trim()}</div>
              <div className="qb-bookcover__rule" />
              {subtitle && <div className="qb-bookcover__vol">{subtitle}</div>}
              <div className="qb-bookcover__by">
                {authors.map((a) => (
                  <b key={a.name}>{a.name}</b>
                ))}
              </div>
              <div className="qb-bookcover__qe">QuantEcon</div>
            </div>
          </div>
        </section>

        <dl className="qb-metastrip">
          {chapters > 0 && (
            <div>
              <dt>Chapters</dt>
              <dd>
                {chapters}
                {book.groups.some((g) => g.kind === 'appendix') && <small> · with appendices</small>}
              </dd>
            </div>
          )}
          {project?.venue?.title && (
            <div>
              <dt>Series</dt>
              <dd>{project.venue.title}</dd>
            </div>
          )}
          {/* Not with the printed book's card, which carries the edition. */}
          {showsPrintEditionCell(doi, printPart) && (
            <div>
              <dt>Print edition</dt>
              <dd>
                <a href={`https://doi.org/${doi}`}>{doi}</a>
              </dd>
            </div>
          )}
          {license && (
            <div>
              <dt>Licence</dt>
              <dd>{license}</dd>
            </div>
          )}
          <div>
            <dt>Edition</dt>
            <dd>
              Web{pdf && <small> · and PDF</small>}
            </dd>
          </div>
        </dl>

        {(tree.children ?? []).length > 0 && (
          <Article page={page}>
            <section className="qb-about" aria-label="About this book">
              <h2>About this book</h2>
              <div className={`qb-article ${GRID}`}>
                <MyST ast={tree} />
                <Notes containerClassName="qb-notes qb-footnotes" />
                <References />
              </div>
              <ReportErrorLine title={project?.title ?? config?.title} slug={page.slug} />
            </section>
          </Article>
        )}
        {/* Without About text the cover's line stands on its own there. */}
        {(tree.children ?? []).length === 0 && <ReportErrorLine title={project?.title ?? config?.title} slug={page.slug} />}

        <section className="qb-overview" id="contents" aria-labelledby="qb-overview-title">
          <h2 id="qb-overview-title">Contents</h2>
          <div className="qb-ov-grid">
            {book.groups.flatMap((g) =>
              g.chapters.map((c) => (
                <Link key={c.slug} to={`/${slugToUrl(c.slug)}`} className="qb-ov-card">
                  <span className="qb-ov-card__pn">{[g.label, g.title].filter(Boolean).join(' · ') || ' '}</span>
                  <span className="qb-ov-card__title">
                    <span className="qb-num">{c.num}</span> {c.title}
                  </span>
                  {c.description && <span className="qb-ov-card__desc">{c.description}</span>}
                </Link>
              )),
            )}
          </div>
        </section>
      </main>
    </BookShell>
  );
}

/* --------------------------------------------------------------------- page */

/**
 * Chooses the page type: the cover for the index, the contents page for the
 * page with the slug `contents`, else a chapter. The slug is the one
 * convention, so the navigation (bookNav.ts), which sees only the manifest's
 * slugs, always agrees with the page.
 */
export function BookPage() {
  const data = useLoaderData() as LoaderData;
  const project = data.project;
  const page = data.page;
  const isCover = !!project?.index && page.slug === project.index;
  const isContents = page.slug === CONTENTS_SLUG;
  return (
    <ProjectProvider project={project}>
      <PageProvider page={page}>
        {isCover ? <Cover page={page} /> : isContents ? <Contents page={page} /> : <Chapter page={page} />}
      </PageProvider>
    </ProjectProvider>
  );
}
