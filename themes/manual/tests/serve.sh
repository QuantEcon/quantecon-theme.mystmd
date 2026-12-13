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
#   FOLDERS               if 1, the site option `folders: true`: a page's URL
#                         follows its folder (elements/callouts.md is served
#                         at /elements/callouts/ rather than /callouts/)
#   NOINDEX               if set, written into the fixture's site options as
#                         `noindex`, as YAML (`[elements/, /vocabulary]`)
#   SITE_URL              if set, written into the fixture's site options as
#                         `site_url`
#   CONTENTS_OPEN         if set, written into the fixture's site options as
#                         `contents_open`, as YAML (`[Start here]`)
#   FAVICON               if set, written into the fixture's site options as
#                         `favicon`, a file relative to myst.yml
#   DROP_OPTIONS          site options of the fixture's own to leave out, by
#                         name, separated by spaces (`logo_dark logo_url`):
#                         its `logo`, `logo_dark`, `logo_alt` and `logo_url`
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
#   UNGROUPED             a fixture page in a toc group (`changes.md`), moved
#                         to the top level of the toc, after the index page,
#                         so it is in no group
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
# Runs a sed script that deletes lines over a file and writes the file back,
# without `sed -i`, whose flags differ between GNU and BSD sed.
drop() {
  sed "$1" "$2" > "$2.new"
  mv "$2.new" "$2"
}
for name in ${DROP_OPTIONS:-}; do
  drop "/^    ${name}: /d" "$work/myst.yml"
done
# `site` is the last block of myst.yml.in and `options` its last key, so
# options can be appended under it.
options=()
[ -n "${DEFAULT_COLOR_SCHEME:-}" ] && options+=("default_color_scheme: $DEFAULT_COLOR_SCHEME")
[ "${FOLDERS:-}" = 1 ] && options+=("folders: true")
[ -n "${NOINDEX:-}" ] && options+=("noindex: $NOINDEX")
[ -n "${SITE_URL:-}" ] && options+=("site_url: $SITE_URL")
[ -n "${CONTENTS_OPEN:-}" ] && options+=("contents_open: $CONTENTS_OPEN")
[ -n "${FAVICON:-}" ] && options+=("favicon: $FAVICON")
if [ "${#options[@]}" -gt 0 ]; then
  printf '    %s\n' "${options[@]}" >> "$work/myst.yml"
fi
if [ "${NO_PROJECT_DATE:-}" = 1 ]; then
  drop '/^  date: /d' "$work/myst.yml"
fi
if [ -n "${NO_LEDE:-}" ]; then
  drop '/^subtitle: /d' "$work/$NO_LEDE"
fi
if [ -n "${UNGROUPED:-}" ]; then
  # A group's pages are indented under its `children:`; the index page is the
  # toc's first entry, at the top level.
  awk -v page="$UNGROUPED" '
    $0 == "        - file: " page { found = 1; next }
    { print }
    $0 == "    - file: index.md" { print "    - file: " page }
    END { exit !found }
  ' "$work/myst.yml" > "$work/myst.yml.new" || {
    echo "serve.sh: UNGROUPED=$UNGROUPED is not a page in a toc group of myst.yml.in" >&2
    exit 1
  }
  mv "$work/myst.yml.new" "$work/myst.yml"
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
