import { getFavicon } from "@quantecon/theme-common/backend/loaders.server";

// The QuantEcon lectures favicon, served when no `favicon` option is set.
// It lives under public/logos/ rather than at public/favicon.ico: a static
// file at that path is served ahead of this route, so the `favicon` site
// option would never take effect.
import defaultFaviconDataUrl from "../../public/logos/lectures-favicon.png?inline";

export async function loader(): Promise<Response> {
  const favicon = await getFavicon(defaultFaviconDataUrl);
  if (!favicon) return new Response("No favicon found", { status: 404 });
  return new Response(
    new Uint8Array(favicon.buffer),
    favicon.contentType
      ? { headers: { "Content-Type": favicon.contentType } }
      : undefined
  );
}
