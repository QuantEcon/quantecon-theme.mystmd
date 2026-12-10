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
# The fixture's own name, so `fixture-rtl/` (as tab completion gives it) names
# the same copy as `fixture-rtl` rather than a directory one level down.
name="$(basename "$src")"
port="${PORT:-3111}"
# Gitignored working copy, one per fixture and port, so two instances never
# share a myst.yml or a `_build`, and nothing is written into the source
# fixture. It sits beside the fixtures, so a relative path in one still
# resolves (fixture-rtl loads ../fixture/fancy-lists.mjs). `myst start` watches
# the copy: an edit to the source fixture shows once the server restarts.
work="$here/.serve-${name}-${port}"

: "${THEME_TEMPLATE:?set THEME_TEMPLATE to a local theme build dir or a zip URL}"

# A server already on the port may be the `myst start` serving this very copy:
# refuse before deleting anything. The probe is bash's own /dev/tcp, so no `nc`
# or `lsof` is needed, and it asks `localhost`, as Playwright's `url` check does.
if (exec 3<>"/dev/tcp/localhost/$port") 2>/dev/null; then
  echo "[serve] port $port is already in use; tests/visual/$(basename "$work") is left as it is." >&2
  echo "[serve] Stop the server on it first. A serve.sh left running serves the fixture as" >&2
  echo "[serve] it was when that server started." >&2
  exit 1
fi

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

echo "[serve] fixture:  $name"
# When the copy was made: the pages this server shows are the fixture as it
# was then, until it is restarted.
echo "[serve] copy:     tests/visual/$(basename "$work"), made $(date -u +%Y-%m-%dT%H:%M:%SZ)"
echo "[serve] template: $THEME_TEMPLATE"
echo "[serve] port:     $port"
cd "$work"
exec myst start --port "$port"
