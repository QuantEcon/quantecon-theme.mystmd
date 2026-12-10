import { createSitemapResponse, getSiteSlugs } from "@myst-theme/site";
import type { LoaderFunctionArgs } from "react-router";
import { getConfig, siteRoot } from "@quantecon/theme-common/backend/loaders.server";
import { sitemapPaths } from "@quantecon/theme-common/seo";

// Every entry is its page's canonical href: under `site_url` and the base URL,
// in the trailing-slash form. The request's own origin is only the fallback,
// since on a static build it is the renderer's.
export async function loader({ request }: LoaderFunctionArgs): Promise<Response> {
  const config = await getConfig();
  return createSitemapResponse(siteRoot(request, config), sitemapPaths(getSiteSlugs(config)));
}
