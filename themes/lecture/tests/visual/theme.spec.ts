import { test, expect, Locator, Page } from "@playwright/test";
import { expectKatexDelivered } from "./katex-delivery";
import { expectPlotlyDrawn } from "./plotly-chart";

/**
 * Full-page visual snapshots of the fixture, one per rendering surface.
 * `notebook` exercises the `@myst-theme` output-node AST (stream /
 * execute_result / error outputs).
 */
async function settle(page: Page) {
  // Not `networkidle` — the runtime theme can hold a persistent connection
  // open, so it never fires. Wait for load + a beat for math/webfonts.
  await page.waitForLoadState("load");
  await page.waitForFunction(() => document.fonts?.ready).catch(() => {});
  await page.waitForTimeout(1500);
}

// Route slugs are derived from the fixture filenames; `intro` is the home page.
const pages = [
  { name: "intro", path: "/" },
  { name: "features", path: "/features" },
  // Fancy ordered lists: markers stamped by the fixture's fancy-lists.mjs
  // plugin, so coverage is independent of the CLI's parser.
  { name: "lists", path: "/lists" },
  { name: "notebook", path: "/notebook" },
];

test.describe("QuantEcon theme — visual regression", () => {
  for (const p of pages) {
    test(p.name, async ({ page }) => {
      await page.goto(p.path, { waitUntil: "domcontentloaded" });
      await settle(page);
      await expect(page).toHaveScreenshot(`${p.name}.png`, {
        fullPage: true,
        maxDiffPixelRatio: 0.01,
        animations: "disabled",
      });
    });
  }

  // The "Last changed" header control and its inline changelog. The fixture
  // pins git_metadata in features.md frontmatter and the clock is frozen, so
  // the relative times ("4 months ago") are deterministic.
  //
  // The control is a disclosure that expands *above* the header's blue
  // divider, pushing it down — keeping the changelog adjacent to its toggle
  // and out of the lecture content. The geometry assertions below pin that,
  // since a panel that rendered below the divider would still look plausible
  // in isolation.
  const BLUE_DIVIDER_BLOCK = '[class*="border-b-qeborder-blue"]';
  // Matches `border-b-[5px]` on that block.
  const BLUE_DIVIDER_PX = 5;
  const dividerBottom = (page: Page) =>
    page.evaluate(
      (sel) => document.querySelector(sel)!.getBoundingClientRect().bottom,
      BLUE_DIVIDER_BLOCK
    );

  test("history-open", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-06-12T00:00:00Z"));
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    const trigger = page.getByRole("button", { name: /Last changed/ });
    await expect(trigger).toContainText("Last changed: Jan 15, 2026");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");

    const closedDivider = await dividerBottom(page);
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");

    // The panel is whatever the trigger says it controls — this also checks
    // the aria wiring rather than assuming a selector.
    const panelId = await trigger.getAttribute("aria-controls");
    const panel = page.locator(`[id="${panelId}"]`);
    await expect(panel).toBeVisible();
    await expect(panel.getByText("Changelog", { exact: true })).toBeVisible();
    // Commit links point at the source repo (myst.yml `github`), full history
    // at the mystmd-computed source path.
    await expect(panel.getByRole("link", { name: "3f9d2c4" })).toHaveAttribute(
      "href",
      "https://github.com/QuantEcon/quantecon-theme.mystmd/commit/3f9d2c41b8a7e6f5d4c3b2a1908f7e6d5c4b3a29"
    );
    await expect(panel.getByRole("link", { name: "full history" })).toHaveAttribute(
      "href",
      /\/commits\/.*features\.md$/
    );
    await expect(panel.getByText("4 months ago")).toBeVisible();

    // Opening pushes the blue divider down, and the panel sits flush on it:
    // the divider is the panel's bottom edge, so the gap between the panel's
    // bottom and the top of the 5px border is ~0. `pb-4` returning (a broken
    // `has-[…]:pb-0`) would show up here as a ~16px gap.
    const openDivider = await dividerBottom(page);
    expect(openDivider).toBeGreaterThan(closedDivider);
    const box = (await panel.boundingBox())!;
    const gap = openDivider - BLUE_DIVIDER_PX - (box.y + box.height);
    expect(Math.abs(gap)).toBeLessThanOrEqual(1);

    // No inner scrollbar — the list grows to fit (entries are capped at the
    // source by the plugin instead).
    const scrolls = await page.evaluate((id) => {
      const ol = document.getElementById(id)!.querySelector("ol")!;
      return ol.scrollHeight > ol.clientHeight + 1;
    }, panelId!);
    expect(scrolls).toBe(false);

    // The toggle and the changelog copy are one type size (0.85rem), so the
    // block reads as a unit.
    const sizes = await page.evaluate(
      ({ id }) => {
        const p = document.getElementById(id)!;
        const btn = document.querySelector<HTMLElement>(
          `button[aria-controls="${CSS.escape(id)}"]`
        )!;
        return {
          trigger: getComputedStyle(btn).fontSize,
          entry: getComputedStyle(p.querySelector("li")!).fontSize,
        };
      },
      { id: panelId! }
    );
    expect(sizes.entry).toBe(sizes.trigger);

    await expect(page).toHaveScreenshot("history-open.png", {
      fullPage: true,
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    });

    // Esc closes the disclosure and returns focus to the trigger.
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();
  });

  // Marker-level assertions for the fancy-list page: a wrong marker case
  // ((A) where (a) is expected) moves far too few pixels for the full-page
  // snapshot's 1% diff budget, so pin the DOM/computed styles directly.
  // Ordering matches lists.md: alpha-parens, roman-parens, upper-alpha-paren,
  // roman-period, decimal control, and the same roman-parens list
  // wrapped in a `prf:theorem` directive.
  test("lists-markers", async ({ page }) => {
    await page.goto("/lists", { waitUntil: "domcontentloaded" });
    await settle(page);
    const lists = await page.evaluate(() =>
      Array.from(document.querySelectorAll("article ol, main ol")).map((ol) => ({
        type: ol.getAttribute("type"),
        start: ol.getAttribute("start"),
        className: ol.className,
        listStyleType: getComputedStyle(ol).listStyleType,
        // Specified `content` of the drawn marker, e.g. `"(" counter(list-item, lower-alpha) ")"`.
        // Case-sensitive check that the right rule matched — ol[type] selectors
        // are case-insensitive in HTML, which is exactly the regression this guards.
        liBefore: getComputedStyle(ol.querySelector("li")!, "::before").content,
        // Whether this list sits inside a `prf:*` body rather than the page body.
        insideProof: !!ol.closest(".myst-proof-body"),
      }))
    );
    expect(lists).toHaveLength(6);
    expect(lists[0]).toMatchObject({ type: "a", listStyleType: "none" });
    expect(lists[0].className).toContain("list-lower-alpha");
    expect(lists[0].className).toContain("delimiter-parens");
    expect(lists[0].liBefore).toBe('"(" counter(list-item, lower-alpha) ")"');
    expect(lists[1]).toMatchObject({ type: "i", listStyleType: "none" });
    expect(lists[1].liBefore).toBe('"(" counter(list-item, lower-roman) ")"');
    expect(lists[2]).toMatchObject({ type: "A", listStyleType: "none" });
    expect(lists[2].liBefore).toBe('counter(list-item, upper-alpha) ")"');
    expect(lists[3]).toMatchObject({ type: "i", listStyleType: "lower-roman" });
    expect(lists[3].liBefore).toBe("none");
    expect(lists[4]).toMatchObject({ type: null, listStyleType: "decimal" });
    expect(lists[4].liBefore).toBe("none");

    // The same stamped roman-parens list, wrapped in `prf:theorem`. It covers
    // two load-bearing behaviours a page-body list cannot: myst-to-react's
    // proof renderer passes its children through the same <MyST/> dispatcher
    // that consults LIST_RENDERERS, and nothing in styles/lists.css scopes a
    // selector to body-vs-proof. A regression in either would drop the ~330
    // list items across the dp books' prf:* blocks back to decimals — and moves
    // far too few pixels for the snapshot budget, so it is pinned here rather
    // than by screenshot.
    expect(lists[1].insideProof).toBe(false);
    expect(lists[5].insideProof).toBe(true);
    // Byte-identical treatment to the equivalent body list (lists[1]).
    expect(lists[5]).toMatchObject({ type: "i", start: "1", listStyleType: "none" });
    expect(lists[5].className).toContain("list-lower-roman");
    expect(lists[5].className).toContain("delimiter-parens");
    expect(lists[5].liBefore).toBe(lists[1].liBefore);
    expect(lists[5].className).toBe(lists[1].className);
    // Compared, not just pinned: asserting `start: "1"` on the proof list alone
    // would still pass if a regression dropped `start` from body lists only,
    // which is exactly the asymmetry this test exists to rule out.
    expect(lists[5].start).toBe(lists[1].start);
  });

  // The Contents sidebar is off-canvas by default, so the full-page snapshots
  // above never see it — #70 (unlinked sidebar entries) was invisible to them.
  // Open it and snapshot the viewport (not fullPage: stitching a scrolled page
  // with a fixed overlay produces artifacts).
  test("sidebar-open", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    // The icons are aria-hidden, so the button itself carries the only
    // accessible name to target.
    await page.getByRole("button", { name: "Table of contents" }).click();
    // The open state is a 300ms translate transition; wait for the drawer to
    // be fully on-screen (its "Contents" heading at ratio 1) rather than a
    // fixed delay.
    await expect(page.getByText("Contents", { exact: true })).toBeInViewport({ ratio: 1 });
    await expect(page).toHaveScreenshot("sidebar-open.png", {
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    });
  });

  // The drawer's entries, text, link and level in order, against each fixture's
  // toc, as "lists-markers" pins list markers: a page added to the main
  // fixture's toc is one more row in "sidebar-open", far too few pixels for its
  // 1% diff budget, which is how that baseline once went stale unnoticed
  // (#113). The main fixture's toc is flat; the no-thebe one has what every
  // lecture repo's drawer has, a group title over a second level, and numbers
  // its page titles.
  //
  // Each fixture's guard fails when its toc gains or loses a page, and adding
  // the page's title here clears it. That does not make anyone refresh the
  // baselines showing the toc, so one can still go stale until #113's tighter
  // budget or a refresh bot that reports the diff lands.
  const drawerFixtures: {
    name: string;
    dir: string;
    base: string;
    baselines: string;
    titles: Record<string, string>;
    enumerators: Record<string, string>;
  }[] = [
    {
      name: "sidebar-toc-entries",
      dir: "fixture",
      base: "", // the project's own baseURL
      baselines: "sidebar-open",
      // The title each toc file's page shows in the drawer (the root page's
      // only feeds the guard: the drawer leaves the root out).
      titles: {
        "intro.md": "Introduction",
        "features.md": "Features",
        "lists.md": "Fancy ordered lists",
        "notebook.ipynb": "Notebook outputs",
      },
      enumerators: {},
    },
    {
      name: "sidebar-toc-entries-numbered",
      dir: "fixture-no-thebe",
      base: `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`,
      baselines: "front-toc",
      titles: {
        "intro.md": "No-Thebe fixture",
        "notebook.ipynb": "Notebook outputs",
        "outline.md": "Outline page",
      },
      // The enumerator myst gives each page title under this fixture's
      // `numbering` (titles on, heading_1 off, so top-level pages get none).
      // Written out rather than derived from the toc: myst carries its heading
      // counts from page to page, each page's own headings included, and
      // offsets them by toc depth, so deriving them would mean reimplementing
      // its numbering. "front-toc-structure" pins the same "1." on the landing
      // page's toc.
      enumerators: { "notebook.ipynb": "1" },
    },
  ];

  for (const f of drawerFixtures) {
    test(f.name, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
      // Hidden pages (`hidden: true`) are not in the drawer: the guard and the rows skip them.
      type TocEntry = { file?: string; title?: string; hidden?: boolean; children?: TocEntry[] };
      const fs = await import("node:fs");
      const { parse } = await import("yaml");
      const toc: TocEntry[] = parse(
        fs.readFileSync(`tests/visual/${f.dir}/myst.yml.in`, "utf8")
      ).project.toc;
      const tocFiles = (entries: TocEntry[]): string[] =>
        entries
          .filter((e) => !e.hidden)
          .flatMap((e) => [...(e.file ? [e.file] : []), ...tocFiles(e.children ?? [])]);
      expect(
        tocFiles(toc).sort(),
        `the ${f.dir} toc's files differ from this test's titles: update the titles ` +
          `(and enumerators) here, and refresh the ${f.baselines} baselines with ` +
          "/update-snapshots, which this test cannot check"
      ).toEqual(Object.keys(f.titles).sort());

      // The drawer's own label rule (ContentsSidebar.tsx): a top-level entry
      // shows its title, a second-level one its enumerator first ("1. Title").
      const label = (file: string, level: number) =>
        level === 2 && f.enumerators[file]
          ? `${f.enumerators[file]}. ${f.titles[file]}`
          : f.titles[file];
      type Entry = { level: number; text: string; href: string | null };
      const expected: Entry[] = [];
      const add = (entries: TocEntry[], level: number) => {
        for (const e of entries) {
          if (level > 2 || e.hidden) continue;
          const href = e.file ? `/${e.file.replace(/\.(md|ipynb)$/, "")}` : null;
          expected.push({ level, text: e.file ? label(e.file, level) : e.title!, href });
          add(e.children ?? [], level + 1);
        }
      };
      // The first entry is the root page (level 'index'), which the drawer
      // leaves out; below it the drawer shows two levels, dropping any deeper.
      // A group title has no page, so no link. Hrefs are root-relative: myst
      // slugs these file names to their stems.
      add(toc.slice(1), 1);

      await page.goto(`${f.base}/`, { waitUntil: "domcontentloaded" });
      await page.getByRole("button", { name: "Table of contents" }).click();
      await expect(page.getByText("Contents", { exact: true })).toBeInViewport({ ratio: 1 });
      // Top-level entries are the nav's <p>s, second-level ones its list items;
      // an entry without a page is plain text, with no link.
      const entries = await page.locator(".qe-toc nav").evaluate((nav) =>
        Array.from(nav.querySelectorAll(":scope > p, :scope > ul > li")).map((el) => ({
          level: el.tagName === "P" ? 1 : 2,
          text: (el as HTMLElement).innerText.trim(),
          href: el.querySelector("a")?.getAttribute("href") ?? null,
        }))
      );
      expect(entries).toEqual(expected);
    });
  }

  // Guards the reason the drawer is a popover: the browser owns the toggle, so
  // it works on the server-rendered HTML without hydration. Every other test
  // runs with JS on and would pass without that property, so this is the only
  // thing stopping an onClick or a client-only wrapper from silently taking it.
  test.describe("without JavaScript", () => {
    // The ordinary `page` fixture, with JS off — no hand-built context, so the
    // project's own baseURL applies rather than a positional lookup.
    test.use({ javaScriptEnabled: false });

    test("drawer-opens-without-javascript", async ({ page }, testInfo) => {
      test.skip(
        testInfo.project.name !== "desktop-chrome",
        "asserts a server-render property; one engine is enough"
      );
      await page.goto("/", { waitUntil: "domcontentloaded" });
      const drawer = page.locator(".qe-toc");
      // Presence first: `toBeHidden` also passes on zero matches, so without
      // this a renamed or missing drawer would read as "correctly closed".
      await expect(drawer).toHaveCount(1);
      await expect(drawer).toBeHidden();
      await page.getByRole("button", { name: "Table of contents" }).click();
      await expect(drawer).toBeVisible();
      await expect(page.getByText("Contents", { exact: true })).toBeInViewport({ ratio: 1 });
    });

    // The drawer's current-page mark is in the server HTML, so a reader has
    // it before hydration and without a script.
    test("drawer-current-page-without-javascript", async ({ page }, testInfo) => {
      test.skip(
        testInfo.project.name !== "desktop-chrome",
        "asserts a server-render property; one engine is enough"
      );
      await page.goto("/features", { waitUntil: "domcontentloaded" });
      const current = page.locator(".qe-toc [aria-current]");
      await expect(current).toHaveCount(1);
      await expect(current).toHaveAttribute("aria-current", "page");
      await expect(current).toHaveText("Features");
    });
  });

  // A popover paints in the top layer, above the search dialog's backdrop and
  // panel. Light dismiss cannot cover the keyboard route to search, so the
  // drawer closes itself when a modal dialog mounts (see ContentsSidebar.tsx).
  test("drawer-closes-when-search-opens", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chrome",
      "keyboard-shortcut behaviour; one engine is enough"
    );
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator(".qe-toc");
    await page.getByRole("button", { name: "Table of contents" }).click();
    await expect(drawer).toBeVisible();
    // Upstream binds Ctrl+K (Cmd+K only when it detects a Mac UA; the Desktop
    // Chrome device profile is not one).
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(drawer).toBeHidden();
  });

  // The drawer marks the page being read with `aria-current="page"` on its
  // link, and styles the entry from that attribute: full opacity and one
  // weight step above its siblings. The main fixture's toc is flat, so its
  // pages are top-level `font-semibold` entries; the no-thebe fixture nests
  // its notebook under a section title, as a `font-light opacity-80` entry.
  // The index page is not in the drawer, so nothing is marked on `/`.
  test("drawer-current-page", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    const marked = page.locator(".qe-toc [aria-current]");
    const entry = (name: string) => page.locator(".qe-toc nav a", { hasText: name });

    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(entry("Features")).toHaveAttribute("aria-current", "page");
    await expect(marked).toHaveCount(1);
    await expect(entry("Features")).toHaveCSS("font-weight", "700");
    await expect(entry("Fancy ordered lists")).toHaveCSS("font-weight", "600");

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(marked).toHaveCount(0);

    const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
    const notebook = entry("Notebook outputs");
    const notebookItem = page.locator(".qe-toc nav li", {
      has: page.locator("a", { hasText: "Notebook outputs" }),
    });
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(notebook).toHaveAttribute("aria-current", "page");
    await expect(marked).toHaveCount(1);
    await expect(notebook).toHaveCSS("font-weight", "400");
    await expect(notebookItem).toHaveCSS("opacity", "1");
    await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(notebook).not.toHaveAttribute("aria-current");
    await expect(notebook).toHaveCSS("font-weight", "300");
    await expect(notebookItem).toHaveCSS("opacity", "0.8");
  });

  // The drawer opens at the top of its own scroll, so on a long series the
  // marked entry can start below the fold; opening it scrolls the drawer, and
  // only the drawer, to show the entry. The fixtures' tocs are three or four
  // entries long, so each entry is pushed a viewport apart here, which puts
  // the last page's entry out of sight.
  test("drawer-current-page-in-view", async ({ page }) => {
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    await page.addStyleTag({
      content: ".qe-toc nav > p, .qe-toc nav li { margin-block-end: 100vh !important; }",
    });
    // Off the top of the page, so a page scroll either way would show.
    await page.evaluate(() => window.scrollTo(0, 200));
    const scrollY = await page.evaluate(() => window.scrollY);
    expect(scrollY).toBeGreaterThan(0);

    // The toolbar is fixed, so the click needs no scroll to reach the toggle.
    await page.getByRole("button", { name: "Table of contents" }).click();
    const drawer = page.locator(".qe-toc");
    const current = drawer.locator('[aria-current="page"]');
    await expect(current).toHaveText("Notebook outputs");
    // Inside the drawer's scrollport (its padding box), which is what a reader
    // sees of it; the toggle event that scrolls it fires just after opening.
    await expect
      .poll(
        () =>
          current.evaluate((a) => {
            const d = a.closest(".qe-toc")!;
            const top = d.getBoundingClientRect().top + d.clientTop;
            const r = a.getBoundingClientRect();
            return r.top >= top - 1 && r.bottom <= top + d.clientHeight + 1;
          }),
        { message: "the marked entry is within the drawer's visible area" }
      )
      .toBe(true);
    expect(await drawer.evaluate((d) => d.scrollTop), "the drawer scrolled").toBeGreaterThan(0);
    expect(await page.evaluate(() => window.scrollY), "the page behind stays put").toBe(scrollY);
  });

  // Launch is a direct link to Colab, the only launch target by design: Binder
  // and JupyterHub are not offered. Asserting the anchor's href rather than a
  // stubbed window.open keeps this offline and deterministic, and pins that the
  // control is a *link*, so a chooser in its place would fail here. The repo is
  // the fixture's own `launch_notebook_repo`: nothing is derived from `github`.
  test("launch-colab", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chrome",
      "the launch control lives in the desktop toolbar; mobile wraps it in MobileActionsMenu"
    );
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    const launch = page.getByRole("link", { name: "Launch notebook" }).first();
    await expect(launch).toBeVisible();
    await expect(launch).toHaveAttribute("target", "_blank");
    await expect(launch).toHaveAttribute(
      "href",
      "https://colab.research.google.com/github/QuantEcon/quantecon-theme.notebooks/blob/main/notebook.ipynb"
    );
  });

  // The opt-in default. `fixture-no-thebe` sets `project.github` but neither
  // launch option, which is the shape of a lecture repo with no notebooks
  // repository: there must be no control and no gap where one would sit, on
  // the toolbar or in the mobile overflow menu.
  test("launch-absent-without-config", async ({ page }, testInfo) => {
    const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(page.getByRole("link", { name: "Launch notebook" })).toHaveCount(0);
    // No dead link to a repository the site never named, either.
    await expect(page.locator('a[href*="colab.research.google.com"]')).toHaveCount(0);

    // And no gap where the control would have been. Asserted on the computed
    // `display`, because both of the obvious signals are blind here: an empty
    // `<li>` is a zero-width flex item whether or not it is displayed, so
    // measuring its width proves nothing -- and Playwright calls a zero-size
    // element hidden, so `toBeHidden()` passes just the same. What an
    // un-collapsed slot actually costs is the row's own `gap-x`.
    const slot = page.locator(".qe-launch-slot");
    expect(await slot.count()).toBeGreaterThan(0);
    await expect(slot.first()).toHaveCSS("display", "none");

    if (testInfo.project.name === "mobile-chrome") {
      // Below `md` the toolbar slot is display:none regardless, so the mobile
      // case is only really tested inside the overflow menu.
      await page.getByRole("button", { name: "More actions" }).click();
      const menu = page.getByRole("menu");
      await expect(menu).toBeVisible();
      await expect(menu.getByRole("link", { name: "Launch notebook" })).toHaveCount(0);
      await expect(menu.locator(".qe-launch-slot")).toHaveCSS("display", "none");
    }
  });

  // Downloads come from the project's and the page's `downloads`, and the
  // main fixture's /notebook has none, so there is no control to open an
  // empty menu, and its slot takes no space: computed `display`, for the
  // reason given in launch-absent-without-config. "More actions" has no
  // Downloads row.
  test("downloads-absent-without-config", async ({ page }, testInfo) => {
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(page.getByRole("button", { name: "Downloads" })).toHaveCount(0);

    if (testInfo.project.name === "mobile-chrome") {
      // Below `md` the toolbar slot is display:none regardless, so the mobile
      // case is the overflow menu's.
      await page.getByRole("button", { name: "More actions" }).click();
      const menu = page.getByRole("menu", { name: "More actions" });
      await expect(menu.getByRole("menuitem", { name: "Launch notebook" })).toBeVisible();
      await expect(menu.getByRole("menuitem", { name: "Downloads" })).toHaveCount(0);
    } else {
      const slot = page.locator(".qe-downloads-slot");
      expect(await slot.count()).toBeGreaterThan(0);
      await expect(slot.first()).toHaveCSS("display", "none");
    }
  });

  // A page with downloads keeps the control at both widths, and its menu lists
  // them by title: the project's alone on the right-to-left fixture, which
  // declares one in myst.yml.in as the lecture sites declare their book PDF,
  // and a page's own on the no-thebe fixture's more-actions-downloads.md. So
  // both halves of the list, and the guard over it, are covered.
  test("downloads-listed", async ({ page }, testInfo) => {
    const rtlBase = `http://localhost:${process.env.RTL_PORT || "3113"}`;
    const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
    const listed = async (url: string) => {
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await settle(page);
      if (testInfo.project.name === "mobile-chrome") {
        // Below `md`, a row of "More actions" that opens a sub-menu.
        await page.getByRole("button", { name: "More actions" }).click();
        await page.getByRole("menuitem", { name: "Downloads" }).click();
      } else {
        const trigger = page.getByRole("button", { name: "Downloads" });
        await expect(trigger).toBeVisible();
        await trigger.click();
      }
      return page.getByRole("menu", { name: "Downloads" }).getByRole("menuitem");
    };
    await expect(await listed(`${rtlBase}/`)).toHaveText(["Book (PDF)"]);
    await expect(await listed(`${noThebeBase}/more-actions-downloads`)).toHaveText([
      "Page source",
    ]);
  });

  // Live compute: the fixture sets `project.thebe: { lite: true }`, which
  // surfaces the @myst-theme/jupyter NotebookToolbar. It's portaled into the
  // desktop header toolbar (next to Launch), so assert the Power toggle
  // ("start compute environment") renders there. Actually booting the Pyodide
  // kernel is a heavy in-browser download, so that end-to-end check is done
  // manually rather than in CI.
  test("live-compute-toggle", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chrome",
      "the live-compute toggle is desktop-only (the slot <li> is hidden below md; MobileActionsMenu does not include it)"
    );
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(
      // Scoped to the header slot: a toggle existing *somewhere* on the page
      // wouldn't prove it was portaled into the header rather than rendered in
      // the article. Substring regex: resilient to upstream label
      // wording/casing changes.
      page.locator("#qe-compute-slot").getByRole("button", { name: /start compute/i })
    ).toBeVisible();
  });

  // Disabled path: a second fixture project WITHOUT `project.thebe` (served on
  // NO_THEBE_PORT). On a real notebook page there the live-compute toggle must
  // NOT appear, proving it's gated on the project opting into Thebe — not just
  // on the page being a notebook.
  test("live-compute-toggle-absent-without-thebe", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chrome",
      "the live-compute toggle lives in the desktop header toolbar"
    );
    // Single source of truth: playwright.config.ts resolves the port (with its
    // default) and writes it back into process.env for the workers.
    const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT}`;
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    // Sanity-check we actually loaded the notebook page (so the count-0 below
    // isn't a false pass from a 404 / wrong page). Match the heading, not bare
    // text — the drawer links to this page by the same name.
    await expect(page.getByRole("heading", { name: "Notebook outputs" })).toBeVisible();
    await expect(page.getByRole("button", { name: /start compute/i })).toHaveCount(0);
  });
});

// Below `md` the toolbar's Downloads, Launch and GitHub controls live in the
// "More actions" menu. Radix's menu takes Tab and moves focus only between its
// own items, so an entry that is not one cannot be reached from the keyboard
// (#371). These work the menu by keyboard and by touch: open it, reach every
// entry and activate each kind. The page is the main fixture's hidden
// more-actions.md, which has three downloads, the last with a long title; the
// site gives it Launch, and `project.github` its edit link.
test.describe("More actions menu", () => {
  const colab =
    "https://colab.research.google.com/github/QuantEcon/quantecon-theme.notebooks/blob/main/more-actions.ipynb";
  // mystmd takes the edit path from the file it builds, and serve.sh builds
  // each fixture from a working copy of its own, `.serve-<fixture>-<port>`.
  const editUrl =
    /^https:\/\/github\.com\/QuantEcon\/quantecon-theme\.mystmd\/edit\/[^/]+\/themes\/lecture\/tests\/visual\/(?:fixture|\.serve-fixture-\d+)\/more-actions\.md$/;

  /** Opens the page, with Launch's and Edit's destinations answered here. */
  async function open(page: Page) {
    // Launch and Edit leave the site. Answer both here, so the tests stay
    // offline and the arrival at each address is what is checked.
    await page.context().route("https://colab.research.google.com/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>Colab</title>" })
    );
    await page.context().route("https://github.com/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "<title>GitHub</title>" })
    );
    await page.goto("/more-actions", { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(page.getByRole("heading", { level: 1, name: "More actions" })).toBeVisible();
    return {
      trigger: page.getByRole("button", { name: "More actions" }),
      menu: page.getByRole("menu", { name: "More actions" }),
      downloads: page.getByRole("menu", { name: "Downloads" }),
      item: (name: string) => page.getByRole("menuitem", { name, exact: true }),
    };
  }

  // On the phone, and on a desktop window 640px wide: a 1280px window at
  // 200% zoom.
  test("more-actions-keyboard", async ({ page, context }, testInfo) => {
    if (testInfo.project.name === "desktop-chrome") {
      await page.setViewportSize({ width: 640, height: 800 });
    }
    const { trigger, menu, downloads, item } = await open(page);
    // Enter on the trigger opens the menu on its first entry.
    const openMenu = async () => {
      await trigger.focus();
      await page.keyboard.press("Enter");
      await expect(menu).toBeVisible();
      await expect(item("Downloads")).toBeFocused();
    };

    await openMenu();
    // The menu owns its entries: menu items and nothing else, with no list or
    // list item between them and the menu.
    await expect(menu).toMatchAriaSnapshot(`
      - menu "More actions":
        - /children: equal
        - menuitem "Downloads"
        - menuitem "Launch notebook"
        - menuitem "Download PDF"
        - menuitem "Edit on GitHub"
        - menuitem "Increase font size"
        - menuitem "Reduce font size"
    `);
    await expect(menu.locator("ul, ol, li")).toHaveCount(0);
    // Keyboard focus shows, in the toolbar toggle's ring.
    await expect(item("Downloads")).toHaveCSS("outline-color", "rgb(0, 114, 188)");
    await expect(item("Downloads")).toHaveCSS("outline-style", "solid");

    // One tab stop: Tab stays put, and the arrows, Home, End and typeahead move.
    await page.keyboard.press("Tab");
    await expect(item("Downloads")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item("Launch notebook")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item("Download PDF")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item("Edit on GitHub")).toBeFocused();
    await page.keyboard.press("Home");
    await expect(item("Downloads")).toBeFocused();
    await page.keyboard.press("End");
    await expect(item("Reduce font size")).toBeFocused();
    await page.keyboard.press("l");
    await expect(item("Launch notebook")).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(item("Downloads")).toBeFocused();

    // Downloads is a sub-menu: the right arrow, Space or Enter opens it on its
    // first download, the left arrow comes back, Escape closes the whole menu
    // and hands focus back to the trigger, and Enter downloads the file.
    await page.keyboard.press("ArrowRight");
    await expect(downloads).toBeVisible();
    await expect(item("Page source")).toBeFocused();
    // A download shows keyboard focus in the same ring as the menu's rows.
    await expect(item("Page source")).toHaveCSS("outline-color", "rgb(0, 114, 188)");
    await expect(item("Page source")).toHaveCSS("outline-style", "solid");
    await page.keyboard.press("ArrowLeft");
    await expect(downloads).toBeHidden();
    await expect(item("Downloads")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(downloads).toBeVisible();
    await expect(item("Page source")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(downloads).toBeHidden();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await openMenu();
    await page.keyboard.press("Enter");
    await expect(item("Page source")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item("Notebook")).toBeFocused();
    const download = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    expect((await download).suggestedFilename()).toBe("notebook.ipynb");
    // Choosing an entry closes the menu and hands focus back to the trigger.
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    // Launch opens the page's notebook in Colab, in a new tab; back on this
    // one, focus is on the trigger again.
    await openMenu();
    await page.keyboard.press("ArrowDown");
    const launch = item("Launch notebook");
    await expect(launch).toBeFocused();
    await expect(launch).toHaveAttribute("href", colab);
    await expect(launch).toHaveAttribute("target", "_blank");
    const popup = context.waitForEvent("page");
    await page.keyboard.press("Enter");
    const tab = await popup;
    await expect(tab).toHaveURL(colab);
    await tab.close();
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    // Edit opens the page's source on GitHub, in this tab. Radix moves focus
    // a task after the key, so each press waits for the last to land.
    await openMenu();
    await page.keyboard.press("ArrowDown");
    await expect(item("Launch notebook")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(item("Download PDF")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    const edit = item("Edit on GitHub");
    await expect(edit).toBeFocused();
    await expect(edit).toHaveAttribute("href", editUrl);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(editUrl);
  });

  // By touch, as most readers below `md` use it: a tap on Downloads opens the
  // sub-menu (Radix opens it on the click, as its hover opening is the
  // mouse's), and a tap on any entry does what Enter does.
  test("more-actions-touch", async ({ page, context }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chrome", "touch, on the phone");
    const { trigger, menu, downloads, item } = await open(page);

    await trigger.tap();
    await expect(menu).toBeVisible();
    await item("Downloads").tap();
    await expect(downloads).toBeVisible();
    const download = page.waitForEvent("download");
    await item("Notebook").tap();
    expect((await download).suggestedFilename()).toBe("notebook.ipynb");
    await expect(menu).toBeHidden();

    await trigger.tap();
    const popup = context.waitForEvent("page");
    await item("Launch notebook").tap();
    const tab = await popup;
    await expect(tab).toHaveURL(colab);
    await tab.close();
    await expect(menu).toBeHidden();

    await trigger.tap();
    await item("Edit on GitHub").tap();
    await expect(page).toHaveURL(editUrl);
  });

  // A sub-menu sits beside its row and Radix cannot move it across the
  // screen, so at a phone's width the long title would push the panel past
  // the screen's left edge, out of reach. It stays on screen, the title
  // wrapped and whole.
  test("more-actions-downloads-fit", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chrome", "a phone's width");
    for (const width of [320, 360]) {
      await page.setViewportSize({ width, height: 851 });
      const { trigger, downloads, item } = await open(page);
      await trigger.tap();
      await item("Downloads").tap();
      await expect(downloads).toBeVisible();
      // Where the panel ends up, once it has slid in.
      await downloads.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      const panel = (await downloads.boundingBox())!;
      expect(panel.x, `${width}px: the panel's left edge`).toBeGreaterThanOrEqual(0);
      expect(panel.x + panel.width, `${width}px: its right edge`).toBeLessThanOrEqual(width);
      const long = item("Lecture notes and exercises (Markdown)");
      const row = (await long.boundingBox())!;
      expect(row.x).toBeGreaterThanOrEqual(panel.x);
      expect(row.x + row.width).toBeLessThanOrEqual(panel.x + panel.width);
      // Nothing of it cut off or spilling out of its row.
      expect(
        await long.evaluate((el) => [el.scrollWidth <= el.clientWidth, el.scrollHeight <= el.clientHeight])
      ).toEqual([true, true]);
    }
  });

  // The menu holds a row only for what the page has: a page with no
  // downloads, no launch and no edit link (the no-thebe fixture's hidden
  // more-actions-none.md) gets ⋮ with the font-size steps alone, which every
  // page has, and a page with any one of the three gets that row above them.
  test("more-actions-rows-for-what-the-page-has", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chrome", "the menu is below `md`");
    const noThebe = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
    const trigger = page.getByRole("button", { name: "More actions" });
    const menu = page.getByRole("menu", { name: "More actions" });
    const visit = async (url: string, title: string) => {
      const html = await (await page.request.get(url)).text();
      await page.goto(url, { waitUntil: "domcontentloaded" });
      await settle(page);
      await expect(page.getByRole("heading", { level: 1, name: title }).first()).toBeVisible();
      return html.includes('aria-label="More actions"');
    };

    expect(await visit(`${noThebe}/more-actions-none`, "Nothing for More actions")).toBe(true);
    await trigger.tap();
    // Rows in menu order; Download PDF and the font-size steps are on every
    // page.
    const rows = (...items: string[]) =>
      ["- menu \"More actions\":", "  - /children: equal", ...items.map((i) => `  - menuitem "${i}"`)].join("\n");
    const always = ["Increase font size", "Reduce font size"];
    await expect(menu).toMatchAriaSnapshot(rows("Download PDF", ...always));

    for (const [url, title, entries] of [
      [`${noThebe}/more-actions-downloads`, "Downloads only", ["Downloads", "Download PDF"]],
      ["/more-actions-launch", "Launch only", ["Launch notebook", "Download PDF"]],
      [`${noThebe}/outline`, "Outline page", ["Download PDF", "Edit on GitHub"]],
    ] as const) {
      expect(await visit(url, title), url).toBe(true);
      await trigger.tap();
      await expect(menu).toMatchAriaSnapshot(rows(...entries, ...always));
    }
  });
});

