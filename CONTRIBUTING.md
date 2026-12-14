# Contributing to quantecon-theme.mystmd

Thank you for your interest in contributing to the QuantEcon theme!

## Prerequisites

- **Node.js** — `.nvmrc` pins **24**, matching the CI runner. Running the unit tests (`npm run test:unit`)
  additionally requires **Node ≥ 23.6**, which strips TypeScript on the fly so the
  tests can import the `.ts` builders without a build step — this matches the CI
  Node 24 runner. The built theme itself needs Node ≥ 22.22 (`engines.node`),
  React Router 8's own floor.
- **npm** — whatever ships with Node 24; the lockfile is `lockfileVersion` 3.
- **mystmd** ≥ 1.11.0 on `PATH` for the visual and FOUC suites (`npm install -g mystmd`),
  which build and serve the fixture. 1.11.0 is where `myst build --html` learned to run
  a template's `build.render` command, which this theme needs for static builds. `npm run test:plugin` *skips* rather than fails without
  it, so a green run there does not mean it executed. CI installs the version pinned in
  `.github/mystmd/package.json` (see "CI: visual tests and PR previews"); to run the
  same one, run `bash .github/mystmd/install.sh` from the repository root.

## Development Setup

```bash
# Clone the repository
git clone https://github.com/QuantEcon/quantecon-theme.mystmd.git
cd quantecon-theme.mystmd

# Install dependencies
npm install

# Start the development server (with hot reload)
npm run dev
```

The dev server runs at `http://localhost:3000` by default.

## Available Scripts

Run these from the repository root. Each one delegates to the workspaces
(`--workspaces` for `compile` and `test:unit`, `-w @quantecon/lecture-theme`
for the lecture-only ones), so the root needs no `cd`. Inside a theme
directory the same script names run that theme's own version.

