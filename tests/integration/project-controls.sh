#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_HEADLESS=1
mkdir -p runs
out="$(mktemp -d "$PWD/runs/controls-XXXXXXXX")"
echo "Project controls evidence in $out"
node_modules/.bin/electron tests/integration/scenarios/project-controls.desktop.cjs "$out/desktop.json"
node tests/integration/chrome.mts "$out/web.json" --book143
node_modules/.bin/electron tests/integration/scenarios/project-controls.desktop.cjs "$out/save-desktop.json" --save-restore
node tests/integration/chrome.mts "$out/save-web.json" --book144
node - "$out" <<'JS'
const assert=require('node:assert/strict');
for(const prefix of ['','save-']){
  const base=process.argv[2]+'/'+prefix;
  assert.deepEqual(require(base+'desktop.json'),require(base+'web.json'));
}
JS
