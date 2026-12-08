#!/usr/bin/env bash
#
# Dry run of .github/workflows/release-manual.yml: runs the workflow's guard,
# build and zip steps on this checkout, as a push of the tag
# `manual-v<themes/manual/package.json version>` would, and checks what they
# do. Nothing is tagged, pushed or published.
#
# Each step's `run:` script is read from the workflow file and run the way
# GitHub runs a step with no `shell:` (`bash -e <script>`), with the
# workflow's `env:` and a GITHUB_REF_NAME set here. The build step runs at the
# repository root, where it writes themes/manual/build as `make build-manual`
# does. The other steps run in a scratch directory whose `themes` is this
# checkout's, so the release notes, dist/ and the zip they write stay out of
# the working tree.
#
# It checks that:
#   1. the version guard fails a tag that is not `manual-v` + the version;
#   2. the notes guard fails when CHANGELOG.md has no section for the version;
#   3. with the right tag both guards pass, and the notes are the version's
#      section, one line per entry;
#   4. the zip the steps assemble holds the same files, byte for byte, as
#      `make build-manual-zip`'s, with the version stamped into template.yml
#      and package.json;
#   5. a site whose `site.template` is the zip's release URL builds with
#      `myst build --html`. The fixture manual is built against the zip,
#      served by a local server at the path GitHub serves release assets
#      from, behind a redirect as GitHub's are.
#
# Needs node, npm, make, jq, zip, unzip and myst (mystmd) on PATH, and the
# repository's dependencies installed (`npm ci`).
#
#   KEEP=1   keep the scratch directory (under $TMPDIR, else /tmp)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../../.." && pwd)"
workflow="$repo/.github/workflows/release-manual.yml"
scratch="$(mktemp -d "${TMPDIR:-/tmp}/release-dry-run.XXXXXX")"
server=''
cleanup() {
  [ -n "$server" ] && kill "$server" 2> /dev/null || true
  if [ "${KEEP:-}" = 1 ]; then echo "dry run: kept $scratch"; else rm -rf "$scratch"; fi
}
trap cleanup EXIT

say() { echo "dry run: $*"; }
fail() {
  echo "dry run: FAIL: $*" >&2
  exit 1
}
# A step's output, with workflow commands (`::error::…`) shown as text, so a
# guard failing on purpose here is not reported as an error of the job
# running this script.
show() { sed -E 's/^([[:space:]]*)::([a-z-]+)[^:]*::/\1[\2] /; s/^/    | /'; }

for tool in node npm make jq zip unzip myst; do
  command -v "$tool" > /dev/null || fail "$tool is not on PATH"
done

# The steps this script runs, by their names in the workflow.
VERIFY='Verify tag matches themes/manual/package.json version'
NOTES='Extract release notes from themes/manual/CHANGELOG.md'
BUILD='Build'
ASSEMBLE='Assemble theme bundle and zip'

# Writes each step's script to $scratch/steps/<n>.sh, in the order above, and
# the workflow's `env:` to $scratch/steps/env, one NAME=value a line. A step
# that sets its own shell, working directory or `env:`, or that uses a
# `${{ }}` expression, would not run here as it runs on GitHub, so it fails
# the dry run. `yaml` is the parser @quantecon/theme-common depends on.
mkdir -p "$scratch/steps"
# shellcheck disable=SC2016 # the `${…}` here are JavaScript's, not the shell's
(cd "$repo" && node -e '
  const { readFileSync, writeFileSync } = require("node:fs");
  const { parse } = require("yaml");
  const [file, out, ...names] = process.argv.slice(1);
  const wf = parse(readFileSync(file, "utf8"));
  const die = (message) => { console.error(`dry run: FAIL: ${message}`); process.exit(1); };
  const steps = wf.jobs?.release?.steps ?? die("the workflow has no jobs.release.steps");
  if (wf.defaults || wf.jobs.release.defaults) die("the workflow sets `defaults`");
  if (wf.jobs.release.env) die("the release job sets `env`");
  const env = Object.entries(wf.env ?? {}).map(([key, value]) => {
    if (!/^[A-Za-z_]\w*$/.test(key) || /\n|\$\{\{/.test(String(value))) die(`env ${key} cannot be set here`);
    return `${key}=${value}\n`;
  });
  writeFileSync(`${out}/env`, env.join(""));
  names.forEach((name, i) => {
    const step = steps.find((s) => s.name === name);
    if (!step) die(`no step named "${name}"; the steps are: ${steps.map((s) => s.name ?? s.run ?? s.uses).join(" | ")}`);
    for (const key of ["shell", "working-directory", "env"]) if (step[key]) die(`"${name}" sets ${key}`);
    if (typeof step.run !== "string") die(`"${name}" has no run script`);
    if (step.run.includes("${{")) die(`"${name}" uses an expression`);
    writeFileSync(`${out}/${i}.sh`, step.run);
  });
' "$workflow" "$scratch/steps" "$VERIFY" "$NOTES" "$BUILD" "$ASSEMBLE")
while IFS='=' read -r name value; do export "$name=$value"; done < "$scratch/steps/env"
: "${MANUAL:?the workflow sets no MANUAL}" "${ASSET:?the workflow sets no ASSET}"
step_file() {
  case "$1" in
    "$VERIFY") echo "$scratch/steps/0.sh" ;;
    "$NOTES") echo "$scratch/steps/1.sh" ;;
    "$BUILD") echo "$scratch/steps/2.sh" ;;
    "$ASSEMBLE") echo "$scratch/steps/3.sh" ;;
  esac
}

