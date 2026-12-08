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
#   STATIC                if 1, build the site with `myst build --html` (the
#                         theme's renderer) and serve the output as a static
#                         host does; otherwise serve it with `myst start`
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
options=()
[ -n "${DEFAULT_COLOR_SCHEME:-}" ] && options+=("default_color_scheme: $DEFAULT_COLOR_SCHEME")
[ "${FOLDERS:-}" = 1 ] && options+=("folders: true")
[ -n "${NOINDEX:-}" ] && options+=("noindex: $NOINDEX")
if [ "${#options[@]}" -gt 0 ]; then
  printf '  options:\n' >> "$work/myst.yml"
  printf '    %s\n' "${options[@]}" >> "$work/myst.yml"
fi
cd "$work"
if [ "${STATIC:-}" = 1 ]; then
  myst build --html
  # The lecture theme's file server: no dependencies, serves a static build.
  exec node "$here/../../lecture/tests/visual/static-server.mjs" "$work/_build/html" "$port"
fi
exec myst start --port "$port"
