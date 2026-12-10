import { themeCSS, cssResponse } from '@myst-theme/site';

// The stylesheet the shared Document links on every page (`/myst-theme.css`).
// The theme declares none of the options upstream's themeCSS reads, so this is
// its empty default.
export async function loader(): Promise<Response> {
  return cssResponse(themeCSS());
}