# run_step <step name> <directory> <tag>: runs the step in <directory>, as
# GitHub runs it in the checkout, for a push of <tag>.
run_step() {
  (cd "$2" && GITHUB_REF_NAME="$3" bash -e "$(step_file "$1")")
}

# A directory laid out as the checkout, for the steps that read themes/ and
# write to the directory they run in.
checkout_dir() {
  mkdir -p "$1"
  ln -s "$repo/themes" "$1/themes"
}

VERSION="$(node -p "require('$repo/$MANUAL/package.json').version")"
TAG="manual-v$VERSION"
WRONG_TAG="manual-v$(node -p "const [a, b] = '$VERSION'.split('.'); [a, Number(b) + 1, 0].join('.')")"
say "$MANUAL at $VERSION, so the release tag is $TAG"

# 1. The version guard fails a tag that is not manual-v<version>.
checkout_dir "$scratch/wrong-tag"
if out="$(run_step "$VERIFY" "$scratch/wrong-tag" "$WRONG_TAG" 2>&1)"; then
  fail "the version guard passed $WRONG_TAG against $VERSION"
fi
grep -qF "Tag $WRONG_TAG does not match $MANUAL/package.json version $TAG" <<< "$out" ||
  fail "the version guard failed $WRONG_TAG without its message: $out"
say "ok: the version guard fails $WRONG_TAG against $VERSION:"
show <<< "$out"

# 2. The notes guard fails when CHANGELOG.md has no section for the version:
#    the checkout's package.json, and its CHANGELOG.md without that section.
mkdir -p "$scratch/no-section/$MANUAL"
cp "$repo/$MANUAL/package.json" "$scratch/no-section/$MANUAL/package.json"
awk -v ver="$VERSION" '
  index($0, "## [" ver "]") == 1 { skip = 1; next }
  /^## /                         { skip = 0 }
  !skip
' "$repo/$MANUAL/CHANGELOG.md" > "$scratch/no-section/$MANUAL/CHANGELOG.md"
run_step "$VERIFY" "$scratch/no-section" "$TAG" || fail "the version guard failed $TAG against $VERSION"
if out="$(run_step "$NOTES" "$scratch/no-section" "$TAG" 2>&1)"; then
  fail "the notes guard passed a CHANGELOG.md with no \"## [$VERSION]\" section"
fi
grep -qF "$MANUAL/CHANGELOG.md has no \"## [$VERSION]\" section" <<< "$out" ||
  fail "the notes guard failed without its message: $out"
say "ok: the notes guard fails a CHANGELOG.md with no \"## [$VERSION]\" section:"
show <<< "$out"

# 3. With the right tag, both guards pass and the notes are the section,
#    one line per entry.
release="$scratch/release"
checkout_dir "$release"
run_step "$VERIFY" "$release" "$TAG" || fail "the version guard failed $TAG"
run_step "$NOTES" "$release" "$TAG" || fail "the notes guard failed $TAG"
section="$(awk -v ver="$VERSION" '
  index($0, "## [" ver "]") == 1 { flag = 1; next }
  /^## /                         { flag = 0 }
  flag
' "$repo/$MANUAL/CHANGELOG.md")"
entries="$(grep -c '^- ' <<< "$section" || true)"
notes_entries="$(grep -c '^- ' "$release/release-notes.md" || true)"
[ "$entries" = "$notes_entries" ] ||
  fail "the notes have $notes_entries entries, the section $entries"
! grep -q '^## ' "$release/release-notes.md" || fail "the notes run into another section"
say "ok: $TAG passes both guards; the release notes ($notes_entries entries):"
show < "$release/release-notes.md"

# 4. Build and zip as the workflow does, then as `make build-manual-zip` does,
#    and compare. The build starts without a build/ folder, as on a fresh
#    checkout.
rm -rf "${repo:?}/$MANUAL/build"
say "running \"$BUILD\" at the repository root (log: build.log)"
run_step "$BUILD" "$repo" "$TAG" > "$scratch/build.log" 2>&1 ||
  { tail -n 40 "$scratch/build.log" >&2; fail "the build step failed"; }
say "running \"$ASSEMBLE\""
run_step "$ASSEMBLE" "$release" "$TAG" > "$scratch/assemble.log" 2>&1 ||
  { tail -n 40 "$scratch/assemble.log" >&2; fail "the assemble step failed"; }
