#!/usr/bin/env bash
#
# Dry run of .github/workflows/release-manual.yml: runs the workflow's guard,
# build and zip steps on this checkout, as a push of the tag
# `manual-v<themes/manual/package.json version>` would, and checks what they
# do. Nothing is tagged, pushed or published.
#
# tests/release-workflow.mjs reads the workflow first, and fails unless its
# `build` and `publish` jobs have exactly the steps and settings it lists, in
# order, so a step added, removed, moved or changed anywhere fails the dry
# run. The guard, build and zip steps' `run:` scripts are read from the
# workflow file and run the way GitHub runs a step with no `shell:`
# (`bash -e <script>`), with the workflow's `env:`, and GITHUB_REF_NAME,
# GITHUB_SHA and GITHUB_OUTPUT set here. The build step runs at the
# repository root, where it writes themes/manual/build as `make build-manual`
# does. The other steps run in a scratch directory whose `themes` is this
# checkout's, so the release notes, dist/ and the zip they write stay out of
# the working tree. The steps it does not run are the actions, `npm ci`,
# `npm run compile` and `npm run test:unit`, which it holds to their exact
# text.
#
# It checks that:
#   1. the main guard passes a tagged commit on main and fails one off it, in
#      a scratch repository whose `origin` has a main branch;
#   2. the version guard fails a tag that is not `manual-v` + the version;
#   3. the notes guard fails when CHANGELOG.md has no section for the version,
#      or when the section's heading is not dated `YYYY-MM-DD`;
#   4. the notes step joins each hard-wrapped entry and quotation into one
#      line: a sample section comes out exactly as expected;
#   5. with the right tag both guards pass, the version guard's `prerelease`
#      output says whether the version has a pre-release part, and the notes
#      are the version's section with the same words, one line per entry and
#      no wrapped line left. Until the release PR dates the version's
#      heading, the notes guard must fail it, and the notes come from a copy
#      dated today;
#   6. the publish step attaches the zip the steps assemble, and the notes the
#      notes step writes, as the artifact carries them from the build job,
#      and that zip holds the same files, byte for byte, as
#      `make build-manual-zip`'s, with the version stamped into template.yml
#      and package.json; and the zip's theme carries one plotly.js, the
#      theme's own, in each of its builds, and no maplibre-gl 4 or mapbox-gl
#      (tests/plotly-bundle.mjs);
#   7. a site whose `site.template` is the zip's release URL builds with
#      `myst build --html`. The fixture manual is built against the zip,
#      served by a local server at the path GitHub serves release assets
#      from, behind a redirect as GitHub's are.
#
# Needs node, npm, make, git, jq, zip, unzip and myst (mystmd) on PATH, and
# the repository's dependencies installed (`npm ci`).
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

for tool in node npm make git jq zip unzip myst; do
  command -v "$tool" > /dev/null || fail "$tool is not on PATH"
done

# The workflow's `env:` and the scripts of the steps run here, in
# $scratch/steps; release.json names what the artifact carries.
mkdir -p "$scratch/steps"
node "$here/release-workflow.mjs" "$workflow" "$scratch/steps"
say "the build and publish jobs have the steps the dry run expects, in order"
while IFS='=' read -r name value; do export "$name=$value"; done < "$scratch/steps/env"
: "${MANUAL:?the workflow sets no MANUAL}" "${ASSET:?the workflow sets no ASSET}"
head_sha="$(git -C "$repo" rev-parse HEAD)"

# run_step <script> <directory> <tag> [<commit>]: runs the step whose script
# is $scratch/steps/<script>.sh in <directory>, as GitHub runs it in the
# checkout, for a push of <tag> on <commit> (by default, this checkout's).
# A step's outputs go to $scratch/outputs/<script>, which each run replaces.
run_step() {
  mkdir -p "$scratch/outputs"
  : > "$scratch/outputs/$1"
  (cd "$2" && GITHUB_REF_NAME="$3" GITHUB_SHA="${4:-$head_sha}" GITHUB_OUTPUT="$scratch/outputs/$1" \
    bash -e "$scratch/steps/$1.sh")
}

# A directory laid out as the checkout, for the steps that read themes/ and
# write to the directory they run in.
checkout_dir() {
  mkdir -p "$1"
  ln -s "$repo/themes" "$1/themes"
}