test.describe("On this page outline", () => {
  // The full-page snapshots cannot see this (they stitch a scrolled page, and
  // the file records above why a fixed element breaks that), so it is
  // asserted behaviourally. The no-thebe fixture carries the numbered,
  // nested page; the main fixture's /features has unnumbered h2/h3.
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const nav = (page: Page) => page.getByRole("navigation", { name: "On this page" });
  const current = (page: Page) => nav(page).locator('a[aria-current="location"]');

  test("outline-pinned-and-nested", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "the margin column is desktop-only");
    await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const entries = nav(page).locator("ul a");
    // Three h2, two h3 and two h4 = seven entries, each with the heading's own
    // enumerator, never a list-index number.
    await expect(entries).toHaveCount(7);
    // (`titles: true` numbers nothing on this fixture's pages, so the
    // enumerators are section-only; the lecture repos get "3.1." from the
    // same span.)
    await expect(entries.nth(0)).toHaveText(/^1\. First section$/);
    await expect(entries.nth(1)).toHaveText(/^1\.1\. First subsection$/);
    await expect(entries.nth(2)).toHaveText(/^1\.1\.1\. A level-four subsection$/);
    await expect(entries.nth(6)).toHaveText(/^3\. Last section$/);
    // Autoexpand: at the top of the page only the sections show. Every entry
    // below the top level carries the sub class -- two h3s and two h4s. The
    // child combinator matters: `li.qe-outline__sub a` would match an h4's
    // anchor through its h3 ancestor's li, so the count would hold even if the
    // h4's own li lost the class, and the indent rule keys on that class.
    const subs = nav(page).locator("li.qe-outline__sub > a");
    await expect(subs).toHaveCount(4);
    await expect(subs.first()).toBeHidden();
    // Scrolling into the first section expands its subsections, indented:
    // the anchors are block-level, so compare their start padding.
    await page.evaluate(() => {
      const el = document.getElementById("first-section")!;
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 100);
    });
    await expect(subs.first()).toBeVisible();
    const pad = async (i: number) =>
      parseFloat(await entries.nth(i).evaluate((a) => getComputedStyle(a).paddingInlineStart));
    // One indent step per level: h2 < h3 < h4.
    expect(await pad(1)).toBeGreaterThan(await pad(0));
    expect(await pad(2)).toBeGreaterThan(await pad(1));
    // ...and a later h2 is back at the top level's indent.
    expect(await pad(5)).toBe(await pad(0));
    // The h4s stay closed while only their h2 is current: an h3's sub-list
    // opens when that h3, or one of its own h4s, is current.
    await expect(entries.nth(2)).toBeHidden();
    // Pinned: the panel's top is the same before and after a long scroll.
    const top = async () => Math.round((await nav(page).boundingBox())!.y);
    const before = await top();
    await page.evaluate(() => window.scrollTo(0, 1500));
    await page.waitForTimeout(300);
    expect(await top()).toBe(before);
    // And it never outgrows the viewport: capped, scrolling internally.
    const box = (await nav(page).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(800);
  });

  test("outline-tracks-scroll", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "the margin column is desktop-only");
    await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
    await settle(page);
    // Nothing is current above the first heading.
    await expect(current(page)).toHaveCount(0);
    // A section is current once its heading has passed 120px from the top, and
    // stays current until the next one does.
    const scrollTo = (id: string, y: number) =>
      page.evaluate(([i, yy]) => {
        const el = document.getElementById(i)!;
        window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - yy);
      }, [id, y] as [string, number]);
    await scrollTo("second-section", 100);
    await expect(current(page)).toHaveAttribute("href", /#second-section$/);
    await expect(current(page)).toHaveCSS("font-weight", "600");
    // ...and the first section's sub-list, h4s included, has collapsed again.
    await expect(nav(page).locator("li.qe-outline__sub a").first()).toBeHidden();
    await expect(nav(page).getByRole("link", { name: /A level-four subsection/ })).toBeHidden();
    // 20px short of the line: the previous section (a subsection) still holds.
    await scrollTo("second-section", 140);
    await expect(current(page)).toHaveAttribute("href", /#second-subsection$/);
    await scrollTo("first-subsection", 100);
    // A current subsection is marked itself; its ancestor is expanded, not
    // marked. The subsection's own sub-list opens too, so both it and its
    // parent carry the expanded class -- the rule is "the current entry and
    // every ancestor of it".
    await expect(current(page)).toHaveAttribute("href", /#first-subsection$/);
    const expanded = nav(page).locator("li.qe-outline__expanded > a");
    await expect(expanded).toHaveCount(2);
    await expect(expanded.nth(0)).toHaveAttribute("href", /#first-section$/);
    await expect(expanded.nth(1)).toHaveAttribute("href", /#first-subsection$/);
    await expect(expanded.nth(0)).not.toHaveAttribute("aria-current", "location");
    // Its h4s are now visible.
    await expect(nav(page).getByRole("link", { name: /A level-four subsection/ })).toBeVisible();

    // A current h4 is marked itself; its h3 and h2 are expanded, not marked.
    await scrollTo("a-level-four-subsection", 100);
    await expect(current(page)).toHaveAttribute("href", /#a-level-four-subsection$/);
    await expect(current(page)).toHaveCount(1);
    const openNow = nav(page).locator("li.qe-outline__expanded > a");
    await expect(openNow).toHaveCount(2);
    await expect(openNow.nth(0)).toHaveAttribute("href", /#first-section$/);
    await expect(openNow.nth(1)).toHaveAttribute("href", /#first-subsection$/);
    for (const i of [0, 1]) {
      await expect(openNow.nth(i)).not.toHaveAttribute("aria-current", "location");
    }
    // The last section is too short to reach the activation window; the
    // bottom-of-page rule marks it.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect(current(page)).toHaveAttribute("href", /#last-section$/);
    // Exactly one entry is current at a time.
    await expect(current(page)).toHaveCount(1);
  });

  test("outline-unnumbered", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "the margin column is desktop-only");
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    const entries = nav(page).locator("ul a");
    // No numbering configured: bare titles, no invented "1." prefixes.
    await expect(entries.first()).toHaveText(/^Mathematics$/);
    await expect(entries.filter({ hasText: /^\d/ })).toHaveCount(0);
    // The two h3s nest under "Admonitions" and are hidden until it is current.
    await expect(nav(page).locator("li.qe-outline__sub")).toHaveCount(2);
    await expect(nav(page).locator("li.qe-outline__sub a").first()).toBeHidden();
  });

  test("outline-within-viewport", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "the margin column is desktop-only");
    // From the 1280px breakpoint to 1328px the fixed grid tracks plus their
    // column gaps outgrew the content box: LTR pages scrolled sideways with
    // the panel's end clipped, and in RTL the panel started 28px off-screen.
    // In both directions the page must fit and the panel sit inside it.
    const rtlBase = `http://localhost:${process.env.RTL_PORT || "3113"}`;
    for (const url of ["/features", `${rtlBase}/`]) {
      for (const width of [1280, 1300, 1328]) {
        await page.setViewportSize({ width, height: 800 });
        await page.goto(url, { waitUntil: "domcontentloaded" });
        await settle(page);
        const where = `${url} at ${width}px`;
        const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
        expect(scrollWidth, where).toBeLessThanOrEqual(width);
        // By class, not role name: the RTL edition translates the label.
        const box = (await page.locator(".qe-outline").boundingBox())!;
        expect(box.x, where).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, where).toBeLessThanOrEqual(width);
      }
    }
  });

  // "Copy link to section": a button after each entry's link, at every
  // level, hidden until the entry is hovered or the button has keyboard
  // focus. Copying reports its outcome on the button and in a polite live
  // region, and leaves the page where it is. The clipboard is Chromium's own.
  test.describe("copy link", () => {
    test.use({ permissions: ["clipboard-read", "clipboard-write"] });
    const NAME = "Copy link to section";
    const link = (page: Page, id: string) => nav(page).locator(`a[href$="#${id}"]`);
    const button = (page: Page, id: string) => link(page, id).locator("+ button");
    const status = (page: Page) => nav(page).getByRole("status");
    const where = (page: Page) =>
      page.evaluate(() => ({
        y: window.scrollY,
        url: location.href,
        current: document
          .querySelector('.qe-outline a[aria-current="location"]')
          ?.getAttribute("href"),
      }));

    test.beforeEach(async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop-chrome", "the margin column is desktop-only");
      await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
      await settle(page);
    });

    test("outline-copy-link-drops-the-query", async ({ page }) => {
      // The page's address without its query string, as the Sphinx icon
      // copies it: a tracking parameter is not the section's address.
      await page.goto(`${noThebeBase}/outline?utm_source=test`, { waitUntil: "domcontentloaded" });
      await settle(page);
      await link(page, "second-section").hover();
      await button(page, "second-section").click();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        `${noThebeBase}/outline#second-section`
      );
    });

    test("outline-copy-link", async ({ page, context }) => {
      // Every entry, h4s included, has the control straight after its link.
      await expect(nav(page).locator("ul a")).toHaveCount(7);
      await expect(nav(page).locator("ul a + button")).toHaveCount(7);
      // Only the three sections are shown at the top of the page.
      await expect(nav(page).getByRole("button", { name: NAME })).toHaveCount(3);

      // Hidden at rest, shown while its entry is hovered.
      const second = button(page, "second-section");
      await expect(second).toHaveCSS("opacity", "0");
      await link(page, "second-section").hover();
      await expect(second).toHaveCSS("opacity", "1");

      // Be inside the first section, so that an entry is current. Instantly,
      // past the page's smooth scrolling, so the position is final when read.
      await page.evaluate(() => {
        const el = document.getElementById("first-section")!;
        const top = el.getBoundingClientRect().top + window.scrollY - 100;
        window.scrollTo({ top, behavior: "instant" });
      });
      await expect(current(page)).toHaveAttribute("href", /#first-section$/);
      const before = await where(page);
      await link(page, "second-section").hover();
      await second.click();
      const copied = await page.evaluate(() => navigator.clipboard.readText());
      expect(copied).toBe(`${noThebeBase}/outline#second-section`);
      await expect(second.locator("svg")).toHaveClass(/\blucide-clipboard-check\b/);
      await expect(second).toHaveAttribute("title", "Link copied");
      await expect(status(page)).toHaveText("Copied link to 2. Second section");
      // No scroll, no new URL, no change to the current entry.
      expect(await where(page)).toEqual(before);
      // The icon reverts.
      await expect(second.locator("svg")).toHaveClass(/\blucide-clipboard\b(?!-)/);

      // An h4 entry copies its own anchor.
      await page.evaluate(() => {
        const el = document.getElementById("first-subsection")!;
        const top = el.getBoundingClientRect().top + window.scrollY - 100;
        window.scrollTo({ top, behavior: "instant" });
      });
      const h4 = button(page, "a-level-four-subsection");
      await link(page, "a-level-four-subsection").hover();
      await h4.click();
      await expect(h4.locator("svg")).toHaveClass(/\blucide-clipboard-check\b/);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        `${noThebeBase}/outline#a-level-four-subsection`
      );

      // Opening the copied URL lands on the section.
      const opened = await context.newPage();
      await opened.goto(copied, { waitUntil: "domcontentloaded" });
      await settle(opened);
      const top = await opened.evaluate(
        () => document.getElementById("second-section")!.getBoundingClientRect().top
      );
      expect(top).toBeGreaterThanOrEqual(0);
      expect(top).toBeLessThanOrEqual(120);
      await expect(current(opened)).toHaveAttribute("href", /#second-section$/);
    });

    test("outline-copy-link-keyboard", async ({ page }) => {
      // Tab from the entry's link reaches its button, which then shows.
      await link(page, "second-section").focus();
      await page.keyboard.press("Tab");
      const second = button(page, "second-section");
      await expect(second).toBeFocused();
      await expect(second).toHaveAccessibleName(NAME);
      await expect(second).toHaveCSS("opacity", "1");
      const before = await where(page);
      await page.keyboard.press("Enter");
      await expect(status(page)).toHaveText("Copied link to 2. Second section");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        `${noThebeBase}/outline#second-section`
      );
      expect(await where(page)).toEqual(before);
    });

    test("outline-copy-link-failure", async ({ page }) => {
      // A refused write: the button shows the failure, stays shown while it
      // does, and the live region says so.
      await page.evaluate(() => {
        navigator.clipboard.writeText = () =>
          Promise.reject(new DOMException("Write permission denied.", "NotAllowedError"));
      });
      const second = button(page, "second-section");
      await link(page, "second-section").hover();
      await second.click();
      await expect(second.locator("svg")).toHaveClass(/\blucide-clipboard-x\b/);
      await expect(second).toHaveAttribute("title", "Could not copy the link");
      await expect(status(page)).toHaveText("Could not copy the link to 2. Second section");
      await page.mouse.move(0, 0);
      await expect(second).toHaveCSS("opacity", "1");
      // ...then reverts and hides again.
      await expect(second).not.toHaveAttribute("data-state");
      await expect(second).toHaveCSS("opacity", "0");

      // No Clipboard API at all, as on an insecure origin: the same report.
      await page.evaluate(() =>
        Object.defineProperty(navigator, "clipboard", { value: undefined })
      );
      const first = button(page, "first-section");
      await link(page, "first-section").hover();
      await first.click();
      await expect(first.locator("svg")).toHaveClass(/\blucide-clipboard-x\b/);
      await expect(status(page)).toHaveText("Could not copy the link to 1. First section");
    });

    // The announcement is cleared well after it has been spoken, so a reader
    // moving through the panel later meets no stale "Copied link to …". Each
    // copy, before the clear or after it, puts a new node in the live region,
    // which is what has it announced again.
    test("outline-copy-link-status-clears", async ({ page }) => {
      const CLEAR_MS = 10_000;
      const TEXT = "Copied link to 2. Second section";
      await status(page).evaluate((region) => {
        const w = window as unknown as { added: number };
        w.added = 0;
        new MutationObserver((records) => {
          for (const r of records) w.added += r.addedNodes.length;
        }).observe(region, { childList: true, subtree: true });
      });
      const added = () => page.evaluate(() => (window as unknown as { added: number }).added);
      // The page's timers run on the test's clock from here.
      await page.clock.install();
      const second = button(page, "second-section");
      await link(page, "second-section").hover();
      await second.click();
      await expect(status(page)).toHaveText(TEXT);
      await expect.poll(added).toBe(1);

      // The same link again before the clear: the same words, a new node.
      await page.clock.runFor(CLEAR_MS - 1000);
      await expect(status(page)).toHaveText(TEXT);
      await second.click();
      await expect.poll(added).toBe(2);
      await expect(status(page)).toHaveText(TEXT);

      // The clear counts from the latest copy.
      await page.clock.runFor(CLEAR_MS - 1000);
      await expect(status(page)).toHaveText(TEXT);
      await page.clock.runFor(2000);
      await expect(status(page)).toHaveText("");

      // A copy after the clear is announced as before.
      await second.click();
      await expect(status(page)).toHaveText(TEXT);
      await expect.poll(added).toBe(3);
    });

    test("outline-copy-link-contrast", async ({ page }) => {
      // At least 3:1 against the panel whenever the icon shows (WCAG 1.4.11),
      // and the button's own ground is the panel's, so a long last line under
      // it is covered rather than overprinted.
      const measure = (control: Locator) =>
        control.evaluate((btn) => {
          const canvas = document.createElement("canvas").getContext("2d")!;
          const rgba = (colour: string) => {
            canvas.clearRect(0, 0, 1, 1);
            canvas.fillStyle = colour;
            canvas.fillRect(0, 0, 1, 1);
            return Array.from(canvas.getImageData(0, 0, 1, 1).data);
          };
          let ground = [255, 255, 255];
          for (let el = btn.parentElement; el; el = el.parentElement) {
            const bg = rgba(getComputedStyle(el).backgroundColor);
            if (bg[3] > 0) {
              ground = bg.slice(0, 3);
              break;
            }
          }
          const lum = (rgb: number[]) => {
            const f = (c: number) => {
              const s = c / 255;
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            };
            return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
          };
          const style = getComputedStyle(btn);
          const [hi, lo] = [lum(rgba(style.color)), lum(ground)].sort((x, y) => y - x);
          return {
            opacity: style.opacity,
            contrast: (hi + 0.05) / (lo + 0.05),
            sameGround: rgba(style.backgroundColor).slice(0, 3).join() === ground.join(),
          };
        });
      const second = button(page, "second-section");
      for (const scheme of ["light", "dark"]) {
        if (scheme === "dark") {
          await page.evaluate(() => document.documentElement.classList.add("dark"));
        }
        // Shown by hovering the entry, then hovered itself.
        await link(page, "second-section").hover();
        const entryHover = await measure(second);
        await second.hover();
        const ownHover = await measure(second);
        for (const [state, m] of Object.entries({ entryHover, ownHover })) {
          expect(m.opacity, `${scheme} ${state}`).toBe("1");
          expect(m.contrast, `${scheme} ${state}`).toBeGreaterThanOrEqual(3);
          expect(m.sameGround, `${scheme} ${state} ground`).toBe(true);
        }
        await page.mouse.move(0, 0);
      }
    });

    test("outline-copy-link-rtl", async ({ page }) => {
      // The button sits at the entry's inline end: the right edge in LTR, the
      // left edge in the right-to-left edition, with the active-entry rule on
      // the opposite side.
      // By class, not role name: the RTL edition translates the label.
      const ends = async () => {
        const first = page.locator(".qe-outline ul a").first();
        const a = (await first.boundingBox())!;
        const b = (await first.locator("+ button").boundingBox())!;
        const rule = await first.evaluate((el) => {
          const s = getComputedStyle(el);
          return { left: s.borderLeftWidth, right: s.borderRightWidth };
        });
        return {
          left: Math.round(b.x - a.x),
          right: Math.round(a.x + a.width - (b.x + b.width)),
          rule,
        };
      };
      const ltr = await ends();
      expect(ltr.right).toBe(0);
      expect(ltr.left).toBeGreaterThan(0);
      expect(ltr.rule).toEqual({ left: "3px", right: "0px" });
      const rtlBase = `http://localhost:${process.env.RTL_PORT || "3113"}`;
      await page.goto(`${rtlBase}/`, { waitUntil: "domcontentloaded" });
      await settle(page);
      const rtl = await ends();
      expect(rtl.left).toBe(0);
      expect(rtl.right).toBe(ltr.left);
      expect(rtl.rule).toEqual({ left: "0px", right: "3px" });
    });

    // The deployed shape: a static host redirects `/features` to `/features/`,
    // and the copied URL keeps the slash the reader is on.
    test("outline-copy-link-static", async ({ page }) => {
      const staticBase = `http://localhost:${process.env.STATIC_PORT || "3114"}`;
      await page.goto(`${staticBase}/features`, { waitUntil: "domcontentloaded" });
      await settle(page);
      expect(page.url()).toBe(`${staticBase}/features/`);
      await link(page, "code").hover();
      await button(page, "code").click();
      await expect(status(page)).toHaveText("Copied link to Code");
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        `${staticBase}/features/#code`
      );
    });
  });
});

