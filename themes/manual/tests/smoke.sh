#!/usr/bin/env bash
#
# Smoke check: serve the fixture manual with `myst start` (tests/serve.sh) and
# the theme under test, then check that its index page comes back with the
# page's title, heading and body text, and that the page's stylesheet is
# served from the theme's client build.
#
#   THEME_TEMPLATE   as for tests/serve.sh
#   PORT             port to serve on (default 3131)
#   SMOKE_TIMEOUT    seconds to wait for the page (default 300): `myst start`
#                    builds the fixture before the theme server starts
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
port="${PORT:-3131}"
url="http://localhost:${port}"
log="$here/.smoke.log"
page="$(mktemp)"

# Job control puts the server in a process group of its own, so the cleanup
# below stops `myst start` together with the content and theme servers it
# starts.
set -m
PORT="$port" bash "$here/serve.sh" > "$log" 2>&1 &
server=$!
set +m
cleanup() {
  kill -TERM -- "-$server" 2> /dev/null || true
  rm -f "$page"
}
trap cleanup EXIT

fail() {
  echo "smoke: FAIL: $*" >&2
  echo "--- last lines of $log" >&2
  tail -n 40 "$log" >&2 || true
  exit 1
}

deadline=$((SECONDS + ${SMOKE_TIMEOUT:-300}))
until curl -fsS -o "$page" "$url/" 2> /dev/null; do
  kill -0 "$server" 2> /dev/null || fail "the server exited before serving $url/"
  ((SECONDS < deadline)) || fail "no page at $url/ after ${SMOKE_TIMEOUT:-300}s"
  sleep 2
done

expect() {
  grep -qF -- "$1" "$page" || fail "the index page has no '$1'"
  echo "smoke: ok: $1"
}
expect '<title>Welcome · QuantEcon Translation Manual</title>'
expect '<h1>Translating QuantEcon lectures</h1>'
expect 'QuantEcon writes its lecture series in English and publishes them in other languages too.'

# `|| true`: with no match grep exits 1, which pipefail and `set -e` would
# turn into an exit here, before the check below can report it.
css="$(grep -oE 'href="[^"]*/_assets/[^"]+\.css"' "$page" | head -n 1 | sed -E 's/^href="(.*)"$/\1/')" || true
[ -n "$css" ] || fail "the index page links no stylesheet from _assets/"
curl -fsS -o /dev/null "$url$css" || fail "the stylesheet $css is not served"
echo "smoke: ok: $css is served"
echo "smoke: passed"
