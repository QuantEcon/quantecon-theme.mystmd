# Changelog — QuantEcon book theme

All notable changes to the book theme (`themes/book`, released as
`quantecon-theme-book.zip` on `book-vX.Y.Z` tags) are recorded here, in the
[Keep a Changelog](https://keepachangelog.com/) format. The lecture theme
keeps its own changelog in `themes/lecture/CHANGELOG.md`.

## [Unreleased]

### Fixed

- Every kind of code token takes a Manuscript colour. The book coloured 13
  kinds; the rest (parameters, decorators and prompts, interpolations,
  variables, regular expressions, YAML bullets, links, tags in comments and
  others) fell through to upstream's XCode and VS 2015 palettes, as did the
  dark code ground
  ([#343](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/343)).
  - Every token now passes WCAG AA on the code ground and on an emphasised
    line, in light and dark. Code has its own colours for this
    (`--qb-code-*`). In light, strings, function and class names,
    decorators and literals are a shade darker than their prose hues.
    Comments move from `faint` to `muted` in both schemes, a shade darker
    still in light.
  - Line numbers are quiet, as comments are, where upstream drew them gray
    and blue. An emphasised line no longer also lays a faint band across the
    top of the page.

## [0.1.0] - unreleased

> The theme runs on React Router 8 and Vite with `@myst-theme/*` 2.1.1, as the
> lecture theme does. A book needs **mystmd 1.11.0 or later** (QuantEcon/mystmd
> from `qe-v11`) for `myst build --html`, and **Node 22.22 or later**.

### Changed

- The bundle is two self-contained builds, `server/` for `myst start` and
  `renderer/` for `myst build --html`, with every dependency compiled in, so
  there is nothing to install and no lockfile in the zip.
- The reader's colour choice is kept in `localStorage` on every kind of site;
  the theme cookie and its `/api/theme` route are gone, as upstream's are.

### Added

- The book theme in the Manuscript direction: Newsreader and IBM Plex Mono,
  self-hosted; warm paper in light and dark; the cover, contents, chapter and
  code page types; a Part › Chapter › Section breadcrumb over a contents
  drawer; a right gutter for margin notes; understated theorem environments.
- Proof headers take the kind's numbering template ("Fact 2.2.1"), as
  QuantEcon/myst-theme `qe-v1` does (see QuantEcon/mystmd#149).
- Fancy ordered lists ((a), (i), iv.) rendered natively, so a book needs no
  fancy-lists plugin.
- `default_color_scheme` (`light` by default), replacing the converted
  editions' `light_default.py` rewrite of the built pages.
- `citation_*` meta for Google Scholar and reference managers.
- The cover's drawn book takes the project's `thumbnail` as its cover art.
- PR previews build *Economic Networks* with the book theme, at
  `pr-preview/pr-<n>/book/` beside the lecture preview
  ([#271](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/271)).
- Chapters written as notebooks: their stored outputs render, and a
  `{figure}` can embed one. Live compute is off
  ([#271](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/271)).
