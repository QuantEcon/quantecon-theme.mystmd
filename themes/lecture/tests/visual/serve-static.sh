#!/usr/bin/env bash
#
# Build the visual fixture statically (`myst build --html`) with the theme
# under test and serve the result from a plain file server, for the
# `static-chrome` Playwright project (tests/visual/static.spec.ts).
#
# The `myst start` servers Playwright also launches (serve.sh) run the theme
# server, where every loader is live. This one is the deployed shape --
# pre-rendered pages, loaders unreachable -- which is where a whole class of
# defects (asset URLs that only resolve under `myst start`, loader requests a
# static host cannot answer) only ever shows up.
#
#   THEME_TEMPLATE   theme under test (local build dir or zip URL), as serve.sh
#   FIXTURE_DIR      fixture project to build (default `fixture`)
#   STATIC_PORT      port to serve on (default 3114, matching playwright.config.ts)
#   BASE_URL         a sub-path to build the site for and serve it under, as a
#                    project site on GitHub Pages is (unset: the domain root)
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
src="$here/${FIXTURE_DIR:-fixture}"
# Gitignored working copy: the source fixture is being served by `myst start`
# at the same time, and two builds must not share one `_build`.
work="$here/.static"

: "${THEME_TEMPLATE:?set THEME_TEMPLATE to a local theme build dir or a zip URL}"
# A site under a sub-path is built in a working copy of its own, so it can be
# served beside the one at the root, and nothing is served at the domain root:
# a link that drops the base URL 404s, as it does on the deployed site.
base="${BASE_URL:-}"
[ -z "$base" ] || work="$work-base"

rm -rf "$work"
mkdir -p "$work"
for entry in "$src"/* "$src"/.[!.]*; do
  [ -e "$entry" ] || continue
  case "$(basename "$entry")" in
    _build|myst.yml) continue ;;
  esac
  cp -R "$entry" "$work/"
done

# Same substitution as serve.sh (escape sed replacement specials).
esc=$(printf '%s' "$THEME_TEMPLATE" | sed 's/[\\&|]/\\&/g')
sed "s|__THEME__|${esc}|" "$work/myst.yml.in" > "$work/myst.yml"

echo "[static] fixture:  ${FIXTURE_DIR:-fixture} (copied to tests/visual/${work##*/})"
echo "[static] template: $THEME_TEMPLATE"
echo "[static] port:     ${STATIC_PORT:-3114}"
echo "[static] base URL: ${base:-(none)}"
cd "$work"
myst build --html
site="$work/_build/html"
if [ -n "$base" ]; then
  site="$work/_site"
  mkdir -p "$site$(dirname "$base")"
  mv "$work/_build/html" "$site$base"
fi
exec node "$here/static-server.mjs" "$site" "${STATIC_PORT:-3114}"
