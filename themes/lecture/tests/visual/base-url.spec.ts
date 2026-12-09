import { test, expect, type Page } from "@playwright/test";
import { spawn } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { createServer as createHttpServer } from "node:http";
import { createServer as createNetServer, type AddressInfo } from "node:net";
import { join } from "node:path";

/**
 * The head links whose href has to carry the site's base URL: the icon and
 * the consumer's `/myst-theme.css`. The shared Document emits both
 * (packages/common/components/Document.tsx), on every page and on the root
 * error page (packages/common/components/ErrorBoundary.tsx). No route's
 * `links()` may declare them: `links()` cannot see the base URL, so a
 * root-absolute icon there sat beside the Document's on every page and 404ed
 * on a site under a sub-path (#235).
 *
 * Runs in the `static-chrome` project against three of the servers in
 * playwright.config.ts: the main fixture under `myst start`, its static build
 * at the domain root, and the no-thebe fixture built for /qe-site and served
 * under it with nothing at the domain root, as a GitHub Pages project site
 * is. The root error page tests at the end start the theme's own server
 * themselves (see below).
 */
const live = `http://localhost:${process.env.PORT || "3111"}`;
const atRoot = `http://localhost:${process.env.STATIC_PORT || "3114"}`;
const underBase = `http://localhost:${process.env.BASE_PATH_PORT || "3115"}`;

/** One icon and one consumer stylesheet, under `base`, and both load. */
async function expectHeadLinks(page: Page, base: string) {
  const icon = page.locator('head link[rel~="icon"]');
  await expect(icon, "exactly one icon link").toHaveCount(1);
  await expect(icon).toHaveAttribute("href", `${base}/favicon.ico`);
  const css = page.locator('head link[rel="stylesheet"][href$="/myst-theme.css"]');
  await expect(css, "exactly one consumer stylesheet").toHaveCount(1);
  await expect(css).toHaveAttribute("href", `${base}/myst-theme.css`);
  for (const link of [icon, css]) {
    const url = await link.evaluate((el: HTMLLinkElement) => el.href);
    expect((await page.request.get(url)).status(), url).toBe(200);
  }
}

test.describe("Head links under the base URL", () => {
  test("myst start: a page and a missing page", async ({ page }) => {
    for (const path of ["/", "/features"]) {
      await page.goto(`${live}${path}`, { waitUntil: "load" });
      await expectHeadLinks(page, "");
    }
    // A missing page is the page route's error page, inside the site.
    const response = await page.goto(`${live}/no-such-page`, { waitUntil: "load" });
    expect(response?.status()).toBe(404);
    await expectHeadLinks(page, "");
  });

  test("static build at the domain root", async ({ page }) => {
    for (const path of ["/", "/features/"]) {
      await page.goto(`${atRoot}${path}`, { waitUntil: "load" });
      await expectHeadLinks(page, "");
    }
  });

  test("static build under a sub-path", async ({ page }) => {
    // Nothing is served at the domain root, so a link that drops the base
    // breaks here as it does on the deployed site.
    expect((await page.request.get(`${underBase}/favicon.ico`)).status()).toBe(404);
    for (const path of ["/qe-site/", "/qe-site/outline/"]) {
      await page.goto(`${underBase}${path}`, { waitUntil: "load" });
      await expectHeadLinks(page, "/qe-site");
    }
  });
});

/**
 * The root error page (packages/common/components/ErrorBoundary.tsx). None of
 * the fixture servers reach it: a missing page is caught by the page route's
 * own boundary and renders inside the site. So these tests start the theme's
 * server from the local build in THEME_TEMPLATE, with the command mystmd
 * runs (template.yml's `build.start`), against a content server that cannot
 * be reached (the missing-site page: the root loader throws, so there is no
 * loader data) or one with a site configuration but no projects (the home
 * page's loader throws, so the error reaches the root with the root loader's
 * data). Ports come from the operating system, so they cannot collide with
 * the fixture servers'.
 */
const themeDir = process.env.THEME_TEMPLATE ?? "";
const isThemeBuild = (() => {
  try {
    return statSync(join(themeDir, "template.yml")).isFile();
  } catch {
    return false;
  }
})();

