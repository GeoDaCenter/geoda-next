#!/usr/bin/env bash
# Both UI modes drive real windows. The occluded mode also works on a locked desktop.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ $# -gt 1 || (${1:---compute} != --compute && ${1:-} != --ui && ${1:-} != --ui-occluded) ]]; then
  echo "Usage: npm run test:book [-- --ui|--ui-occluded]" >&2
  exit 2
fi
export GEODA_ALLOW_24_WINDOWS=0
run_textbook() {
mkdir -p runs
out=$(mktemp -d "$PWD/runs/textbook-XXXXXXXX")
echo "Results $out"
export GEODA_RESULTS="$out"
python3 -B tools/classroom_compute.py "$out" --plan
npm run prepare:data
npm run build:web
node apps/sql/build.cjs --native
bash tools/cargo.sh build --release --locked -p geoda-plot-core --examples
target/release/examples/arrow_axes assets/demo/Guerry.geojson "$out/Guerry.arrow" >/dev/null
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
  lisa26.mjs lisa27.cjs lisa28.mjs lisa29.cjs density30.cjs scale26.cjs sne31.cjs \
  table32.cjs component32.cjs \
  profile32.cjs \
  ../sql/data32.cjs \
  embedding32.cjs \
  weights32.cjs arizona33.cjs \
  moves33.cjs inference34.cjs \
  seven34.cjs \
  weightlab35.cjs loading35.cjs \
  viz36.cjs shuffle39.cjs \
  axes41.cjs \
  weightops39.cjs \
  relocate44.cjs \
  database45.cjs \
  medoids48.cjs \
  prim49.cjs \
  replay52.cjs \
  source53.cjs \
  updates55.cjs \
  table57.cjs \
  search59.cjs \
  join61.cjs \
  factors62.cjs \
  compare63.cjs \
  import65.cjs \
  diagnostic66.cjs \
  weights67.cjs \
  lag69.cjs \
  paired70.cjs \
  forces71.cjs \
  classification73.cjs \
  restarts75.cjs \
  grid77.cjs \
  scores78.cjs \
  modes79.cjs \
  layers81.cjs \
  shape82.cjs \
  anneal83.cjs \
  aggregate85.cjs \
  inspect86.cjs \
  growth87.cjs \
  state89.cjs \
  information90.cjs \
  enclaves91.cjs \
  centers93.cjs \
  borders94.cjs \
  connectivity95.cjs \
  points97.cjs \
  coordinates99.cjs \
  recent101.cjs \
  project-db.cjs \
  project102.cjs \
  dissimilarity103.cjs \
  merge105.cjs \
  loadings107.cjs \
  delete109.cjs \
  repair111.cjs \
  encoding113.cjs \
  spirals115.cjs \
  position117.cjs \
  bounds119.cjs replace121.cjs cuts123.cjs movie125.cjs features127.cjs pooled131.cjs elbow135.cjs information139.cjs; do
  node "tests/integration/$test" "$out"
done
if [[ ${1:-} == --ui || ${1:-} == --ui-occluded ]]; then
  python3 tests/integration/prepare13.py "$out"
  # Explicit opt-in runs fresh single-study window captures. Compile once
  # for all visits and restore the ordinary desktop binary on exit.
  npm run build:ui
  bash tools/cargo.sh build --release --locked --features pixel-probe
  trap 'bash tools/cargo.sh build --release --locked' EXIT
  export GEODA_SQL13=1 GEODA_HEADLESS=1
  local desktop_flag=''
  if [[ $1 == --ui-occluded ]]; then
    export GEODA_TEST_OCCLUDED=1
    desktop_flag=--occluded
  fi
  run_visit(){
    local capture
    capture=$(mktemp -d "$out/capture-XXXXXX")
    env "$1=1" GEODA_CAPTURE="$capture" node_modules/.bin/electron . --link-test ${desktop_flag:+"$desktop_flag"}
  }
  run_visit GEODA_SELECTION16
  node tests/integration/chrome.cjs "$out/web-selection16.json" --selection16
  batches=$(node -p 'require(process.argv[1]).join(" ")' "$out/planned-lessons.json")
  for n in $batches; do
    if [[ $n == 19 ]]; then
      node tests/integration/chrome.cjs "$out/association18.json" --association18
    elif [[ $n == 20 ]]; then
      node tests/integration/chrome.cjs "$out/web-rates19.json" --rates19
      node tests/integration/chrome.cjs "$out/web-multivariate20.json" --multivariate20
    fi
    run_visit "GEODA_BOOK$n"
    node tests/integration/chrome.cjs "$out/web-visit$n.json" "--book$n"
    if [[ $n == 138 ]]; then
      node tests/integration/project-db.cjs "$out" "$out/web138.gda"
      GEODA_RETURN138=1 run_visit GEODA_BOOK138
    fi
    python3 -B "tools/book${n}_gate.py" "$out" finish
  done
else
  python3 -B tools/classroom_compute.py "$out"
  echo 'Computed fresh textbook examples. No UI capture requested.'
fi
}
# Parse the call and exit together so editing this file while a long run is
# under way cannot make bash parse a second call from a shifted file offset.
{ run_textbook "$@"; exit $?; }