# section_of <changelog>: the version's section, as the notes step finds it.
section_of() {
  awk -v ver="$VERSION" '
    index($0, "## [" ver "]") == 1 { flag = 1; next }
    /^## /                         { flag = 0 }
    flag
  ' "$1"
}

# changelog_dir <directory> <heading>: a directory with this checkout's
# package.json, and its CHANGELOG.md with the version's heading replaced by
# <heading>, or with the version's section left out if <heading> is empty.
changelog_dir() {
  mkdir -p "$1/$MANUAL"
  cp "$repo/$MANUAL/package.json" "$1/$MANUAL/package.json"
  awk -v ver="$VERSION" -v heading="$2" '
    index($0, "## [" ver "]") == 1 { skip = (heading == ""); if (!skip) print heading; next }
    /^## /                         { skip = 0 }
    !skip
  ' "$repo/$MANUAL/CHANGELOG.md" > "$1/$MANUAL/CHANGELOG.md"
}

VERSION="$(node -p "require('$repo/$MANUAL/package.json').version")"
TAG="manual-v$VERSION"
WRONG_TAG="manual-v$(node -p "const [a, b] = '$VERSION'.split('.'); [a, Number(b) + 1, 0].join('.')")"
say "$MANUAL at $VERSION, so the release tag is $TAG"

# 1. The main guard. In a scratch repository, main has commits A and B, and
#    a branch off A has C. The checkout has fetched only that branch, so the
#    guard fetches main itself the first time.
git_() {
  git -C "$1" -c user.name='release dry run' -c user.email='dry-run@localhost' \
    -c commit.gpgsign=false -c core.hooksPath=/dev/null "${@:2}"
}
origin="$scratch/on-main/origin"
git init -q --initial-branch=main "$origin"
git_ "$origin" commit -q --allow-empty -m A
on_main="$(git -C "$origin" rev-parse HEAD)"
git_ "$origin" commit -q --allow-empty -m B
git_ "$origin" checkout -q -b topic "$on_main"
git_ "$origin" commit -q --allow-empty -m C
off_main="$(git -C "$origin" rev-parse HEAD)"
checkout="$scratch/on-main/checkout"
git init -q "$checkout"
git -C "$checkout" remote add origin "$origin"
git -C "$checkout" fetch -q --no-tags origin +refs/heads/topic:refs/remotes/origin/topic
out="$(run_step on-main "$checkout" "$TAG" "$on_main" 2>&1)" ||
  fail "the main guard failed a commit on main: $out"
git -C "$checkout" rev-parse --verify --quiet refs/remotes/origin/main > /dev/null ||
  fail "the main guard did not fetch main"
if out="$(run_step on-main "$checkout" "$TAG" "$off_main" 2>&1)"; then
  fail "the main guard passed a commit that is not on main"
fi
grep -qF "Tag $TAG is on $off_main, which is not on main" <<< "$out" ||
  fail "the main guard failed a commit off main without its message: $out"
say "ok: the main guard fetches main, passes a commit on it, and fails one off it:"
show <<< "$out"

# 2. The version guard fails a tag that is not manual-v<version>.
checkout_dir "$scratch/wrong-tag"
if out="$(run_step verify "$scratch/wrong-tag" "$WRONG_TAG" 2>&1)"; then
  fail "the version guard passed $WRONG_TAG against $VERSION"
fi
grep -qF "Tag $WRONG_TAG does not match $MANUAL/package.json version $TAG" <<< "$out" ||
  fail "the version guard failed $WRONG_TAG without its message: $out"
say "ok: the version guard fails $WRONG_TAG against $VERSION:"
show <<< "$out"

# 3. The notes guard fails when CHANGELOG.md has no section for the version,
#    and when the section's heading has no YYYY-MM-DD date.
changelog_dir "$scratch/no-section" ''
run_step verify "$scratch/no-section" "$TAG" || fail "the version guard failed $TAG against $VERSION"
if out="$(run_step notes "$scratch/no-section" "$TAG" 2>&1)"; then
  fail "the notes guard passed a CHANGELOG.md with no \"## [$VERSION]\" section"
fi
grep -qF "$MANUAL/CHANGELOG.md has no \"## [$VERSION]\" section" <<< "$out" ||
  fail "the notes guard failed without its message: $out"
