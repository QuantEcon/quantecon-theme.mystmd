import {
  createSitemapResponse,
  getSiteSlugs,
  getDomainFromRequest,
} from "@myst-theme/site";
import type { LoaderFunctionArgs } from "react-router";
import { getConfig } from "@quantecon/theme-common/backend/loaders.server";
import { noindexMatcher } from "~/noindex";
import type { ManualOptions } from "~/types";

// Every page of the site, less those under a `noindex` prefix, which carry a
// `noindex` robots tag instead. robots.txt disallows nothing: a crawler that
// may not fetch a page never reads that tag.
export async function loader({ request }: LoaderFunctionArgs): Promise<Response> {
  const config = await getConfig();
  const options: ManualOptions = (config as any)?.options ?? {};
  const listed = noindexMatcher(options.noindex, process.env.BASE_URL);
  return createSitemapResponse(
    getDomainFromRequest(request),
    getSiteSlugs(config).filter((path) => !listed(path))
  );
}
