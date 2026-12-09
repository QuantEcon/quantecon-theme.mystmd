# Changelog — QuantEcon book theme

All notable changes to the book theme (`themes/book`, released as
`quantecon-theme-book.zip` on `book-vX.Y.Z` tags) are recorded here, in the
[Keep a Changelog](https://keepachangelog.com/) format. The lecture theme
keeps its own changelog in `themes/lecture/CHANGELOG.md`.

## [Unreleased]

### Changed

- The reader's colour-scheme choice stays under `myst:theme`, as `light` or
  `dark`, the key upstream's toggle reads and writes, so a choice made on a
  lecture site on the same origin is the reader's choice in the book too, and
  wins over its default. The book stores only what the reader picks with the
  toggle, never a scheme the operating system picks. Upstream's code, which
  the lecture theme runs while it sets no default, does store the operating
  system's switches there, so a reader may arrive with one of those: the
  accepted cost of sharing the key. See `docs/dark-mode.md`
  ([#373](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/373))
  ([#389](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389)).
- A colour-scheme choice made in another tab, with the book's toggle or
  upstream's, applies at once to the pages open in the others. A page whose
  inline colour-scheme script did not run, blocked by a content security
  policy, say, takes its scheme when it hydrates, rather than staying in the
  light styles whatever the reader chose and the site default
  ([#373](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/373))
  ([#389](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389)).

### Fixed

- An invalid `default_color_scheme`, such as `ligth`, gives the documented
  default, light, and a warning on the `myst start` or `myst build --html`
  output and in the browser's console. It used to become `system` without a
  word, so a typo for light opened dark on a dark system
  ([#373](https://github.com/QuantEcon/quantecon-theme.mystmd/issues/373))
  ([#389](https://github.com/QuantEcon/quantecon-theme.mystmd/pull/389)).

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