/**
 * Below 1280px the margin column is hidden, and the outline is a button on
 * the toolbar that opens the same list as a menu. One of the two at every
 * width, never both: the tests above work the panel, these the button.
 */
test.describe("On this page menu", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const rtlBase = `http://localhost:${process.env.RTL_PORT || "3113"}`;
  const button = (page: Page) => page.getByRole("button", { name: "On this page" });
  const menu = (page: Page) => page.locator("nav.qe-outline-menu");
  const panel = (page: Page) => page.locator("nav.qe-outline");
  const entry = (page: Page, id: string) => menu(page).locator(`a[href$="#${id}"]`);
  // What assistive technology is offered: a closed menu and a hidden panel
  // have no role, so this counts only what is shown.
  const navs = (page: Page) => page.getByRole("navigation", { name: "On this page" });

  /** Opens `url`, in a 1100px window on desktop and at the phone's own size. */
  async function visit(page: Page, url: string, width = 1100) {
    if (test.info().project.name === "desktop-chrome") {
      await page.setViewportSize({ width, height: 800 });
    }
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await settle(page);
  }

  const scrollTo = (page: Page, id: string) =>
    page.evaluate((i) => {
      const top = document.getElementById(i)!.getBoundingClientRect().top + window.scrollY - 100;
      window.scrollTo({ top, behavior: "instant" });
    }, id);

  test("outline-menu-or-panel", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own widths");
    await visit(page, `${noThebeBase}/outline`, 1279);
    await expect(button(page)).toBeVisible();
    await expect(panel(page)).toBeHidden();
    await expect(navs(page)).toHaveCount(0);
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(navs(page)).toHaveCount(1);

    // The window grows with the menu open: the panel replaces it.
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toBeHidden();
    await expect(panel(page)).toBeVisible();
    await expect(navs(page)).toHaveCount(1);

    // It was closed, not only hidden with its button.
    await page.setViewportSize({ width: 1279, height: 800 });
    await expect(button(page)).toHaveAttribute("aria-expanded", "false");
    await expect(menu(page)).toBeHidden();
  });

  test("outline-menu-choose", async ({ page }) => {
    await visit(page, `${noThebeBase}/outline`);
    await expect(button(page)).toHaveAttribute("aria-expanded", "false");
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(button(page)).toHaveAttribute("aria-expanded", "true");
    await expect(button(page)).toHaveAttribute("aria-controls", (await menu(page).getAttribute("id"))!);
    // The panel's entries, sections alone at the top of the page, and links
    // only: "Copy link to section" stays with the panel.
    await expect(menu(page)).toMatchAriaSnapshot(`
      - navigation "On this page":
        - list:
          - /children: equal
          - listitem:
            - link "1. First section"
          - listitem:
            - link "2. Second section"
          - listitem:
            - link "3. Last section"
    `);
    await expect(menu(page).locator("a")).toHaveCount(7);
    await expect(menu(page).locator("button")).toHaveCount(0);

    await entry(page, "second-section").click();
    await expect(menu(page)).toBeHidden();
    await expect(page).toHaveURL(/#second-section$/);
    // The heading comes to rest clear of the 50px toolbar, and has focus, so
    // Tab carries on from the section.
    const heading = page.locator("#second-section");
    const top = async () => (await heading.boundingBox())!.y;
    await expect.poll(top).toBeLessThanOrEqual(120);
    expect(await top()).toBeGreaterThanOrEqual(50);
    await expect(heading).toBeFocused();

    // Opened again, it marks where the reader is.
    await button(page).click();
    await expect(menu(page).locator('a[aria-current="location"]')).toHaveCount(1);
    await expect(entry(page, "second-section")).toHaveAttribute("aria-current", "location");

    // An address that does not decode, as a bare % leaves it, still closes it.
    await entry(page, "last-section").evaluate((a) => a.setAttribute("href", "#50%"));
    await menu(page).locator("a").last().click();
    await expect(menu(page)).toBeHidden();
    await expect(page.locator("#last-section")).toBeFocused();
  });

  test("outline-menu-follows-the-reader", async ({ page }) => {
    await visit(page, `${noThebeBase}/outline`);
    // In a subsection: it is marked, and its branch alone is open.
    await scrollTo(page, "first-subsection");
    await button(page).click();
    await expect(entry(page, "first-subsection")).toHaveAttribute("aria-current", "location");
    await expect(entry(page, "first-subsection")).toHaveCSS("font-weight", "600");
    await expect(entry(page, "a-level-four-subsection")).toBeVisible();
    await expect(entry(page, "second-subsection")).toBeVisible();
    await page.keyboard.press("Escape");
    await scrollTo(page, "second-section");
    await button(page).click();
    await expect(entry(page, "second-section")).toHaveAttribute("aria-current", "location");
    await expect(entry(page, "first-subsection")).toBeHidden();
  });

  test("outline-menu-dismiss", async ({ page }) => {
    await visit(page, `${noThebeBase}/outline`);
    // Escape, from the button and from inside: focus is on the button after.
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toHaveAttribute("aria-expanded", "false");
    await expect(button(page)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(entry(page, "first-section")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toBeFocused();
    // Focus handed back is not a reader asking what the button is.
    await expect(page.getByRole("tooltip")).toHaveCount(0);

    // Escape after a click on the menu's own padding.
    await button(page).click();
    await menu(page).click({ position: { x: 3, y: 3 } });
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toBeFocused();

    // A click on the page, below the menu.
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await page.mouse.click(5, 700);
    await expect(menu(page)).toBeHidden();

    // The button again.
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await button(page).click();
    await expect(menu(page)).toBeHidden();

    // The contents drawer: one or the other.
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await page.getByRole("button", { name: "Table of contents" }).click();
    await expect(page.locator(".qe-toc")).toBeVisible();
    await expect(menu(page)).toBeHidden();
  });

  // Safari does not focus a button that is clicked; Chromium does not where
  // `mousedown` is cancelled. At icon width, where the button has a tooltip.
  test("outline-menu-dismiss-without-click-focus", async ({ page }) => {
    await visit(page, `${noThebeBase}/outline`, 767);
    await button(page).evaluate((el) => el.addEventListener("mousedown", (e) => e.preventDefault()));
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(button(page)).toBeFocused();
    await page.waitForTimeout(1000);
    await expect(page.getByRole("tooltip")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).toBeFocused();
  });

  test("outline-menu-keyboard", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "a keyboard");
    await visit(page, `${noThebeBase}/outline`);
    // The entries follow the button in the tab order.
    await button(page).focus();
    await page.keyboard.press("Enter");
    for (const id of ["first-section", "second-section", "last-section"]) {
      await page.keyboard.press("Tab");
      await expect(entry(page, id)).toBeFocused();
    }
    // Past the last one, focus is on the toolbar again and the menu is gone.
    await page.keyboard.press("Tab");
    await expect(menu(page)).toBeHidden();
    await expect(button(page)).not.toBeFocused();

    await button(page).focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await expect(menu(page)).toBeHidden();
    await expect(page.locator("#first-section")).toBeFocused();

    // Search opens over the page by its shortcut: the menu gives way.
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(menu(page)).toBeHidden();
  });

  test("outline-menu-navigation", async ({ page }) => {
    await visit(page, "/features");
    // A marker a full page load would lose: these are client-side.
    await page.evaluate(() => document.documentElement.setAttribute("data-same-document", ""));
    await page.getByRole("button", { name: "Table of contents" }).click();
    await page.locator(".qe-toc").getByRole("link", { name: "Fancy ordered lists" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Fancy ordered lists" })).toBeVisible();
    await settle(page);
    await button(page).click();
    // The new page's entries, not the last one's.
    await expect(menu(page).locator("a")).toHaveText(["Inside a prf directive"]);
    // Leaving the page with the menu open.
    await page.goBack();
    await expect(page.getByRole("heading", { level: 1, name: "Features" })).toBeVisible();
    await expect(menu(page)).toBeHidden();
    await settle(page);
    await button(page).click();
    await expect(menu(page).locator("a").first()).toHaveText("Mathematics");
    await expect(page.locator("html")).toHaveAttribute("data-same-document", "");
  });

  // An icon on phones and the label from 768px, where it fits beside every
  // control the toolbar can carry: hence the page that has them all.
  test("outline-menu-button-label", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own widths");
    await visit(page, "/toolbar-full", 767);
    const label = button(page).locator(".qe-outline-button__label");
    await expect(label).toBeHidden();
    await expect(button(page)).toHaveAccessibleName("On this page");
    const icon = (await button(page).boundingBox())!;
    expect(icon.width).toBeCloseTo(20, 0);
    expect(icon.height).toBeCloseTo(20, 0);
    await button(page).hover();
    await expect(page.getByRole("tooltip")).toHaveText("On this page");
    // In steps: the tooltip allows the pointer a way over to itself, and
    // closes at a move outside that.
    await page.mouse.move(500, 500, { steps: 10 });
    await expect(page.getByRole("tooltip")).toHaveCount(0);

    await page.setViewportSize({ width: 768, height: 800 });
    await expect(page.locator("#qe-compute-slot")).toBeVisible();
    await expect(label).toBeVisible();
    // Whole, not cut short.
    expect(await label.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    expect((await button(page).boundingBox())!.height).toBeCloseTo(34, 0);
    // The label says it, so there is no tooltip.
    await button(page).hover();
    await page.waitForTimeout(1000);
    await expect(page.getByRole("tooltip")).toHaveCount(0);
  });

  test("outline-menu-placement", async ({ page }, testInfo) => {
    const phone = testInfo.project.name === "mobile-chrome";
    for (const url of [`${noThebeBase}/outline`, `${rtlBase}/`]) {
      await visit(page, url);
      const width = page.viewportSize()!.width;
      await button(page).click();
      await expect(menu(page)).toBeVisible();
      const at = (await button(page).boundingBox())!;
      const box = (await menu(page).boundingBox())!;
      expect(box.y, `${url}: below the 50px toolbar`).toBeGreaterThanOrEqual(50);
      if (phone) {
        // The screen's width, less 12px a side.
        expect(box.x, url).toBeCloseTo(12, 0);
        expect(box.width, url).toBeCloseTo(width - 24, 0);
      } else {
        // 380px wide, from the button's inline start.
        expect(box.width, url).toBeCloseTo(380, 0);
        const [edge, from] =
          url === `${rtlBase}/` ? [box.x + box.width, at.x + at.width] : [box.x, at.x];
        expect(edge, url).toBeCloseTo(from, 0);
      }
      const row = (await menu(page).locator("a").first().boundingBox())!;
      expect(row.height, url).toBeCloseTo(phone ? 44 : 34, 0);
    }

    // Never taller than the window: it scrolls, and opens showing the entry
    // the reader is in.
    await visit(page, `${noThebeBase}/outline`);
    await page.setViewportSize({ width: page.viewportSize()!.width, height: 150 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await button(page).click();
    await expect(entry(page, "last-section")).toHaveAttribute("aria-current", "location");
    await expect(entry(page, "last-section")).toBeInViewport({ ratio: 0.9 });
    const box = (await menu(page).boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(150);
  });

  // The theme's dark surfaces and light blue, not the light mode's.
  test("outline-menu-dark", async ({ page }, testInfo) => {
    await page.addInitScript(() => localStorage.setItem("myst:theme", "dark"));
    await visit(page, `${noThebeBase}/outline`);
    await expect(page.locator("html")).toHaveClass(/dark/);
    const [white, ground, lightBlue] = ["rgb(255, 255, 255)", "rgb(34, 34, 34)", "rgb(108, 182, 255)"];
    await expect(button(page)).toHaveCSS("color", white);
    const labelled = testInfo.project.name === "desktop-chrome";
    if (labelled) {
      await expect(button(page)).toHaveCSS("background-color", ground);
      await expect(button(page)).toHaveCSS("border-top-color", "rgb(166, 166, 166)");
    }
    await button(page).click();
    await expect(button(page)).toHaveCSS("color", lightBlue);
    if (labelled) await expect(button(page)).toHaveCSS("border-top-color", lightBlue);
    await expect(menu(page)).toHaveCSS("background-color", ground);
    await expect(menu(page)).toHaveCSS("border-top-color", "rgb(68, 68, 68)");
    await expect(entry(page, "second-section")).toHaveCSS("color", white);
    await page.keyboard.press("Escape");
    await scrollTo(page, "second-section");
    await button(page).click();
    await expect(entry(page, "second-section")).toHaveCSS("color", lightBlue);
  });

  test("outline-menu-absent-without-popover", async ({ page }) => {
    await page.addInitScript(() => {
      delete (HTMLElement.prototype as Partial<HTMLElement>).popover;
    });
    await visit(page, `${noThebeBase}/outline`);
    // The outline is built, so the button would be too.
    await expect(panel(page).locator("a")).not.toHaveCount(0);
    await expect(page.locator(".qe-outline-button")).toHaveCount(0);
    await expect(page.locator("#qe-outline-slot")).toBeHidden();
  });

  test("outline-menu-absent-without-sections", async ({ page }) => {
    await visit(page, "/more-actions");
    await expect(page.getByRole("heading", { level: 1, name: "More actions" })).toBeVisible();
    await expect(page.locator(".qe-outline-button")).toHaveCount(0);
    // Its empty list item takes no gap.
    await expect(page.locator("#qe-outline-slot")).toBeHidden();
  });

  test("outline-menu-not-printed", async ({ page }) => {
    await visit(page, `${noThebeBase}/outline`);
    await button(page).click();
    await expect(menu(page)).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(menu(page)).toBeHidden();
    await expect(page.locator(".qe-outline-button")).toBeHidden();
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("outline-menu-absent-without-javascript", async ({ page }) => {
      if (test.info().project.name === "desktop-chrome") {
        await page.setViewportSize({ width: 1100, height: 800 });
      }
      await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("link", { name: "Home" })).toBeVisible();
      await expect(page.locator(".qe-outline-button")).toHaveCount(0);
      await expect(page.locator("#qe-outline-slot")).toBeHidden();
    });
  });

  // Every control the toolbar can carry, on one page (toolbar-full.ipynb),
  // and the right-to-left edition, at the default font size and the larger
  // one, which scales the gaps and the logo: all inside the window, none
  // over another.
  test("toolbar-fits", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own widths");
    for (const large of [false, true]) {
      for (const url of ["/toolbar-full", `${rtlBase}/`]) {
        await visit(page, url);
        if (large) {
          await page.evaluate(() => localStorage.setItem("quantecon:font-size", "large"));
          await page.reload({ waitUntil: "domcontentloaded" });
          await settle(page);
        }
        if (url === "/toolbar-full") {
          // Each slot is hidden while it is empty.
          for (const slot of ["#qe-compute-slot", ".qe-downloads-slot", ".qe-launch-slot", ".qe-language-slot"]) {
            await expect(page.locator(`.qe-toolbar ${slot}`), slot).toBeVisible();
          }
          // As wide as with a kernel connected: three buttons in place of one.
          await page.locator("#qe-compute-slot").evaluate((el) => (el.style.minWidth = "4.25rem"));
        }
        for (const width of [360, 390, 767, 768, 1024, 1279]) {
          await page.setViewportSize({ width, height: 800 });
          await expect(button(page)).toBeVisible();
          const where = `${url} at ${width}px${large ? ", larger text" : ""}`;
          const controls = await page.locator(".qe-toolbar").evaluate((toolbar) =>
            [...toolbar.querySelectorAll("a, button")]
              .filter((el) => el.getClientRects().length > 0)
              .map((el) => {
                const { left, right } = el.getBoundingClientRect();
                return { name: el.getAttribute("aria-label") ?? el.textContent, left, right };
              })
              .sort((a, b) => a.left - b.left)
          );
          expect(controls.length, where).toBeGreaterThanOrEqual(8);
          expect(controls[0].left, where).toBeGreaterThanOrEqual(0);
          expect(controls.at(-1)!.right, where).toBeLessThanOrEqual(width);
          for (const [i, control] of controls.slice(1).entries()) {
            const before = controls[i];
            expect(
              control.left,
              `${where}: ${control.name} is clear of ${before.name}`
            ).toBeGreaterThanOrEqual(before.right);
          }
        }
      }
    }
  });
});

test.describe("Meta/SEO and notebook output", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const meta = (page: Page, sel: string) => page.locator(`head meta[${sel}]`);

  // The OpenGraph / Twitter tags app/seo.ts adds to upstream's article set
  // (and upstream's `twitter:creator`), on a lecture page. The no-thebe fixture
  // declares `site_url`, `twitter`, both logo URLs and `current_language`;
  // nothing here depends on the page having a thumbnail.
  test("social-meta", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    const expectTag = async (sel: string, content: string | RegExp) =>
      expect(meta(page, sel)).toHaveAttribute("content", content);
    await expectTag('property="og:type"', "website");
    await expectTag('property="og:site_name"', "QE Theme No-Thebe Fixture");
    // The trailing-slash form, which is the URL the build actually serves.
    await expectTag('property="og:url"', "https://example.org/notebook/");
    await expectTag('property="og:image"', "https://assets.example.org/qe-og-logo.png");
    await expectTag('property="og:locale"', "en_US");
    await expectTag('name="twitter:site"', "@quantecon");
    await expectTag('name="twitter:creator"', "@quantecon");
    await expectTag('name="twitter:card"', "summary");
    await expectTag('name="twitter:image"', "https://assets.example.org/qe-twitter-logo.png");
    // Replaced, not duplicated: one og:image, one twitter:card.
    await expect(meta(page, 'property="og:image"')).toHaveCount(1);
    await expect(meta(page, 'name="twitter:card"')).toHaveCount(1);

    // The canonical link, from the same `site_url` and the same builder as
    // og:url, so the two agree on every page.
    const canonical = page.locator('head link[rel="canonical"]');
    await expect(canonical).toHaveCount(1);
    await expect(canonical).toHaveAttribute("href", "https://example.org/notebook/");
    // The home page's canonical is the site root, not the index slug's URL.
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await expect(page.locator('head link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://example.org/"
    );
  });

  // sitemap.xml and robots.txt take the same `site_url` as the canonical link,
  // not the request's own origin (on a static build, the renderer's), and list
  // pages in the trailing-slash form: every entry is its page's canonical href.
  test("sitemap-and-robots-from-site-url", async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    const sitemap = await (await request.get(`${noThebeBase}/sitemap.xml`)).text();
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual([
      "https://example.org/",
      "https://example.org/notebook/",
      "https://example.org/outline/",
    ]);
    expect(sitemap).toContain('href="https://example.org/sitemap_style.xsl"');
    for (const path of ["/", "/notebook"]) {
      await page.goto(`${noThebeBase}${path}`, { waitUntil: "domcontentloaded" });
      const canonical = await page.locator('head link[rel="canonical"]').getAttribute("href");
      expect(locs, `the sitemap lists ${path} by its canonical href`).toContain(canonical);
    }
    const robots = await (await request.get(`${noThebeBase}/robots.txt`)).text();
    expect(robots).toMatch(/^Sitemap: https:\/\/example\.org\/sitemap\.xml$/m);
  });

  // A site that sets no `site_url` emits neither, as Sphinx emits nothing
  // without `html_baseurl`. The main fixture sets none.
  test("no-canonical-without-site-url", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await expect(page.locator('head link[rel="canonical"]')).toHaveCount(0);
    await expect(meta(page, 'property="og:url"')).toHaveCount(0);
  });

  // `<link rel="prev">` / `<link rel="next">` through both page routes, on the
  // fixture whose toc numbers its titles: the home page (routes/_index.tsx)
  // and a lecture page (routes/$.tsx) each name a numbered neighbour, and the
  // number comes only from the project headings the route passes (the footer
  // links drop it). The titles are the contents sidebar's labels; outline.md
  // stays top-level and unnumbered. The notebook's prev is the home page,
  // titled with the project's title rather than intro.md's own heading. Hrefs
  // stay root-relative although this fixture sets `site_url`. The main
  // fixture's links, and that each href loads without a redirect, are checked
  // on the static build (static.spec.ts).
  test("prev-next-numbered", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    const NOTEBOOK = { href: "/notebook/", title: "1. Notebook outputs" };
    const HOME = { href: "/", title: "QuantEcon Theme — No-Thebe Fixture" };
    const OUTLINE = { href: "/outline/", title: "Outline page" };
    const cases = [
      { path: "/", prev: undefined, next: NOTEBOOK },
      { path: "/notebook", prev: HOME, next: OUTLINE },
      { path: "/outline", prev: NOTEBOOK, next: undefined },
    ];
    for (const { path, prev, next } of cases) {
      await page.goto(`${noThebeBase}${path}`, { waitUntil: "domcontentloaded" });
      for (const [rel, expected] of Object.entries({ prev, next })) {
        const link = page.locator(`head link[rel="${rel}"]`);
        if (!expected) {
          await expect(link, `no ${rel} on ${path}`).toHaveCount(0);
          continue;
        }
        await expect(link, `one ${rel} on ${path}`).toHaveCount(1);
        await expect(link, `${rel} href on ${path}`).toHaveAttribute("href", expected.href);
        await expect(link, `${rel} title on ${path}`).toHaveAttribute("title", expected.title);
      }
    }
  });

  // A cell's stderr stream is folded behind a "Code warnings" disclosure,
  // closed by default; stdout in the same cell stays visible. A native
  // <details>, so it holds in the server-rendered HTML too.
  test("stderr-collapsed", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const fold = page.locator("details.qe-stderr");
    await expect(fold).toHaveCount(1);
    await expect(fold).not.toHaveAttribute("open", "");
    await expect(fold.locator("summary")).toContainText("Code warnings");
    await expect(fold.locator("pre.jupyter-error")).toBeHidden();
    // The output, not the source cell that also carries the string.
    await expect(
      page.locator("pre.jupyter-output", { hasText: "and a normal line on stdout, left visible" })
    ).toBeVisible();
    await fold.locator("summary").click();
    await expect(fold.locator("pre.jupyter-error")).toBeVisible();
    await expect(fold.locator("pre.jupyter-error")).toContainText("a deliberate warning on stderr");
  });

  // Plot outputs are centred in the content column, as they are on the lecture
  // sites; an inline figure narrower than the column would otherwise sit
  // against its left edge. On the thebe-enabled fixture, whose notebook.ipynb
  // carries the stored `image/png` cell -- the no-thebe copy does not.
  test("output-image-centred", async ({ page }, testInfo) => {
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    const box = await page.evaluate(() => {
      const img = document.querySelector('[data-name="outputs-container"] img');
      if (!img) return null;
      const container = img.closest('[data-name="outputs-container"]')!;
      const i = img.getBoundingClientRect();
      const c = container.getBoundingClientRect();
      return {
        left: i.left - c.left,
        right: c.right - i.right,
        imageWidth: i.width,
        containerWidth: c.width,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      };
    });
    expect(box, "the fixture notebook should render an image output").not.toBeNull();
    // Never wider than the column it sits in, at either viewport.
    expect(box!.imageWidth).toBeLessThanOrEqual(box!.containerWidth + 1);
    // The same 1px allowance as the gaps below: both widths are integers
    // rounded from sub-pixel layout, so a page that fits exactly can still
    // report one more pixel of scrollWidth than clientWidth. The two values are
    // returned rather than a boolean so a failure names them -- and the sweep
    // across 1280/1300/1328px in `outline-within-viewport` is what actually
    // guards page overflow; this is a sanity check on the page holding an image.
    expect(box!.scrollWidth, "no horizontal page overflow").toBeLessThanOrEqual(
      box!.clientWidth + 1
    );
    if (testInfo.project.name === "desktop-chrome") {
      // Desktop has room to spare, so the gaps must match.
      expect(box!.left).toBeGreaterThan(1);
      expect(Math.abs(box!.left - box!.right)).toBeLessThanOrEqual(1);
    }
    // Text outputs are untouched: images are centred, as are narrow tables
    // (output-table-centred), but a stream stays flush left.
    const stream = await page.evaluate(() => {
      const pre = document.querySelector('[data-name="outputs-container"] pre');
      if (!pre) return null;
      const container = pre.closest('[data-name="outputs-container"]')!;
      return pre.getBoundingClientRect().left - container.getBoundingClientRect().left;
    });
    expect(stream, "the fixture notebook should render a text output").not.toBeNull();
    expect(Math.abs(stream!)).toBeLessThanOrEqual(1);
  });

  // A DataFrame output narrower than its box is centred, as on the lecture
  // sites; a wider one keeps its start edge and scrolls inside its own box. The
  // no-thebe notebook carries one of each as pandas renders them, a
  // `text/html` DataFrame drawn in the browser, and a plain HTML table that
  // sets its own `margin-left: 0`, which the theme must leave flush left. Gaps
  // are measured against the scroller's content box: JupyterLab pads it on the
  // right by 20px, so the narrow table sits 10px left of the column's centre.
  test("output-table-centred", async ({ page }) => {
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const table = (code: string) =>
      page
        .locator(".myst-jp-nb-block", { has: page.locator("pre", { hasText: code }) })
        .locator("table");
    const measure = (t: Locator) =>
      t.evaluate((el) => {
        const box = el.closest(".jp-OutputArea-output")!;
        const b = box.getBoundingClientRect();
        const s = getComputedStyle(box);
        const r = el.getBoundingClientRect();
        return {
          left: r.left - (b.left + parseFloat(s.paddingLeft)),
          right: b.right - parseFloat(s.paddingRight) - r.right,
          scrollWidth: box.scrollWidth,
          clientWidth: box.clientWidth,
          overflowX: s.overflowX,
        };
      });
    const narrow = table("narrow = pd.DataFrame");
    const wide = table("wide = pd.DataFrame");
    await expect(narrow).toBeVisible();
    await expect(wide).toBeVisible();

    const n = await measure(narrow);
    expect(n.left, "the narrow table has room on both sides").toBeGreaterThan(1);
    expect(Math.abs(n.left - n.right)).toBeLessThanOrEqual(1);

    const w = await measure(wide);
    expect(Math.abs(w.left), "the wide table starts at its box's edge").toBeLessThanOrEqual(1);
    expect(w.scrollWidth, "the wide table overflows its box").toBeGreaterThan(w.clientWidth);
    // Overflowing is not scrolling: an `overflow-x: hidden` box would pass the
    // check above, and would take a scrollLeft from script too, but a reader
    // could not scroll it.
    expect(["auto", "scroll"], "the wide table's box scrolls").toContain(w.overflowX);
    const pageWidth = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(pageWidth.scrollWidth, "no horizontal page overflow").toBeLessThanOrEqual(
      pageWidth.clientWidth + 1
    );

    // An author's own margin is kept: only pandas' tables are re-centred, so a
    // plain table with `margin-left: 0` stays at its box's start edge.
    const own = await measure(table("from IPython.display import HTML"));
    expect(Math.abs(own.left), "a table's own margin-left: 0 is kept").toBeLessThanOrEqual(1);
    expect(own.right, "the flush-left table is narrower than its box").toBeGreaterThan(1);

    // A text output in the same notebook stays flush left.
    const stream = page.locator('[data-name="outputs-container"] pre', {
      hasText: "hello from a stream output",
    });
    const offset = await stream.evaluate(
      (pre) =>
        pre.getBoundingClientRect().left -
        pre.closest('[data-name="outputs-container"]')!.getBoundingClientRect().left
    );
    expect(Math.abs(offset)).toBeLessThanOrEqual(1);
  });
});

