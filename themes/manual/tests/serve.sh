#!/usr/bin/env bash
#
# Serve the fixture manual with the theme under test, for tests/smoke.sh and
# Playwright (playwright.config.ts).
#
#   THEME_TEMPLATE        a local theme build directory (`make build-manual`
#                         then $PWD/.deploy/quantecon-theme-manual) or a
#                         release zip URL
#   PORT                  port to serve on (default 3131)
#   DEFAULT_COLOR_SCHEME  if set, written into the fixture's site options as
#                         `default_color_scheme`
#   STATIC                if 1, build the site with `myst build --html` (the
#                         theme's renderer) and serve the output as a static
#                         host does; otherwise serve it with `myst start`
#   BASE_URL              with STATIC=1, the path the site is built for and
#                         served under (`/some/base`), as a site deployed
#                         below a host's root is
#   NO_PROJECT_DATE       if 1, drop the project's `date` from myst.yml, so
#                         a page that sets no `date` has none in its JSON
#   NO_LEDE               a fixture page (`vocabulary.md`) whose frontmatter
#                         `subtitle` is dropped, so its header has no lede
#
# The fixture is copied into tests/.fixture-build-<port> first, so the build
# output stays out of the fixture itself and two servers can run at once.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
: "${THEME_TEMPLATE:?set THEME_TEMPLATE to a local manual theme build dir or a zip URL}"
port="${PORT:-3131}"
work="$here/.fixture-build-$port"
rm -rf "$work" && mkdir -p "$work"
cp -R "$here/fixture/." "$work/"
# Escape sed's replacement specials: backslash, ampersand and the `|` delimiter.
esc=$(printf '%s' "$THEME_TEMPLATE" | sed 's/[\\&|]/\\&/g')
sed "s|__THEME__|${esc}|" "$work/myst.yml.in" > "$work/myst.yml"
# `site` is the last block of myst.yml.in, so its options can be appended.
if [ -n "${DEFAULT_COLOR_SCHEME:-}" ]; then
  printf '  options:\n    default_color_scheme: %s\n' "$DEFAULT_COLOR_SCHEME" >> "$work/myst.yml"
fi
# Runs a sed script that deletes lines over a file and writes the file back,
# without `sed -i`, whose flags differ between GNU and BSD sed.
drop() {
  sed "$1" "$2" > "$2.new"
  mv "$2.new" "$2"
}
if [ "${NO_PROJECT_DATE:-}" = 1 ]; then
  drop '/^  date: /d' "$work/myst.yml"
fi
if [ -n "${NO_LEDE:-}" ]; then
  drop '/^subtitle: /d' "$work/$NO_LEDE"
fi
cd "$work"
if [ "${STATIC:-}" = 1 ]; then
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
  exec node "$here/../../lecture/tests/visual/static-server.mjs" "$root" "$port"
fi
exec myst start --port "$port"