/** A port nothing listens on, from the operating system. */
async function freePort(): Promise<number> {
  const server = createNetServer();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** A content server that answers `/config.json` with `config` and nothing else. */
async function contentServer(config: object) {
  const server = createHttpServer((req, res) => {
    if (req.url === "/config.json") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(config));
    } else {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return {
    port: (server.address() as AddressInfo).port,
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

/** The theme's server, started as mystmd starts it; resolves to its URL. */
async function themeServer(env: Record<string, string>) {
  const start = readFileSync(join(themeDir, "template.yml"), "utf8").match(
    /^\s+start:\s*(.+)$/m,
  )?.[1];
  if (!start) throw new Error(`no build.start in ${themeDir}/template.yml`);
  const childEnv: NodeJS.ProcessEnv = { ...process.env };
  for (const name of ["PORT", "HOST", "BASE_URL", "CONTENT_CDN", "CONTENT_CDN_PORT", "NODE_ENV", "MODE"]) {
    delete childEnv[name];
  }
  const child = spawn("bash", ["-c", `exec ${start}`], {
    cwd: themeDir,
    env: { ...childEnv, PORT: String(await freePort()), ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  const url = await new Promise<string>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no URL from the theme server:\n${output}`)), 60_000);
    child.stderr.on("data", (chunk) => (output += chunk));
    child.stdout.on("data", (chunk) => {
      output += chunk;
      // mystmd takes the port from the first line with a URL, as here.
      const found = output.match(/https?:\/\/[^\s/]+/);
      if (found) {
        clearTimeout(timer);
        resolve(found[0]);
      }
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`the theme server exited (${code}):\n${output}`));
    });
  });
  return { url, stop: () => child.kill() };
}

/**
 * Errors the page reports: uncaught exceptions and console errors, which is
 * where React reports a hydration mismatch. A resource that fails to load is
 * left out: the icon answers 500 on the missing-site page, as it does on main.
 */
function pageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
      errors.push(message.text());
    }
  });
  return errors;
}

/** The error page rendered, hydrated without an error, and its text is marked English. */
async function expectErrorPage(page: Page, errors: string[]) {
  const article = page.locator("main article");
  await expect(article.locator("h1")).toHaveText("No Site Found - 404");
  // Upstream's error text is English whatever the edition's language.
  await expect(article).toHaveAttribute("lang", "en");
  // React has taken over the server markup ...
  await expect
    .poll(() => article.evaluate((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber$"))))
    .toBe(true);
  // ... without a mismatch or any other error.
  expect(errors).toEqual([]);
}

test.describe("The root error page", () => {
  test.skip(!isThemeBuild, "needs THEME_TEMPLATE set to a local theme build, to start its server");

  test("the missing-site page: no loader data, so no base URL and no consumer stylesheet", async ({ page }) => {
    const theme = await themeServer({ CONTENT_CDN_PORT: String(await freePort()) });
    try {
      const errors = pageErrors(page);
      const response = await page.goto(`${theme.url}/`, { waitUntil: "load" });
      expect(response?.status()).toBe(404);
      await expectErrorPage(page, errors);
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
      await expect(page.locator("html")).not.toHaveAttribute("dir", /./);
      const icon = page.locator('head link[rel~="icon"]');
      await expect(icon, "exactly one icon link").toHaveCount(1);
      await expect(icon).toHaveAttribute("href", "/favicon.ico");
      // `/myst-theme.css` is built from the configuration the root loader could
      // not read, so its request could only fail.
      await expect(page.locator('head link[href$="/myst-theme.css"]')).toHaveCount(0);
    } finally {
      theme.stop();
    }
  });

  test("a root error with loader data: the base URL and the edition's language", async ({ page }) => {
    const content = await contentServer({
      projects: [],
      options: { current_language: "fa", enable_rtl: true },
    });
    const theme = await themeServer({ CONTENT_CDN_PORT: String(content.port), BASE_URL: "/qe-site" });
    try {
      const errors = pageErrors(page);
      // No projects, so the home page's loader throws a 404 and, with no
      // boundary of its own, it reaches the root's.
      const response = await page.goto(`${theme.url}/`, { waitUntil: "load" });
      expect(response?.status()).toBe(404);
      await expectErrorPage(page, errors);
      await expect(page.locator("html")).toHaveAttribute("lang", "fa");
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      const icon = page.locator('head link[rel~="icon"]');
      await expect(icon, "exactly one icon link").toHaveCount(1);
      await expect(icon).toHaveAttribute("href", "/qe-site/favicon.ico");
      const css = page.locator('head link[href$="/myst-theme.css"]');
      await expect(css, "exactly one consumer stylesheet").toHaveCount(1);
      await expect(css).toHaveAttribute("href", "/qe-site/myst-theme.css");
      // The theme server is not behind /qe-site, so check the files it maps to.
      for (const file of ["/favicon.ico", "/myst-theme.css"]) {
        expect((await page.request.get(`${theme.url}${file}`)).status(), file).toBe(200);
      }
    } finally {
      theme.stop();
      content.close();
    }
  });
});
