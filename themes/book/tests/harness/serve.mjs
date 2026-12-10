// Serves the colour-scheme harness (app.tsx) for tests/harness/color-scheme.spec.ts:
// builds it with Vite into tests/harness/.build (development React, so a
// hydration mismatch is reported), then renders each request on the server
// and hydrates it in the browser, as a theme does.
//
//   PORT   port to serve on (playwright.config.ts passes the book's PORT + 1)
//
// GET /?default=light|dark|system renders the page with that site default;
// `&upstream=1` renders it with no site default, the toggle on a plain theme
// state as on upstream's hook; `&labels=fr` gives the toggle French labels.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '.build');
const shared = {
  root: here,
  configFile: false,
  logLevel: 'warn',
  mode: 'development',
  define: { 'process.env.NODE_ENV': JSON.stringify('development') },
};

await build({
  ...shared,
  build: {
    outDir: join(out, 'client'),
    emptyOutDir: true,
    minify: false,
    rolldownOptions: {
      input: join(here, 'entry-client.tsx'),
      output: { entryFileNames: 'client.js' },
    },
  },
});
await build({
  ...shared,
  build: {
    ssr: join(here, 'entry-server.tsx'),
    outDir: join(out, 'server'),
    emptyOutDir: true,
    minify: false,
    rolldownOptions: { output: { entryFileNames: 'entry-server.js' } },
  },
});

const { render } = await import(pathToFileURL(join(out, 'server', 'entry-server.js')).href);
const css = await readFile(join(here, '../../../../packages/common/styles/color-scheme.css'));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json' };

const FRENCH = {
  light: 'Thème : clair',
  dark: 'Thème : sombre',
  auto: 'Thème : automatique, selon le système',
};

const attribute = (text) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

function page(options) {
  const { app, loader } = render(options);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Colour-scheme harness</title>
<script>${loader}</script>
<link rel="stylesheet" href="/color-scheme.css">
<style>html.light body { background: #fff; color: #111 } html.dark body { background: #222; color: #fff }</style>
</head>
<body><div id="app" data-options="${attribute(JSON.stringify(options))}">${app}</div><script type="module" src="/client.js"></script></body>
</html>`;
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  try {
    if (url.pathname === '/') {
      const value = url.searchParams.get('default') ?? 'light';
      const options = {
        defaultScheme: ['light', 'dark', 'system'].includes(value) ? value : 'light',
        upstream: url.searchParams.get('upstream') === '1',
        labels: url.searchParams.get('labels') === 'fr' ? FRENCH : undefined,
      };
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(page(options));
    } else if (url.pathname === '/color-scheme.css') {
      res.writeHead(200, { 'content-type': 'text/css' });
      res.end(css);
    } else {
      const file = normalize(join(out, 'client', url.pathname));
      if (!file.startsWith(join(out, 'client'))) throw new Error('outside the build');
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
      res.end(body);
    }
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(Number(process.env.PORT ?? 3122), () => {
  console.log(`colour-scheme harness on http://localhost:${process.env.PORT ?? 3122}/`);
});
