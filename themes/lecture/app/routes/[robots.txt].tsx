import {
  createRobotsTxtResponse,
  getDomainFromRequest,
} from "@myst-theme/site";
import type { LoaderFunctionArgs } from "react-router";
import { getConfig } from "@quantecon/theme-common/backend/loaders.server";
import { siteRootUrl } from "@quantecon/theme-common/seo";

// The `Sitemap:` line names sitemap.xml under the same root its entries use.
export async function loader({ request }: LoaderFunctionArgs) {
  const config = await getConfig();
  return createRobotsTxtResponse(
    siteRootUrl({
      requestOrigin: getDomainFromRequest(request),
      siteUrl: (config?.options as any)?.site_url,
      domains: config?.domains,
      baseurl: process.env.BASE_URL,
    })
  );
}
