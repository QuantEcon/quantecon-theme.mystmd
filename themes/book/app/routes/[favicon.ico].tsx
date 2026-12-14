import { getFavicon } from "@quantecon/theme-common/backend/loaders.server";

// QuantEcon's favicon, the lecture theme's (public/logos/lectures-favicon.png
// there), served when the book sets no `favicon` option. It is inlined into
// the build as a data URL, so serving it requests nothing: without it the
// shared loader fetched mystmd.org's icon at build time, and a static build
// failed outright when that host could not be reached. The option still wins.
// It lives in app/ rather than public/: a static file at public/favicon.ico
// would be served ahead of this route, and the option with it.
import defaultFavicon from "../quantecon-favicon.png?inline";

export async function loader(): Promise<Response> {
  const favicon = await getFavicon(defaultFavicon);
  if (!favicon) return new Response("No favicon found", { status: 404 });
  return new Response(
    new Uint8Array(favicon.buffer),
    favicon.contentType
      ? { headers: { "Content-Type": favicon.contentType } }
      : undefined
  );
}