// A Plotly chart stored in a notebook is drawn under `myst start`, on the
// fixture's hidden plotly.ipynb page; see tests/visual/plotly-chart.ts.
// static.spec.ts checks the static build.
test.describe("Plotly output", () => {
  test("plotly-chart-drawn", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await expectPlotlyDrawn(page, "/plotly");
  });
});

test.describe("Site options reach the theme", () => {
  // The CLI validates `site.options` against template.yml and DROPS every key
  // the template does not declare, so a theme that reads an undeclared option
  // silently runs on its default. These assert, end to end, that a declared
  // site-wide option arrives: the fixture sets `twitter` and `favicon` in
  // myst.yml.in. The page-level path (`site:` in a page's frontmatter) is
  // covered by the `history-open` snapshot above, whose "Last changed" control
  // exists only because features.md's `git_metadata` block survives
  // validation.
  test("site-options", async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    // `twitter:creator`, which upstream's article meta emits from the option.
    // What is asserted here is only that the declared option reached the theme
    // at all; the rest of the social set, `twitter:site` included, is asserted
    // in "social-meta".
    await expect(page.locator('head meta[name="twitter:creator"]')).toHaveAttribute(
      "content",
      "@quantecon"
    );
    // `favicon` is a `file` option: the CLI copies the fixture's PNG into the
    // build and the theme serves it at /favicon.ico. Match on the bytes, not
    // just the status -- the mystmd default favicon is also a 200.
    const served = await request.get("/favicon.ico");
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toContain("image/png");
    const fs = await import("node:fs");
    const fixture = fs.readFileSync("tests/visual/fixture/cc-by-sa-4.0-80x15.png");
    expect(Buffer.from(await served.body()).equals(fixture)).toBe(true);
    // And the default when the option is unset (the no-thebe fixture): the
    // QuantEcon lectures favicon. It lives under public/logos/, not at
    // public/favicon.ico, where a static file would shadow the route and the
    // option with it.
    const noThebe = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
    const fallback = await request.get(`${noThebe}/favicon.ico`);
    expect(fallback.status()).toBe(200);
    expect(fallback.headers()["content-type"]).toContain("image/png");
    const lectures = fs.readFileSync("public/logos/lectures-favicon.png");
    expect(Buffer.from(await fallback.body()).equals(lectures)).toBe(true);
  });
});

/**
 * The `persistent_sidebar` option (components/persistentDrawer.ts), set in
 * `fixture-no-thebe` and unset in the main fixture. From 1314px wide the
 * drawer reopens on the next page if the reader left it open, and only its
 * toggle, Escape or a dialog close it; narrower, it is the default
 * light-dismissed drawer. Every test starts with empty storage.
 */
test.describe("Persistent contents drawer", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const KEY = "quantecon:sidebar";
  const WIDE = { width: 1440, height: 900 };
  const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEY);
  const toggle = (page: Page) => page.getByRole("button", { name: "Table of contents" });
  // The drawer's state the moment it can be read, before any slide could end.
  const atRest = (page: Page) =>
    page.locator(".qe-toc").evaluate((drawer) => ({
      open: drawer.matches(":popover-open"),
      left: drawer.getBoundingClientRect().left,
      sliding: drawer.getAnimations().length,
    }));

  test("persistent-drawer-restored-on-next-page", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own wide viewport");
    await page.setViewportSize(WIDE);
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator(".qe-toc");
    // Opened by the reader, the drawer still slides in.
    await drawer.evaluate((el) =>
      el.addEventListener("transitionrun", () => el.setAttribute("data-slid", ""), { once: true })
    );
    await toggle(page).click();
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute("data-slid", "");
    expect(await stored(page)).toBe("open");
    await drawer.getByRole("link", { name: "Outline page" }).click();
    await page.waitForURL(/\/outline$/);
    await expect(drawer).toBeVisible();
    // A full page load, as every navigation is on a static build: open from
    // the first paint, with no slide running. The client bundle never loads,
    // so this is the inline script's doing, not the hook's at hydration.
    await page.route(/\.m?js(\?|$)/, (route) => route.abort());
    await page.reload({ waitUntil: "domcontentloaded" });
    expect(await atRest(page)).toEqual({ open: true, left: 0, sliding: 0 });
  });

  test("persistent-drawer-reveals-current-page", async ({ page }, testInfo) => {
    // Restored open on a full page load, as on a static build, the drawer
    // still scrolls to the current page's entry: its `toggle` fired while the
    // page was parsing, before the reveal's listener, so the reveal also runs
    // at mount on an open drawer. Each entry is pushed a viewport apart, as in
    // drawer-current-page-in-view, once the page has parsed.
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own wide viewport");
    await page.setViewportSize(WIDE);
    await page.addInitScript((key) => {
      localStorage.setItem(key, "open");
      document.addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = ".qe-toc nav > p, .qe-toc nav li { margin-block-end: 100vh !important; }";
        document.head.append(style);
      });
    }, KEY);
    await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator(".qe-toc");
    await expect(drawer).toBeVisible();
    const current = drawer.locator('[aria-current="page"]');
    await expect(current).toContainText("Outline page");
    await expect
      .poll(
        () =>
          current.evaluate((a) => {
            const d = a.closest(".qe-toc")!;
            const top = d.getBoundingClientRect().top + d.clientTop;
            const r = a.getBoundingClientRect();
            return r.top >= top - 1 && r.bottom <= top + d.clientHeight + 1;
          }),
        { message: "the marked entry is within the drawer's visible area" }
      )
      .toBe(true);
    expect(await drawer.evaluate((d) => d.scrollTop), "the drawer scrolled").toBeGreaterThan(0);
  });

  test("persistent-drawer-stays-open-while-reading", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own wide viewport");
    await page.setViewportSize(WIDE);
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await page.evaluate((key) => localStorage.setItem(key, "open"), KEY);
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator(".qe-toc");
    await expect(drawer).toBeVisible();
    // A click, then a text selection, in the article: light dismiss would
    // close the drawer at either.
    const paragraph = page.locator("main p", { hasText: "does not set" });
    await paragraph.click();
    const box = (await paragraph.boundingBox())!;
    await page.mouse.move(box.x + 4, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();
    expect((await page.evaluate(() => String(getSelection()))).length).toBeGreaterThan(5);
    await expect(drawer).toBeVisible();
    expect(await stored(page)).toBe("open");
    // Escape closes it, and that is remembered.
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    expect(await stored(page)).toBe("closed");
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(drawer).toBeHidden();
    // So does the toggle.
    await toggle(page).click();
    await expect(drawer).toBeVisible();
    await toggle(page).click();
    await expect(drawer).toBeHidden();
    expect(await stored(page)).toBe("closed");
  });

  // Restored on load, the drawer never had an invoker, and the browser keeps
  // no element to return focus to from a manual popover in any case.
  test("persistent-drawer-escape-returns-focus", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own wide viewport");
    await page.setViewportSize(WIDE);
    await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
    await page.evaluate((key) => localStorage.setItem(key, "open"), KEY);
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator(".qe-toc");
    await expect(drawer).toBeVisible();
    const inDrawer = () => drawer.evaluate((el) => el.contains(document.activeElement));
    for (let presses = 0; presses < 40 && !(await inDrawer()); presses++) {
      await page.keyboard.press("Tab");
    }
    expect(await inDrawer()).toBe(true);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(toggle(page)).toBeFocused();
  });

  test("persistent-drawer-reopens-after-search", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own wide viewport");
    await page.setViewportSize(WIDE);
    // Two pages of the same route, so the drawer stays mounted between them.
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator(".qe-toc");
    await toggle(page).click();
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(drawer).toBeHidden();
    // Closed by the dialog, not by the reader: not remembered, so the page
    // the reader picks in search opens with the drawer in place.
    expect(await stored(page)).toBe("open");
    await page.keyboard.type("Outline page");
    const result = dialog.getByRole("link", { name: /Outline page/ });
    await result.first().click();
    await page.waitForURL(/\/outline(#.*)?$/);
    await expect(dialog).toBeHidden();
    await expect(drawer).toBeVisible();
  });

  // The width is where the open drawer stops covering the body column, from
  // either side: re-measure, and move PERSISTENT_DRAWER_QUERY with it, if this
  // fails after a change to the drawer's width or the page grid.
  test("persistent-drawer-threshold", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own viewports");
    const drawer = page.locator(".qe-toc");
    await page.setViewportSize({ width: 1313, height: 900 });
    await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
    await page.evaluate((key) => localStorage.setItem(key, "open"), KEY);
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(drawer).toBeHidden();
    await expect(drawer).toHaveAttribute("popover", "auto");
    await page.setViewportSize({ width: 1314, height: 900 });
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(drawer).toBeVisible();
    await expect(drawer).toHaveAttribute("popover", "manual");
    const h1 = page.locator("main h1").first();
    const ltr = { drawer: (await drawer.boundingBox())!, h1: (await h1.boundingBox())! };
    expect(ltr.drawer.x + ltr.drawer.width).toBeLessThanOrEqual(ltr.h1.x);
    // RTL: the drawer opens from the right. That fixture leaves the option
    // unset, so open it by hand; the geometry is the same either way.
    await page.goto(`http://localhost:${process.env.RTL_PORT || "3113"}/`, {
      waitUntil: "domcontentloaded",
    });
    await settle(page);
    await toggle(page).click();
    await expect(page.getByText("Contents", { exact: true })).toBeInViewport({ ratio: 1 });
    const heading = page.locator("main h2").first();
    const rtl = { drawer: (await drawer.boundingBox())!, heading: (await heading.boundingBox())! };
    expect(rtl.drawer.x).toBeGreaterThanOrEqual(rtl.heading.x + rtl.heading.width);
  });

  // Both projects: Pixel 5 here is a phone, and the desktop project's 1280px
  // is under the threshold too.
  test("persistent-drawer-light-dismissed-when-narrow", async ({ page }) => {
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await page.evaluate((key) => localStorage.setItem(key, "open"), KEY);
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator(".qe-toc");
    await expect(drawer).toBeHidden();
    await toggle(page).click();
    await expect(page.getByText("Contents", { exact: true })).toBeInViewport({ ratio: 1 });
    // Outside the drawer, which is narrower than either viewport.
    const viewport = page.viewportSize()!;
    await page.mouse.click(viewport.width - 8, viewport.height - 100);
    await expect(drawer).toBeHidden();
  });

  test("persistent-drawer-unset", async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own wide viewport");
    // The option reaches the theme from myst.yml: only the fixture that sets
    // it serves the drawer's inline script.
    expect(await (await request.get(`${noThebeBase}/`)).text()).toContain(KEY);
    expect(await (await request.get("/")).text()).not.toContain(KEY);
    await page.setViewportSize(WIDE);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const before = await page.evaluate(() => Object.keys(localStorage).sort());
    const drawer = page.locator(".qe-toc");
    await toggle(page).click();
    await expect(drawer).toBeVisible();
    // A click in the article still light-dismisses it.
    await page.mouse.click(WIDE.width / 2, WIDE.height / 2);
    await expect(drawer).toBeHidden();
    await toggle(page).click();
    await expect(drawer).toBeVisible();
    await toggle(page).click();
    await expect(drawer).toBeHidden();
    expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual(before);
    // A value left by a site that sets the option changes nothing here.
    await page.evaluate((key) => localStorage.setItem(key, "open"), KEY);
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(drawer).toBeHidden();
    await expect(drawer).toHaveAttribute("popover", "auto");
  });

  test("persistent-drawer-storage-throws", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "sets its own wide viewport");
    // Only this key throws: the colour-theme hook upstream reads its own key
    // unguarded, so a wholly blocked localStorage fails before the drawer.
    await page.addInitScript((key) => {
      for (const name of ["getItem", "setItem"] as const) {
        const original = Storage.prototype[name] as (...args: string[]) => unknown;
        Storage.prototype[name] = function (this: Storage, ...args: string[]) {
          if (args[0] === key) throw new DOMException("blocked", "SecurityError");
          return original.apply(this, args);
        } as never;
      }
    }, KEY);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize(WIDE);
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator(".qe-toc");
    await expect(drawer).toBeHidden();
    await toggle(page).click();
    await expect(drawer).toBeVisible();
    await toggle(page).click();
    await expect(drawer).toBeHidden();
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(drawer).toBeHidden();
    expect(errors).toEqual([]);
  });
});

