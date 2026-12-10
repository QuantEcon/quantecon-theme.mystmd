/**
 * The theme's self-hosted stylesheets: the Manuscript faces and KaTeX's.
 * Imported for their side effect by `app/root.tsx`, after the Tailwind bundle,
 * so Vite lists them as the root route's CSS and emits them, with every font
 * file they reference, into the build's `_assets/` folder. The lecture theme's
 * app/links.ts gives the reasons: no third-origin request on the critical
 * path, no CDN that is unreachable from mainland China, and side-effect
 * imports because the route manifest is where the static renderer re-bases
 * asset URLs onto the site's BASE_URL.
 *
 * They are imported here rather than `@import`ed into styles/app.css because
 * Tailwind does not rebase `url()` inside an imported stylesheet.
 */

/**
 * Newsreader, the Manuscript body and heading face: the variable build,
 * upright and italic (theorem labels and emphasis are italic, and a
 * synthesised oblique measures wider). Family `Newsreader Variable`, named in
 * styles/manuscript.css.
 */
import '@fontsource-variable/newsreader/index.css';
import '@fontsource-variable/newsreader/wght-italic.css';

/** IBM Plex Mono, for labels, numerals and code: 400, 400 italic (comments) and 500. */
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/400-italic.css';
import '@fontsource/ibm-plex-mono/500.css';

/**
 * KaTeX's stylesheet and fonts, from packages/common/katex.ts. Last, so it
 * follows the Tailwind bundle.
 */
import '@quantecon/theme-common/katex';
