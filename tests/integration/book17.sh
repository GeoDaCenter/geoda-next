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
GEODA_THEME18_BUILT=1 node tests/integration/themes18.mjs "$out"
export GEODA_DISTRIBUTION19_BUILT=1 GEODA_MATRIX19_BUILT=1 GEODA_TIME20_BUILT=1 GEODA_LISA26_BUILT=1 GEODA_LISA28_BUILT=1
for test in statmaps19.mjs hierarchy18.cjs partition18.cjs rates19.cjs distribution19.mjs scatter19.mjs matrix19.mjs multivariate20.cjs averages20.mjs medians18.cjs spectral18.cjs time20.mjs spatial21.cjs regional21.cjs \
  weights22.cjs distance22.mjs advanced22.mjs zoning22.cjs validity22.cjs \
  moran23.mjs moran24.cjs pairs23.cjs sampling23.cjs \
  lisa26.mjs lisa27.cjs lisa28.mjs lisa29.cjs density30.cjs scale26.cjs sne31.cjs; do
  node "tests/integration/$test" "$out"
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
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/association18.json" --association18
  GEODA_SQL13=1 GEODA_BOOK19=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit19.json" --book19
  python3 -B tools/book19_gate.py "$out" finish
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-rates19.json" --rates19
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-multivariate20.json" --multivariate20
  GEODA_SQL13=1 GEODA_BOOK20=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit20.json" --book20
  python3 -B tools/book20_gate.py "$out" finish
  GEODA_SQL13=1 GEODA_BOOK21=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit21.json" --book21
  python3 -B tools/book21_gate.py "$out" finish
  GEODA_SQL13=1 GEODA_BOOK22=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit22.json" --book22
  python3 -B tools/book22_gate.py "$out" finish
  GEODA_SQL13=1 GEODA_BOOK23=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit23.json" --book23
  python3 -B tools/book23_gate.py "$out" finish
  GEODA_SQL13=1 GEODA_BOOK24=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit24.json" --book24
  python3 -B tools/book24_gate.py "$out" finish
  GEODA_SQL13=1 GEODA_BOOK25=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit25.json" --book25
  python3 -B tools/book25_gate.py "$out" finish
  GEODA_SQL13=1 GEODA_BOOK26=1 npm run test:link
  GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$out/web-visit26.json" --book26
  python3 -B tools/book26_gate.py "$out" finish
else
  echo 'Computed fresh textbook examples. No UI capture requested.'
fi