/**
 * `hide_toc` and `hide_search`, each set under `site:` in the frontmatter of a
 * page of the no-thebe fixture (hide-toc.md, hide-search.md). Both pages are
 * hidden toc entries, so no other test sees them. Each test then follows the
 * toolbar's Home link, a client-side navigation to a page without the option,
 * where the control is back, and returns with Back: the value is read per
 * page, not once per load.
 */
test.describe("Layout options", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const tocToggle = (page: Page) => page.getByRole("button", { name: "Table of contents" });
  const searchButton = (page: Page) => page.getByRole("button", { name: "Search" });
  const home = (page: Page) => page.getByRole("link", { name: "Home", exact: true });

  test("hide-toc", async ({ page }) => {
    const url = `${noThebeBase}/hide-toc`;
    const title = page.getByRole("heading", { level: 1, name: "Contents drawer hidden" });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await settle(page);
    // The right page: a 404 has no drawer either.
    await expect(title).toBeVisible();
    await expect(tocToggle(page)).toHaveCount(0);
    await expect(page.locator("#qe-toc")).toHaveCount(0);
    // The toggle's list item goes too, so no gap is left before Home.
    expect(
      await home(page)
        .locator("xpath=ancestor::li[1]")
        .evaluate((li) => li.previousElementSibling === null)
    ).toBe(true);
    // Only the drawer: the search control stays.
    await expect(searchButton(page)).toBeVisible();
    // Left out of the server render, not removed after hydration.
    const html = await (await page.request.get(url)).text();
    expect(html).not.toContain('popovertarget="qe-toc"');
    expect(html).not.toContain('id="qe-toc"');

    await home(page).click();
    await expect(page).toHaveURL(`${noThebeBase}/`);
    await expect(tocToggle(page)).toBeVisible();
    await expect(page.locator("#qe-toc")).toHaveCount(1);

    await page.goBack();
    await expect(title).toBeVisible();
    await expect(tocToggle(page)).toHaveCount(0);
    await expect(page.locator("#qe-toc")).toHaveCount(0);
  });

  test("hide-search", async ({ page }) => {
    const url = `${noThebeBase}/hide-search`;
    const title = page.getByRole("heading", { level: 1, name: "Search hidden" });
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(title).toBeVisible();
    await expect(searchButton(page)).toHaveCount(0);
    // Only search: the contents drawer stays.
    await expect(tocToggle(page)).toBeVisible();
    const html = await (await page.request.get(url)).text();
    expect(html).not.toContain("myst-search-bar");

    // On a page without the option the control and its shortcut work, which
    // also shows the app has hydrated before the shortcut is tried below.
    // (Upstream binds Ctrl+K, Cmd+K only on a Mac user agent.)
    await home(page).click();
    await expect(page).toHaveURL(`${noThebeBase}/`);
    await expect(searchButton(page)).toBeVisible();
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Back on the page with the option, the shortcut opens nothing: the
    // listener belongs to the control and goes with it. Both modifiers, so
    // the result does not hang on the platform the user agent reports.
    await page.goBack();
    await expect(title).toBeVisible();
    await expect(searchButton(page)).toHaveCount(0);
    await page.keyboard.press("Control+k");
    await page.keyboard.press("Meta+k");
    // An absence: give a dialog the time it takes to mount on the page above.
    await page.waitForTimeout(500);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  // Both pages are `hidden: true` toc entries. myst lists them under the site
  // manifest's `hiddenPages` rather than `pages`, which the drawer and the
  // landing-page contents (ProjectTOC.tsx) are built from, so neither shows
  // them.
  test("hidden-pages-unlisted", async ({ page }) => {
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const drawer = page.locator("#qe-toc");
    const contents = page.getByRole("navigation", { name: "Table of contents" });
    // Both list the fixture's other pages, so an empty list cannot pass.
    await expect(drawer).toContainText("Outline page");
    await expect(contents).toContainText("Outline page");
    for (const title of ["Contents drawer hidden", "Search hidden"]) {
      await expect(drawer).not.toContainText(title);
      await expect(contents).not.toContainText(title);
    }
    await expect(page.locator('a[href*="hide-toc"], a[href*="hide-search"]')).toHaveCount(0);
  });
});

/**
 * The site footer. The lecture builds print the licence notice on every page
 * with no condition around it, so the theme renders it as a default;
 * `site.parts.footer` replaces that default, which is how a site states
 * different terms. The theme's credit, "A theme by" and QuantEcon's logo,
 * follows either, on every site.
 *
 * The main fixture declares the part (its footer.md carries the badge as an
 * image); `fixture-no-thebe` declares none, so it exercises the default, and
 * `fixture-rtl` exercises the default in a right-to-left edition.
 */
test.describe("Site footer", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const rtlBase = `http://localhost:${process.env.RTL_PORT || "3113"}`;
  const LICENSE_HREF = "https://creativecommons.org/licenses/by-sa/4.0/";
  // The default's inline badge, by its own viewBox.
  const BADGE = 'svg[viewBox="0 0 80 15"]';
  /** The theme's credit, one link, by its accessible name. */
  const credit = (page: Page) =>
    page
      .locator(".qe-site-footer")
      .getByRole("link", { name: "A theme by QuantEcon (opens in a new tab)", exact: true });
  /** MyST's credit after it, "Made with MyST", by its accessible name. */
  const madeWithMyst = (page: Page) =>
    page.locator(".qe-site-footer").getByRole("link", { name: "Made with MyST (opens in a new tab)", exact: true });
  /** The four colours of QuantEcon's mark, left to right (packages/common/logo.ts). */
  const BRAND = ["rgb(210, 86, 100)", "rgb(255, 200, 54)", "rgb(109, 174, 92)", "rgb(22, 101, 173)"];
  /**
   * Where the credit sits: below every other paragraph in the footer, and one
   * paragraph margin below the last of them (14.4px, the footer's spacing
   * between paragraphs), not two.
   */
  const creditPlace = (footer: Locator) =>
    footer.evaluate((el) => {
      const line = el.querySelector(".qe-site-footer__credit")!.closest("p")!;
      const others = [...el.querySelectorAll("p")].filter((p) => p !== line);
      const last = others[others.length - 1];
      const top = line.getBoundingClientRect().top;
      return {
        below: others.every((p) => top >= p.getBoundingClientRect().bottom),
        gap: top - last.getBoundingClientRect().bottom,
        rhythm: parseFloat(getComputedStyle(last).marginBottom),
      };
    });

  test("default-footer-without-part", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    const footer = page.locator(".qe-site-footer");
    await expect(footer).toHaveCount(1);
    await expect(footer).toContainText(
      "This work is licensed under a Creative Commons Attribution-ShareAlike 4.0 International."
    );
    await expect(credit(page)).toHaveCount(1);
    const place = await creditPlace(footer);
    expect(place.below, "the credit is the footer's last line").toBe(true);
    expect(place.gap, "one paragraph margin above the credit").toBeCloseTo(place.rhythm, 0);
    // The badge is drawn inline: nothing is fetched from licensebuttons.net,
    // and there is no root-absolute asset path to 404 under a sub-path.
    const badge = footer.locator(`a[href="${LICENSE_HREF}"] ${BADGE}`);
    await expect(badge).toHaveCount(1);
    await expect(badge.locator("title")).toHaveText("Creative Commons License");
    await expect(footer.locator("img")).toHaveCount(0);
  });

  test("declared-part-replaces-default", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    const footer = page.locator(".qe-site-footer");
    await expect(footer).toHaveCount(1);
    await expect(footer.locator('img[alt="Creative Commons License"]')).toHaveCount(1);
    // The default's licence notice gives way to the part's. Matched on the
    // badge itself, not on `svg`: myst-to-react hangs its own external-link
    // icon off the part's link.
    await expect(footer.locator(BADGE)).toHaveCount(0);
    // The theme's credit still follows, once, below the part's last line.
    await expect(credit(page)).toHaveCount(1);
    const place = await creditPlace(footer);
    expect(place.below, "the credit sits below the part").toBe(true);
    expect(place.gap, "one paragraph margin above the credit").toBeCloseTo(place.rhythm, 0);
  });

  // "A theme by" and QuantEcon's logo, as the manual and book themes draw it:
  // one link to quantecon.org, in a new tab, named in full; the logo 22px
  // tall and hidden from assistive technology, its bars in the brand's
  // colours and its wordmark in the words' colour; a 24px pointer target.
  // With a footer part, with the default, and in a right-to-left edition,
  // where the fixed English keeps its order.
  for (const [label, base, path] of [
    ["part", "", "/features"],
    ["default", noThebeBase, "/"],
    ["rtl", rtlBase, "/"],
  ] as const) {
    test(`theme-credit-${label}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
      await page.goto(`${base}${path}`, { waitUntil: "domcontentloaded" });
      const link = credit(page);
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAttribute("href", "https://quantecon.org");
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /\bnoreferrer\b/);
      await expect(link).toHaveAttribute("dir", "ltr");
      await expect(link).toHaveAttribute("lang", "en");
      const words = link.locator(".qe-site-footer__credit-words");
      await expect(words).toHaveText("A theme by");
      const logo = link.locator("svg");
      await expect(logo).toHaveAttribute("aria-hidden", "true");
      const box = (await logo.boundingBox())!;
      expect(box.height).toBeCloseTo(22, 0);
      expect(box.width).toBeCloseTo(123, 0);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(24);
      expect((await words.boundingBox())!.x, "the words come before the logo").toBeLessThan(box.x);
      const fills = await logo
        .locator(":scope > g[fill]")
        .evaluateAll((gs) => gs.map((g) => getComputedStyle(g).fill));
      expect(fills.slice(0, 4)).toEqual(BRAND);
      const wordmark = await logo.locator(":scope > g").last().evaluate((g) => getComputedStyle(g).fill);
      const footerText = await page.locator(".qe-site-footer").evaluate((el) => getComputedStyle(el).color);
      expect(await words.evaluate((el) => getComputedStyle(el).color), "the words in the footer's text colour").toBe(footerText);
      expect(wordmark, "the wordmark in the words' colour").toBe(footerText);
      // The rest of the name is not shown.
      expect((await link.locator(".sr-only").boundingBox())!.width).toBeLessThanOrEqual(1);
      // Under the pointer the words and the wordmark take the footer's link
      // colour (#00436f in light).
      await link.hover();
      await expect(words).toHaveCSS("color", "rgb(0, 67, 111)");
      await expect
        .poll(() => logo.locator(":scope > g").last().evaluate((g) => getComputedStyle(g).fill))
        .toBe("rgb(0, 67, 111)");
      // In dark mode, where links turn 600, the credit keeps the footer's
      // weight and its text colour.
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      const foot = page.locator(".qe-site-footer");
      const style = (l: Locator) => l.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).fontWeight]);
      expect(await style(words), "dark: the footer's colour and weight").toEqual(await style(foot));
      // And under the pointer, the footer's dark link colour (blue-300).
      await link.hover();
      await expect(words).toHaveCSS("color", "rgb(147, 197, 253)");
      if (label === "rtl") await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

      // Then MyST's credit, on the same line after a middot: a plain text
      // link to MyST's page for it, in a new tab, fixed English, no logo; the
      // footer's colour and weight, its link colour and an underline under
      // the pointer, in both modes; a 24px pointer target.
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.documentElement.classList.remove("dark"));
      const made = madeWithMyst(page);
      await expect(made).toHaveCount(1);
      await expect(made).toHaveAttribute("href", "https://mystmd.org/made-with-myst");
      await expect(made).toHaveAttribute("target", "_blank");
      await expect(made).toHaveAttribute("rel", /\bnoreferrer\b/);
      await expect(made).toHaveAttribute("lang", "en");
      await expect(made).toHaveAttribute("dir", "ltr");
      await expect(made.locator("svg, img")).toHaveCount(0);
      const sep = page.locator(".qe-site-footer__sep");
      await expect(sep).toHaveText("·");
      await expect(sep).toHaveAttribute("aria-hidden", "true");
      await expect(made).toHaveCSS("color", footerText);
      await expect(made).toHaveCSS("text-decoration-line", "none");
      expect((await made.boundingBox())!.height).toBeGreaterThanOrEqual(24);
      expect((await made.locator(".sr-only").boundingBox())?.width ?? 0).toBeLessThanOrEqual(1);
      const [c, m] = [(await link.boundingBox())!, (await made.boundingBox())!];
      expect(Math.abs(m.y + m.height / 2 - (c.y + c.height / 2)), "on the credit's line").toBeLessThan(1);
      if (label === "rtl") expect(m.x + m.width, "after the credit, leftwards").toBeLessThan(c.x);
      else expect(m.x, "after the credit").toBeGreaterThan(c.x + c.width);
      await made.hover();
      await expect(made).toHaveCSS("color", "rgb(0, 67, 111)");
      await expect(made).toHaveCSS("text-decoration-line", "underline");
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.documentElement.classList.add("dark"));
      expect(await style(made), "dark: the footer's colour and weight").toEqual(await style(foot));
      await made.hover();
      await expect(made).toHaveCSS("color", "rgb(147, 197, 253)");
    });
  }

  // On a phone the two credits do not fit one line, so MyST's goes on a line
  // of its own under QuantEcon's, at the same edge (the left, or the right in
  // a right-to-left edition), without the middot.
  for (const [label, base] of [
    ["ltr", noThebeBase],
    ["rtl", rtlBase],
  ] as const) {
    test(`theme-credit-narrow-${label}`, async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop-chrome", "sets its own viewport");
      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      const [c, m] = [(await credit(page).boundingBox())!, (await madeWithMyst(page).boundingBox())!];
      expect(m.y, "under the credit").toBeGreaterThanOrEqual(c.y + c.height - 1);
      if (label === "rtl") expect(Math.abs(m.x + m.width - (c.x + c.width)), "at the right edge").toBeLessThan(1);
      else expect(Math.abs(m.x - c.x), "at the left edge").toBeLessThan(1);
      await expect(page.locator(".qe-site-footer__sep")).toBeHidden();
      // The same 1px allowance as the page-overflow check above: both widths
      // are integers rounded from sub-pixel layout.
      const { scrollWidth, clientWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(scrollWidth, "no horizontal page overflow").toBeLessThanOrEqual(clientWidth + 1);
    });
  }

  // What the reader sees is the declared colour composited at the footer's
  // opacity on the panel behind it, so that is what is measured, in both
  // modes: 4.5:1, the floor for the footer's 14.4px normal-weight text. The
  // declared values alone would pass and mislead.
  test("footer-contrast", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const measure = () =>
      page.evaluate(() => {
        const parse = (c: string) => {
          const m = c.match(/rgba?\(([^)]+)\)/)!;
          const [r, g, b, a = "1"] = m[1].split(/[\s,/]+/).filter(Boolean);
          return { rgb: [Number(r), Number(g), Number(b)], a: Number(a) };
        };
        const footer = document.querySelector(".qe-site-footer") as HTMLElement;
        // The default has no text link of its own, so a probe stands in for a
        // footer part's link; the credit, in the text colour, is measured too.
        let link = footer.querySelector("a.qe-probe-link") as HTMLElement | null;
        if (!link) {
          link = document.createElement("a");
          link.className = "qe-probe-link";
          link.setAttribute("href", "#");
          link.textContent = "probe";
          footer.appendChild(link);
        }
        const credit = footer.querySelector(".qe-site-footer__credit-words") as HTMLElement;
        // The nearest painted ancestor is the ground the fade composites onto.
        let ground = [255, 255, 255];
        for (let el = footer.parentElement; el; el = el.parentElement) {
          const bg = parse(getComputedStyle(el).backgroundColor);
          if (bg.a > 0) {
            ground = bg.rgb;
            break;
          }
        }
        const opacity = Number(getComputedStyle(footer).opacity);
        const lum = (rgb: number[]) => {
          const f = (c: number) => {
            const s = c / 255;
            return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
          };
          return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
        };
        const contrast = (colour: string) => {
          const fg = parse(colour).rgb.map((c, i) =>
            Math.round(opacity * c + (1 - opacity) * ground[i])
          );
          const [hi, lo] = [lum(fg), lum(ground)].sort((x, y) => y - x);
          return (hi + 0.05) / (lo + 0.05);
        };
        return {
          opacity,
          text: contrast(getComputedStyle(footer).color),
          link: contrast(getComputedStyle(link).color),
          credit: contrast(getComputedStyle(credit).color),
        };
      });
    const light = await measure();
    expect(light.opacity).toBeCloseTo(0.7, 5);
    expect(light.text, "light text, composited").toBeGreaterThanOrEqual(4.5);
    expect(light.link, "light link, composited").toBeGreaterThanOrEqual(4.5);
    expect(light.credit, "light credit, composited").toBeGreaterThanOrEqual(4.5);
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const dark = await measure();
    expect(dark.text, "dark text, composited").toBeGreaterThanOrEqual(4.5);
    expect(dark.link, "dark link, composited").toBeGreaterThanOrEqual(4.5);
    expect(dark.credit, "dark credit, composited").toBeGreaterThanOrEqual(4.5);
  });
});

/**
 * "Download PDF" prints the page, and the browser's print dialog saves it as a
 * PDF. It is on every page: the main fixture declares no downloads. Each test
 * counts `window.print()` calls in place of opening the dialog. The print
 * tests check what reaches the paper, under print media.
 */
test.describe("Download PDF", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { printCalls: number };
      w.printCalls = 0;
      window.print = () => {
        w.printCalls += 1;
      };
    });
  });
  const printCalls = (page: Page) =>
    page.evaluate(() => (window as unknown as { printCalls: number }).printCalls);

  // Desktop: on the toolbar, with its tooltip. Phone: in "More actions", and
  // the open menu does not print with the page.
  test("download-pdf", async ({ page }, testInfo) => {
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    let control = page.getByRole("button", { name: "Download PDF" });
    if (testInfo.project.name === "mobile-chrome") {
      await expect(control).toHaveCount(0);
      await page.getByRole("button", { name: "More actions" }).click();
      await expect(page.getByRole("menu")).toBeVisible();
      // In the menu it is a menu item, as the menu's other entries are.
      control = page.getByRole("menuitem", { name: "Download PDF" });
    } else {
      await expect(control).toBeVisible();
      await control.hover();
      await expect(page.getByRole("tooltip")).toHaveText("Download PDF");
    }
    await control.click();
    expect(await printCalls(page)).toBe(1);
    if (testInfo.project.name === "mobile-chrome") {
      await page.emulateMedia({ media: "print" });
      await expect(page.getByRole("menu")).toBeHidden();
    }
  });

  // The button prints through `window.print()`, so with no script to run it
  // the server-rendered button would do nothing: it is not shown.
  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("download-pdf-hidden-without-javascript", async ({ page }, testInfo) => {
      test.skip(
        testInfo.project.name !== "desktop-chrome",
        "on the toolbar only from md; the phone's menu needs JavaScript to open"
      );
      await page.goto("/features", { waitUntil: "domcontentloaded" });
      const control = page.getByRole("button", { name: "Download PDF", includeHidden: true });
      // Rendered, so `toBeHidden` is not passing on a missing button.
      await expect(control).toHaveCount(1);
      await expect(control).toBeHidden();
      // Its slot goes with it, so no empty item takes a gap on the toolbar,
      // and the rest of the toolbar stays (this page has no downloads, so
      // the control before it is the contrast toggle).
      await expect(page.locator("li.qe-print-slot")).toBeHidden();
      await expect(page.getByRole("button", { name: "Change contrast" })).toBeVisible();
    });
  });

  test.describe("on a tablet", () => {
    test.use({ viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true });

    test("download-pdf-tablet", async ({ page }, testInfo) => {
      test.skip(testInfo.project.name !== "desktop-chrome", "emulates its own tablet");
      await page.goto("/features", { waitUntil: "domcontentloaded" });
      await settle(page);
      await page.getByRole("button", { name: "Download PDF" }).tap();
      expect(await printCalls(page)).toBe(1);
    });
  });

  // Paper is white: a reader in the dark scheme prints in the light one, from
  // the button or from the browser, and is back in the dark after.
  test("print-in-light", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "one viewport is enough");
    await page.addInitScript(() => localStorage.setItem("myst:theme", "dark"));
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    const html = page.locator("html");
    await expect(html).toHaveClass(/\bdark\b/);
    await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
    await expect(html).toHaveClass(/\blight\b/);
    await expect(html).not.toHaveClass(/\bdark\b/);
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(html).toHaveClass(/\bdark\b/);
    await expect(html).not.toHaveClass(/\blight\b/);
  });

  // On screen a list of more than fifteen references stops there, with a
  // "Show all" button. `window.print()` sends `beforeprint` and takes the page
  // as it is when that returns; the stand-in here does the same, and counts.
  test("print-every-reference", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "one viewport is enough");
    await page.goto(`${noThebeBase}/many-references`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const entries = page.locator(".myst-bibliography-item");
    await expect(entries).toHaveCount(15);
    await page.evaluate(() => {
      window.print = () => {
        window.dispatchEvent(new Event("beforeprint"));
        const printed = document.querySelectorAll(".myst-bibliography-item").length;
        document.documentElement.dataset.printed = String(printed);
        window.dispatchEvent(new Event("afterprint"));
      };
    });
    await page.getByRole("button", { name: "Download PDF" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-printed", "16");
    await expect(entries).toHaveCount(15);
  });

  test("print-is-the-content", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "print media; one viewport is enough");
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    // The drawer open and a tooltip showing: neither may reach the paper.
    const drawer = page.locator(".qe-toc");
    await page.getByRole("button", { name: "Table of contents" }).click();
    await expect(drawer).toBeVisible();
    await page.getByRole("button", { name: "Download PDF" }).hover();
    await expect(page.getByRole("tooltip")).toHaveText("Download PDF");
    const outline = page.locator("nav.qe-outline");
    const backToTop = page.locator(".qe-back-to-top");
    await expect(outline).toHaveCount(1);
    await expect(backToTop).toHaveCount(1);

    await page.emulateMedia({ media: "print" });
    await expect(page.getByRole("button", { name: "Table of contents" })).toBeHidden();
    await expect(page.getByRole("link", { name: "Home" })).toBeHidden();
    await expect(drawer).toBeHidden();
    await expect(outline).toBeHidden();
    await expect(backToTop).toBeHidden();
    await expect(page.getByRole("tooltip")).toBeHidden();
    // The content prints, the site footer with it.
    await expect(page.getByRole("heading", { level: 1, name: "Features" })).toBeVisible();
    await expect(page.locator("pre", { hasText: "import numpy as np" })).toBeVisible();
    await expect(page.locator(".katex-display").first()).toBeVisible();
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.locator(".qe-site-footer")).toBeVisible();
  });

  // A line that scrolls on screen would be cut off on paper.
  test("print-wraps-long-lines", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "print media; one viewport is enough");
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const blocks = page.locator(".article pre, .article .myst-code-body");
    const overflowing = () =>
      blocks.evaluateAll((all) => all.filter((el) => el.scrollWidth > el.clientWidth + 1).length);
    expect(await overflowing(), "the fixture should have a too-long line").toBeGreaterThan(0);
    await page.emulateMedia({ media: "print" });
    expect(await overflowing()).toBe(0);
  });
});

/**
 * Content typography set against the 18px prose: code at 16px / 20px on
 * source and stored output alike, callout bodies at 16px with no compounding
 * when nested, and one solid resting underline on both content-link classes.
 * Computed styles rather than pixels: each of these sits inside the 1%
 * snapshot budget.
 */
test.describe("Content typography", () => {
  const size = (page: Page, selector: string) =>
    page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = getComputedStyle(el);
      return { fontSize: s.fontSize, lineHeight: s.lineHeight };
    }, selector);

  test("code-block-size", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    // A plain fence takes the non-executable branch, with no border class.
    // myst-to-react marks the executable branch with a left border coloured
    // by the `myst-link-underline` token (blue-400 in light mode).
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    const fence = await size(page, ".myst-code:not(.border-l-myst-link-underline) pre");
    expect(fence, "features.md renders a plain fence").not.toBeNull();
    expect(fence).toEqual({ fontSize: "16px", lineHeight: "20px" });
    // A notebook cell takes the executable branch; its stored text output is
    // rendered by @myst-theme/jupyter in a div of its own.
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    const cell = await size(page, ".myst-code.border-l-myst-link-underline pre");
    expect(cell, "the fixture notebook renders an executable cell").not.toBeNull();
    expect(cell).toEqual({ fontSize: "16px", lineHeight: "20px" });
    const output = await size(page, ".myst-jp-safe-output-text");
    expect(output, "the fixture notebook renders a text output").not.toBeNull();
    expect(output).toEqual({ fontSize: "16px", lineHeight: "20px" });
  });

  test("callout-size", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    expect((await size(page, ".article"))?.fontSize, "prose").toBe("18px");
    // Admonition and exercise bodies and headers, and the note nested in the
    // exercise, which must not step down a second time.
    for (const sel of [
      ".myst-admonition",
      ".myst-admonition-header",
      ".myst-exercise",
      ".myst-exercise-header",
      ".myst-exercise .myst-admonition",
      ".myst-exercise .myst-admonition-header",
    ]) {
      const s = await size(page, sel);
      expect(s, sel).not.toBeNull();
      expect(s!.fontSize, sel).toBe("16px");
    }
    await page.goto("/lists", { waitUntil: "domcontentloaded" });
    await settle(page);
    for (const sel of [".myst-proof", ".myst-proof-header"]) {
      const s = await size(page, sel);
      expect(s, sel).not.toBeNull();
      expect(s!.fontSize, sel).toBe("16px");
    }
  });

  test("link-states-and-preview-glyph", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const decoration = (selector: string) =>
      page.evaluate((sel) => {
        const a = document.querySelector(sel);
        if (!a) return null;
        const s = getComputedStyle(a);
        const after = getComputedStyle(a, "::after");
        return {
          line: s.textDecorationLine,
          style: s.textDecorationStyle,
          color: s.color,
          decorationColor: s.textDecorationColor,
          afterContent: after.content,
          afterImage: after.backgroundImage,
        };
      }, selector);
    // intro.md: a cross-reference (`.hover-link`, which opens a preview) and
    // an external link (`.link`) in the same section, plus a footnote marker
    // (`sup.hover-link`, not an anchor).
    const xref = ".article a.hover-link";
    const plain = ".article a.link";
    for (const sel of [xref, plain]) {
      const d = await decoration(sel);
      expect(d, sel).not.toBeNull();
      expect(d!.line, `${sel} at rest`).toBe("none");
      expect(d!.style, sel).toBe("solid");
      expect(d!.color, sel).toBe("rgb(0, 114, 188)");
      expect(d!.decorationColor, sel).toBe("rgb(0, 114, 188)");
    }
    // Only the previewable link carries the glyph: a word joiner with the
    // icon painted behind it. The plain link and the footnote marker do not.
    const glyph = await decoration(xref);
    expect(glyph!.afterContent).toBe('"\u2060"');
    expect(glyph!.afterImage).toMatch(/^url\("data:image\/svg\+xml/);
    for (const sel of [plain, ".article sup.hover-link"]) {
      const d = await decoration(sel);
      expect(d, sel).not.toBeNull();
      expect(d!.afterContent, `${sel} has no glyph`).toBe("none");
    }
    // Keyboard focus underlines in the hover colour. Focus is moved off and
    // back with the keyboard so `:focus-visible` matches in every engine.
    await page.locator(xref).focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    expect(await page.evaluate((sel) => document.activeElement?.matches(sel), xref)).toBe(true);
    const focused = await decoration(xref);
    expect(focused!.line, "focused").toBe("underline");
    expect(focused!.style, "focused").toBe("solid");
    expect(focused!.color, "focused").toBe("rgb(0, 73, 121)");
    expect(focused!.decorationColor, "focused").toBe("rgb(0, 73, 121)");
    // A footnote marker's focusable element is the HashLink anchor inside
    // the sup, so the sup's underline keys on `:has(:focus-visible)`
    // (styles/quantecon.css); the same keyboard dance makes it deterministic.
    const supAnchor = ".article sup.hover-link a";
    await page.locator(supAnchor).focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    expect(await page.evaluate((sel) => document.activeElement?.matches(sel), supAnchor)).toBe(true);
    const supFocused = await decoration(".article sup.hover-link");
    expect(supFocused!.line, "footnote marker, inner anchor focused").toBe("underline");
    // Pointer hover draws the same underline. `.first()`: the footer part
    // renders a second `a.link`.
    await page.locator(plain).first().hover();
    const hovered = await decoration(plain);
    expect(hovered!.line, "hovered").toBe("underline");
    expect(hovered!.color, "hovered").toBe("rgb(0, 73, 121)");
    // Dark mode: white text, white glyph, and still no resting underline.
    // Drop the pointer and the keyboard focus first so both links are at rest.
    await page.mouse.move(0, 0);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const dark = await decoration(xref);
    expect(dark!.line, "dark, at rest").toBe("none");
    expect(dark!.color, "dark").toBe("rgb(255, 255, 255)");
    // cssnano shortens the baked stroke to `%23fff` in the built sheet.
    expect(dark!.afterImage, "dark glyph").toMatch(/stroke='%23fff(fff)?'/);
  });
});

/**
 * Copying maths. KaTeX renders each expression twice, as MathML for screen
 * readers and as HTML for the eye, so the browser's own copy pastes both.
 * The theme's copy handler (packages/common/copyMath.ts) puts each
 * expression on the clipboard once, as its TeX: `$…$` inline and `$$…$$`
 * for display maths. Each test makes a selection, presses the real copy
 * shortcut, and reads what a later copy listener saw as well as what reached
 * the clipboard.
 */
test.describe("Copying maths", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const rtlBase = `http://localhost:${process.env.RTL_PORT || "3113"}`;
  const EULER = "$e^{i\\pi} + 1 = 0$";
  const SENTENCE =
    `Some prose with emphasis, inline code, and an inline equation ${EULER}.` +
    " Here is a link and a footnote reference.[1]";
  const count = (text: string, part: string) => text.split(part).length - 1;

  type Copied = { prevented: boolean; plain: string; html: string };

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    // A listener on window runs after the handler on document, so it sees
    // what the handler put on the clipboard and whether it took over the copy.
    await page.addInitScript(() => {
      const copies: Copied[] = [];
      (window as unknown as { copies: Copied[] }).copies = copies;
      window.addEventListener("copy", (event) => {
        copies.push({
          prevented: event.defaultPrevented,
          plain: event.clipboardData?.getData("text/plain") ?? "",
          html: event.clipboardData?.getData("text/html") ?? "",
        });
      });
    });
  });

  /**
   * Run `select` in the page, press the copy shortcut, and return what the
   * copy event carried, the clipboard's text afterwards, and whether the
   * selection was left as it was.
   */
  async function copy(page: Page, select: () => void) {
    await page.evaluate(select);
    const before = await page.evaluate(() => getSelection()!.toString());
    await page.evaluate(() => navigator.clipboard.writeText("(not copied)"));
    const seen = await page.evaluate(
      () => (window as unknown as { copies: Copied[] }).copies.length
    );
    await page.keyboard.press("ControlOrMeta+C");
    await page.waitForFunction(
      (n) => (window as unknown as { copies: Copied[] }).copies.length > n,
      seen
    );
    return page.evaluate(async (before) => {
      const copies = (window as unknown as { copies: Copied[] }).copies;
      return {
        ...copies[copies.length - 1],
        clipboard: await navigator.clipboard.readText(),
        selectionKept: getSelection()!.toString() === before,
      };
    }, before);
  }

  // Selections, run in the page. The intro paragraph with Euler's identity:
  const sentence = () => {
    const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
      el.textContent!.startsWith("Some prose")
    )!;
    getSelection()!.selectAllChildren(p);
  };

  test("inline-sentence", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const copied = await copy(page, sentence);
    expect(copied.prevented, "the handler takes over the copy").toBe(true);
    expect(copied.plain).toBe(SENTENCE);
    expect(copied.clipboard, "what reaches the clipboard").toBe(SENTENCE);
    // Neither rendering of the expression: no MathML 𝜋, no HTML π.
    expect(copied.clipboard).not.toMatch(/[π\u{1d70b}]/u);
    expect(copied.selectionKept, "the user's selection is not widened").toBe(true);
  });

  // A selection that starts or ends part-way through an expression copies the
  // whole expression, never a fragment of its glyphs.
  test("partial-expression", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const startInside = await copy(page, () => {
      const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("Some prose")
      )!;
      // From the `=` glyph to the end of the paragraph.
      const rel = p.querySelector(".katex-html .mrel")!;
      getSelection()!.setBaseAndExtent(rel.firstChild!, 0, p, p.childNodes.length);
    });
    expect(startInside.plain).toBe(`${EULER}. Here is a link and a footnote reference.[1]`);
    expect(startInside.clipboard).toBe(startInside.plain);
    expect(startInside.selectionKept).toBe(true);

    const endInside = await copy(page, () => {
      const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("Some prose")
      )!;
      // From "prose" to the middle of the `+` glyph.
      const bin = p.querySelector(".katex-html .mbin")!;
      getSelection()!.setBaseAndExtent(p.firstChild!, 5, bin.firstChild!, 1);
    });
    expect(endInside.plain).toBe(
      `prose with emphasis, inline code, and an inline equation ${EULER}`
    );
    expect(endInside.clipboard).toBe(endInside.plain);
    expect(endInside.selectionKept).toBe(true);
  });

  // Blocks keep their line breaks, as the browser's own copy lays them out: a
  // blank line after a paragraph and a single break after a heading.
  test("multi-paragraph", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const copied = await copy(page, () => {
      const ps = Array.from(document.querySelectorAll(".article p"));
      const from = ps.find((el) => el.textContent!.startsWith("This is a"))!;
      const to = ps.find((el) => el.textContent!.startsWith("Some prose"))!;
      getSelection()!.setBaseAndExtent(from, 0, to, to.childNodes.length);
    });
    expect(copied.plain).toBe(
      "This is a visual-regression fixture for the QuantEcon MyST theme. It exercises" +
        " the main rendering surfaces so we can diff the theme across versions.\n\n" +
        `A section\n${SENTENCE}`
    );
    expect(copied.clipboard).toBe(copied.plain);
  });

  // Display maths as `$$…$$` on lines of its own, without the equation
  // numbers beside it: "(2)" appears once, from the cross-reference.
  test("display", async ({ page }) => {
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    const INTEGRAL = "$$\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}$$";
    const EULER_EQ = "$$A_{t+1} = (1 + r)\\,(A_t - c_t)$$";
    const copied = await copy(page, () => {
      const ps = Array.from(document.querySelectorAll(".article p"));
      const from = ps.find((el) => el.textContent === "Display math:")!;
      const to = ps.find((el) => el.textContent!.startsWith("See "))!;
      getSelection()!.setBaseAndExtent(from, 0, to, to.childNodes.length);
    });
    expect(copied.plain).toBe(
      `Display math:\n\n${INTEGRAL}\nA numbered equation:\n\n${EULER_EQ}\nSee (2).`
    );
    expect(copied.clipboard).toBe(copied.plain);
    // The rich-text copy leaves the numbers out too.
    expect(count(copied.html, INTEGRAL)).toBe(1);
    expect(count(copied.html, "(2)"), "only the cross-reference").toBe(1);
    expect(copied.html).not.toContain("(1)");

    // Starting inside a display expression widens to the whole of it.
    const fromInside = await copy(page, () => {
      const rel = document.querySelector("#euler .katex-html .mrel")!;
      const to = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("See ")
      )!;
      getSelection()!.setBaseAndExtent(rel.firstChild!, 0, to, to.childNodes.length);
    });
    expect(fromInside.plain).toBe(`${EULER_EQ}\nSee (2).`);
    expect(fromInside.selectionKept).toBe(true);
  });

  // A selection with no maths in it is the browser's to copy.
  test("no-maths", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const copied = await copy(page, () => {
      const from = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("This is a")
      )!;
      const to = Array.from(document.querySelectorAll(".article h2")).find((el) =>
        el.textContent!.includes("A section")
      )!;
      getSelection()!.setBaseAndExtent(from, 0, to, to.childNodes.length);
    });
    expect(copied.prevented, "the default copy goes ahead").toBe(false);
    expect(copied.plain, "nothing set on the clipboard data").toBe("");
    expect(copied.html).toBe("");
    expect(copied.clipboard).toMatch(/across versions\.\s+A section/);
  });

  // The HTML flavour keeps the markup around the maths and carries each
  // expression once as TeX: the paragraph it sits in, emphasis and links,
  // with no classes and with links that work wherever it is pasted.
  test("html-flavour", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const copied = await copy(page, sentence);
    expect(count(copied.html, EULER), "TeX once in the HTML").toBe(1);
    expect(copied.html, "TeX set left to right").toContain(`<span dir="ltr">${EULER}</span>`);
    expect(copied.html).not.toContain("katex");
    expect(copied.html).not.toContain("<math");
    expect(copied.html, "the surrounding markup is kept").toMatch(/<em\b[^>]*>emphasis<\/em>/);
    expect(copied.html, "inside its paragraph").toMatch(/^<p\b[^>]*>Some prose/);
    expect(copied.html, "no classes").not.toContain("class=");
    // The footnote reference is an in-page link on the page: absolute here.
    const hrefs = [...copied.html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
    expect(hrefs).toContain("https://quantecon.org/");
    expect(hrefs.length).toBeGreaterThan(1);
    for (const href of hrefs) expect(href).toMatch(/^https?:\/\//);

    await page.evaluate(() => {
      const box = document.createElement("div");
      box.id = "paste-target";
      box.contentEditable = "true";
      document.body.append(box);
      box.focus();
    });
    await page.keyboard.press("ControlOrMeta+V");
    const box = page.locator("#paste-target");
    await expect(box).toContainText(EULER);
    const pasted = await box.innerText();
    expect(count(pasted, EULER), "TeX once in the paste").toBe(1);
    expect(pasted).not.toMatch(/[π\u{1d70b}]/u);
    await expect(box.locator("em")).toHaveText("emphasis");
  });

  // A selection inside one block keeps the elements around it up to that
  // block, and a definition its list, as a browser's own copy does.
  test("html-keeps-its-block", async ({ page }) => {
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    // Part of a definition: inside the <dd>, which takes its <dl>.
    const copied = await copy(page, () => {
      const dd = Array.from(document.querySelectorAll(".article dd")).find((el) =>
        el.textContent!.includes("Its definition")
      )!;
      const walker = document.createTreeWalker(dd, NodeFilter.SHOW_TEXT);
      while (walker.nextNode() && !walker.currentNode.textContent!.startsWith("Its definition"));
      // From "definition", past "Its ".
      getSelection()!.setBaseAndExtent(walker.currentNode, 4, dd, dd.childNodes.length);
    });
    expect(copied.plain).toBe("definition, with $x \\in \\mathbb{R}$.");
    expect(copied.html).toMatch(/^<dl\b[^>]*><dd\b[^>]*>(<p\b[^>]*>)?definition, with /);
  });

  // The shapes a mouse makes. A triple-click selects a paragraph up to the
  // start of the next block, which must not come along as an empty shell. In
  // a paragraph with maths, Chrome's paragraph also stops at an expression's
  // hidden MathML: triple-clicked on its second line, this one is selected
  // from inside the expression to the next block's start, so the expression
  // is taken whole; on its first word, up to a point inside the hidden
  // MathML, before any of the expression a reader sees, so it is left out.
  test("triple-click", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const paragraph = page.locator(".article p", { hasText: "Some prose" });
    const box = (await paragraph.boundingBox())!;
    const EMPTY_BLOCK = /<(p|ul|ol|li|h[1-6]|div|table)\b[^>]*>\s*<\/\1>/;
    const end = () =>
      page.evaluate(() => {
        const range = getSelection()!.getRangeAt(0);
        const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
          el.textContent!.startsWith("Some prose")
        )!;
        const node = range.endContainer;
        const el = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement!;
        if (!p.contains(node)) return `next block, offset ${range.endOffset}`;
        return el.closest(".katex-mathml") ? "hidden MathML" : "elsewhere";
      });

    await page.mouse.click(box.x + 30, box.y + box.height - 8, { clickCount: 3 });
    expect(await end(), "the selection's shape").toBe("next block, offset 0");
    const secondLine = await copy(page, () => {});
    expect(secondLine.plain).toBe(`${EULER}. Here is a link and a footnote reference.[1]`);
    expect(secondLine.clipboard).toBe(secondLine.plain);
    expect(secondLine.html, "no empty block").not.toMatch(EMPTY_BLOCK);

    await page.mouse.click(box.x + 10, box.y + 8, { clickCount: 3 });
    expect(await end(), "the selection's shape").toBe("hidden MathML");
    const firstWord = await copy(page, () => {});
    // Taken over all the same, or the hidden MathML pastes as loose glyphs.
    expect(firstWord.prevented).toBe(true);
    expect(firstWord.plain).toBe("Some prose with emphasis, inline code, and an inline equation");
    expect(firstWord.clipboard).toBe(firstWord.plain);

    // The whole paragraph up to the next block's start, made exactly.
    const exact = await copy(page, () => {
      const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("Some prose")
      )!;
      getSelection()!.setBaseAndExtent(p, 0, p.nextElementSibling!, 0);
    });
    expect(exact.plain).toBe(SENTENCE);
    expect(exact.html, "no empty block").not.toMatch(EMPTY_BLOCK);
  });

  // A drag that starts past the end of a line starts at the end of that
  // line's text: the heading above must not come along as an empty shell.
  test("drag-from-a-line-end", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const copied = await copy(page, () => {
      const heading = Array.from(document.querySelectorAll(".article h2")).find(
        (el) => el.textContent!.trim().startsWith("A section")
      )!;
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
      let text: Text | null = null;
      while (walker.nextNode()) {
        if (walker.currentNode.textContent!.includes("A section")) text = walker.currentNode as Text;
      }
      const p = heading.nextElementSibling!;
      getSelection()!.setBaseAndExtent(text!, text!.length, p, p.childNodes.length);
    });
    expect(copied.plain).toBe(SENTENCE);
    expect(copied.html, "the copy starts with the paragraph").toMatch(/^<p\b/);
  });

  // A selection that only touches an expression, ending at its start or
  // starting at its end, leaves it out. The copy is still the handler's: the
  // first of these holds the expression's hidden MathML.
  test("touching-an-expression", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    // Up to the first glyph's start.
    const endsAtStart = await copy(page, () => {
      const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("Some prose")
      )!;
      const walker = document.createTreeWalker(p.querySelector(".katex-html")!, NodeFilter.SHOW_TEXT);
      walker.nextNode();
      getSelection()!.setBaseAndExtent(p.firstChild!, 0, walker.currentNode, 0);
    });
    expect(endsAtStart.prevented).toBe(true);
    expect(endsAtStart.plain).toBe("Some prose with emphasis, inline code, and an inline equation");
    expect(endsAtStart.clipboard).toBe(endsAtStart.plain);

    // From the last glyph's end.
    const startsAtEnd = await copy(page, () => {
      const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("Some prose")
      )!;
      const walker = document.createTreeWalker(p.querySelector(".katex-html")!, NodeFilter.SHOW_TEXT);
      let last: Node | null = null;
      while (walker.nextNode()) last = walker.currentNode;
      getSelection()!.setBaseAndExtent(last!, last!.textContent!.length, p, p.childNodes.length);
    });
    expect(startsAtEnd.plain).toBe(". Here is a link and a footnote reference.[1]");
    expect(startsAtEnd.clipboard).toBe(startsAtEnd.plain);
  });

  // A copy from a form field or an editable region is the browser's, even
  // where what is selected holds maths.
  test("fields-and-editable-regions", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    await page.evaluate(() => {
      const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("Some prose")
      )!;
      const editable = p.cloneNode(true) as HTMLElement;
      editable.id = "editable";
      editable.contentEditable = "true";
      const input = Object.assign(document.createElement("input"), { id: "field", value: "x = $y$" });
      const area = Object.assign(document.createElement("textarea"), { id: "area", value: "x = $y$" });
      p.after(editable, input, area);
    });
    const editable = await copy(page, () => {
      const el = document.getElementById("editable")!;
      el.focus();
      getSelection()!.selectAllChildren(el);
    });
    expect(editable.prevented, "an editable region").toBe(false);
    expect(editable.plain).toBe("");
    for (const id of ["field", "area"]) {
      await page.evaluate((id) => {
        // The page's maths selected first, as a reader might before
        // clicking into the field.
        const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
          el.textContent!.startsWith("Some prose")
        )!;
        getSelection()!.selectAllChildren(p);
        const el = document.getElementById(id) as HTMLInputElement;
        el.focus();
        el.setSelectionRange(0, el.value.length);
      }, id);
      const copied = await copy(page, () => {});
      expect(copied.prevented, id).toBe(false);
      expect(copied.plain, id).toBe("");
      expect(copied.clipboard, id).toBe("x = $y$");
    }
  });

  // With no range there is nothing to rewrite: a copy event fired then, by a
  // script, is left alone.
  test("no-range", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await settle(page);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const result = await page.evaluate(() => {
      getSelection()!.removeAllRanges();
      const data = new DataTransfer();
      const event = new ClipboardEvent("copy", { clipboardData: data, bubbles: true, cancelable: true });
      document.dispatchEvent(event);
      return { rangeCount: getSelection()!.rangeCount, prevented: event.defaultPrevented, types: [...data.types] };
    });
    expect(result).toEqual({ rangeCount: 0, prevented: false, types: [] });
    expect(errors).toEqual([]);
  });

  // Table rows keep their table in the HTML, and their cells are separated
  // by tabs in the text.
  test("table-rows", async ({ page }) => {
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    const copied = await copy(page, () => {
      // The body rows: the header row is a row of <th>s in the same <tbody>.
      const rows = Array.from(document.querySelectorAll(".article table tr")).filter((tr) =>
        tr.querySelector("td")
      );
      getSelection()!.setBaseAndExtent(rows[0], 0, rows[2], rows[2].childNodes.length);
    });
    expect(copied.plain).toBe(
      "$r$\tinterest\t0.05\n$\\beta$\tdiscount\t0.96\n$c$\tconsumption\t1.20"
    );
    expect(copied.clipboard).toBe(copied.plain);
    expect(copied.html).toMatch(/^<table\b[^>]*><tbody\b[^>]*><tr\b/);
    expect(count(copied.html, "<tr")).toBe(3);
    expect(copied.html).toContain('<span dir="ltr">$\\beta$</span>');
  });

  // Code keeps its white space, and its line numbers, which cannot be
  // selected, are left out. The no-thebe notebook ends with a numbered block
  // after a sentence with maths; the block is found by its loop, since the
  // table outputs' code also calls range(3).
  test("code-and-maths", async ({ page }) => {
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const numbers = await page
      .locator(".article pre", { hasText: "for t in range(3)" })
      .evaluate((pre) =>
        Array.from(pre.querySelectorAll("*"))
          .filter((el) => getComputedStyle(el).userSelect === "none")
          .map((el) => el.textContent)
          .join("")
          .replace(/\s+/g, "")
      );
    expect(numbers, "the block shows its line numbers").toBe("123");
    const copied = await copy(page, () => {
      const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.textContent!.startsWith("A growth rate")
      )!;
      const pre = Array.from(document.querySelectorAll(".article pre")).find((el) =>
        el.textContent!.includes("for t in range(3)")
      )!;
      getSelection()!.setBaseAndExtent(p, 0, pre, pre.childNodes.length);
    });
    const CODE = "a = 1.0\nfor t in range(3):\n    a = (1 + r) * a";
    expect(copied.plain).toBe(
      "A growth rate $r$, and the loop that applies it, its lines numbered:\n\n" + CODE
    );
    expect(copied.clipboard).toBe(copied.plain);
    // The block's text in the HTML, its highlighting spans set aside.
    const pre = /<pre\b[^>]*>([\s\S]*)<\/pre>/.exec(copied.html);
    expect(pre, "the HTML keeps the block").not.toBeNull();
    expect(pre![1].replace(/<[^>]+>/g, "")).toBe(CODE);
  });

  // On a right-to-left page the TeX is set left to right in the HTML. The
  // plain text is left as it is.
  test("right-to-left", async ({ page }) => {
    await page.goto(`${rtlBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const copied = await copy(page, () => {
      const p = Array.from(document.querySelectorAll(".article p")).find((el) =>
        el.querySelector(".katex")
      )!;
      getSelection()!.selectAllChildren(p);
    });
    expect(copied.prevented).toBe(true);
    expect(count(copied.plain, EULER)).toBe(1);
    expect(copied.plain).not.toContain("‎");
    expect(copied.html).toContain(`<span dir="ltr">${EULER}</span>`);
  });

  // The deployed shape: a `myst build --html` behind a plain file server.
  test("static-build", async ({ page }) => {
    const staticBase = `http://localhost:${process.env.STATIC_PORT || "3114"}`;
    await page.goto(`${staticBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const copied = await copy(page, sentence);
    expect(copied.plain).toBe(SENTENCE);
    expect(copied.clipboard).toBe(SENTENCE);
  });
});

/**
 * Multilingual editions: the language switcher and hreflang alternates,
 * right-to-left layout and translator credit. The main fixture configures
 * two editions (en current) and a project-level translator with a
 * page-level override on `/` and a suppression on `/lists`; `fixture-rtl` is
 * the Persian edition with `enable_rtl`.
 */
test.describe("Multilingual editions", () => {
  const rtlBase = `http://localhost:${process.env.RTL_PORT || "3113"}`;

  test("hreflang-alternates", async ({ page }) => {
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    const alternate = (lang: string) =>
      page.locator(`head link[rel="alternate"][hreflang="${lang}"]`);
    await expect(alternate("en")).toHaveAttribute("href", "https://example.org/en/features");
    // The trailing slash on the configured URL is dropped before the path is joined.
    await expect(alternate("fa")).toHaveAttribute("href", "https://example.org/fa/features");
    await expect(alternate("x-default")).toHaveAttribute("href", "https://example.org/en/features");
    // The landing page maps to each edition's root.
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(alternate("fa")).toHaveAttribute("href", "https://example.org/fa/");
  });

  test("language-switcher", async ({ page }) => {
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    const trigger = page.getByRole("button", { name: "Switch language" });
    await expect(trigger).toBeVisible();
    await trigger.click();
    const items = page.getByRole("menuitem");
    await expect(items).toHaveCount(2);
    const english = items.filter({ hasText: "English" });
    await expect(english).toHaveAttribute("aria-current", "true");
    await expect(english).toHaveAttribute("href", "https://example.org/en/features");
    const persian = items.filter({ hasText: "فارسی" });
    await expect(persian).not.toHaveAttribute("aria-current", "true");
    await expect(persian).toHaveAttribute("href", "https://example.org/fa/features");
    await expect(persian).toHaveAttribute("hreflang", "fa");
    // Escape closes the menu and returns focus to the trigger.
    await page.keyboard.press("Escape");
    await expect(items).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  // A site with fewer than two editions (the no-thebe fixture configures
  // none) renders no switcher, no hreflang tags, and -- the regression this
  // guards -- no empty toolbar slot taking a gap. The <li> stays in the DOM;
  // `empty:hidden` must take it out of the flow.
  test("language-switcher-absent-with-one-edition", async ({ page }) => {
    const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT}`;
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(page.getByRole("heading", { name: "Notebook outputs" })).toBeVisible();
    await expect(page.locator(".qe-language-switcher")).toHaveCount(0);
    await expect(page.locator('head link[rel="alternate"][hreflang]')).toHaveCount(0);
    const slot = page.locator(".qe-language-slot");
    await expect(slot).toHaveCount(1);
    await expect(slot).toBeHidden();
  });

  test("translators", async ({ page }) => {
    const block = page.locator(".qe-page__header-translators");
    // Project-level credit, default English label.
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await expect(block).toHaveText(/Translated by\s+Jane Translator/);
    await expect(block.locator("a")).toHaveAttribute("href", "https://example.org/jane");
    await expect(block.locator("a[rel~='author']")).toHaveCount(0);
    // Page-level override replaces it on that page only (the landing page here).
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(block).toHaveText(/Page-level Translator/);
    await expect(block).not.toHaveText(/Jane/);
    // An explicitly empty page value suppresses the block.
    await page.goto("/lists", { waitUntil: "domcontentloaded" });
    await expect(page.locator("h1")).toBeVisible();
    await expect(block).toHaveCount(0);
  });

  test("rtl-document", async ({ page }) => {
    await page.goto(`${rtlBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const html = page.locator("html");
    await expect(html).toHaveAttribute("dir", "rtl");
    await expect(html).toHaveAttribute("lang", "fa");
    // Persian label and the current edition marked in the switcher.
    await expect(page.locator(".qe-page__header-translators")).toHaveText(/ترجمهٔ\s+مترجم نمونه/);
    await page.getByRole("button", { name: "تغییر زبان" }).click();
    await expect(page.getByRole("menuitem").filter({ hasText: "فارسی" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    await page.keyboard.press("Escape");
    // Code stays left-to-right inside the right-to-left document.
    const code = page.locator(".myst-code").first();
    await expect(code).toHaveCSS("direction", "ltr");
    // The toolbar's spacing is direction-neutral (`gap-x`, not a physical
    // `space-x` margin): the first two items -- now at the right edge -- keep
    // their gap instead of touching.
    const toolbar = page.locator("ul:has(> .qe-language-slot)");
    const first = await toolbar.locator("> li").nth(0).boundingBox();
    const second = await toolbar.locator("> li").nth(1).boundingBox();
    expect(first && second).toBeTruthy();
    // In RTL the first item is the rightmost, so the gap is first.x - second's right edge.
    expect(first!.x - (second!.x + second!.width)).toBeGreaterThanOrEqual(10);
  });

  test("rtl", async ({ page }) => {
    await page.goto(`${rtlBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    await expect(page).toHaveScreenshot("rtl.png", {
      fullPage: true,
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    });
  });
});

/**
 * The colour scheme a page opens in. The main fixture leaves
 * `default_color_scheme` unset, so it follows the operating system through
 * upstream's own loader; the no-thebe fixture sets `light`, so it opens light
 * whatever the operating system prefers, while the toggle and a stored choice
 * still win. Each test starts with empty storage, in a fresh context.
 */
test.describe("Colour scheme", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const scheme = (page: Page) =>
    page.evaluate(() => {
      const c = document.documentElement.classList;
      return c.contains("dark") ? "dark" : c.contains("light") ? "light" : "(none)";
    });
  const stored = (page: Page) => page.evaluate(() => localStorage.getItem("myst:theme"));
  const toggle = (page: Page) => page.getByRole("button", { name: "Change contrast" });

  /**
   * Records, from inside the page, every scheme the root element carries from
   * the moment one is first set: whether that was before the body was parsed
   * (the blocking loader in the head), the scheme at DOMContentLoaded, and the
   * sequence of distinct schemes after it, so a flash of the other scheme, or
   * of none, on the way to hydration shows as an entry of its own. Read at
   * DOMContentLoaded for the same reason as the FOUC guard's sampler
   * (fouc.spec.ts).
   */
  const recordScheme = (page: Page) =>
    page.addInitScript(() => {
      const log = {
        beforeBody: null as boolean | null,
        atLoaded: null as string | null,
        seen: [] as string[],
      };
      (window as any).__qeScheme = log;
      const read = () => {
        const c = document.documentElement?.classList;
        return c?.contains("dark") ? "dark" : c?.contains("light") ? "light" : "";
      };
      // Before any scheme is set, a root with neither class is the page not
      // yet styled. After one, it is a frame in the default (light) styles,
      // a flash, so it is an entry of its own.
      const note = () => {
        const s = read() || (log.seen.length > 0 ? "(none)" : "");
        if (!s) return;
        if (log.beforeBody === null) log.beforeBody = !document.body;
        if (log.seen[log.seen.length - 1] !== s) log.seen.push(s);
      };
      new MutationObserver(note).observe(document, {
        subtree: true,
        attributes: true,
        attributeFilter: ["class"],
      });
      document.addEventListener(
        "DOMContentLoaded",
        () => {
          note();
          log.atLoaded = read();
        },
        { once: true }
      );
    });
  const record = async (page: Page) => {
    await page.waitForFunction(() => (window as any).__qeScheme?.atLoaded !== null);
    return page.evaluate(
      () => (window as any).__qeScheme as { beforeBody: boolean; atLoaded: string; seen: string[] }
    );
  };

  test.describe("unset, under a dark operating system", () => {
    test.use({ colorScheme: "dark" });
    test("color-scheme-unset-dark", async ({ page }) => {
      await page.goto("/features", { waitUntil: "domcontentloaded" });
      expect(await scheme(page)).toBe("dark");
      await settle(page);
      expect(await scheme(page)).toBe("dark");
    });
  });

  test.describe("unset, under a light operating system", () => {
    test.use({ colorScheme: "light" });
    test("color-scheme-unset-light", async ({ page }) => {
      await page.goto("/features", { waitUntil: "domcontentloaded" });
      expect(await scheme(page)).toBe("light");
      await settle(page);
      expect(await scheme(page)).toBe("light");
    });
  });

  test.describe("set to light, under a dark operating system", () => {
    test.use({ colorScheme: "dark" });

    test("color-scheme-default-light", async ({ page }) => {
      await recordScheme(page);
      await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
      const first = await record(page);
      expect(first.atLoaded, "at DOMContentLoaded").toBe("light");
      expect(first.beforeBody, "set by the loader in the head").toBe(true);
      await settle(page);
      expect(await scheme(page)).toBe("light");
      // Light throughout, with no dark frame before or after hydration.
      expect((await record(page)).seen).toEqual(["light"]);
      // The site default is not stored as though the reader had chosen it.
      expect(await stored(page)).toBeNull();

      // The toggle still switches, and the reader's choice is kept.
      await toggle(page).click();
      await expect.poll(() => scheme(page)).toBe("dark");
      await expect.poll(() => stored(page)).toBe("dark");
      await page.reload({ waitUntil: "domcontentloaded" });
      const again = await record(page);
      expect(again.atLoaded, "after a reload").toBe("dark");
      await settle(page);
      expect(await scheme(page)).toBe("dark");
      expect((await record(page)).seen).toEqual(["dark"]);
    });
  });

  test.describe("set to light, with a stored choice", () => {
    test.use({ colorScheme: "light" });

    test("color-scheme-stored-wins", async ({ page }) => {
      // Stored before the first load, as a choice from an earlier visit would be.
      await page.addInitScript(() => {
        try {
          localStorage.setItem("myst:theme", "dark");
        } catch {
          // about:blank has no storage
        }
      });
      await recordScheme(page);
      await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
      expect((await record(page)).atLoaded).toBe("dark");
      await settle(page);
      expect(await scheme(page)).toBe("dark");
      expect((await record(page)).seen).toEqual(["dark"]);
    });
  });

  /**
   * In dark mode the content's images sit on white: figures, plots and
   * diagrams are drawn for a white page, and the fixture's drawing is black
   * on a transparent background. The theme's own images keep theirs.
   */
  test("figures-on-white-in-dark", async ({ page }) => {
    const background = (locator: Locator) =>
      locator.evaluate((el) => getComputedStyle(el).backgroundColor);
    const white = "rgb(255, 255, 255)";
    const none = "rgba(0, 0, 0, 0)";
    const figure = page.locator(".article figure img");
    const directive = page.getByAltText("An image drawn for a white page", { exact: true });
    const markdown = page.getByAltText("A markdown image drawn for a white page", { exact: true });
    const logo = page.getByAltText("QuantEcon Logo (dark-mode)", { exact: true });
    const toolbarLogo = page.locator('a[href="https://quantecon.org/"] img');

    await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
    await settle(page);
    // Light: no ground is added.
    expect(await background(figure)).toBe(none);

    await toggle(page).click();
    await expect.poll(() => scheme(page)).toBe("dark");
    expect(await background(figure), "a figure").toBe(white);
    expect(await background(directive), "an image directive").toBe(white);
    expect(await background(markdown), "a markdown image").toBe(white);
    expect(await background(logo), "the outline's dark-mode logo").toBe(none);
    expect(await background(toolbarLogo), "the toolbar logo").toBe(none);

    // A plot output; the choice made above carries to the next page.
    await page.goto(`${noThebeBase}/notebook`, { waitUntil: "domcontentloaded" });
    await settle(page);
    expect(await scheme(page)).toBe("dark");
    const plot = page.locator("[data-name='outputs-container'] img").first();
    await expect(plot).toHaveCount(1);
    expect(await background(plot), "a plot output").toBe(white);

    // The licence badge in the site footer, on the main fixture, which has one.
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
      document.documentElement.classList.remove("light");
      document.documentElement.classList.add("dark");
    });
    const badge = page.locator(".qe-site-footer img");
    await expect(badge).toHaveCount(1);
    expect(await background(badge), "the footer's licence badge").toBe(none);
  });

  /**
   * The class `dark-light` takes the white away in dark mode, on a figure
   * drawn for both modes (docs/dark-mode.md, "Images"). mystmd puts it on the
   * image or on something around it, so the fixture's page has it on a figure,
   * on an image and on a code cell, with a figure and a plot without it.
   */
  test("dark-light-figures", async ({ page }) => {
    const ground = (locator: Locator) =>
      locator.evaluate((el) => {
        const s = getComputedStyle(el);
        return { background: s.backgroundColor, corners: s.borderRadius, padding: s.padding };
      });
    const none = "rgba(0, 0, 0, 0)";
    const onWhite = { background: "rgb(255, 255, 255)", corners: "2px", padding: "0px" };
    const onThePage = { ...onWhite, background: none };
    const unclassed = ["A figure drawn for a white page", "A plot drawn for a white page"];
    const classed = [
      "A figure drawn for both modes",
      "An image drawn for both modes",
      "A plot drawn for both modes",
    ];
    const image = (alt: string) => page.locator(".article").getByAltText(alt, { exact: true });

    await page.goto(`${noThebeBase}/figures`, { waitUntil: "domcontentloaded" });
    await settle(page);
    for (const alt of [...unclassed, ...classed]) {
      expect((await ground(image(alt))).background, `${alt}, in light mode`).toBe(none);
    }

    await toggle(page).click();
    await expect.poll(() => scheme(page)).toBe("dark");
    for (const alt of unclassed) expect(await ground(image(alt)), alt).toEqual(onWhite);
    for (const alt of classed) expect(await ground(image(alt)), alt).toEqual(onThePage);

    // The card that previews each figure, which is outside the article.
    for (const [id, alt, expected] of [
      ["fig-white", unclassed[0], onWhite],
      ["fig-both", classed[0], onThePage],
    ] as const) {
      await page.locator(`.article a.hover-link[href$="#${id}"]`).first().hover();
      const previewed = page.locator(".hover-card-content").getByAltText(alt, { exact: true });
      await expect(previewed).toBeVisible();
      expect(await ground(previewed), `${alt}, in its card`).toEqual(expected);
      await page.mouse.move(2, 2);
      await expect(previewed).toHaveCount(0);
    }

    // JupyterLab's own rule for a plot on a dark page, which is in the bundle,
    // on the markup it applies to. It gives an image outside the article a
    // background; in the article, neither plot takes it.
    const jupyter = await page.evaluate((alts) => {
      const wrap = (img: Element) => {
        const outer = document.createElement("div");
        outer.setAttribute("data-jp-theme-light", "false");
        outer.innerHTML = '<div class="jp-RenderedImage"></div>';
        img.replaceWith(outer);
        outer.firstElementChild!.append(img);
        img.classList.add("jp-needs-light-background");
        return getComputedStyle(img).backgroundColor;
      };
      const outside = document.body.appendChild(document.createElement("img"));
      const plots = alts.map((alt) => document.querySelector(`.article img[alt="${alt}"]`)!);
      return [outside, ...plots].map(wrap);
    }, [unclassed[1], classed[2]]);
    expect(jupyter[0], "JupyterLab's rule is in the bundle").not.toBe(none);
    expect(jupyter.slice(1), "the plots, under JupyterLab's rule").toEqual([onWhite.background, none]);
  });
});

test.describe("Landing-page table of contents", () => {
  // The `{tableofcontents}` on the no-thebe fixture's home page, rebuilt from
  // the site manifest by ProjectTOCBlock (app/components/ProjectTOC.tsx) to
  // match the lecture builds' toctree: section titles as real headings,
  // entries as "1. Title", bulletless lists. The no-thebe fixture carries the
  // numbered, nested toc; the main fixture stays flat and unnumbered.
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const toc = (page: Page) => page.getByRole("navigation", { name: "Table of contents" });

  test("front-toc-structure", async ({ page }) => {
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);

    // The section title is a real <h2> (not the old theme's role="heading"
    // <p>), with a stable anchor id for the outline and deep links.
    const caption = toc(page).getByRole("heading", { level: 2 });
    await expect(caption).toHaveText("Introduction to Python");
    expect(await caption.evaluate((el) => el.tagName)).toBe("H2");
    expect(await caption.getAttribute("id")).toBe("introduction-to-python");

    // The section's page carries "enumerator period space title" — the
    // period is the point: the CLI's own baked list renders "1 Title". The
    // stray top-level page gets no enumerator from the CLI's numbering, so
    // it must render as the bare title, never "undefined." or a lone dot.
    const entries = toc(page).locator("ul a");
    await expect(entries).toHaveCount(2);
    await expect(entries.nth(0)).toHaveText(/^1\. Notebook outputs$/);
    await expect(entries.nth(1)).toHaveText(/^Outline page$/);

    // Never a link to the page the TOC is on.
    await expect(toc(page).locator('a[href="/"]')).toHaveCount(0);

    // Bulletless, like the lecture builds' `.toctree-wrapper`.
    await expect(toc(page).locator("ul").first()).toHaveCSS("list-style-type", "none");
    await expect(toc(page).locator("li").first()).toHaveCSS("list-style-type", "none");
  });

  test("front-toc-in-outline", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "the margin column is desktop-only");
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    // The real h2 lands in "On this page" — deliberate (see ProjectTOC.tsx) —
    // and its anchor targets the heading's own id. The panel's hrefs carry
    // the page path ("/#…"), so match on the fragment.
    const outline = page.getByRole("navigation", { name: "On this page" });
    await expect(
      outline.locator('a[href$="#introduction-to-python"]')
    ).toHaveText(/Introduction to Python$/);
  });

  test("front-toc", async ({ page }, testInfo) => {
    await page.goto(`${noThebeBase}/`, { waitUntil: "domcontentloaded" });
    await settle(page);
    if (testInfo.project.name === "desktop-chrome") {
      // The outline fills from a throttled mutation observer; pin the capture
      // to the settled state (TOC section present) or the baseline races it.
      await expect(
        page
          .getByRole("navigation", { name: "On this page" })
          .locator('a[href$="#introduction-to-python"]')
      ).toBeVisible();
    }
    await expect(page).toHaveScreenshot("front-toc.png", {
      fullPage: true,
      maxDiffPixelRatio: 0.01,
      animations: "disabled",
    });
  });
});

// `:class: algorithm-continuous` numbers an algorithm's lines 1…N across its
// nested lists (styles/quantecon.css, PROOF_RENDERERS in app/renderers.tsx).
// The cases are the algorithms at the foot of the no-thebe fixture's
// outline.md. Numbers are read as the accessibility tree reads them, from the
// rendered page, not from the stylesheet; positions come from the browser's
// own boxes for each item and its marker. The markers do not depend on the
// viewport, so desktop only.
test.describe("Algorithm line numbering", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;

  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "markers do not depend on the viewport");
    await page.goto(`${noThebeBase}/outline`, { waitUntil: "domcontentloaded" });
    await settle(page);
  });

  type Item = { depth: number; marker: string; inset: number; gap: number; top: number };

  /**
   * Each list item under `selector`, in document order: the text the
   * accessibility tree gives its `::marker` and `::before` (whichever it
   * has), its nesting depth, and three distances in the inline direction of
   * the page: `inset`, from the algorithm body's start edge to the item's;
   * `gap`, from the marker's end edge to the item's start edge; and `top`,
   * from the item's top to the marker's.
   */
  async function items(page: Page, selector: string): Promise<Item[]> {
    const cdp = await page.context().newCDPSession(page);
    const { root } = await cdp.send("DOM.getDocument");
    const { nodes } = await cdp.send("Accessibility.getFullAXTree");
    const ax = new Map(nodes.map((n) => [n.nodeId, n]));
    const axByBackend = new Map(nodes.map((n) => [n.backendDOMNodeId, n]));
    const text = (n: (typeof nodes)[number]): string =>
      n.name?.value ||
      (n.childIds ?? [])
        .map((id) => ax.get(id)!)
        .filter((c) => c.role?.value === "StaticText")
        .map((c) => c.name?.value ?? "")
        .join("");
    const rtl = await page.evaluate(() => getComputedStyle(document.body).direction === "rtl");
    const box = async (where: { nodeId?: number; backendNodeId?: number }) => {
      const [x0, y0, x1] = (await cdp.send("DOM.getBoxModel", where)).model.border;
      return { start: rtl ? -x1 : x0, end: rtl ? -x0 : x1, top: y0 };
    };
    const body = await cdp.send("DOM.querySelector", {
      nodeId: root.nodeId,
      selector: `${selector} .myst-proof-body`,
    });
    const bodyStart = (await box(body)).start;
    const { nodeIds } = await cdp.send("DOM.querySelectorAll", {
      nodeId: root.nodeId,
      selector: `${selector} li`,
    });
    const depths = await page.evaluate(
      (sel) =>
        Array.from(document.querySelectorAll(`${sel} li`), (el) => {
          let d = 0;
          for (let p = el.parentElement; p && !p.matches(".myst-proof-body"); p = p.parentElement) {
            if (p.matches("ol, ul")) d++;
          }
          return d;
        }),
      selector
    );
    const out: Item[] = [];
    for (const [i, nodeId] of nodeIds.entries()) {
      const { node } = await cdp.send("DOM.describeNode", { nodeId });
      const pseudos = (node.pseudoElements ?? []).filter((p) =>
        ["marker", "before"].includes(p.pseudoType ?? "")
      );
      const shown = pseudos.filter((p) => !axByBackend.get(p.backendNodeId)?.ignored);
      if (!shown.length) throw new Error(`${selector}: item ${i + 1} shows no marker`);
      const marker = shown.map((p) => text(axByBackend.get(p.backendNodeId)!)).join("");
      const li = await box({ nodeId });
      const mark = await box({ backendNodeId: shown[0].backendNodeId });
      out.push({
        depth: depths[i],
        marker,
        inset: Math.round(li.start - bodyStart),
        gap: Math.round(li.start - mark.end),
        top: Math.round(mark.top - li.top),
      });
    }
    await cdp.detach();
    return out;
  }

  test("algorithm-continuous-numbers-every-line", async ({ page }) => {
    const lines = await items(page, "#algo-jump-chain");
    // The loop body is lines 3-7 and the closing **end** is line 8, as the
    // algorithm2e original reads.
    expect(lines.map((l) => l.marker)).toEqual(
      ["1", "2", "3", "4", "5", "6", "7", "8"].map((n) => `${n}. `)
    );
    expect(lines.map((l) => l.depth)).toEqual([1, 1, 2, 2, 2, 2, 2, 1]);
    // The class lands on the algorithm's <aside>, where the rule looks for it.
    await expect(page.locator("#algo-jump-chain")).toHaveClass(/(^|\s)algorithm-continuous(\s|$)/);
  });

  test("algorithm-without-class-restarts", async ({ page }) => {
    await expect(page.locator("#algo-restart")).not.toHaveClass(/algorithm-continuous/);
    const lines = await items(page, "#algo-restart");
    expect(lines.map((l) => l.marker)).toEqual(["1. ", "2. ", "1. ", "2. ", "3. "]);
  });

  test("algorithm-continuous-over-stamped-lists", async ({ page }) => {
    // Lists stamped lower-roman and lower-alpha in parentheses: decimal with
    // the class, the stamped markers without it.
    const continuous = await items(page, "#algo-stamped-continuous");
    expect(continuous.map((l) => l.marker)).toEqual(["1. ", "2. ", "3. "]);
    const stamped = await items(page, "#algo-stamped");
    expect(stamped.map((l) => l.marker)).toEqual(["(i)", "(a)", "(ii)"]);
  });

  test("algorithm-continuous-counts-ordered-items-only", async ({ page }) => {
    // Bulleted remarks under a step keep their bullets and take no number;
    // the count runs on past them.
    const lines = await items(page, "#algo-remarks");
    const numbered = lines.filter((l) => /\d/.test(l.marker));
    expect(numbered.map((l) => l.marker)).toEqual(["1. ", "2. ", "3. ", "4. ", "5. "]);
    const remarks = lines.filter((l) => !/\d/.test(l.marker));
    expect(remarks.map((l) => l.marker.trim())).toEqual(["•", "•", "•"]);
    expect(lines.map((l) => l.depth)).toEqual([1, 2, 1, 2, 3, 3, 2, 1]);
  });

  test("algorithm-continuous-ignores-start", async ({ page }) => {
    // The list is written from 5, and carries it; the lines still read 1-3.
    await expect(page.locator("#algo-start ol").first()).toHaveAttribute("start", "5");
    const lines = await items(page, "#algo-start");
    expect(lines.map((l) => l.marker)).toEqual(["1. ", "2. ", "3. "]);
  });

  test("algorithm-continuous-in-a-dropdown", async ({ page }) => {
    // `:class: dropdown algorithm-continuous`: upstream folds the algorithm
    // into a <details>, which takes the class.
    const folded = page.locator("#algo-dropdown");
    await expect(folded).toHaveJSProperty("tagName", "DETAILS");
    await expect(folded).toHaveClass(/(^|\s)algorithm-continuous(\s|$)/);
    await folded.evaluate((el) => ((el as HTMLDetailsElement).open = true));
    const lines = await items(page, "#algo-dropdown");
    expect(lines.map((l) => l.marker)).toEqual(["1. ", "2. ", "3. "]);
  });

  test("algorithm-continuous-skips-nested-directives", async ({ page }) => {
    // A list in a {note} or a {dropdown} inside a step is that directive's
    // own: it numbers from 1, and the algorithm's count runs on past it.
    await page.locator("#algo-nested details").evaluateAll((els) =>
      els.forEach((el) => ((el as HTMLDetailsElement).open = true))
    );
    const lines = await items(page, "#algo-nested");
    expect(lines.map((l) => l.marker)).toEqual(
      ["1", "2", "3", "1", "2", "4", "1", "2", "5"].map((n) => `${n}. `)
    );
  });

  test("algorithm-continuous-inside-a-proof", async ({ page }) => {
    // An algorithm in another directive's body (a {prf:proof}) numbers its
    // own lines as one on its own does.
    const lines = await items(page, "#algo-in-proof");
    expect(lines.map((l) => l.marker)).toEqual(["1. ", "2. ", "3. ", "4. "]);
  });

  test("algorithm-continuous-in-any-case", async ({ page }) => {
    // `:class: Algorithm-Continuous`, matched as upstream matches `dropdown`.
    await expect(page.locator("#algo-capitals")).toHaveClass(/(^|\s)algorithm-continuous(\s|$)/);
    const lines = await items(page, "#algo-capitals");
    expect(lines.map((l) => l.marker)).toEqual(["1. ", "2. ", "3. "]);
  });

  for (const dir of ["ltr", "rtl"] as const) {
    test(`algorithm-continuous-layout-${dir}`, async ({ page }) => {
      // The Persian fixture is snapshotted whole, so it cannot carry an
      // algorithm; RTL is the same page with the document's direction
      // flipped, which is what `enable_rtl` sets.
      if (dir === "rtl") {
        await page.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
      }
      // The restarting algorithm shows the browser's own markers: each
      // continuous item must sit exactly as the item at its depth there.
      const native = await items(page, "#algo-restart");
      const at = (depth: number) => {
        const item = native.find((l) => l.depth === depth);
        expect(item, `a numbered line at depth ${depth}, as the native lists have`).toBeDefined();
        const { inset, gap, top } = item!;
        return { inset, gap, top };
      };
      // Nesting keeps its indentation.
      expect(at(2).inset).toBeGreaterThan(at(1).inset);
      for (const selector of ["#algo-jump-chain", "#algo-stamped-continuous", "#algo-remarks"]) {
        // The numbered lines; a remark keeps its own bullet, where it sits.
        for (const l of (await items(page, selector)).filter((l) => /\d/.test(l.marker))) {
          const where = `${selector} ${l.marker}`;
          expect({ inset: l.inset, gap: l.gap, top: l.top }, where).toEqual(at(l.depth));
        }
      }
    });
  }
});

// Long code inputs and long outputs collapse behind an Expand / Collapse bar
// by cell tag: `collapse-N` on the input, `collapse-output-N` on the outputs.
// The cap is N + 0.5 em of the region's 18px text, the height the lecture
// builds give the same tag: 369px for collapse-20, 441px for
// collapse-output-24. The cases are the "Long cells" section of the no-thebe
// fixture's notebook.ipynb, each cell found by its code.
test.describe("Long cells", () => {
  const noThebeBase = `http://localhost:${process.env.NO_THEBE_PORT || "3112"}`;
  const url = `${noThebeBase}/notebook`;
  const cell = (page: Page, code: string) =>
    page.locator(".myst-jp-nb-block", { has: page.locator("pre", { hasText: code }) });
  const body = (region: Locator) => region.locator(":scope > .qe-collapse__body");
  const height = async (locator: Locator) => Math.round((await locator.boundingBox())!.height);
  const fullHeight = (locator: Locator) => locator.evaluate((el) => el.scrollHeight);

  test("long-cell-collapsed", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "the caps are in em, not viewport-dependent");
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await settle(page);
    const input = cell(page, "class LongModel").locator(".qe-collapse--input");
    const output = cell(page, "for i in range(60)").locator(".qe-collapse--output");
    await expect(input).toHaveCount(1);
    await expect(output).toHaveCount(1);
    expect(await height(body(input))).toBe(369);
    expect(await height(body(output))).toBe(441);
    await expect(input).toHaveScreenshot("long-cell-input.png", { animations: "disabled" });
    await expect(output).toHaveScreenshot("long-cell-output.png", { animations: "disabled" });

    const bar = input.locator(".qe-collapse__bar");
    await expect(bar).toHaveAccessibleName("Expand code");
    await expect(bar).toHaveAttribute("aria-expanded", "false");
    await expect(bar).toHaveAttribute("aria-controls", (await body(input).getAttribute("id"))!);
    await expect(output.locator(".qe-collapse__bar")).toHaveAccessibleName("Expand output");

    await bar.click();
    await expect(bar).toHaveAttribute("aria-expanded", "true");
    await expect(bar).toHaveAccessibleName("Collapse code");
    const full = await fullHeight(body(input));
    expect(full).toBeGreaterThan(369);
    expect(await height(body(input))).toBe(full);
    // The bar now sits at the foot of the whole class. Collapsing from there
    // would strand the reader in whatever follows, so the region scrolls
    // back into view.
    await bar.click();
    await expect(bar).toHaveAttribute("aria-expanded", "false");
    expect(await height(body(input))).toBe(369);
    await expect(bar).toBeInViewport();

    // A native button: the keyboard works it too.
    await bar.focus();
    await page.keyboard.press("Enter");
    await expect(bar).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Space");
    await expect(bar).toHaveAttribute("aria-expanded", "false");
  });

  // A tagged cell that fits under its cap shows no bar and no fade, and a
  // tagged cell with no output has nothing to collapse.
  test("long-cell-fits", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await settle(page);
    const shortInput = cell(page, "total = sum(range(10))").locator(".qe-collapse--input");
    const shortOutput = cell(page, 'print("a short output")').locator(".qe-collapse--output");
    for (const region of [shortInput, shortOutput]) {
      await expect(region).toHaveCount(1);
      await expect(region).toHaveAttribute("data-overflows", "false");
      await expect(region.locator(".qe-collapse__bar")).toHaveCount(0);
      expect(await height(body(region))).toBe(await fullHeight(body(region)));
    }
    await expect(cell(page, "no_output = True").locator(".qe-collapse")).toHaveCount(0);
  });

  // An image has no line count, so the server leaves its bar off and the
  // region measures itself once the image has loaded: the fixture's 560px
  // figure is taller than the 441px cap at desktop width, and fits once a
  // phone scales it down to the column.
  test("long-cell-figure", async ({ page }, testInfo) => {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await settle(page);
    const figure = cell(page, "plt.subplots(figsize=(6.4, 5.6))").locator(".qe-collapse--output");
    await expect(figure).toHaveCount(1);
    if (testInfo.project.name === "desktop-chrome") {
      await expect(figure).toHaveAttribute("data-overflows", "true");
      await expect(figure.locator(".qe-collapse__bar")).toBeVisible();
      expect(await height(body(figure))).toBe(441);
    } else {
      await expect(figure).toHaveAttribute("data-overflows", "false");
      await expect(figure.locator(".qe-collapse__bar")).toHaveCount(0);
    }
  });

  // On paper the whole cell prints: no cap and no bar.
  test("long-cell-print", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await settle(page);
    await page.emulateMedia({ media: "print" });
    for (const code of ["class LongModel", "for i in range(60)"]) {
      const region = cell(page, code).locator(".qe-collapse");
      expect(await height(body(region)), code).toBe(await fullHeight(body(region)));
      await expect(region.locator(".qe-collapse__bar")).toBeHidden();
    }
  });

  test.describe("without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    // The server HTML is what a reader sees before hydration. It shows a bar
    // only where the line count makes overflow certain: the long class and
    // the long log, not the short cells and not the figure, whose height is
    // measured in the browser. With no script to work the bar, nothing is
    // capped and the bar is hidden.
    test("long-cell-server-html", async ({ page }, testInfo) => {
      test.skip(
        testInfo.project.name !== "desktop-chrome",
        "asserts a server-render property; one engine is enough"
      );
      await page.goto(url, { waitUntil: "domcontentloaded" });
      const regions = page.locator(".qe-collapse");
      await expect(regions).toHaveCount(5);
      expect(
        await regions.evaluateAll((all) =>
          all.map((r) => `${r.classList[1]} ${(r as HTMLElement).dataset.overflows}`)
        )
      ).toEqual([
        "qe-collapse--input true",
        "qe-collapse--output true",
        "qe-collapse--input false",
        "qe-collapse--output false",
        "qe-collapse--output false",
      ]);
      await expect(page.locator(".qe-collapse__bar")).toHaveCount(2);
      const longInput = cell(page, "class LongModel").locator(".qe-collapse");
      expect(await height(body(longInput))).toBe(await fullHeight(body(longInput)));
      await expect(longInput.locator(".qe-collapse__bar")).toBeHidden();
    });
  });
});

// KaTeX's stylesheet and fonts, served from the theme's own build
// (packages/common/katex.ts); see tests/visual/katex-delivery.ts.
test.describe("Maths", () => {
  test("katex-delivered", async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop-chrome", "not viewport-dependent");
    await expectKatexDelivered(page, "/features");
  });
});

// The font-size control: three steps, the middle one the browser's own size,
// kept in localStorage and applied by an inline script in <head> before first
// paint (app/components/toolbar/fontScale.ts). At `md` and up it is two toolbar
// buttons; below, two items in "More actions".
test.describe("Font size", () => {
  const STORAGE_KEY = "quantecon:font-size";
  // Chromium's default is 16px, so the steps are 14.4px, 16px and 17.6px.
  const rootSize = (page: Page) =>
    page.evaluate(() => getComputedStyle(document.documentElement).fontSize);

  test("font-size-persists", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "desktop-chrome",
      "the toolbar buttons are hidden below md; font-size-mobile covers the menu"
    );
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    expect(await rootSize(page)).toBe("16px");
    const increase = page.getByRole("button", { name: "Increase font size" });
    const reduce = page.getByRole("button", { name: "Reduce font size" });
    await increase.click();
    await expect.poll(() => rootSize(page)).toBe("17.6px");

    // The control shows the top step (disabled, its icon enlarged) after a
    // reload, a client-side navigation and a fresh load of another page.
    const atTop = async () => {
      expect(await rootSize(page)).toBe("17.6px");
      await expect(increase).toBeDisabled();
      const icon = increase.locator("svg");
      await expect(icon).toHaveAttribute("width", "20");
      await expect(icon).toHaveCSS("transform", "matrix(1.2, 0, 0, 1.2, 0, 0)");
      await expect(reduce).toBeEnabled();
    };
    // Reloaded with the app's scripts held back, the page has the stored size
    // (the head script's) but the control still shows the server's default
    // step, as before hydration. Hydration then puts it at the top step,
    // scaling its icon by a transform, which leaves the buttons' layout boxes
    // alone. Compared: their sizes and the gap between them, not where they
    // sit, since other items join the toolbar at hydration too (the
    // live-compute toggle on this notebook page) and move the pair as a whole.
    const boxes = async () => {
      const [up, down] = await Promise.all([increase.boundingBox(), reduce.boundingBox()]);
      return {
        increase: [up!.width, up!.height],
        reduce: [down!.width, down!.height],
        apart: down!.x - up!.x,
      };
    };
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\.m?js(\?|$)/, async (route) => {
      await held;
      await route.continue();
    });
    await page.reload({ waitUntil: "commit" });
    await page.waitForFunction(() => document.readyState === "interactive");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    expect(await rootSize(page)).toBe("17.6px");
    await expect(increase).toBeEnabled();
    const beforeHydration = await boxes();
    release();
    await expect(increase).toBeDisabled();
    expect(await boxes(), "the buttons' boxes once hydration scales the icon").toEqual(
      beforeHydration
    );
    await settle(page);
    await atTop();
    await page.getByRole("link", { name: "Home" }).click();
    await page.waitForURL((url) => url.pathname === "/");
    await atTop();
    await page.goto("/features", { waitUntil: "domcontentloaded" });
    await settle(page);
    await atTop();

    // Back at the middle step nothing is stored, so the browser's own size
    // (and a reader's text-size setting there) applies again.
    await reduce.click();
    await expect.poll(() => rootSize(page)).toBe("16px");
    expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();
    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    expect(await rootSize(page)).toBe("16px");
  });

  // With the app's JavaScript aborted, only the inline <head> script can apply
  // the stored size: no component runs, so the control keeps the default
  // step the server rendered.
  test("font-size-applied-before-hydration", async ({ page }) => {
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await page.evaluate((key) => localStorage.setItem(key, "small"), STORAGE_KEY);
    let aborted = 0;
    await page.route(/\.m?js(\?|$)/, (route) => {
      aborted++;
      return route.abort();
    });
    await page.reload({ waitUntil: "load" });
    expect(aborted, "the app's bundles were requested and aborted").toBeGreaterThan(0);
    expect(await rootSize(page)).toBe("14.4px");
    await expect(
      page.getByRole("button", { name: "Reduce font size", includeHidden: true })
    ).toBeEnabled();
  });

  // Every read and write of the key throws, as storage does when the browser
  // blocks it, with a value stored beforehand: the page loads at the default
  // size, and the control still works on the page. Only this key throws: the
  // colour theme (upstream's) reads localStorage unguarded, so with all of it
  // blocked the page fails before this control is reached.
  test("font-size-storage-throws", async ({ page }, testInfo) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, "large");
      for (const name of ["getItem", "setItem", "removeItem"] as const) {
        const original = Storage.prototype[name] as (...args: unknown[]) => unknown;
        Storage.prototype[name] = function (this: Storage, ...args: unknown[]) {
          if (args[0] === key) throw new DOMException("Blocked", "SecurityError");
          return original.apply(this, args);
        } as never;
      }
    }, STORAGE_KEY);
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    expect(await rootSize(page)).toBe("16px");

    if (testInfo.project.name === "mobile-chrome") {
      await page.getByRole("button", { name: "More actions" }).click();
      await page.getByRole("menuitem", { name: "Increase font size" }).click();
    } else {
      await page.getByRole("button", { name: "Increase font size" }).click();
    }
    await expect.poll(() => rootSize(page)).toBe("17.6px");
    expect(errors).toEqual([]);
  });

  test("font-size-mobile", async ({ page }, testInfo) => {
    test.skip(
      testInfo.project.name !== "mobile-chrome",
      "the menu is the control below md; font-size-persists covers the toolbar"
    );
    await page.goto("/notebook", { waitUntil: "domcontentloaded" });
    await settle(page);
    await page.getByRole("button", { name: "More actions" }).click();
    const menu = page.getByRole("menu");
    const increase = menu.getByRole("menuitem", { name: "Increase font size" });
    const reduce = menu.getByRole("menuitem", { name: "Reduce font size" });
    // A menuitem's required context: nothing with a role of its own between it
    // and its menu (an <li> or <ul> keeps its list roles unless `role="none"`);
    // generic <div>s and <span>s may sit between.
    await expect(increase).toBeVisible();
    const between = await menu.evaluate((m) =>
      Array.from(m.querySelectorAll('[role="menuitem"]')).flatMap((item) => {
        const roles: string[] = [];
        for (let el = item.parentElement; el && el !== m; el = el.parentElement) {
          const role = el.getAttribute("role");
          if (role === "none" || role === "presentation") continue;
          if (!role && (el.tagName === "DIV" || el.tagName === "SPAN")) continue;
          roles.push(`${el.tagName.toLowerCase()}${role ? `[role=${role}]` : ""}`);
        }
        return roles;
      })
    );
    expect(between, "elements between a menuitem and its menu").toEqual([]);
    await increase.click();
    await expect.poll(() => rootSize(page)).toBe("17.6px");
    // The menu stays open at the new step, and the toolbar's own (hidden)
    // buttons follow it.
    await expect(increase).toHaveAttribute("aria-disabled", "true");
    await expect(
      page.getByRole("button", { name: "Increase font size", includeHidden: true })
    ).toBeDisabled();

    // The keys reach the items; Enter takes a step. End, not ArrowDown: Radix
    // leaves the dimmed Increase out of the arrows' order, so ArrowDown from
    // it goes to the menu's first entry, not to Reduce.
    await page.keyboard.press("End");
    await expect(reduce).toBeFocused();
    await page.keyboard.press("Enter");
    await expect.poll(() => rootSize(page)).toBe("16px");
    await page.keyboard.press("Enter");
    await expect.poll(() => rootSize(page)).toBe("14.4px");

    await page.reload({ waitUntil: "domcontentloaded" });
    await settle(page);
    expect(await rootSize(page)).toBe("14.4px");
    await page.getByRole("button", { name: "More actions" }).click();
    await expect(reduce).toHaveAttribute("aria-disabled", "true");
    await expect(increase).not.toHaveAttribute("aria-disabled", "true");
  });
});
