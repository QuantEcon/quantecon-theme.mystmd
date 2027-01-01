# QuantEcon book theme (`themes/book`)

The QuantEcon book theme for MyST, in the **Manuscript** direction of
[QuantEcon/demo-book-theme-designs](https://github.com/QuantEcon/demo-book-theme-designs).
It is `@quantecon/book-theme`, a React Router app on the shared
[`packages/common`](../../packages/common), and ships as
`quantecon-theme-book.zip` on its own `book-vX.Y.Z` tag series.

## Using it

```yaml
# myst.yml
site:
  template: https://github.com/QuantEcon/quantecon-theme.mystmd/releases/download/book-v0.3.0/quantecon-theme-book.zip
```

Pin a release: each is on the repository's
[releases page](https://github.com/QuantEcon/quantecon-theme.mystmd/releases)
under its `book-vX.Y.Z` tag. To try a build of `main` instead, run
`make build-book` at the repository root and point `site.template` at
`.deploy/quantecon-theme-book`.

The theme is built for the QuantEcon mystmd fork's book mode (`numbering.book`,
chapter enumerators, the `(i)`/`(a)` list parser), which the converted editions
use, and runs on any mystmd that runs the lecture theme.

## Page types

| Page | What it shows | Comes from |
| ---- | ------------- | ---------- |
| **Cover** | title and subtitle (split at the title's colon), authors with affiliations, *Read online* (to the contents page, or the first page without one) / *Download PDF* (*Download PDF ▾*, a menu, with two or more PDFs) / *Cite ▾* / *Source* (*Code ▾*, with a `code` part), the printed book's card under them (with a `print_edition` part), a drawn book (with the project's `thumbnail` as its cover art, when it has one), a strip of facts, the index page's text, a "Report it" line (with `report_error_url`), and a card per chapter | the project's index page, `myst.yml` (`title`, `subtitle`, `authors`, `date`, `downloads`, `github`, `doi`, `venue`, `thumbnail`), and the site options and parts (below) |
| **Contents** | front matter in roman numerals, the parts and chapters with their one-line glosses, the appendices | the page with the slug `contents`, listed in the toc. mystmd takes a page's slug from its file name, so the file is `contents.md` (or `contents.ipynb`). Glosses are each page's `description`. Print page numbers are not shown |
| **Chapter** | eyebrow (the part), chapter numeral, title, lede (`subtitle` or `description`), the text, previous / next | every other page |
| **Chapter with code** | the same, with code cards: language, file name, copy button, highlighting in the Manuscript palette, which colours every kind of token the highlighter emits at WCAG AA contrast | `code` blocks, any language; Python, Julia, R, shell, JavaScript, JSON, YAML and LaTeX are highlighted |

Around every page: a masthead with a burger for the contents drawer, the
breadcrumb Part ▾ › Chapter ▾ › Section ▾ (each a menu of its siblings, the
section crumb following the reading position), search, *Download PDF*,
*Cite* and *Source* as icons (a download arrow, a quotation mark and the
GitHub mark, with tooltips), and the light/dark toggle. The PDF is the first
PDF in the project's `downloads` and downloads under its own file name;
Source opens the project's `github` in a new tab; a book without one shows
nothing for it. With two or more PDFs the PDF icon opens a menu of them, and
with a `code` part a `</>` icon, the Code menu, takes Source's place; each
is described below, with the Cite menu. The drawer opens with a link to the
contents page (or, without one, the cover's list of chapters); below 600px
the masthead drops the PDF, Cite and Source icons and the drawer lists them
under that link instead. Search is a field, as the design draws it, with
the shortcut that opens it: ⌘K on a Mac, Ctrl K elsewhere. The design's `/`
key is not bound, because a single-key shortcut would need a reader setting to
turn it off (WCAG 2.1.4). Below 980px search is an icon. On wide screens the
text column has a 16rem right gutter, where MyST `margin`/`aside` content
sits.

A book with two or more PDFs in `downloads`, such as a translation, offers
them all: the cover's *Download PDF* button and the masthead's icon gain a
chevron and open a menu of them, and the drawer lists each on its own line.
A row shows the PDF's language as a short tag, then its `title`, marked as
being in that language, and its size (read when the menu first opens; left
out when the server does not give it, or the file is on another site). A
book with one PDF keeps a direct link, as before, and `citation_pdf_url` is
always the first PDF.

The language comes from the file's name: a language code at its end, after
a hyphen. `economic-networks-zh.pdf` is Chinese and `book-pt-BR.pdf`
Brazilian Portuguese: the code is two letters, optionally followed by a
script (`zh-Hant`) or a region (`pt-BR`), written in its current form (not
`in`, `iw` or `sh`), and `Intl.DisplayNames` must know it. It counts only
when taking it off leaves a name another of the book's PDFs shares, either
as its whole name (`economic-networks.pdf`) or with a code of its own
(`book-en.pdf` beside `book-zh.pdf`). So `book-vol-i.pdf` and
`book-vol-ii.pdf` name no language, and nor do `chapter-2.pdf` or
`book-final.pdf`. A PDF without a language is in the book's own (the page's
`lang`, English unless set).

A book whose PDF names end in a hyphen and two letters that mean something
else should rename them, since the rule cannot tell them from a language:
`book-sm.pdf` and `book-lg.pdf` share a stem, and `sm` and `lg` are codes
(Samoan and Ganda); `book.pdf` beside `book-uk.pdf`, a UK edition, reads as
Ukrainian; and a set of six or more volumes numbered in roman numerals
(`book-i.pdf` to `book-vi.pdf`) shares a stem, so `-ii` and `-vi` read as
Sichuan Yi and Vietnamese. A code that has a current form of its own is
refused: `-tl` (Tagalog) is now `fil`, and a three-letter code such as
`-fil` is refused too, so a Tagalog or Filipino edition reads as the
book's own language.

The tag is the code in capitals for a language written in Latin script (EN,
FR) and the language's own name otherwise (中文, 日本語), never naming the
region.

```yaml
project:
  downloads:
    - file: economic-networks.pdf
      title: PDF version
    - file: economic-networks-zh.pdf
      title: 中文版 PDF
```

Every page offers the book's citation: a *Cite ▾* button on the cover, after
*Download PDF*; a quotation-mark icon in the masthead, after the PDF icon;
and below 600px "Cite this book" in the drawer, which opens the panel in
place. The panel has tabs for APA 7, Chicago (18th ed.; notes-bibliography,
the bibliography entry) and BibTeX over the citation, then *Copy*, which
puts the selected style on the clipboard as plain text, and *Download .bib*
and *.ris*, files named from the title (`economic-networks.bib`). The
citation is generated from the project's metadata
([`app/cite.ts`](./app/cite.ts)): `title`, whose subtitle is `subtitle` or
else the part after its first colon; `authors`; the year of `date`; `doi`;
and the publisher, the `publisher` site option or else `venue.title`, which
`citation_publisher` uses too. mystmd 1.15.0 takes `date` as a full date or
a quoted year (`2024-01-01`, `"2024"`) and drops an unquoted `2024`; without
a date the citation has no year (APA's "n.d."). A book that has its
publisher's BibTeX file can name it in `citation_bib`: the BibTeX tab shows
it and *Download .bib* serves it as it is, while APA, Chicago and RIS still
come from the metadata. A book without a title has no Cite control.

- **APA's sentence case.** A title already in sentence case is kept as
  written, its proper nouns with it ("Dynamic programming with Python"). A
  title in title case has each word that is only capitalised put in lower
  case, keeping acronyms and words with a capital inside them ("GDP",
  "iPhone", "McKay"), so a proper noun in it is lowercased too: "Dynamic
  Programming with Python" gives "Dynamic programming with python". Write
  such a title in sentence case to keep it. A proper noun all in lower case
  ("pandas") makes a title read as sentence case, and it is kept as written.
- **Chicago** lists up to six authors, and for more the first three and "et
  al.", and gives no place of publication, as its 18th edition allows.
- **Names with a suffix.** Write a suffix after the name ("Martin Luther King
  Jr.", "Henry Ford III") or in BibTeX's order, "King, Jr., Martin Luther".
  Each style puts it in its place: APA "King, M. L., Jr.", Chicago "King,
  Martin Luther, Jr.", BibTeX "King, Jr., Martin Luther".

```yaml
project:
  title: 'Economic Networks: Theory and Computation'
  authors:
    - name: Thomas J. Sargent
    - name: John Stachurski
  date: 2024-01-01
  doi: 10.1017/9781009456340
site:
  options:
    publisher: Cambridge University Press
    citation_bib: citation.bib
```

A book whose code lives elsewhere, such as notebooks in a companion
repository or a package on PyPI, lists it in a `code` site part: a markdown
list, one link per item, with a short description after it. The cover's
*Source* button then becomes *Code* and the masthead's GitHub icon a `</>`
icon, each with a chevron, opening a menu of the part's links and then,
after a rule, *This website's source*: the project's `github`, described by
its repository's name ("book-networks.myst, on GitHub"). A row shows an icon
for the link (a notebook for a link whose path names notebooks, `ipynb` or
`notebook`, on any host; the GitHub mark for another GitHub link; a package
for PyPI; a chain link otherwise), the link's text as its title and the
description under it, where inline code stays code. Every link opens in a
new tab. Below 600px the drawer lists the same links, by title, with the
description in each link's name for a screen reader. A link may be in bold
or italics. A link to a DOI (`https://doi.org/…`) counts too: mystmd turns
it into a citation when doi.org answers during the build, and the menu reads
the citation's URL and text. That text is the link's own, or, where the link
text was only the DOI, the citation mystmd renders in its place ("Author
(year)"); `doi:…` only when that rendering fails. An item that does not
start with an http(s) link is left out, and so is a list inside an item.
Without the part, *Source* and the GitHub icon link `github`, as before.

```yaml
site:
  parts:
    code: |
      - [Jupyter notebooks](https://github.com/QuantEcon/book-networks.companion/tree/main/ipynb): The book's code, on GitHub
      - [Python package](https://pypi.org/project/quantecon-book-networks/): `quantecon-book-networks`
```

The parts come from the `myst.yml` toc groups: a group whose title or
`section:` says front or back matter is numbered in roman numerals, an
appendix group in letters (unless the pages carry enumerators, as in book
mode), anything else is a part. "Part I", "Part II" labels appear only when a
book has more than one titled part.

## Reading furniture

Inside a chapter, the elements a reader meets are set in the same language
as the theorem environments: understated, with italic labels and hairline
rules in an element's hue, and no heavy fills.

| Element | How it looks | MyST |
| ------- | ------------ | ---- |
| **Admonitions** | an italic label and a 1.5px rule in the kind's hue, no fill or icon. Five families: blue (note, seealso), green (tip, hint), clay (important), amber (attention, caution, warning) and red (danger, error). A generic `{admonition}`, which has no kind, takes the proof's grey | every `{note}`-style kind and `{admonition}` |
| **Collapsible admonitions and dropdowns** | the same label, followed by ▸ / ▾ as on a folded environment; a dropdown takes the proof's grey | `:class: dropdown`, `{dropdown}` |
| **Exercises and solutions** | a hairline rule and a mono clay label (unchanged) | `{exercise}`, `{solution}` |
| **Citations** | upright, in the text colour, with a dotted hairline in the link hue; a hover card with the reference | `{cite}`, `{cite:p}`, `{cite:t}`, `{cite:author}`, `{cite:year}` |
| **References** | author–year entries with a hanging indent, numbered instead when `numbered_references` is on, set smaller in the muted colour under a mono kicker in the same colour and one hairline | the page's bibliography |
| **Cross-references** | links with a dotted hairline, and a hover card previewing the target as it is set in the text | `{eq}`, `{numref}`, `{ref}`, `{prf:ref}`, to equations, figures, tables, environments and sections |
| **Figures in dark mode** | on a white background, in the page, a hover card and the enlarged view, unless the class `dark-light` takes it away ([Images](../../docs/dark-mode.md#images)) | `{figure}`, `{image}`, a code cell's plot |
| **Footnotes** | a small mono numeral in the house blue, without brackets, with a hover card; the notes, with their numbers, set smaller in the muted colour under a mono "Notes" kicker in the same colour and one hairline | `[^label]` |
| **Margin notes** | small and muted in the 16rem gutter, opened by a clay ▸ and set off by a hairline; below 1080px, a filled box in the column with a clay rule | `{margin}`, `{aside}` |
| **Search** | the shared search dialog on the paper, with the body face and ruled results | the masthead's search button, or Ctrl/⌘ K |

Hover cards are a sheet of the paper with a hairline border, the theme's
shadow and a blue rule down the left edge. All of this is CSS in
[`styles/book.css`](./styles/book.css), scoped to the book; the shared
components in `packages/common` are not changed.

## House style

Two defaults for QuantEcon's books, settled by the first read-through of a
book against its PDF:

- **Captions** of figures and tables are centred. A code block's caption
  keeps its start alignment.
- **Epigraphs.** The `epigraph` directive sets the quotation as a narrow
  italic block flush right, with its attribution (a last paragraph that
  opens with `--` or an em dash) set right beneath it, below a hairline, as
  LaTeX's epigraph package draws them:

  ```markdown
  :::{epigraph}
  The purpose of computing is insight, not numbers.

  -- Richard Hamming
  :::
  ```

  `:class: no-rule` leaves the hairline out. In a right-to-left book the
  block and its attribution mirror to the left. On a phone the block takes
  the column's full width.

A quotation that is not an epigraph keeps the plain style, with a rule down
its left.

## What a book no longer needs

- **A `book.css` rule centring captions.** The theme centres them.
- **`fancy-lists.mjs` and `fancy-lists.css`.** `(i)`, `(a)` and `iv.` lists
  render with their markers natively (the lecture theme's list renderer, now
  shared).
- **`light_default.py`.** Light is the default; `site.options.default_color_scheme`
  takes `light`, `dark` or `system`. The reader's own choice still wins.
- **QuantEcon/myst-theme `qe-v1`.** Proof headers take the kind's numbering
  template, so `numbering: {proof:property: {template: 'Fact %s'}}` heads the
  environment "Fact 2.2.1" (see QuantEcon/mystmd#149).

It adds `citation_*` meta (title, authors, publisher, DOI, PDF; a chapter as
`citation_inbook_title` of the book) for Google Scholar and reference managers.

Copied maths pastes once, as its TeX, as it does from the lecture theme: see
[Copying maths](../../docs/typography.md#copying-maths).

## Site options

Declared in [`template.yml`](./template.yml) (the CLI drops anything else):
`default_color_scheme`, `masthead_title`, `series`, `license_label`, `style`
(a stylesheet of the book's own), `numbered_references`, the meta options
`twitter`, `site_url`, `og_logo_url`, `twitter_logo_url`, `favicon` (QuantEcon's
icon, built into the theme, when unset), the analytics keys, `hide_search`,
`report_error_url` and `print_edition_label` (below), and the Cite menu's
`publisher` (the book's publisher; the venue title when unset) and
`citation_bib` (a BibTeX file of the book's own).
Its site parts (`site.parts`, markdown): `footer`, the colophon, `code`, the
Code menu's links, and `print_edition`, the printed book (below).

`report_error_url` adds a "Report it" link for readers who find an error: a
box at the end of every chapter (before previous / next) and of the contents
page, "Spotted an error on this page? Report it", and a line on the cover,
"Spotted an error? Report it", under the About text when the cover has some.
The value is a URL with the placeholders `{url}` (the page's public URL) and
`{title}` (the page's title; the book's on the cover). Each value is
URL-encoded before it goes in; the rest of the URL is left as written. The
braces must be written as braces: a template copied from a browser's address
bar, where they read `%7Burl%7D` and `%7Btitle%7D`, is not filled. For a
GitHub issue form:

```yaml
site:
  options:
    report_error_url: https://github.com/QuantEcon/book-networks.myst/issues/new?template=erratum.yml&page={url}&title=Error:%20{title}
```

`{url}` has the canonical link's shape, the origin, the base URL and the
page's path with a trailing slash, whichever address the reader arrived at.
The origin is `site_url`'s; a site without `site_url` takes the reader's
browser's, so `{url}` is empty without JavaScript. The link opens the form in
a new tab, and none of it prints. Unset, no page shows it.

The site part `print_edition` is the printed book. A book that is also in
print gets a card under the cover's buttons, labelled "The printed book" (or the
`print_edition_label` option). The part's prose shows as written; a list at
its end whose every item is a single link to an absolute `http://` or
`https://` URL becomes buy buttons, the first filled, each opening in a new
tab. Any other list stays a list, including one with a relative link or a
link to a page of the book. Without the part there is no card. With it, the
cover's strip of facts leaves out its "Print edition" cell (the project's
`doi`), since the card carries the edition.

```yaml
# myst.yml
site:
  parts:
    print_edition: |
      **Cambridge University Press, 2024**

      Structural Analysis in the Social Sciences · [doi:10.1017/9781009456340](https://doi.org/10.1017/9781009456340)

      - [Buy from Cambridge](https://www.cambridge.org/core/books/economic-networks/2684D7986C7E48A82A762DFEEEA49B46)
      - [Buy on Amazon](https://www.amazon.com/Economic-Networks-Theory-Computation-53/dp/1009456369/)
```

## Design tokens

Every colour, face and measure is a `--qb-*` custom property in
[`styles/manuscript.css`](./styles/manuscript.css); the components in
[`styles/book.css`](./styles/book.css) use nothing else. Another direction
would be a sibling token file imported in its place. There is no direction
switcher.

## Development

```sh
npm ci                      # at the repository root
make build-book             # → .deploy/quantecon-theme-book
npm run test:unit -w themes/book
```

The unit tests cover the book structure (`app/bookNav.ts`, in both the
QuantEcon fork's and upstream mystmd's manifest shapes), the citation meta
and the choice of the book's PDFs (`app/citation.ts`), the PDF menu's
languages, tags and file sizes (`app/pdfMenu.ts`), the Cite menu's
citations in each style (`app/cite.ts`), and the Code menu's links,
descriptions and icons from the `code` part (`app/codeMenu.ts`).

The browser suite builds the fixture book in `tests/fixture` with the
`myst` on `PATH` and checks each page type, the breadcrumb, the drawer, the
masthead's PDF and Source links (in the drawer below 600px), the PDF menu
(its rows, sizes, keyboard, Escape, outside press, one menu at a time,
placement, the shift back inside the screen, and RTL) and, on a fixture with
one PDF, the direct link a book with one keeps, the Cite menu (its tabs by
keyboard, Copy and its announcement, the downloads, the drawer, dark mode, a
phone and RTL, and `citation_bib` on the base-URL site), the Code menu (its
rows, keyboard, new tabs, the drawer's links, dark mode and RTL), the
environments, the code cards, the colour-scheme default, a copy of inline
maths, a clean hydration, and each element of the reading furniture: present,
styled by the book's rules, its hover card opening, and no page errors. It
also takes full-page pixel snapshots of the four page types, light and dark
(`tests/e2e/snapshots.spec.ts`). And it builds the fixture for a base URL
(`/some/base`), as the previews are, serves it under that path, and checks
that every link to a page carries the base once, and that the PDF and the
icon under the base are served. It builds the fixture once more without its
`code` part, for the Source button and GitHub icon a book without one keeps.
On a pull request that changes the book theme or code it shares, the preview
publishes the same fixture, with the pull request's theme, at
`pr-preview/pr-<n>/book-test/`:

```sh
make build-book
cd themes/book
THEME_TEMPLATE="$PWD/../../.deploy/quantecon-theme-book" npm run test:e2e
```

CI runs it as the `book` job, against the `chromium-linux` baselines in
`tests/e2e/__snapshots__`, which CI's ubuntu-24.04 image rendered.

- **On CI** a page may differ from its baseline by at most 100 pixels, so a
  change to a colour token fails the job, as well as a change to the layout
  or a surface.
- **A local run** allows 1% of the page, as the lecture theme does, because
  another Chromium build draws the same page some thousands of pixels apart.
  At that budget it catches layout and surface changes, not most colour
  tokens.

On a pull request, a maintainer's `/update-snapshots` comment refreshes the
baselines along with the lecture theme's (`/update-new-snapshots` writes only
missing ones). The first run on another platform fails while it writes its
own `chromium-<platform>` set, which `.gitignore` keeps out of commits.
