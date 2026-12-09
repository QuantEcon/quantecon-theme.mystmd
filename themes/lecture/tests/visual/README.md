# Visual regression tests

Playwright snapshot tests for the QuantEcon MyST theme, modelled on
`quantecon-book-theme`'s setup but adapted for this theme's **runtime** nature:
the tests render a small fixture project (`fixture/`) through a live `myst start`
server, with the **theme under test** chosen at run time.

## Why

The theme is consumed by lectures as a built bundle. To catch styling/markup
regressions (especially the `@myst-theme` v1.0.0 notebook output-node AST change),
we screenshot the same content rendered by different theme versions and diff.

## Prerequisites

- Node 24 (`.nvmrc`) and the `mystmd` CLI (`myst`) on `PATH`
- `npm ci` (installs `@playwright/test`)
- `npx playwright install --with-deps chromium webkit` (browser binaries —
  `chromium` for the visual snapshots, `webkit` for the FOUC guard below)

This suite lives in the lecture theme's workspace (`themes/lecture`). The
commands below run from the **repository root**, where `make build-theme`
writes `.deploy/quantecon-theme` and the `npm run` scripts delegate to the
workspace. A bare `npx playwright test` needs the Playwright config, so run it
from `themes/lecture`, with an absolute `THEME_TEMPLATE`.

## Selecting the theme: `THEME_TEMPLATE`

`serve.sh` injects `THEME_TEMPLATE` as the fixture's `site.template`. It accepts
either a local theme **build directory** or a GitHub **archive zip URL**.

| Target | `THEME_TEMPLATE` |
| ------ | ---------------- |
| **This repo (current candidate)** | a local build dir — `make build-theme` then `$PWD/.deploy/quantecon-theme` |
| **A released bundle** | the pinned release-asset URL — `https://github.com/QuantEcon/quantecon-theme.mystmd/releases/download/vX.Y.Z/quantecon-theme.zip` |

The committed `__snapshots__/` baselines are **platform-suffixed** — font
antialiasing differs across OSes, so each platform diffs against pixels it
rendered itself:

- `…-darwin/` — for local runs on macOS (`npm run test:visual`)
- `…-linux/` — what the `visual` CI job compares against on every PR

Refresh `-darwin` locally with `npm run test:visual:update`; refresh `-linux`
by commenting **`/update-snapshots`** on the PR (re-captures all CI baselines —
use when a visual change is intentional) or **`/update-new-snapshots`** (only
writes missing ones — safe when adding tests). The workflow pushes the
refreshed baselines to the PR branch (same-repo branches only, not forks).

## Validate a change

```bash
# Build the candidate and diff it against the committed baselines
make build-theme
THEME_TEMPLATE="$PWD/.deploy/quantecon-theme" \
  npm run test:visual
```

Any diffs are what your change altered. Review `playwright-report/`; once the
changes are confirmed intentional, refresh the local (`-darwin`) baselines:

```bash
THEME_TEMPLATE="$PWD/.deploy/quantecon-theme" \
  npm run test:visual:update
```

…and refresh the CI (`-linux`) baselines by commenting `/update-snapshots` on
your PR. The `visual` CI job (Chromium, `.github/workflows/ci.yml`) gates every
PR against the `-linux` baselines and posts a 🎭 results summary comment; on
failure it uploads the Playwright report and the actual/diff images as
artifacts (`visual-playwright-report`, `visual-test-diff`).

> The baselines were first captured against the deployed **v1.1.1** bundle to validate
> the `@myst-theme` 0.14 → 1.x upgrade, then re-based to **v2.0.0** once that upgrade
> shipped. To compare against any released bundle, point `THEME_TEMPLATE` at its
> archive zip.

## FOUC guard (WebKit)

`fouc.spec.ts` guards the Safari/WebKit flash-of-unstyled-content fix
([#66](https://github.com/QuantEcon/quantecon-theme-src/issues/66)): it aborts
all external stylesheets so the only styling that can reach the first paint is
the inline critical CSS in `app/root.tsx`, then asserts the layout/font are
already correct (and a control case proves the abort really strips styling).
It is **snapshot-free** (asserts computed `display`/`font-family`, not pixels),
so it is robust across `myst`/CI versions. It runs on the `webkit-fouc` project
only — Chromium paint-holds and cannot exhibit the flash — and is wired into CI
as the `FOUC guard (WebKit)` job.

```bash
make build-theme
THEME_TEMPLATE="$PWD/.deploy/quantecon-theme" \
  npm run test:fouc
```

## Static-build guard

`static.spec.ts` guards the deployed shape of the theme
([#186](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/186)):
`serve-static.sh` copies the fixture to a gitignored `.static/` working copy,
runs `myst build --html` with the chosen `THEME_TEMPLATE`, and serves
`_build/html` from `static-server.mjs` -- a deliberately dumb file server, so a
router loader request (`<path>.data`) gets a 404, exactly as Netlify or GitHub
Pages would answer it. The spec asserts that Back after an in-page
anchor (an outline entry, "↑ Top") fires no loader fetch and leaves the page
intact, and that "↑ Top" is a same-document fragment link. Snapshot-free, and
it runs on the `static-chrome` project only. The three `myst start` servers run
`MODE=app`, where every loader is live, which is why #138, #150 and #186 all
shipped unseen.

```bash
make build-theme
cd themes/lecture
THEME_TEMPLATE="$PWD/../../.deploy/quantecon-theme" \
  npx playwright test --project=static-chrome
```

## Files

- `fixture/` — minimal MyST project (`intro.md`, `features.md`, `notebook.ipynb`);
  configures two editions and a translator so the language switcher, hreflang
  alternates and translator credit render (#90, #143)
- `fixture-no-thebe/` — the same without `project.thebe`, for the absent live-compute
  toggle (second port)
- `fixture-rtl/` — a Persian edition with `enable_rtl` (third port), for the `rtl`
  snapshot and the right-to-left assertions (#91)
- `fixture/myst.yml.in` — template; `serve.sh` writes `myst.yml` from it
- `serve.sh` — `myst start` with the chosen `THEME_TEMPLATE`
- `serve-static.sh` / `static-server.mjs` — `myst build --html` of the fixture behind
  a plain file server (fourth port), for the static-build guard
- `static.spec.ts` — static-build guard, no snapshots (Chromium, `static-chrome`)
- `base-url.spec.ts` — the icon and `/myst-theme.css` links, at the root and
  under a sub-path: `serve-static.sh` with `BASE_URL=/qe-site` builds the
  no-thebe fixture for it and serves it there (fifth port), no snapshots
  (Chromium, `static-chrome`). Its root error page tests start the theme's
  own server from `THEME_TEMPLATE` (a local build; skipped for a zip URL) on
  ports from the operating system, against an unreachable content server and
  a stand-in one with no projects
- `theme.spec.ts` — one full-page snapshot per surface, plus a sidebar-open
  viewport snapshot (the sidebar is off-canvas in the full-page shots — #70
  was invisible to them) (Chromium)
- `fouc.spec.ts` — FOUC guard, no snapshots (WebKit)
- `__snapshots__/` — committed baselines

> The generated `fixture/myst.yml`, `fixture/_build/`, `.static/` and
> `playwright-report/` are gitignored.
