#!/usr/bin/env bash
#
# Serve the fixture manual with `myst start` and the theme under test, for
# tests/smoke.sh and Playwright (playwright.config.ts).
#
#   THEME_TEMPLATE   a local theme build directory (`make build-manual` then
#                    $PWD/.deploy/quantecon-theme-manual) or a release zip URL
#   PORT             port to serve on (default 3131)
#
# The fixture is copied into tests/.fixture-build first, so the build output
# `myst start` writes stays out of the fixture itself.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
: "${THEME_TEMPLATE:?set THEME_TEMPLATE to a local manual theme build dir or a zip URL}"
work="$here/.fixture-build"
rm -rf "$work" && mkdir -p "$work"
cp -R "$here/fixture/." "$work/"
# Escape sed's replacement specials: backslash, ampersand and the `|` delimiter.
esc=$(printf '%s' "$THEME_TEMPLATE" | sed 's/[\\&|]/\\&/g')
sed "s|__THEME__|${esc}|" "$work/myst.yml.in" > "$work/myst.yml"
cd "$work"
exec myst start --port "${PORT:-3131}"
