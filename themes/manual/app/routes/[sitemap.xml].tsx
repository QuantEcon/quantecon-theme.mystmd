import { createSitemapResponse, getSiteSlugs } from "@myst-theme/site";
import type { LoaderFunctionArgs } from "react-router";
import { getConfig, siteRoot } from "@quantecon/theme-common/backend/loaders.server";
import { sitemapPaths } from "@quantecon/theme-common/seo";
import { noindexMatcher } from "~/noindex";
import type { ManualOptions } from "~/types";

// Every page of the site, less those under a `noindex` prefix, which carry a
// `noindex` robots tag instead. robots.txt disallows nothing: a crawler that
// may not fetch a page never reads that tag. Each entry is the page as a
// reader reaches it: under `site_url` and the base URL, in the trailing-slash
// form. The request's own origin is only the fallback, since on a static
// build it is the renderer's.
export async function loader({ request }: LoaderFunctionArgs): Promise<Response> {
  const config = await getConfig();
  const options: ManualOptions = (config as any)?.options ?? {};
  const listed = noindexMatcher(options.noindex, process.env.BASE_URL);
  return createSitemapResponse(
    siteRoot(request, config),
    sitemapPaths(getSiteSlugs(config).filter((path) => !listed(path)))
  );
}
