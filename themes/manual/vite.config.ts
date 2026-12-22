import { fileURLToPath } from 'node:url';
import { reactRouter } from '@react-router/dev/vite';
import { defineConfig, mergeConfig, type UserConfig } from 'vite';
import { normalizeBaseURL } from '@myst-theme/common';

// Ported from jupyter-book/myst-theme's themes/book/vite.config.ts (2.1.1).
export default defineConfig(({ mode }) => {
  const baseConfig: UserConfig = {
    plugins: [reactRouter()],
    build: {
      assetsDir: '_assets',
      minify: mode === 'production',
    },
    // Production builds bundle every dependency into the server output, so the
    // shipped theme runs without a `node_modules`: `myst build --html` does not
    // run the template's `build.install` before `build.render`. It is also what
    // carries the patch-package fixes in `patches/` into the bundle.
    ssr: {
      noExternal: mode === 'production' ? true : undefined,
    },
    resolve: {
      tsconfigPaths: true,
      // thebe-core, JupyterLab's renderers and kernel client, which the
      // shared notebook renderer (@myst-theme/jupyter) reaches through
      // thebe-react's `require('thebe-core')`. The manual never loads it:
      // it has no compute, and draws the outputs that would need it itself
      // (app/components/Output.tsx). Bundled, it would add 2.7 MB of script
      // to every page, so the build takes an empty module in its place.
      //
      // jupyterlab-plotly, the shared renderer's Plotly renderer, which
      // @myst-theme/jupyter imports for a Plotly output it draws. The manual
      // draws every Plotly output itself, with its own plotly.js, so it never
      // loads it. Bundled, it would add about 280 KB of renderer and Lumino
      // widget code that nothing calls (its plotly.js, which the root override
      // moves to 4.x, is the manual's own copy, not a second one), so it too
      // takes an empty module.
      alias: [
        { find: /^thebe-core$/, replacement: fileURLToPath(new URL('./app/thebe-core.ts', import.meta.url)) },
        {
          find: /^jupyterlab-plotly(\/.*)?$/,
          replacement: fileURLToPath(new URL('./app/jupyterlab-plotly.ts', import.meta.url)),
        },
      ],
    },
  };
  const overrideConfig: UserConfig =
    process.env.VITE_BUILD_HTML !== undefined
      ? {
          // The pre-renderer (renderer.ts) is the server entry, and asset URLs
          // are relative: renderer.ts copies the client build into the output
          // directory and re-bases the route manifest onto BASE_URL there.
          // Stylesheets therefore reference their fonts relative to themselves,
          // which is what a site served under a sub-path needs.
          environments: {
            ssr: { build: { rolldownOptions: { input: './renderer.ts' } } },
          },
          base: './',
        }
      : {
          server: { port: 3000 },
          environments: {
            ssr: { build: { rolldownOptions: { input: './server.ts' } } },
          },
          base: `${normalizeBaseURL(process.env.BASE_URL ?? '')}/`,
        };
  return mergeConfig(baseConfig, overrideConfig);
});
