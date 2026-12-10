import type { MetaArgs } from 'react-router';
// Stylesheets are imported for their side effect, not as URLs for `links()`:
// Vite then lists them as this route's CSS in the route manifest, which is the
// one place the static renderer re-bases asset URLs onto the site's BASE_URL.
// Order is cascade order: the Tailwind bundle, then Thebe's, then the
// self-hosted fonts and KaTeX stylesheet (see app/links.ts).
import '~/styles/app.css';
import 'thebe-core/dist/lib/thebe-core.css';
import '~/links';
import { getConfig } from '@quantecon/theme-common/backend/loaders.server';
import type { SiteLoader } from '@myst-theme/common';
import {
  responseNoSite,
  getMetaTagsForSite,
  ContentReload,
  SkipTo,
  renderers as defaultRenderers,
} from '@myst-theme/site';
import { createSearch as createMiniSearch } from '@myst-theme/search-minisearch';
import { Outlet, useLoaderData } from 'react-router';
import type { NodeRenderers } from '@myst-theme/providers';
import { mergeRenderers, SearchFactoryProvider } from '@myst-theme/providers';
import type { ISearch, MystSearchIndex } from '@myst-theme/search';
import { SEARCH_ATTRIBUTES_ORDERED } from '@myst-theme/search';
import { useCallback } from 'react';
import { JUPYTER_RENDERERS } from '@myst-theme/jupyter';
import {
  LIST_RENDERERS,
  LONG_CELL_RENDERERS,
  PROOF_RENDERERS,
  STDERR_RENDERERS,
  TOC_RENDERERS,
} from './renderers';
import { Document } from '@quantecon/theme-common/components/Document';
import { normaliseColorScheme } from '@quantecon/theme-common/colorScheme';
import { htmlDir, htmlLang } from '@quantecon/theme-common/i18n';
import { normalizeBaseurl } from '@quantecon/theme-common/seo';
import type { TemplateOptions } from './types';
import { FONT_SCALE_SCRIPT } from './components/toolbar/fontScale';
// Upstream's error page, in the shared Document so its head links carry the
// base URL.
export { ErrorBoundary } from '@quantecon/theme-common/components/ErrorBoundary';
// Never re-run the loader on a navigation that changes neither pathname nor
// search (Back off an in-page anchor on a static build).
export { shouldRevalidate } from '@quantecon/theme-common/revalidate';

const RENDERERS: NodeRenderers = mergeRenderers([
  defaultRenderers,
  JUPYTER_RENDERERS,
  LIST_RENDERERS,
  // After JUPYTER_RENDERERS: wraps upstream's `output` renderer.
  STDERR_RENDERERS,
  // Wraps the base `block` renderer: `toc:project` blocks only.
  TOC_RENDERERS,
  // The Expand / Collapse bar for long cells: replaces upstream's
  // notebook-cell `block` entry under its own key, and wraps `code` and
  // `outputs`. After JUPYTER_RENDERERS for the same reason as STDERR.
  LONG_CELL_RENDERERS,
  // Wraps upstream's `proof` renderer: `:class: algorithm-continuous` only.
  PROOF_RENDERERS,
]);

export function meta({ loaderData }: MetaArgs<typeof loader>) {
  return getMetaTagsForSite({
    // Typed as required; a site without a title has always passed undefined.
    title: loaderData?.config?.title as string,
    description: loaderData?.config?.description,
    twitter: loaderData?.config?.options?.twitter,
  });
}

