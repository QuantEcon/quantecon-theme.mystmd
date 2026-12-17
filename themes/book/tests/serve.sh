#!/usr/bin/env bash
#
# Build the fixture book statically with the theme under test and serve it,
# for Playwright (playwright.config.ts).
#
#   THEME_TEMPLATE   a local theme build directory (`make build-book` then
#                    $PWD/.deploy/quantecon-theme-book) or a release zip URL
#   PORT             port to serve on (default 3121)
#   BASE_URL         if set, the path the site is built for and served under
#                    (`/some/base`), as a site deployed below a host's root
#                    is, like the previews
#   NO_CODE          if set, the fixture without its `code` site part: a book
#                    whose cover and masthead keep the Source button and the
#                    GitHub icon
#   ONE_PDF          if set, the fixture with one PDF in its downloads, not
#                    two: a book whose Download PDF is a direct link
#   CITATION_BIB     if set, the site serves the fixture's citation.bib as
#                    the book's own BibTeX file (`citation_bib`)
#
# The fixture is copied into tests/.fixture-build first, or
# tests/.fixture-build-base for a base URL (tests/.fixture-build-nocode
# without the code part, tests/.fixture-build-onepdf with one PDF), so the
# build output stays out of the fixture itself and the servers can run at
# once.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
: "${THEME_TEMPLATE:?set THEME_TEMPLATE to a local book theme build dir or a zip URL}"
work="$here/.fixture-build${BASE_URL:+-base}${NO_CODE:+-nocode}${ONE_PDF:+-onepdf}"
rm -rf "$work" && mkdir -p "$work"
cp -R "$here/fixture/." "$work/"
esc=$(printf '%s' "$THEME_TEMPLATE" | sed 's/[\\&|]/\\&/g')
sed "s|__THEME__|${esc}|" "$work/myst.yml.in" > "$work/myst.yml"
if [ -n "${NO_CODE:-}" ]; then
  # The code part, from its comment to its end line (tests/fixture/myst.yml.in).
  sed -i.bak "/^    # The Code menu's links/,/^    # The end of the code part/d" "$work/myst.yml"
  rm "$work/myst.yml.bak"
  if grep -q '^    code:' "$work/myst.yml"; then
    echo "serve.sh: the code part is still in $work/myst.yml" >&2
    exit 1
  fi
fi
if [ -n "${ONE_PDF:-}" ]; then
  # The second PDF, from its comment to its end line (tests/fixture/myst.yml.in).
  sed -i.bak "/^    # The second PDF\./,/^    # The end of the second PDF/d" "$work/myst.yml"
  rm "$work/myst.yml.bak"
  if grep -q 'fixture-book-zh.pdf' "$work/myst.yml"; then
    echo "serve.sh: the second PDF is still in $work/myst.yml" >&2
    exit 1
  fi
fi
# CITATION_BIB: the book's own BibTeX file, `citation_bib` (the base-URL
# site's; tests/e2e/cite.spec.ts).
if [ -n "${CITATION_BIB:-}" ]; then
  sed -i.bak 's|^    # citation_bib: |    citation_bib: |' "$work/myst.yml"
  rm "$work/myst.yml.bak"
  if ! grep -q '^    citation_bib: ' "$work/myst.yml"; then
    echo "serve.sh: no citation_bib in $work/myst.yml" >&2
    exit 1
  fi
fi
cd "$work"
# mystmd reads BASE_URL from the environment.
myst build --html
root="$work/_build/html"
if [ -n "${BASE_URL:-}" ]; then
  # Serve the build at its base URL: a root with the build at that path.
  base="${BASE_URL%/}"
  root="$work/_serve"
  mkdir -p "$root$(dirname "$base")"
  ln -s "$work/_build/html" "$root$base"
fi
# The lecture theme's file server: no dependencies, serves a static build.
exec node "$here/../../lecture/tests/visual/static-server.mjs" "$root" "${PORT:-3121}"
