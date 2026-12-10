import type { PageLoader } from '@myst-theme/common';
import { useLoaderData } from 'react-router';
import type { SiteManifest } from 'myst-config';
import { useBaseurl, ProjectProvider } from '@myst-theme/providers';
import { ComputeOptionsProvider, ThebeLoaderAndServer } from '@myst-theme/jupyter';
import { PageContent } from '~/components/PageContent';
import type { TemplateOptions } from '~/types';
import { NavigationAndArticleWrapper } from './NavigationAndArticleWrapper';
import { PageProvider } from '@quantecon/theme-common/components/PageProvider';

type ManifestProject = Required<SiteManifest>['projects'][0];

export function Page() {
  const data = useLoaderData() as {
    page: PageLoader;
    project: ManifestProject;
  };
  const baseurl = useBaseurl();
  // The page's own layout options; the wrapper merges them over the site's.
  const pageDesign: TemplateOptions = (data.page.frontmatter as any)?.site ?? {};
  return (
    <div className="relative bg-white dark:bg-qepage-dark">
      <ProjectProvider project={data.project}>
        <PageProvider page={data.page}>
          <NavigationAndArticleWrapper page={pageDesign}>
            <ComputeOptionsProvider
              features={{
                notebookCompute: true,
                figureCompute: true,
                launchBinder: false,
              }}
            >
              <ThebeLoaderAndServer baseurl={baseurl}>
                <main className="pt-[72px] px-2">
                  <PageContent article={data.page} />
                </main>
              </ThebeLoaderAndServer>
            </ComputeOptionsProvider>
          </NavigationAndArticleWrapper>
        </PageProvider>
      </ProjectProvider>
    </div>
  );
}