say "ok: the notes guard fails a CHANGELOG.md with no \"## [$VERSION]\" section:"
show <<< "$out"
n=0
for heading in "## [$VERSION] - unreleased" "## [$VERSION]" "## [$VERSION] - 9 December 2026" "## [$VERSION] - 2026-12-09 (draft)"; do
  n=$((n + 1))
  changelog_dir "$scratch/undated-$n" "$heading"
  if out="$(run_step notes "$scratch/undated-$n" "$TAG" 2>&1)"; then
    fail "the notes guard passed the heading \"$heading\""
  fi
  grep -qF "$MANUAL/CHANGELOG.md has \"$heading\", not \"## [$VERSION] - YYYY-MM-DD\"" <<< "$out" ||
    fail "the notes guard failed \"$heading\" without its message: $out"
  say "ok: the notes guard fails the heading \"$heading\""
done
show <<< "$out"

# 4. The notes step joins each wrapped entry, nested entry and quotation into
#    one line, and leaves a code block as it is.
mkdir -p "$scratch/unwrap/$MANUAL"
cp "$repo/$MANUAL/package.json" "$scratch/unwrap/$MANUAL/package.json"
cat > "$scratch/unwrap/$MANUAL/CHANGELOG.md" << EOF
# Changelog

## [Unreleased]

- Not this.

## [$VERSION] - 2026-12-09

> A quotation that is
> wrapped over two lines.

### Added

- An entry that is wrapped
  over two lines, with \`code\`.
  - A nested entry, also
    wrapped.
- A one-line entry.

\`\`\`sh
echo kept
  as written
\`\`\`

## [0.0.1] - 2026-01-01

- Nor this.
EOF
cat > "$scratch/unwrap/expected.md" << EOF

> A quotation that is wrapped over two lines.

### Added

- An entry that is wrapped over two lines, with \`code\`.
  - A nested entry, also wrapped.
- A one-line entry.

\`\`\`sh
echo kept
  as written
\`\`\`

EOF
run_step notes "$scratch/unwrap" "$TAG" > /dev/null || fail "the notes step failed the sample section"
diff -u "$scratch/unwrap/expected.md" "$scratch/unwrap/release-notes.md" ||
  fail "the notes step did not unwrap the sample section as expected (- expected, + the notes)"
say "ok: the notes step joins wrapped entries and quotations into one line each, and keeps code blocks"

# 5. With the right tag, both guards pass on this checkout, and the notes are
#    the version's section, unwrapped. Until the release PR dates the
#    version's heading, the notes guard must fail it, as it would fail a tag
#    pushed now, and the notes come from a copy dated today.
release="$scratch/release"
checkout_dir "$release"
run_step verify "$release" "$TAG" || fail "the version guard failed $TAG"
if [[ "$VERSION" == *-* ]]; then prerelease=true; else prerelease=false; fi
[ "$(cat "$scratch/outputs/verify")" = "prerelease=$prerelease" ] ||
  fail "the version guard's output for $TAG is \"$(cat "$scratch/outputs/verify")\", not prerelease=$prerelease"
say "ok: the version guard passes $TAG, a $([ "$prerelease" = true ] && echo pre-release || echo full release)"
heading="$(awk -v ver="$VERSION" 'index($0, "## [" ver "]") == 1 { print; exit }' "$repo/$MANUAL/CHANGELOG.md")"
changelog="$repo/$MANUAL/CHANGELOG.md"
if [[ "$heading" =~ ^"## [$VERSION] - "[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]]; then
  run_step notes "$release" "$TAG" || fail "the notes guard failed $TAG"
  say "ok: $TAG passes both guards"
else
  if out="$(run_step notes "$release" "$TAG" 2>&1)"; then
    fail "the notes guard passed the undated heading \"$heading\""
  fi
  say "ok: $TAG passes the version guard; the notes guard fails \"$heading\" until the release PR dates it:"
  show <<< "$out"
  today="$(date -u +%Y-%m-%d)"
  changelog_dir "$scratch/dated" "## [$VERSION] - $today"
  run_step notes "$scratch/dated" "$TAG" || fail "the notes guard failed \"## [$VERSION] - $today\""
  cp "$scratch/dated/release-notes.md" "$release/release-notes.md"
  changelog="$scratch/dated/$MANUAL/CHANGELOG.md"
  say "ok: with the heading dated $today, $TAG passes both guards"
fi
notes="$release/release-notes.md"
section="$(section_of "$changelog")"
entries="$(grep -c '^- ' <<< "$section" || true)"
notes_entries="$(grep -c '^- ' "$notes" || true)"
[ "$entries" = "$notes_entries" ] ||
  fail "the notes have $notes_entries entries, the section $entries"
! grep -q '^## ' "$notes" || fail "the notes run into another section"
# Outside code blocks, a line that starts with spaces is a nested entry, and
# a quotation is one line.
wrapped="$(awk '/^```/ { fence = !fence; next } !fence && /^  +[^ ]/ && !/^ +[-*] /' "$notes")"
[ -z "$wrapped" ] || fail "the notes still have wrapped lines: $wrapped"
quoted="$(awk '/^```/ { fence = !fence; next } !fence && /^> / { if (prev) print; prev = 1; next } { prev = 0 }' "$notes")"
[ -z "$quoted" ] || fail "the notes still have a quotation over more than one line: $quoted"
words() { sed -E 's/^> //' | tr -s '[:space:]' '\n'; }
diff <(words <<< "$section") <(words < "$notes") > /dev/null ||
  fail "the notes do not have the section's words, in order"
