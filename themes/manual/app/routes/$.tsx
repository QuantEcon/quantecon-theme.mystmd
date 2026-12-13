import { redirect, type LoaderFunctionArgs, type MetaArgs } from 'react-router';
import { getProject, isFlatSite } from '@myst-theme/common';
import { getConfig, getPage, getStaticFileUrl } from '@quantecon/theme-common/backend/loaders.server';
import { withDiagrams } from '~/diagrams.server';
import { withOutputs } from '~/outputs.server';
import { ErrorPage } from '~/components/ErrorPage';
import { ManualPage, pageMeta } from '~/components/ManualPage';

// Never re-run the loader on a navigation that changes neither pathname nor
// search (Back off an in-page anchor on a static build).
export { shouldRevalidate } from '@quantecon/theme-common/revalidate';

export function meta({ loaderData, location, matches }: MetaArgs<typeof loader>) {
  return pageMeta(loaderData, location.pathname, matches);
}

export async function loader({ params, request }: LoaderFunctionArgs) {
  // The splat is the path below the router's basename (BASE_URL), so a site
  // served under a sub-path resolves the same slugs as one at the root.
  const path = params['*'] ?? '';
  const [first, ...rest] = path.split('/').filter((part) => !!part);
  const config = await getConfig();
  const project = getProject(config, first);
  const projectName = project?.slug === first ? first : undefined;
  const slugParts = projectName ? rest : [first, ...rest].filter((part) => part !== undefined);
  const slug = slugParts.length ? slugParts.join('.') : undefined;
  const flat = isFlatSite(config);
  try {
    const page = await getPage(request, {
      project: flat ? projectName : projectName ?? slug,
      slug: flat ? slug : projectName ? slug : undefined,
      // The renderer writes every page at its own path, so a redirect to the
      // canonical one would only write a redirect stub there.
      redirect: !import.meta.env.VITE_BUILD_HTML,
    })
      .then(withDiagrams)
      .then(withOutputs);
    return { config, page, project };
  } catch (error) {
    // Not a page: under `myst start`, a project's `static_files` are served
    // by the content server, so send the reader there. The content server's
    // paths are site-relative, so look the file up by the splat, not by the
    // request URL, which still carries the router's basename.
    if (error instanceof Response && error.status === 404) {
      const cdnUrl = await getStaticFileUrl(`/${path}`);
      if (cdnUrl) throw redirect(cdnUrl);
    }
    throw error;
  }
}

export default ManualPage;

export function ErrorBoundary() {
  return <ErrorPage />;
}
