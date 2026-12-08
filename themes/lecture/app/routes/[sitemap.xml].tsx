import {
  createSitemapResponse,
  getSiteSlugs,
  getDomainFromRequest,
} from "@myst-theme/site";
import type { LoaderFunctionArgs } from "react-router";
import { getConfig } from "@quantecon/theme-common/backend/loaders.server";
import { siteRootUrl, sitemapPaths } from "@quantecon/theme-common/seo";

// Every entry is its page's canonical href: under `site_url` and the base URL,
// in the trailing-slash form. The request's own origin is only the fallback,
// since on a static build it is the renderer's.
export async function loader({ request }: LoaderFunctionArgs): Promise<Response> {
  const config = await getConfig();
  const site = siteRootUrl({
    requestOrigin: getDomainFromRequest(request),
    siteUrl: (config?.options as any)?.site_url,
    domains: config?.domains,
    baseurl: process.env.BASE_URL,
  });
  return createSitemapResponse(site, sitemapPaths(getSiteSlugs(config)));
}
