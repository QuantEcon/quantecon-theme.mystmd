/**
 * Self-hosted KaTeX, the same way for every theme. A theme imports this module
 * for its side effect, after the theme's Tailwind stylesheet, last among its
 * stylesheet imports, so the KaTeX stylesheet follows the Tailwind bundle in
 * the cascade. The lecture and book themes do it at the end of their
 * `app/links.ts`, which `app/root.tsx` imports after the Tailwind bundle:
 *
 *     import '@quantecon/theme-common/katex';
 *
 * It replaces the `KatexCSS` link from `@myst-theme/site`, which points at
 * `cdn.jsdelivr.net`:
 *
 *   1. Accessibility. jsdelivr is intermittently unreachable from mainland
 *      China. When it is blocked the maths markup still renders but is
 *      completely unstyled — fractions, radicals and matrices collapse into
 *      run-together text — so the pages become unreadable exactly where they
 *      matter most.
 *   2. The critical path. Upstream's is a render-blocking stylesheet on a
 *      third origin, so first paint waits on a DNS lookup and TLS handshake.
 *
 * The upstream link also pins KaTeX 0.15.2 while this repo resolves 0.16.x;
 * importing from the package keeps the CSS aligned with the installed version.
 * `katex` is a dependency of this package, so every theme gets the one
 * version, rather than relying on it as a hoisted transitive dependency of
 * `myst-transforms` / `mermaid`. The root package.json's `overrides` entry
 * lifts those transitive requests onto the same version, so the tree holds a
 * single copy, and Dependabot holds it on 0.16.x (.github/dependabot.yml says
 * why).
 *
 * WHY A SIDE-EFFECT IMPORT, NOT A `links()` HELPER
 *
 * Imported this way, the stylesheet is the root route's CSS: Vite lists it in
 * the route manifest and emits it, with its font files, into the build's
 * `_assets/` folder. The route manifest is the one place the static renderer
 * re-bases asset URLs onto the site's BASE_URL. A URL returned from `links()`
 * would keep the renderer build's `./` base, which resolves against each
 * page's own path and breaks under a sub-path. In the renderer build Vite also
 * writes the stylesheet's `url()`s relative to the stylesheet itself, so the
 * fonts resolve under a sub-path too.
 *
 * No font preloads: the browser downloads only the handful of faces a page's
 * glyphs need, and a preload would fetch them on pages without maths as well.
 *
 * This package's package.json lists this file under `sideEffects`. Without
 * that, `"sideEffects": false` lets the production build drop a bare import of
 * this module, and the KaTeX CSS with it.
 */
import 'katex/dist/katex.min.css';
