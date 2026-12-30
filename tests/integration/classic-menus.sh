#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_HEADLESS=1
mkdir -p runs
out="$(mktemp -d "$PWD/runs/menus-XXXXXXXX")"
echo "Menu reports in $out"
pair() {
  node_modules/.bin/electron tests/integration/scenarios/project-controls.desktop.cjs "$out/$1-desktop.json" "$2"
  node tests/integration/chrome.mts "$out/$1-web.json" "--book$1"
  node -e "require('node:assert/strict').deepEqual(require(process.argv[1]),require(process.argv[2]))" \
    "$out/$1-desktop.json" "$out/$1-web.json"
}
pair 145 --menus
pair 146 --legend
pair 147 --spatial-tools
pair 148 --rates