/**
 * Critical CSS — inlined in <head> to fix the Safari/WebKit FOUC on navigation
 * (https://github.com/QuantEcon/quantecon-theme-src/issues/66).
 *
 * The mechanism is NOT a pre-stylesheet first paint. WebKit holds first paint
 * until the render-blocking <head> stylesheets apply — probed with a
 * rAF-from-document-start sampler: no frame renders unstyled on the static
 * build, cold or warm cache, even with every CSS response delayed 800ms. The
 * unstyled frame arrives ~200ms AFTER first paint, when React hydration fails
 * (minified #418/#423) and the recovery client render re-patches whatever
 * diverged between server and client markup. A divergence in the <head> makes
 * that pass re-create head nodes (re-inserting a missing <style> at 195ms;
 * measurements in #126) — and a re-inserted stylesheet <link> re-applies
 * asynchronously, while a re-inserted inline <style> applies the instant the
 * node lands. In that gap this block is the only styling on the page, which
 * is the styled -> unstyled -> styled flicker users reported as the "raw
 * HTML" flash. A body-level mismatch, by contrast, recovers without touching
 * the head at all (probed by injecting a stray node into the served <body>:
 * both errors fire, zero head mutations, no flash).
 *
 * Current builds hydrate cleanly — no #418/#423 on any fixture page, dev or
 * static — so day to day this block is the safety net for whenever the
 * external stylesheets are absent, however that comes about; the FOUC guard
 * test simulates that state by aborting them. The practical rule stands
 * regardless of mechanism: anything that must not flash (hidden by opacity,
 * gated by a transition) needs a rule HERE — at flash time React is already
 * mounted, so mount-gating cannot help, and only this inline CSS survives.
 *
 * Every selector is wrapped in `:where(...)` so these rules carry **zero**
 * specificity: they take effect only while nothing else has loaded, and the
 * real stylesheet (Tailwind preflight + @myst-theme/styles) always wins once it
 * arrives. This keeps the inline block from overriding the live cascade despite
 * being emitted after <Links /> in the document head.
 *
 * Because these rules carry no specificity, every property set here MUST also
 * be declared by the real stylesheet, otherwise it can never be overridden.
 * (Setting `visibility:hidden` on something no Tailwind class un-hides, say,
 * would stick forever.)
 *
 * Keep the values in sync with their sources of truth:
 *   - font stack:    tailwind.config.js  -> theme.extend.fontFamily.sans
 *                    The `@font-face` rules for "Source Sans 3 Variable" are
 *                    self-hosted via app/links.ts, so they arrive in a <link>
 *                    and are NOT available at this first paint, so the rest of
 *                    the stack renders here: normally the metric-matched
 *                    "Source Sans 3 Fallback" face, or the `sans-serif` tail
 *                    where none of its local() fonts exists. The webfont swaps
 *                    in once that stylesheet lands. That face is declared below
 *                    rather than in styles/app.css so it is available at this
 *                    first paint. Being `local()`-only, it costs no request.
 *   - heading face:  styles/quantecon.css -> `.article h1/h2/h3` ("PT Serif",
 *                    self-hosted via app/links.ts like the sans above, so it is
 *                    likewise absent at first paint). Without this rule the
 *                    headings paint in the sans stack and swap to serif when
 *                    the Tailwind bundle lands; the generic `serif` fallback
 *                    here is far closer to the final shape. The sizes come
 *                    from the same block. They matter beyond reflow: the UA
 *                    default for an h1 inside <article> is 1.5em, not 2em,
 *                    so without them the h1 would paint visibly small.
 *   - content size:  styles/quantecon.css -> `.article` font-size (1.125rem).
 *                    Without it the article paints at the UA default 16px and
 *                    jumps to 18px when the Tailwind bundle lands, reflowing
 *                    the whole page on every cold load.
 *   - grid columns:  tailwind.config.js  -> theme.extend.gridTemplateColumns
 *                    (`simple-sm` / `simple-xl`), applied by `.simple-center-grid`
 *   - dark bg:       app/components/Document.tsx -> the <body> class
 *                    `dark:bg-stone-900` (#1c1917). (This is the outer
 *                    page background; the inner content panel uses `qepage-dark`
 *                    #222, see app/components/Page.tsx — intentionally not set here
 *                    since these rules target <body>.)
 *
 *   - toggle icon:   styles/app.css -> `.qe-toc-toggle__close` (only the class
 *                    name needs to stay in sync)
 *   - back to top:   app/components/Outline.tsx -> `.qe-back-to-top`, whose
 *                    Tailwind `opacity-0` / `opacity-100` pair this mirrors
 *                    (again only the class name needs to stay in sync)
 *
 * The contents drawer itself needs no rule here — as a popover the UA
 * stylesheet already hides it while closed (see `.qe-toc` in styles/app.css).
 * Its toggle does: both icons are always in the DOM and lucide emits real
 * width/height attributes, so without this rule the close icon paints beside
 * the hamburger on that first frame. The `body:has(.qe-toc:popover-open)` rule
 * in app.css outranks this zero-specificity one, so the open state still swaps.
 *
 * "Back to top" needs the same treatment for a different reason: it carries a
 * `transition-opacity` and is hidden by `opacity-0`, so on any frame where the
 * stylesheet is absent it paints at full opacity and then *fades* out when the
 * sheet lands, rather than never having been there. That frame is not only the
 * first paint — the React #423 hydration recovery re-renders the head and
 * briefly drops the stylesheet, and by then the component is mounted and the
 * transition is live, so gating the transition on mount cannot stop it.
 * Measured in WebKit with the stylesheet delayed: 17–18 animating frames
 * without this rule, none with it. Its `opacity-100` utility outranks this
 * rule, so the scrolled state still shows.
 */
const CRITICAL_CSS = `
@font-face{font-family:"Source Sans 3 Fallback";src:local("Helvetica"),local("Arial"),local("Liberation Sans"),local("Arimo");size-adjust:92.25%;ascent-override:111%;descent-override:43.36%;line-gap-override:0%}
:where(html){font-family:"Source Sans 3 Variable","Source Sans 3","Source Sans 3 Fallback",sans-serif}
:where(.article){font-size:1.125rem}
:where(.article h1,.article h2,.article h3){font-family:"PT Serif",serif}
:where(.article h1){font-size:2em}
:where(.article h2){font-size:1.7em}
:where(.article h3){font-size:1.4em}
:where(.article h4){font-size:1.2em}
:where(.article h1,.article h2,.article h3,.article h4,.article h5){line-height:1.15}
:where(.article h4,.article h5){font-weight:900}
:where(body){margin:0;background-color:#fff}
:where(.dark body){background-color:#1c1917}
:where([hidden],.hidden){display:none}
:where(.qe-toc-toggle__close){display:none}
:where(.qe-back-to-top){opacity:0}
:where(.simple-center-grid){display:grid;grid-template-columns:[screen-start] 1fr [body-start] minmax(300px,800px) [body-end] 1fr [screen-end]}
:where(.simple-center-grid) > *{grid-column:body-start / body-end}
@media (min-width:1280px){:where(.simple-center-grid){grid-template-columns:[screen-start] 1fr minmax(0,200px) 20px [body-start] 800px [body-end] 20px [margin-start] 200px [margin-end] 1fr [screen-end]}}
`;

