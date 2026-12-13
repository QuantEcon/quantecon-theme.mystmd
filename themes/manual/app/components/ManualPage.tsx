import { useMemo, useRef } from 'react';
import { useLoaderData, type MetaArgs } from 'react-router';
import type { PageLoader } from '@myst-theme/common';
import type { SiteManifest } from 'myst-config';
import { ArticleProvider, ProjectProvider } from '@myst-theme/providers';
import { Bibliography, Footnotes, getMetaTagsForArticle } from '@myst-theme/site';
import { BusyScopeProvider, ExecuteScopeProvider } from '@myst-theme/jupyter';
import { MyST } from 'myst-to-react';
import { copyNode, slugToUrl, type GenericParent } from 'myst-common';
import { lastUpdated } from '~/date';
import { locate } from '~/nav';
import { NOINDEX_META, noindexMatcher } from '~/noindex';
import { outlineOf } from '~/outline';
import { pageBarOf } from '~/pageBar';
import { documentTitle } from '~/title';
import type { ManualOptions, ManualSiteLoader } from '~/types';
import { EditLink } from './EditLink';
import { PageBar } from './PageBar';
import { Pager } from './Pager';
import { ManualShell } from './Shell';
import { useManualNav } from './useManualNav';

type ManifestProject = Required<SiteManifest>['projects'][0];

/** What the page routes (`_index`, `$`) load. */
export type PageData = { config: SiteManifest; project?: ManifestProject; page: PageLoader };

/**
 * A page's path below the base URL, as sitemap.xml lists it (`getSiteSlugs`
 * in @myst-theme/site): its project's slug, if any, then the page's slug as
 * a URL path, or nothing after the project for its index. Under `myst
 * start` a page is also served at other paths, such as `/elements.callouts`
 * for `/elements/callouts`; this is the same for all of them.
 */
function sitePath(page: PageLoader, project?: ManifestProject): string {
  const under = project?.slug ? `/${project.slug}` : '';
  if (!page.slug || page.slug === project?.index) return under || '/';
  return `${under}/${slugToUrl(page.slug)}`;
}

/**
 * The page routes' `meta`: the document title and the article's tags, and a
 * `noindex` robots tag on a page under one of the site's `noindex` prefixes.
 * The tag goes by the page's own path, as sitemap.xml does, not by the
 * request's. The base URL, which a prefix may start with, comes from the
 * root route's loader data in `matches`.
 */
export function pageMeta(data: PageData | undefined, pathname: string, matches: MetaArgs['matches']) {
  if (!data) return [];
  const { config, project } = data;
  const root = matches.find((match) => match?.id === 'root')?.loaderData as ManualSiteLoader | undefined;
  const page = data.page.frontmatter;
  const options: ManualOptions = (config as any)?.options ?? {};
  const tags = getMetaTagsForArticle({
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
  const listed = noindexMatcher(options.noindex, root?.BASE_URL);
  return listed(sitePath(data.page, project)) ? [...tags, NOINDEX_META] : tags;
}

/**
 * A page of the manual in the page shell: the page bar, which names the
 * page under the header once its title has scrolled away (./PageBar.tsx;
 * none on the home page), the page header (the toc group's title as an
 * eyebrow, the title, the frontmatter `subtitle` as the lede, and the
 * frontmatter `date` as "Last updated"), the body in the reading column, the
 * page's edit link when it has an edit URL, then the previous and next
 * links.
 *
 * A notebook cell's outputs are drawn by @myst-theme/jupyter's components,
 * which read the cell's state from its execution scope even when nothing
 * runs, so the article is inside one, with compute off (`enable={false}`).
 * The book and lecture themes also give the scope Thebe's loader and server
 * (ThebeLoaderAndServer); the manual leaves them out, as it has no compute
 * and the components it uses (app/components/Output.tsx) never ask for
 * Thebe. With them, the scope would load Thebe's bundle on every page.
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
  const bar = pageBarOf({ title, group: here?.group, home });
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <ManualShell slug={page.slug} outline={outline}>
      {bar && <PageBar {...bar} watch={titleRef} />}
      <ProjectProvider project={project}>
        <ArticleProvider
          references={{ ...page.references, article: page.mdast }}
          kind={page.kind}
          frontmatter={page.frontmatter}
        >
          <BusyScopeProvider>
            <ExecuteScopeProvider enable={false} contents={page}>
              <article className={home ? 'qm-doc qm-doc--home prose' : 'qm-doc prose'}>
                <header className="qm-doc-header">
                  {here?.group && <p className="qm-eyebrow">{here.group}</p>}
                  <h1 ref={titleRef}>{title}</h1>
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
            </ExecuteScopeProvider>
          </BusyScopeProvider>
        </ArticleProvider>
      </ProjectProvider>
      <Pager prev={prev} next={next} />
    </ManualShell>
  );
}
