#!/bin/bash
# Run after the Desktop and Web builds. Each session uses a private profile.
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_HEADLESS=1
mkdir -p runs
out="$(mktemp -d "$PWD/runs/animation-XXXXXXXX")"
echo "Animation evidence in $out"
node_modules/.bin/electron tests/integration/scenarios/project-controls.desktop.cjs "$out/desktop.json" --animation
node tests/integration/chrome.mts "$out/web.json" --book155
node tests/integration/animation-check.cjs "$out"
