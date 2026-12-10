#!/usr/bin/env bash
#
# Installs the mystmd CLI at the version .github/mystmd/package.json pins, or
# fails. It never falls back to an unpinned install: an unreadable pin must
# not quietly become `npm install -g mystmd@`, which is `latest`.
#
# Run from the repository root:
#
#   bash .github/mystmd/install.sh
#
# ci.yml, preview.yml and update-snapshots.yml call it, so the five installs
# share this one copy; it works the same outside CI.
set -euo pipefail

pin=.github/mystmd/package.json

if [ ! -f "$pin" ]; then
  echo "::error file=$pin::$pin, the mystmd pin, is missing."
  exit 1
fi
# Its own assignment, so a failed read stops the script here.
if ! MYSTMD=$(node -p "require('./$pin').dependencies.mystmd"); then
  echo "::error file=$pin::Cannot read the mystmd version from $pin."
  exit 1
fi
# An exact version: an empty value, `undefined` (no such key) or a range
# would not install what the pin says.
if ! [[ $MYSTMD =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "::error file=$pin::dependencies.mystmd in $pin is '$MYSTMD', not an exact version such as 1.15.0."
  exit 1
fi

npm install -g "mystmd@$MYSTMD"

installed=$(myst --version)
if [ "$installed" != "v$MYSTMD" ]; then
  echo "::error::myst --version is $installed, but $pin pins $MYSTMD."
  exit 1
fi
echo "mystmd $installed, as $pin pins."
