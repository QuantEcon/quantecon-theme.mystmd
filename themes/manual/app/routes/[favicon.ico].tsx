import { getFavicon } from '@quantecon/theme-common/backend/loaders.server';

// The manual icon as a favicon, served when the site sets no `favicon`
// option, so a manual's browser tab stands out. It is inlined into the build
// as a data URL, so serving it requests nothing, and the option still wins.
// It lives in app/ rather than public/: a static file at public/favicon.ico
// would be served ahead of this route, and the option with it.
//
// app/favicon.svg draws it: app/icon.ts's outlines in white on a tile of the
// light accent, #0072bc, which reads on light and dark tab bars alike. The
// .ico holds that tile drawn at 16 and 32px:
//
//   rsvg-convert -w 16 -h 16 app/favicon.svg -o 16.png
//   rsvg-convert -w 32 -h 32 app/favicon.svg -o 32.png
//   magick 16.png 32.png app/favicon.ico
import defaultFavicon from '../favicon.ico?inline';

export async function loader(): Promise<Response> {
  const favicon = await getFavicon(defaultFavicon);
  if (!favicon) return new Response('No favicon found', { status: 404 });
  return new Response(
    new Uint8Array(favicon.buffer),
    favicon.contentType ? { headers: { 'Content-Type': favicon.contentType } } : undefined,
  );
}