say "ok: the release notes are the section's $notes_entries entries, one line each:"
show < "$notes"

# 6. Build and zip as the workflow does, carry the files to the publish
#    step as the artifact does, then build as `make build-manual-zip` does,
#    and compare. The build starts without a build/ folder, as on a fresh
#    checkout.
rm -rf "${repo:?}/$MANUAL/build"
say "running \"Build\" at the repository root (log: build.log)"
run_step build "$repo" "$TAG" > "$scratch/build.log" 2>&1 ||
  { tail -n 40 "$scratch/build.log" >&2; fail "the build step failed"; }
say "running \"Assemble theme bundle and zip\""
run_step assemble "$release" "$TAG" > "$scratch/assemble.log" 2>&1 ||
  { tail -n 40 "$scratch/assemble.log" >&2; fail "the assemble step failed"; }

# The upload step takes each file from the build job's workspace, and the
# download step writes it to the publish job's, at the same path.
publish="$scratch/publish"
mkdir -p "$publish"
while read -r file; do
  [ -f "$release/$file" ] || fail "the artifact carries $file, which the build job's steps do not write"
  cp "$release/$file" "$publish/$file"
done < <(jq -r '.artifact.files[]' "$scratch/steps/release.json")
attached="$(jq -r .publish.files "$scratch/steps/release.json")"
body="$(jq -r .publish.body_path "$scratch/steps/release.json")"
cmp -s "$publish/$body" "$notes" ||
  fail "the publish step's body_path, $body, is not the notes the notes step wrote"
workflow_zip="$publish/$attached"
[ "$attached" = "$ASSET.zip" ] || fail "the publish step attaches $attached, not $ASSET.zip"
say "ok: the artifact carries $(jq -r '.artifact.files | join(" and ")' "$scratch/steps/release.json") to the publish step, which attaches $attached and takes its body from $body"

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
say "ok: the zip the publish step attaches and make build-manual-zip's hold the same $(grep -vc '/$' "$scratch/workflow.list") files, byte for byte, under $ASSET/; both stamp version $VERSION into template.yml and package.json"
say "the zip's top level:"
grep -E "^$ASSET/[^/]+/?$" "$scratch/workflow.list" | show
plotly_version="$(cd "$repo/$MANUAL" && node -p "require('plotly.js/package.json').version")"
node "$here/plotly-bundle.mjs" "$scratch/unzip/workflow/$ASSET" "$plotly_version" > "$scratch/plotly.log" 2>&1 ||
  { cat "$scratch/plotly.log" >&2; fail "the zip's theme does not carry plotly.js $plotly_version alone"; }
say "ok: the zip's theme carries one plotly.js, $plotly_version, in each build, and no maplibre-gl 4 or mapbox-gl:"
show < "$scratch/plotly.log"

# 7. A site whose site.template is the release URL builds. The local server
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
