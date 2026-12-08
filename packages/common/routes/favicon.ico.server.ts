import { getFavicon } from "../backend/loaders.server";

/**
 * The loader for `/favicon.ico`: the site's `favicon` option, or a 404 when it
 * has none.
 */
export async function loader(): Promise<Response> {
  const favicon = await getFavicon();
  if (!favicon) return new Response("No favicon found", { status: 404 });
  return new Response(
    new Uint8Array(favicon.buffer),
    favicon.contentType
      ? { headers: { "Content-Type": favicon.contentType } }
      : undefined
  );
}