// No `links()`. The stylesheets are this route's CSS (the imports at the top
// of the file), which React Router emits in the head. Being the *root*
// route's, they also apply when the root ErrorBoundary renders -- the
// missing-site response thrown below, say -- so the body font and the
// headings' PT Serif are right on those pages too.
// The icon and `/myst-theme.css` (the consumer's own stylesheet slot) are
// not declared in a `links()` either: their hrefs have to carry the base URL,
// and `links()` takes no arguments while BASE_URL reaches the app only
// through the root loader. The shared Document emits both, on error pages
// too.
// jupyter-matplotlib's stylesheet is vendored into the Tailwind bundle
// (styles/mpl-widget.css) rather than linked from jsdelivr: that would be a
// render-blocking request to a third-party CDN that is intermittently
// unreachable in mainland China.
// Font Awesome intentionally not loaded: nothing in the theme renders
// `fa-*` classes; use the bundled `lucide-react` icons instead.

export async function loader(): Promise<SiteLoader> {
  // Normalised here, at the one place the value enters the app: it reaches the
  // Document's head links and the base-URL provider unchanged, and both join it
  // to a path that already starts with a slash.
  const baseURL = normalizeBaseurl(process.env.BASE_URL);
  const config = await getConfig().catch(() => null);
  if (!config) throw responseNoSite();
  return {
    config,
    CONTENT_CDN_PORT: process.env.CONTENT_CDN_PORT ?? 3100,
    // Fixed at build time: true only in the pre-renderer (renderer.ts), which
    // `npm run build:renderer` builds with VITE_BUILD_HTML set.
    STATIC_BUILD: !!import.meta.env.VITE_BUILD_HTML,
    BASE_URL: baseURL,
  };
}

function createSearch(index: MystSearchIndex): ISearch {
  const options = {
    fields: SEARCH_ATTRIBUTES_ORDERED as any as string[],
    storeFields: ['hierarchy', 'content', 'url', 'type', 'id', 'position'],
    idField: 'id',
    searchOptions: {
      fuzzy: 0.2,
      prefix: true,
    },
  };
  return createMiniSearch(index.records, options);
}

export default function App() {
  const { config, CONTENT_CDN_PORT, STATIC_BUILD, BASE_URL } = useLoaderData<SiteLoader>();

  const searchFactory = useCallback((index: MystSearchIndex) => createSearch(index), []);
  // Edition language and direction, from the declared site options (see
  // app/i18n.ts). Set on <html> in the server render by the local Document.
  const options: TemplateOptions = (config as any)?.options ?? {};
  // The colour scheme a reader sees before choosing one, when the site sets
  // `default_color_scheme`. Unset, or invalid (with a warning), nothing is
  // passed and the Document runs upstream's theme hook and loader, which
  // follow the operating system.
  const defaultColorScheme = normaliseColorScheme(options.default_color_scheme, undefined);

  return (
    <SearchFactoryProvider factory={searchFactory}>
      <Document
        config={config}
        scripts={STATIC_BUILD ? undefined : <ContentReload port={CONTENT_CDN_PORT} />}
        staticBuild={STATIC_BUILD}
        baseurl={BASE_URL}
        renderers={RENDERERS}
        top={50}
        // dangerouslySetInnerHTML is required, not incidental: CRITICAL_CSS uses a
        // child combinator (`.simple-center-grid > *`), and React escapes `>` to
        // `&gt;` in <style> text children during SSR. Browsers don't decode entities
        // inside <style>, so `<style>{CRITICAL_CSS}</style>` would emit an invalid
        // selector and silently drop the body-column rule. Keep this as-is.
        //
        // The script applies the reader's stored font size before the body is
        // parsed, so the first paint is already at that size (see
        // components/toolbar/fontScale.ts). Inline and blocking, like the colour
        // theme's loader that the Document adds after it.
        head={
          <>
            <style dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />
            <script dangerouslySetInnerHTML={{ __html: FONT_SCALE_SCRIPT }} />
          </>
        }
        lang={htmlLang(options)}
        dir={htmlDir(options)}
        defaultColorScheme={defaultColorScheme}
      >
        <SkipTo
          targets={[
            { id: 'skip-to-frontmatter', title: 'Skip to article frontmatter' },
            { id: 'skip-to-article', title: 'Skip to article content' },
          ]}
        />
        <Outlet />
      </Document>
    </SearchFactoryProvider>
  );
}