workflow_zip="$release/$ASSET.zip"
[ -f "$workflow_zip" ] || fail "the workflow's steps wrote no $ASSET.zip"

say "running make build-manual-zip (log: make.log)"
make -C "$repo" build-manual-zip > "$scratch/make.log" 2>&1 ||
  { tail -n 40 "$scratch/make.log" >&2; fail "make build-manual-zip failed"; }
make_zip="$repo/.deploy/$ASSET.zip"

unzip -Z1 "$workflow_zip" | sort > "$scratch/workflow.list"
unzip -Z1 "$make_zip" | sort > "$scratch/make.list"
diff -u "$scratch/make.list" "$scratch/workflow.list" ||
  fail "the zips hold different files (- make build-manual-zip, + the workflow's steps)"
mkdir -p "$scratch/unzip/workflow" "$scratch/unzip/make"
unzip -q "$workflow_zip" -d "$scratch/unzip/workflow"
unzip -q "$make_zip" -d "$scratch/unzip/make"
diff -r "$scratch/unzip/make" "$scratch/unzip/workflow" ||
  fail "the zips hold the same files with different contents"
for zip in "$workflow_zip" "$make_zip"; do
  stamped="$(unzip -p "$zip" "$ASSET/template.yml" | grep '^version:')"
  [ "$stamped" = "version: $VERSION" ] || fail "$zip: template.yml has '$stamped'"
  stamped="$(unzip -p "$zip" "$ASSET/package.json" | jq -r .version)"
  [ "$stamped" = "$VERSION" ] || fail "$zip: package.json has version '$stamped'"
done
say "ok: the workflow's zip and make build-manual-zip's hold the same $(grep -vc '/$' "$scratch/workflow.list") files, byte for byte, under $ASSET/; both stamp version $VERSION into template.yml and package.json"
say "the zip's top level:"
grep -E "^$ASSET/[^/]+/?$" "$scratch/workflow.list" | show

# 5. A site whose site.template is the release URL builds. The local server
#    answers GitHub's release path with a redirect to the file, as GitHub
#    redirects release downloads to its asset host.
release_path="/QuantEcon/quantecon-theme.mystmd/releases/download/$TAG/$ASSET.zip"
# shellcheck disable=SC2016 # the `${…}` here are JavaScript's, not the shell's
node -e '
  const http = require("node:http");
  const fs = require("node:fs");
  const [zip, releasePath, portFile] = process.argv.slice(1);
  const assetPath = "/release-assets/" + releasePath.split("/").pop();
  const server = http.createServer((req, res) => {
    const status = req.url === releasePath ? 302 : req.url === assetPath ? 200 : 404;
    console.log(`${req.method} ${req.url} ${status}`);
    if (status === 302) res.writeHead(302, { location: assetPath }).end();
    else if (status === 200) {
      res.writeHead(200, { "content-type": "application/zip", "content-length": fs.statSync(zip).size });
      fs.createReadStream(zip).pipe(res);
    } else res.writeHead(404).end();
  });
  server.listen(0, "127.0.0.1", () => fs.writeFileSync(portFile, String(server.address().port)));
' "$workflow_zip" "$release_path" "$scratch/port" > "$scratch/server.log" 2>&1 &
server=$!
for _ in $(seq 50); do [ -s "$scratch/port" ] && break; sleep 0.1; done
[ -s "$scratch/port" ] || fail "the local release server did not start: $(cat "$scratch/server.log")"
url="http://127.0.0.1:$(cat "$scratch/port")$release_path"

site="$scratch/site"
mkdir -p "$site"
cp -R "$repo/$MANUAL/tests/fixture/." "$site/"
sed "s|__THEME__|$url|" "$site/myst.yml.in" > "$site/myst.yml"
say "building the fixture manual with site.template: $url (log: site.log)"
(cd "$site" && myst build --html) > "$scratch/site.log" 2>&1 ||
  { tail -n 40 "$scratch/site.log" >&2; fail "myst build --html failed"; }
grep -qxF "GET $release_path 302" "$scratch/server.log" ||
  fail "mystmd did not request $release_path: $(cat "$scratch/server.log")"
template_yml="$(find "$site/_build/templates" -name template.yml -print -quit)"
[ -n "$template_yml" ] || fail "mystmd saved no template under _build/templates"
grep -qx "version: $VERSION" "$template_yml" || fail "$template_yml is not version $VERSION"
index="$site/_build/html/index.html"
[ -f "$index" ] || fail "the build wrote no index.html"
for marker in 'aria-label="Manual contents"' '<h1>Translating QuantEcon lectures</h1>'; do
  grep -qF "$marker" "$index" || fail "index.html has no $marker"
done
say "ok: the fixture manual builds with myst build --html from the zip at its release URL:"
show < "$scratch/server.log"
say "    $(find "$site/_build/html" -name '*.html' | wc -l) HTML pages; index.html has the manual theme's contents rail and the page's h1"
say "passed"
