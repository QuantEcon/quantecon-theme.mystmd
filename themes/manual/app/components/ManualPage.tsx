import { useMemo } from 'react';
import { useLoaderData } from 'react-router';
import type { PageLoader } from '@myst-theme/common';
import type { SiteManifest } from 'myst-config';
import { ArticleProvider, ProjectProvider } from '@myst-theme/providers';
import { Bibliography, Footnotes, getMetaTagsForArticle } from '@myst-theme/site';
import { MyST } from 'myst-to-react';
import { copyNode, type GenericParent } from 'myst-common';
import { documentTitle } from '~/title';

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
 * A page of the manual: its title over its body, with the stock renderers
 * laying out the body on the stock article grid.
 */
export function ManualPage() {
  const { page, project } = useLoaderData() as PageData;
  const tree = useMemo(() => copyNode(page.mdast) as GenericParent, [page]);
  return (
    <ProjectProvider project={project}>
      <ArticleProvider
        references={{ ...page.references, article: page.mdast }}
        kind={page.kind}
        frontmatter={page.frontmatter}
      >
        <main id="skip-to-article" className="px-4">
          <article className="article-grid subgrid-gap prose prose-stone dark:prose-invert max-w-none">
            <h1>{page.frontmatter.title}</h1>
            <MyST ast={tree} />
            <Footnotes />
            <Bibliography />
          </article>
        </main>
      </ArticleProvider>
    </ProjectProvider>
  );
}
