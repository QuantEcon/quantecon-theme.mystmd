import { isFlatSite } from "@myst-theme/common";
import { data, type LoaderFunctionArgs } from "react-router";
import { getConfig, getPage } from "../backend/loaders.server";

function api404(message = "No API route found at this URL") {
  return data(
    {
      status: 404,
      message,
    },
    { status: 404 }
  );
}

type PageData = NonNullable<Awaited<ReturnType<typeof getPage>>>;

/**
 * The loader for a page's JSON (`/<path>.json`), which hover previews and
 * cross-references fetch. A theme serves it from the route file
 * `($project)_.($a).($b).($c).($d).$slug[.json].tsx`, whose params this reads.
 * The segments come from the route params, which are relative to the
 * router's basename, rather than from the request URL, which is not.
 * `/myst.xref.json` and `/myst.search.json` have routes of their own.
 *
 * `prepare`, if given, readies the page as the theme's page routes do
 * before it is sent, so that a preview draws it as the page does.
 */
export function pageJsonLoader(prepare?: (page: PageData) => PageData | Promise<PageData>) {
  return async function loader({ request, params }: LoaderFunctionArgs) {
    const [first, ...rest] = [
      params.project,
      params.a,
      params.b,
      params.c,
      params.d,
      params.slug,
    ].filter((part): part is string => !!part);
    const config = await getConfig();
    const flat = isFlatSite(config);
    const project = flat ? undefined : first;
    const slugParts = flat ? [first, ...rest] : rest;
    const slug = slugParts.join(".");
    const pageData = await getPage(request, { project, slug });
    if (!pageData) return api404("No page found at this URL.");
    return data(prepare ? await prepare(pageData) : pageData, {
      headers: {
        "Access-Control-Allow-Origin": "*",
      },
    });
  };
}

/** The loader for a page's JSON, sent as mystmd wrote it. */
export const loader = pageJsonLoader();