| Command             | Description                                      |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Start dev server with CSS watch + hot reload     |
| `npm run prod:build`| Production build: CSS + Thebe assets, then the two Vite builds (`build/server`, `build/renderer`) |
| `npm run compile`   | TypeScript 7 type-check of every workspace (`tsc --noEmit --skipLibCheck`; see [TypeScript versions](#typescript-versions)) |
| `npm run test:unit` | Pure-function unit tests of every workspace (`node --test`, Node ≥ 23.6) |
| `npm run test:plugin` | End-to-end test of `plugins/git-metadata.mjs` (needs `myst`) |
| `npm run test:visual` | Playwright pixel-diff suite against the fixture |
| `npm run test:visual:update` | Refresh the local (`-darwin`) baselines |
| `npm run test:fouc` | WebKit first-paint guard (`webkit-fouc` project) |
| `npm run build:css -w themes/lecture` | Tailwind build only (`styles/app.css` → `app/styles/app.css`) |
| `npm run format -w themes/lecture` | Format code with Prettier |
| `npm run clean -w themes/lecture` | Remove build artifacts |

The manual theme (`themes/manual`) has its own `compile`, `test:unit`,
`test:smoke` and `test:e2e` scripts. The last two serve its fixture manual
with the bundle `make build-manual` assembles, so they need `myst` on `PATH`
and `THEME_TEMPLATE` pointing at that bundle:

```bash
make build-manual
npm run test:unit -w themes/manual
export THEME_TEMPLATE="$PWD/.deploy/quantecon-theme-manual"
npm run test:smoke -w themes/manual
npm run test:e2e -w themes/manual
```

The manual theme's [README](./themes/manual/README.md#development) says what
each suite covers.

### TypeScript versions

The workspaces are type-checked with TypeScript 7, but the root `node_modules`
holds TypeScript 5.9.3: `ts-jest`, which `thebe-core` pulls in, accepts only
TypeScript below 6. Which `tsc` runs depends on where it is resolved from:

- Every workspace with a `compile` script declares `typescript` `~7` in its
  own `devDependencies`. One that does not gets the root's 5.9.3 without any
  warning, so a new workspace must add it.
- Run the check through `npm run compile` (from the root, or inside a
  workspace) or `npx tsc` from inside a workspace: each finds that
  workspace's TypeScript 7. `npx tsc` from the repository root is 5.9.3.
- The `typescript` 7 package ships no `tsserver`, so editors cannot use it:
  VS Code's "workspace version" is the root's 5.9.3, otherwise the editor
  uses its bundled copy. Editor diagnostics can therefore differ from
  `npm run compile` and CI's; the compile is the one that counts.

## Project Structure

The repository is an npm workspace (`workspaces` in the root `package.json`)
with one lockfile and one root `node_modules`:

```
package.json         # workspace root: scripts, overrides, postinstall (patch-package)
package-lock.json
Makefile             # build-theme / build-zip → .deploy/quantecon-theme
patches/             # patch-package patches, applied to the root node_modules
plugins/             # build-time MyST plugins (git-metadata.mjs), pinned by raw URL
scripts/             # repository tooling (rewrite-raw-blocks.mjs, used by preview.yml)
docs/                # lecture theme feature reference
packages/
  common/            # @quantecon/theme-common — shared by every theme
    backend/         #   loaders.server.ts (content-server loaders)
    components/      #   Document, Search, LanguageSwitcher, Tooltip, ProjectFrontmatter,
                     #   PageHeaderHistory, PageProvider, LongCell, ColorSchemeToggle
    renderers/       #   lists.tsx (fancy ordered lists)
    styles/          #   lists.css, rtl.css, code-palette.css, color-scheme.css
    katex.ts         #   the self-hosted KaTeX stylesheet, imported by each theme (see Maths below)
    i18n.ts seo.ts longCell.ts revalidate.ts colorScheme.tsx colorSchemeCore.ts
    copyMath.ts copyMathFormat.ts
    tests/unit/      #   unit tests for the helpers above
themes/
  book/              # @quantecon/book-theme — ships as quantecon-theme-book.zip (book-v* tags)
    app/             #   React Router app: page types, breadcrumb, drawer, renderers
    styles/          #   manuscript.css (the design tokens) and book.css
    template/, template.yml, CHANGELOG.md, tests/unit/
  lecture/           # @quantecon/lecture-theme — ships as quantecon-theme.zip
    app/             #   React Router app: backend/, components/, hooks/, routes/, root.tsx
    styles/          #   Tailwind entry (app.css) and the lecture styles
    public/          #   static assets (logos, Thebe bundles)
    template/        #   files copied into the bundle (package.json, README, …)
    server.ts        #   the theme server `myst start` runs (build.start)
    renderer.ts      #   the static pre-renderer `myst build --html` runs (build.render)
    vite.config.ts react-router.config.ts
    template.yml     #   declared site options
    CHANGELOG.md     #   the lecture theme's release notes (vX.Y.Z tags)
    tests/           #   unit, plugin and Playwright (visual, FOUC, static) suites
  manual/            # @quantecon/manual-theme — ships as quantecon-theme-manual.zip (manual-v* tags)
    app/             #   React Router app: the page shell, the element renderers, diagrams
    styles/          #   tokens.css (the design tokens), the self-hosted fonts, a stylesheet per element
    public/fonts/    #   the fonts' OFL licences
    template/, template.yml, CHANGELOG.md, README.md
    tests/           #   unit, smoke and Playwright suites, and the fixture manual (tests/fixture)
```

### The package boundary

`packages/common` holds code a book or article theme needs as much as the
lecture theme does. Lecture-only code — the contents drawer, the outline, the
landing-page table of contents, the launch and compute toolbar — stays in
`themes/lecture`. When moving code across, keep these rules:

- **Common code never imports from a theme.** No `~/` imports in
  `packages/common`: `~` is each theme's own `app/` alias. Use relative imports
  inside the package, and give a component the options type it reads rather
  than a theme's `TemplateOptions` (see `LanguageSwitcher`).
- **Themes import by package name,** e.g.
  `import { Search } from '@quantecon/theme-common/components/Search'`.
- **The package is source, not a build.** It has no `dist/`: each theme's
  Vite build compiles it (production builds bundle every dependency,
  `ssr.noExternal`), and its third-party imports are `peerDependencies` that
  the theme supplies. The exception is `katex`, a `dependency` of the package,
  so that every theme serves one version of its stylesheet (see Maths below).
- **Side-effect imports need a `sideEffects` entry.** The package's
  `package.json` marks it free of side effects except the files it lists under
  `sideEffects`. A module that a theme imports only for its side effect, such
  as `katex.ts`, must be listed there, or the production build drops the
  import.
- **Tailwind must see it.** A theme's `tailwind.config.js` lists
  `../../packages/common/**` in `content`, or classes used only in common
  components are purged from the build.

**Maths.** A theme gets KaTeX by importing the shared module for its side
effect, after the theme's Tailwind stylesheet, last among its stylesheet
imports. The lecture and book themes do it at the end of their
`app/links.ts`, which `app/root.tsx` imports after the Tailwind bundle:

```ts
import '@quantecon/theme-common/katex';
```

That serves the KaTeX stylesheet and its fonts from the theme's own
`_assets/`, under the site's base URL, instead of from a CDN;
`packages/common/katex.ts` explains why it is an import and not a `links()`
helper. A theme does not declare `katex` itself. Theme-specific maths styling,
such as the book's display-maths spacing, stays in the theme's own CSS.

## Architecture: what the theme can and cannot compute

The two QuantEcon themes run in fundamentally different places, and one
consequence of that shapes most feature work here.

| | `quantecon-book-theme` (Sphinx) | this theme (MyST) |
| --- | --- | --- |
| Runs | at **build time**, inside the lecture repo | as a **runtime React Router server** (or its static pre-renderer), over pre-built content JSON |
| Sees the git repo? | **yes** — it can shell out to `git` | **no** — only each page's `mdast` and `frontmatter` |
| Customised through | Jinja templates and a Sphinx extension | React components and `myst.yml` |

**So any feature derived from the source repository cannot be computed by the
theme.** Git history, last-modified dates and computed launch paths all have to
reach it as data, put there by one of:

- a **MyST plugin or transform** that runs during `myst build` in the lecture
  repo and writes the value into the page's frontmatter — `plugins/git-metadata.mjs`
  is the one this repo ships;
- **built-in mystmd support**, where it already exists (frontmatter `date`, say);
- a **CI step** that pre-computes the value and feeds it in.

The component's job is then only to render what it was given. When a feature
looks impossible here, this is usually why, and the fix belongs upstream of the
theme.

## Upstream first, then here

This theme tracks upstream
[`jupyter-book/myst-theme`](https://github.com/jupyter-book/myst-theme)'s `book`
theme. **Before building anything custom, check whether it already exists
upstream** — or whether it could be contributed there rather than kept as
QuantEcon-only code.

Where it does not, build it here first: nothing waits on an upstream release.
Record what could later be upstreamed in
[`UPSTREAM-CANDIDATES.yml`](./UPSTREAM-CANDIDATES.yml), the feature-level
registry, noting the local PR as provenance. This repo is not a fork of
`jupyter-book/myst-theme`, so a candidate has to be ported rather than
cherry-picked.

## Making Changes

1. **Create a branch** from `main`:
   ```bash
   git checkout -b feat/my-feature
   ```

2. **Run type-checking** before committing:
   ```bash
   npm run compile
   ```

3. **Test a production build** to catch build-time issues:
   ```bash
   npm run prod:build
   ```

4. **Open a Pull Request** against `main`. CI will run type-check and build automatically.

## Patching a dependency

Some fixes have to land inside an installed package — usually an upstream bug we
need before upstream can ship it. Those live in `patches/` and are applied by
[patch-package](https://github.com/ds300/patch-package) from the `postinstall`
script, so every `npm ci` re-applies them.

To add or update one:

```bash
# 1. edit the file in place under node_modules/<pkg>/…
# 2. capture the diff
npx patch-package <pkg> --patch-dir patches
# 3. prove it: reverse it, watch the guard test fail, re-apply
npx patch-package --patch-dir patches --reverse && npm run test:unit
npx patch-package --patch-dir patches && npm run test:unit
```

Two rules make patches safe to live with:

- **Write a test that fails without the patch.** A patch that silently stops
  applying is worse than no patch — the package looks installed and behaves
  wrongly. `themes/lecture/tests/unit/execute-nested-cells.test.mjs` is the pattern: it imports
  the patched file directly, so it fails if the patch is missing. `test:unit`
  runs in CI *and* in `release.yml`, so the published bundle is covered too.
- **Expect a version warning, not a failure.** Patch filenames pin the version
  they were generated against. When a caret range floats to a newer patch
  release, patch-package still applies the patch and prints a mismatch warning;
  that is why the guard test matters. Upstream the fix so the patch can be
  dropped, and note the upstream PR in the patch's own comments.

Production builds bundle every dependency (`ssr.noExternal` in
`vite.config.ts`, and the client build always does), so patched code is inlined
into `server/` and `renderer/` and ships in the release zip — consumers get the
fix without installing anything.

## Execution model: where code cells can live

The theme registers executable `{code-cell}` blocks with the kernel wherever
they sit in the page AST — top-level or nested inside a directive — via the
`@myst-theme/jupyter` patch above. Cells are registered depth-first in
**document order**, which is execution order, so the in-page notebook's cell
sequence matches the source document 1-to-1 (nested cells also participate in
*Run all*). Only `{embed}` subtrees are skipped: their cells belong to another
page's notebook.

Nesting is unavoidable, because mystmd's gated directive syntax does not keep
cells at the AST root. `{solution-start}`/`{solution-end}` (and the `exercise`
equivalents) are authoring-level sugar resolved at parse time: the transform
folds the gated content back **under** the `solution` node, and no `gate`
attribute survives. Both authoring styles below produce the identical AST —
verified against myst v1.10.1 (qe-v10):

```
block[kind=notebook-code]        ← top-level cell
block
  solution                        ← {code-cell} inside a {solution} body
    block[kind=notebook-code]
  solution                        ← {code-cell} between solution-start/end gates
    block[kind=notebook-code]
```

This differs from the Sphinx world, where `sphinx-exercise` gates exist
precisely so myst-nb sees a top-level cell — that rationale does not carry over
to mystmd's rendered AST, so downstream code must never assume gated authoring
avoids nesting. Gated syntax remains the preferred *authoring* convention in
the lecture sources (cleaner jupytext-style round-trips, consistency with the
Sphinx-era repos), but the theme treats both styles identically. Making gated
cells genuinely root-level in the AST would be an upstream mystmd transform
change, not a theme or content fix.

## Code comments

Comments explain the code as it stands: what it does, and why it is written
that way when the code alone does not say. How it came to be written belongs
in git — the commit message, the PR and `CHANGELOG.md` — where it stays
accurate; a comment that narrates a project phase goes stale once the work is
done.

This applies to comments in code — including the comments in YAML, shell and
fixture files. Prose documentation (`README.md`, `docs/`, the test suite's own
`README.md`) is written for a reader who wants the project's history, and keeps
it — as does `PLAN.md`, which is a closed planning record rather than a live
one.

- **No project framing.** No phase numbers, `PLAN.md` items or milestones, and
  no issue number used as a label for the work that produced the code.
  `git log -L` traces any line back through the PRs that shaped it.
- **Link an issue only when the thread carries more than the comment can.**
  An upstream bug being worked around, a field a fork adds, the regression a
  test exists to catch, the measurements a claim rests on, an open decision
  that will change the code. State the point itself in the comment as well, so
  the comment stands on its own if the link rots.
- **Reasons, not comparisons.** "Matches the Sphinx build" on its own does not
  tell the next reader what breaks if the value changes. Give the reason: the
  measurement, the contrast ratio, the layout constraint.

  A constraint from another system *is* a reason, and naming it is not project
  framing — this theme reproduces the deployed Sphinx lecture sites, so for a
  value derived by measuring them, that derivation is the reason and belongs in
  the comment: `/* 14.4px: the lecture builds' .8rem of an 18px root */`. What
  the rule rules out is the bare comparison that leaves the number unexplained.

  Code ported from another project gets one line of provenance where the port
  starts.

### Matching the lecture builds, and when not to

Most values in `themes/lecture/styles/quantecon.css` are measurements of the deployed Sphinx
lecture sites, and most inherited colours come from `quantecon-book-theme`'s
own palettes. The rule the theme follows is: **match them, except where
matching them would fail WCAG.** Where it diverges it says so, with the
measurement, so the next reader does not "restore parity" and reintroduce the
problem. The existing divergences are the model:

- the outline's resting entries stay undimmed at 10.3:1, where the Sphinx panel
  composites its own to 4.47:1;
- the outline's active entry carries weight and a rule as well as colour, so the
  state is not colour-only (WCAG 1.4.1);
- the dark footer link is blue-300, because the inherited `#0072bc` composites
  to 2.2:1 at the footer's opacity;
- content is a flat 18px off a `rem` root, rather than the Sphinx builds'
  px root, which is a WCAG 1.4.4 problem;
- the footer's text, and its light-mode link, are darker than the lecture
  builds' (`#3b3b3b` and `#00436f`, `#b5b5b5` in dark mode), because the
  inherited values composite to 4.17:1, 3.01:1 and 3.92:1 at the footer's
  70% opacity.

Changing an inherited value for any *other* reason is a two-theme decision, not
a fix this repo makes alone — it would reintroduce a difference against the live
sites. Open an issue instead (see #172 for the code palette). When you compute
a contrast ratio, composite any `opacity` on the element first: the declared
colour is not what the reader sees.

## CI: visual tests and PR previews

Two things run on every pull request.

**The visual gate.** A `visual` job pixel-diffs the fixture (desktop, mobile and
sidebar-open) against the committed baselines in
`themes/lecture/tests/visual/__snapshots__`. Playwright runs from
`themes/lecture`, so to run a single project locally, `cd themes/lecture`
first (or use the root `npm run test:visual`). Baselines are platform-suffixed: refresh the
`-linux` ones by commenting `/update-snapshots` on the PR, and the `-darwin`
ones locally with `npm run test:visual:update`. Playwright is the only gate.

**The rendered preview.** `preview.yml` builds a real lecture site —
`QuantEcon/lecture-python-programming` — with the PR's theme, through a static
`myst build --html`. That is the export path a live `myst start` never
exercises, so the preview catches static-build defects the Playwright suite
cannot. It deploys to the `gh-pages` branch under `pr-preview/pr-<n>/`,
sticky-comments the link, and tears the directory down when the PR closes.
Deploying needs only `GITHUB_TOKEN`; `MANUAL_READ_TOKEN` is passed to the
"Fetch the operations manual" job alone (see below).

The content repo is still a legacy Jupyter Book, so the workflow's `myst init`
step doubles as a migration-readiness check: if the Jupyter Book upgrade breaks
on real lecture content, the preview build is where it shows. The preview is
qualitative — it is not a gate.

The same run builds the book theme on a real book, *Economic Networks*
(`QuantEcon/book-networks.mystmd`), and publishes it at
`pr-preview/pr-<n>/book/`. The book is built with the renderer its edition
deploys with, the QuantEcon mystmd fork (`MYSTMD_FORK_REF` in `preview.yml`,
built from its tag), with the edition's fancy-lists plugin and stylesheet
removed, since the theme replaces them. The edition has no contents page or
cover image yet, so the preview adds a contents page, and the hero image of
the book's public site (networks.quantecon.org) as the project thumbnail,
which the cover draws on its book. A shared change that breaks either theme's
static build fails the preview.

*Economic Networks* uses few of the admonitions, margin notes, epigraphs,
dropdowns and notebook outputs the book theme styles, so the run also builds
the theme's own test book, `themes/book/tests/fixture`, which has every
element, and publishes it at `pr-preview/pr-<n>/book-test/`. It is built with
the released mystmd, as the theme's tests build it, and a failure fails the
preview, as the book's does.

The run also builds the manual theme on the operations manual
(`QuantEcon/manual`) and publishes it at `pr-preview/pr-<n>/manual/`. The
manual is a mystmd project (`manual/myst.yml`), with its own site options;
the preview swaps only its pinned theme for the pull request's, and builds it
with the pinned mystmd, without running its code cells. It is built from the manual's default branch, so every theme
pull request previews that branch publicly, as the manual's owner has decided.

The manual's repository is private, so a job of its own, "Fetch the operations
manual" (`manual-source`), reads it. That job gives `GITHUB_TOKEN` no
permissions (`permissions: {}`) and runs nothing from this repository: it
checks the manual out with the `MANUAL_READ_TOKEN` secret, a token that can
only read that repository, with `persist-credentials: false`, and uploads the
book's folder as an artifact. The preview job downloads the artifact and
builds it. A third job, "Delete the fetched manual" (`manual-source-cleanup`),
deletes the artifact when the run ends, however it ended; the artifact's
one-day retention is the fallback if the deletion fails. So "Re-run failed
jobs" on the preview job alone finds no artifact and reports the manual as not
fetched: re-run all jobs instead.

A run without the secret, such as Dependabot's, skips the manual with a
notice, and the sticky comment says so. A manual that fails to fetch or build
does not hold back the other previews (a manual theme that cannot build at all
fails the test manual first, below), and the comment says whether it
failed while fetching, converting, building or staging the manual. On a pull
request that changes what the manual preview is built from (`themes/manual`,
`packages/common`, `patches/`, `preview.yml`, the mystmd pin in
`.github/mystmd/`, the `Makefile` or the root package files), in a run with
the secret, a check after the deploy then fails
the job unless the manual's home page and the first page of each of its
contents groups are staged as pages of the manual theme. It warns, without
failing, if GitHub Pages has not served those pages within about three
minutes: a Pages deployment can be slow, or be cancelled by the next push to
`gh-pages`.

The operations manual uses few of the elements the manual theme styles, so
the run also builds the theme's own test manual, `themes/manual/tests/fixture`,
which has a page for each of them, and publishes it at
`pr-preview/pr-<n>/manual-test/`. It needs no secret, so every run builds it,
and a failure fails the preview, as the book's does.

**The manual theme's tests.** The `manual` job in `ci.yml` ("Manual theme")
runs the manual theme's unit tests, then installs the pinned mystmd, builds
the theme with `make build-manual`, and runs its smoke check and its
Playwright tests on the fixture manual. A pull request that breaks the manual
theme's build or its tests fails it.

**The mystmd version.** `ci.yml`, `preview.yml` and `update-snapshots.yml`
install the mystmd CLI at the version in `.github/mystmd/package.json`, so a
new mystmd release changes what CI runs only through a pull request. Dependabot
checks for one weekly and opens that pull request (`.github/dependabot.yml`).
To bump it by hand, set the new version in that file; nothing else names it.
The pull request's visual job and preview then run on the new mystmd: if the
baselines change because mystmd renders the fixture differently, check the
diffs and refresh them with `/update-snapshots`. The book preview's mystmd
fork is pinned separately, by `MYSTMD_FORK_REF` in `preview.yml`.

Every one of those installs runs `.github/mystmd/install.sh`, which installs
exactly the pinned version or fails: a missing or unreadable pin, or one that
is not an exact version, stops the job rather than installing the latest
mystmd, and the script checks `myst --version` afterwards. `/update-snapshots`
captures with the pin on the pull request's head branch, which it checks out,
while the `visual` job compares under the pin of the branch merged with
`main`. So a branch that is behind a pin bump on `main` should merge `main`
before `/update-snapshots`; a branch from before the pin has no
`.github/mystmd/package.json`, and the command fails and says so.

**Timeouts.** Every job in `.github/workflows` sets `timeout-minutes`, a few
times its usual duration, so a hung job fails in minutes instead of at GitHub's
six-hour default. Give a new job one too.

## Commit Convention

We use conventional commits:

- `fix:` — Bug fixes
- `feat:` — New features
- `chore:` — Maintenance (deps, config, CI)
- `docs:` — Documentation only
- `ci:` — CI/workflow changes

## Releases

Versioning is **manual**: a curated [Keep a Changelog](https://keepachangelog.com/) entry +
a `vX.Y.Z` git tag. (Changesets was removed — see [#71](https://github.com/QuantEcon/quantecon-theme-src/issues/71).)

Each theme keeps its own changelog and tag series. The lecture theme's is
[`themes/lecture/CHANGELOG.md`](./themes/lecture/CHANGELOG.md), released on `vX.Y.Z` tags; the
steps below are for it.

As you work, add your change to the `## [Unreleased]` section of [`themes/lecture/CHANGELOG.md`](./themes/lecture/CHANGELOG.md)
under the appropriate category (`Added` / `Changed` / `Fixed` / `Security` / `Dependencies`),
with a link to the PR.

To cut a release:

1. In `themes/lecture/CHANGELOG.md`, move the `## [Unreleased]` entries under a new `## [X.Y.Z] - YYYY-MM-DD`
   heading, add the footer compare link, and re-point the `[Unreleased]` compare link's base
   at the new tag (`compare/vX.Y.Z...HEAD`).
   Wrapping the entry text is fine — the release workflow unwraps it, because GitHub renders
   release bodies (unlike committed Markdown) with single newlines as line breaks.
2. Bump the version in `themes/lecture/package.json` (e.g.
   `npm version X.Y.Z --no-git-tag-version -w themes/lecture`).
   You do **not** need to bump `template.yml` — the release workflow stamps its `version`
   from that `package.json` into the published bundle, so the two cannot drift.
   Do bump the two pinned `vX.Y.Z` URLs in `README.md` (the `site.template` example
   under "Usage with MyST" and the git-metadata plugin URL), and the `site.template`
   example in `themes/lecture/template/README.md`, which ships in the zip as its
   README: the release guard does not check them, and a stale example hands
   consumers a superseded release
   ([#158](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/158)).
3. Commit (`chore(release): prepare vX.Y.Z`) and open a PR.
4. After merge, tag the release commit and push the tag:
   ```bash
   git tag vX.Y.Z && git push origin vX.Y.Z
   ```
5. The tag triggers [`release.yml`](./.github/workflows/release.yml), which builds the
   theme, zips the bundle, and publishes a **GitHub Release** for the tag with
   `quantecon-theme.zip` attached, using the version's `CHANGELOG.md` section as the
   release notes. The workflow **fails**, before it publishes anything, if the tagged
   commit is not on `main`, if the tag does not match `themes/lecture/package.json`, or
   if `themes/lecture/CHANGELOG.md` has no `## [X.Y.Z] - YYYY-MM-DD` section: a heading
   with no date, such as `## [X.Y.Z] - unreleased`, fails it. The `main` check covers
   only tags on commits that contain it: see "What the `main` check covers" below.

### Releasing the book theme

The book theme (`themes/book`) follows the same steps on its own files and
tags: its changelog is `themes/book/CHANGELOG.md`, its version
`themes/book/package.json`, and its tag `book-vX.Y.Z`. The tag triggers
[`release-book.yml`](./.github/workflows/release-book.yml), which attaches
`quantecon-theme-book.zip` to a release that is **not** marked latest, so the
repository's latest release stays the lecture theme's. The two tag patterns
cannot overlap (`v*.*.*` matches from the start of the tag name). The release
PR sets the date in the version's changelog heading
(`## [X.Y.Z] - YYYY-MM-DD`, step 1), since the release fails a heading with no
date, and bumps the `site.template` URL in `themes/book/README.md`, as step 2
says for the lecture theme's.

The release workflows (these two, and the manual theme's below) have the same
two jobs. `build`, with a read-only token
that its checkout does not keep, fails unless the tagged commit is on `main`,
runs the guards, installs, tests, builds and zips, and uploads the zip and the
release notes as an artifact. `publish`, the only job that can write, checks
nothing out: it downloads the artifact and creates the release, with its
actions pinned to a commit SHA that Dependabot updates. Apart from the theme's
name, paths, tag pattern and whether the release is marked latest, the three
workflows are the same; keep them so.

**What the `main` check covers.** A tag runs the release workflow as it is at
the commit the tag names, not as it is on `main`. So the check, and the
read-only `build` job, apply to tags on commits that contain them
([#383](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/383)). A tag
on an older commit, such as one on a branch cut before #383 merged and
never updated from `main`, runs the old one-job workflow, which has a write
token throughout and no `main` check; and a tagged commit that edits the
workflow runs its own edit. The control that does not depend on the tagged
tree is the repository's **Release tags** ruleset, set up on 2026-12-11
([#388](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/388)):
only the Maintain and Admin roles can create, update or delete a tag matching
`v*`, `book-v*`, `manual-v*` or `pre-slimdown-*` (the backup tag on v3.2.1's
commit). It is a repository setting, under Settings, Rules, Rulesets; a
change to it is the owner's.

If a release run fails, the failed run published nothing (except a release candidate's pre-release, below), so recovery is safe:

- **Transient build failure** (e.g. a hung build hitting the step's timeout): no
  changes needed — re-run the failed workflow from the Actions UI. If only `publish`
  failed, "Re-run failed jobs" runs it again with the same artifact, which is kept for
  seven days; after that, re-run all jobs.
- **Guard failure** (tagged commit not on `main` / version mismatch / missing or
  undated changelog section): land the fix on `main` via a PR, then **move the tag**
  to the new commit on `main` — a pushed tag cannot simply be re-pushed:
  ```bash
  git tag -f vX.Y.Z <new-commit-sha>
  git push --force origin vX.Y.Z
  ```

To test the bundle/artifact locally without cutting a release, use
`make build-theme` (assembles the bundle into `.deploy/quantecon-theme`, as used
by the visual test harness) or `make build-zip` (also produces the
release-equivalent zip).

### Releasing the manual theme

The manual theme (`themes/manual`) follows the same steps on its own files and
tags: its changelog is `themes/manual/CHANGELOG.md`, its version
`themes/manual/package.json`, and its tag `manual-vX.Y.Z`. The tag triggers
[`release-manual.yml`](./.github/workflows/release-manual.yml), which attaches
`quantecon-theme-manual.zip` to a release that is **not** marked latest, so the
repository's latest release stays the lecture theme's. The three tag patterns
cannot overlap (each matches from the start of the tag name, and `v*.*.*`,
`book-v*.*.*` and `manual-v*.*.*` start differently);
`themes/manual/tests/unit/release.test.mjs` checks them.

The release PR sets the date in the version's changelog heading
(`## [X.Y.Z] - YYYY-MM-DD`, step 1): the release fails a heading with no date,
such as `## [0.1.0] - unreleased`. Until the first release, the manual theme's
README gives its `site.template` URL with the tag series (`manual-vX.Y.Z`). The
first release's PR drops "No release has been cut yet." from
`themes/manual/README.md` and "with no release yet" from the root README, and
names the real version in the README's example URL; later releases bump that
URL, as step 2 says for the lecture theme's.

The workflow has two jobs. `build`, with a read-only token that its checkout
does not keep, fails unless the tagged commit is on `main`, runs both guards,
installs, tests, builds and zips, and uploads the zip and the release notes as
an artifact. `publish`, the only job that can write, checks nothing out: it
downloads the artifact and creates the release. A failed run is recovered as
above, with the `manual-vX.Y.Z` tag; a tag on a commit that is not on `main`
is moved the same way. If only `publish` failed, "Re-run failed jobs" runs it
again with the same artifact, which is kept for seven days; after that, re-run
all jobs.

To test the bundle/artifact locally without cutting a release, use
`make build-manual` (assembles the bundle into `.deploy/quantecon-theme-manual`)
or `make build-manual-zip` (also produces the release-equivalent zip).
`npm run test:release -w themes/manual` runs the release workflow's guard, build
and zip steps on your checkout without a tag. It fails unless both jobs have
exactly the steps it expects, in order; it checks each guard, compares the zip
the publish step would attach with `make build-manual-zip`'s, and builds the
fixture manual from the zip served at a release URL. CI's `manual-release` job
runs it on every pull request, on the runner the release's `build` job uses.

### Release candidates

A version with a pre-release part (`4.0.0-rc.1`, so the tag `v4.0.0-rc.1`;
`book-v0.2.0-rc.1`; `manual-v0.2.0-rc.1`) is released by the same steps: the
release PR sets it in `package.json` and gives it a dated changelog heading,
`## [4.0.0-rc.1] - YYYY-MM-DD`. Each workflow publishes such a version as a
GitHub **pre-release**, never marked latest, so a site can pin the
candidate's URL to test it while `/releases/latest` stays the last release.
The workflow reads the pre-release part from the version in `package.json`
(its version guard's `prerelease` output), not from the tag: every `book-v`
and `manual-v` tag has a hyphen in its prefix.
Leave the pinned URLs in `README.md` and `themes/lecture/template/README.md`
(step 2) at the last full release: a candidate is for testing, and those
examples are what consumers copy. The final release's PR moves the
candidate's entries under the final version's heading and bumps the pins.

A pre-release is published as soon as it is created, and its zip is uploaded
after, where a full release stays a draft until its zip is on it. So if a
candidate's upload fails, the pre-release is public without its zip until
"Re-run failed jobs" uploads it to the same release.

## Notes

- The theme is built on [React Router 8](https://reactrouter.com/) with [Vite](https://vite.dev/), and [@myst-theme](https://github.com/jupyter-book/myst-theme) 2.x.
- Tailwind CSS is used for styling — see `themes/lecture/tailwind.config.js` for the theme configuration.
- TypeScript strict mode is enabled — all code must pass `tsc --noEmit` with
  TypeScript 7, run through `npm run compile` (see
  [TypeScript versions](#typescript-versions): `npx tsc` from the root is 5.9.3).
