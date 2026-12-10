import { useMemo } from 'react';
import { useRouteLoaderData } from 'react-router';
import { getProject } from '@myst-theme/common';
import { useSiteManifest } from '@myst-theme/providers';
import { buildNav, type ManualNav } from '~/nav';
import type { ManualSiteLoader } from '~/types';

/**
 * The manual's contents (app/nav.ts), from the site manifest and the index
 * page's name that the root loader reads. Available on every page, error
 * pages included, since both come from the root route.
 */
export function useManualNav(): ManualNav {
  const config = useSiteManifest();
  const root = useRouteLoaderData('root') as ManualSiteLoader | undefined;
  const project = getProject(config);
  const indexTitle = root?.INDEX_TITLE;
  return useMemo(() => buildNav(project, indexTitle), [project, indexTitle]);
}
