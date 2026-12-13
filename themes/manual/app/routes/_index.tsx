import { responseNoArticle, responseNoSite } from '@myst-theme/site';
import { redirect, type LoaderFunctionArgs, type MetaArgs } from 'react-router';
import { getProject } from '@myst-theme/common';
import { getConfig, getPage } from '@quantecon/theme-common/backend/loaders.server';
import { withDiagrams } from '~/diagrams.server';
import { withOutputs } from '~/outputs.server';
import { ManualPage, pageMeta } from '~/components/ManualPage';

// Never re-run the loader on a navigation that changes neither pathname nor
// search (Back off an in-page anchor on a static build).
export { shouldRevalidate } from '@quantecon/theme-common/revalidate';

export function meta({ loaderData, location, matches }: MetaArgs<typeof loader>) {
  return pageMeta(loaderData, location.pathname, matches);
}

export async function loader({ request }: LoaderFunctionArgs) {
  const config = await getConfig();
  if (!config) throw responseNoSite();
  const project = getProject(config);
  if (!project) throw responseNoArticle();
  if (project.slug) throw redirect(`/${project.slug}`);
  const page = await getPage(request, { slug: project.index }).then(withDiagrams).then(withOutputs);
  return { config, page, project };
}

export default ManualPage;
