#!/usr/bin/env bash
# Default is a windowless fresh computation. Only --ui captures real windows.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ $# -gt 1 || (${1:---compute} != --compute && ${1:-} != --ui) ]]; then
  echo "Usage: npm run test:book [-- --ui]" >&2
  exit 2
fi
export GEODA_ALLOW_24_WINDOWS=0
mkdir -p runs
out=$(mktemp -d "$PWD/runs/textbook-XXXXXXXX")
echo "Results $out"
export GEODA_RESULTS="$out"
npm run prepare:data
npm run build:web
node apps/sql/build.cjs --native
bash tools/cargo.sh build --release --locked -p geoda-plot-core --examples
target/release/examples/arrow13 assets/demo/Guerry.geojson "$out/Guerry.arrow" >/dev/null
node tests/integration/samples17.test.cjs "$out"
for test in sql/selection16 sql/calculator17 sql/merge17 integration/pca17 integration/contributions17 sql/districts17 integration/mds17 integration/neighbors17; do
  node "tests/$test.cjs" "$out"
done
for test in sql/export17.cjs integration/brush17-wasm.mjs integration/geometry18.mjs sql/assign18.cjs integration/sne18.cjs; do
  node "tests/$test" "$out"
done
if [[ ${1:-} == --ui ]]; then
  python3 tests/integration/prepare13.py "$out"
  GEODA_SQL13=1 GEODA_SELECTION16=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-selection16.json" --selection16
  GEODA_SQL13=1 GEODA_BOOK17=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit17.json" --book17
  python3 -B tools/book17_gate.py "$out" finish
  GEODA_SQL13=1 GEODA_BOOK18=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit18.json" --book18
  python3 -B tools/book18_gate.py "$out" finish
else
  echo 'Computed fresh textbook examples. No UI capture requested.'
fi
