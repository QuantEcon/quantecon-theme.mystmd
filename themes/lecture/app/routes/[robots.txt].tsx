import { createRobotsTxtResponse } from "@myst-theme/site";
import type { LoaderFunctionArgs } from "react-router";
import { getConfig, siteRoot } from "@quantecon/theme-common/backend/loaders.server";

// The `Sitemap:` line names sitemap.xml under the same root its entries use.
export async function loader({ request }: LoaderFunctionArgs) {
  return createRobotsTxtResponse(siteRoot(request, await getConfig()));
}
