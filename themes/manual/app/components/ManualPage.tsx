import { useMemo } from 'react';
import { useLoaderData } from 'react-router';
import type { PageLoader } from '@myst-theme/common';
import type { SiteManifest } from 'myst-config';
import { ArticleProvider, ProjectProvider } from '@myst-theme/providers';
import { Bibliography, Footnotes, getMetaTagsForArticle } from '@myst-theme/site';
import { MyST } from 'myst-to-react';
import { copyNode, type GenericParent } from 'myst-common';
import { lastUpdated } from '~/date';
import { locate } from '~/nav';
import { outlineOf } from '~/outline';
import { documentTitle } from '~/title';
import { EditLink } from './EditLink';
import { Pager } from './Pager';
import { ManualShell } from './Shell';
import { useManualNav } from './useManualNav';

type ManifestProject = Required<SiteManifest>['projects'][0];

/** What the page routes (`_index`, `$`) load. */
export type PageData = { config: SiteManifest; project?: ManifestProject; page: PageLoader };

/** The page routes' `meta`: the document title and the article's tags. */
export function pageMeta(data: PageData | undefined, pathname: string) {
  if (!data) return [];
  const { config, project } = data;
  const page = data.page.frontmatter;
  return getMetaTagsForArticle({
    origin: '',
    url: pathname,
    title: documentTitle(page, config?.title ?? project?.title),
    description: page?.description ?? project?.description ?? config?.description ?? undefined,
    image:
      (page?.thumbnailOptimized || page?.thumbnail) ??
      (project?.thumbnailOptimized || project?.thumbnail) ??
      undefined,
    keywords: page?.keywords ?? project?.keywords ?? config?.keywords ?? [],
  });
}

/**
 * A page of the manual in the page shell: the page header (the toc group's
 * title as an eyebrow, the title, the frontmatter `subtitle` as the lede,
 * and the frontmatter `date` as "Last updated"), the body in the reading
 * column, the page's edit link when it has an edit URL, then the previous
 * and next links.
 */
export function ManualPage() {
  const { page, project } = useLoaderData() as PageData;
  const nav = useManualNav();
  const tree = useMemo(() => copyNode(page.mdast) as GenericParent, [page]);
  const outline = useMemo(() => outlineOf(page.mdast), [page]);
  const { page: here, prev, next } = locate(nav, page.slug);
  const { title, subtitle } = page.frontmatter;
  const updated = lastUpdated(page.frontmatter.date, project?.date);
  // The home page's header is narrower and its title larger (styles/document.css).
  const home = !!project?.index && page.slug === project.index;
  return (
    <ManualShell slug={page.slug} outline={outline}>
      <ProjectProvider project={project}>
        <ArticleProvider
          references={{ ...page.references, article: page.mdast }}
          kind={page.kind}
          frontmatter={page.frontmatter}
        >
          <article className={home ? 'qm-doc qm-doc--home prose' : 'qm-doc prose'}>
            <header className="qm-doc-header">
              {here?.group && <p className="qm-eyebrow">{here.group}</p>}
              <h1>{title}</h1>
              {subtitle && <p className="qm-lede">{subtitle}</p>}
              {updated && (
                <p className="qm-page-meta">
                  Last updated <time dateTime={updated}>{updated}</time>
                </p>
              )}
            </header>
            <div className="qm-doc-body">
              <MyST ast={tree} />
            </div>
            <Footnotes />
            <Bibliography />
            <EditLink frontmatter={page.frontmatter} />
          </article>
        </ArticleProvider>
      </ProjectProvider>
      <Pager prev={prev} next={next} />
    </ManualShell>
  );
}
