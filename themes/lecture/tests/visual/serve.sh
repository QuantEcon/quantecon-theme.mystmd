#!/usr/bin/env bash
#
# Serve the visual-regression fixture with a chosen theme, for Playwright.
#
#   THEME_TEMPLATE   theme under test — either a local theme *build* directory
#                    (e.g. $PWD/.deploy/quantecon-theme from `make build-theme`)
#                    or a release bundle zip URL such as
#                      https://github.com/QuantEcon/quantecon-theme.mystmd/releases/download/vX.Y.Z/quantecon-theme.zip
#   PORT             port to serve on (default 3111, matching playwright.config.ts)
#
# Used as Playwright's `webServer.command`.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
# FIXTURE_DIR selects which fixture project to serve (default the main one);
# `fixture-no-thebe` is the Thebe-disabled variant.
src="$here/${FIXTURE_DIR:-fixture}"
# Gitignored working copy, one per fixture and port, so two instances never
# share a myst.yml or a `_build`, and nothing is written into the source
# fixture. It sits beside the fixtures, so a relative path in one still
# resolves (fixture-rtl loads ../fixture/fancy-lists.mjs). `myst start` watches
# the copy: an edit to the source fixture shows once the server restarts.
work="$here/.serve-${FIXTURE_DIR:-fixture}-${PORT:-3111}"

: "${THEME_TEMPLATE:?set THEME_TEMPLATE to a local theme build dir or a zip URL}"

rm -rf "$work"
mkdir -p "$work"
for entry in "$src"/* "$src"/.[!.]*; do
  [ -e "$entry" ] || continue
  case "$(basename "$entry")" in
    _build|myst.yml) continue ;;
  esac
  cp -R "$entry" "$work/"
done

# Substitute the chosen theme into myst.yml, escaping sed replacement
# specials: backslash, ampersand (whole-match), and the `|` delimiter.
esc=$(printf '%s' "$THEME_TEMPLATE" | sed 's/[\\&|]/\\&/g')
sed "s|__THEME__|${esc}|" "$work/myst.yml.in" > "$work/myst.yml"

echo "[serve] fixture:  ${FIXTURE_DIR:-fixture}"
echo "[serve] copy:     tests/visual/$(basename "$work")"
echo "[serve] template: $THEME_TEMPLATE"
echo "[serve] port:     ${PORT:-3111}"
cd "$work"
exec myst start --port "${PORT:-3111}"
