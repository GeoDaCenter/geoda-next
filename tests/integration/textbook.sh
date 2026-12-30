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
node apps/sql/build.mts --native
bash tools/cargo.sh build --release --locked -p geoda-plot-core --examples
target/release/examples/arrow_axes assets/demo/Guerry.geojson "$out/Guerry.arrow" >/dev/null
node tests/integration/textbook-samples.test.cjs "$out"
for test in sql/selection.cjs sql/field-calculator.cjs sql/merge-tables.cjs integration/pca.cjs integration/pca-contributions.cjs sql/districts.cjs integration/mds.cjs integration/mds-neighbors.cjs; do
  node "tests/$test" "$out"
done
for test in sql/data-export.mts integration/brush-gestures-wasm.mjs integration/geometry.mjs sql/assign.cjs integration/tsne.cjs; do
  node "tests/$test" "$out"
done
GEODA_THEME18_BUILT=1 node tests/integration/map-themes.mjs "$out"
export GEODA_DISTRIBUTION19_BUILT=1 GEODA_MATRIX19_BUILT=1 GEODA_TIME20_BUILT=1 GEODA_LISA26_BUILT=1 GEODA_LISA28_BUILT=1
for test in statistical-maps.mjs hierarchical-clustering.cjs partition-clustering.cjs rate-maps.cjs distribution.mjs scatter-plot.mjs scatter-plot-matrix.mjs multivariate-plots.cjs averages-chart.mjs medoid-clustering.cjs spectral-clustering.cjs time-groups.mjs spatial-clustering.cjs regional-clustering.cjs \
  weights-manager.cjs distance-weights.mjs advanced-weights.mjs zoning.cjs cluster-validation.cjs \
  moran-scatter-plot.mjs multivariate-moran.cjs distance-plots.cjs correlogram-sampling.cjs \
  local-moran.mjs local-statistics.cjs multivariate-lisa.mjs local-join-counts.cjs density-clustering.cjs spatial-scale.cjs tsne-scale.cjs \
  table-rates.cjs spatial-pca.cjs \
  cluster-profile.cjs \
  ../sql/table-data.cjs \
  embedding-weights.cjs \
  space-time-weights.cjs arizona-regions.cjs \
  region-moves.cjs moran-inference.cjs \
  single-linkage.cjs \
  weights-preview.cjs pca-report.cjs \
  mds-visualization.cjs grid-shuffle.cjs \
  ordination-axes.cjs \
  weights-operations.cjs \
  cluster-relocation.cjs \
  database-layers.cjs \
  medoid-initialization.cjs \
  prim-tree.cjs \
  tsne-replay.cjs \
  web-data-sources.cjs \
  linkage-updates.cjs \
  table-assignment.cjs \
  azp-search.cjs \
  spatial-join.cjs \
  matrix-factors.cjs \
  partition-comparison.cjs \
  tabular-import.cjs \
  mds-fit.cjs \
  connectivity-assessment.cjs \
  spatial-lag.cjs \
  paired-mds.cjs \
  tsne-forces.cjs \
  class-frequencies.cjs \
  cluster-restarts.cjs \
  grid-extent.cjs \
  cluster-scores.cjs \
  spectral-modes.cjs \
  layer-options.cjs \
  shapefile-import.cjs \
  annealing.cjs \
  aggregation.cjs \
  lisa-box-plot.cjs \
  maxp-growth.cjs \
  coordinate-systems.cjs \
  tsne-probabilities.cjs \
  enclave-assignment.cjs \
  shape-centers.cjs \
  border-assignment.cjs \
  cluster-connectivity.cjs \
  point-coordinates.cjs \
  coordinate-weights.cjs \
  recent-files.cjs \
  project-db.cjs \
  legacy-project.cjs \
  cluster-dissimilarity.cjs \
  dbf-merge.cjs \
  pca-loadings.cjs \
  delete-columns.cjs \
  spatial-repair.cjs \
  text-encoding.cjs \
  spiral-clustering.cjs \
  result-column.cjs \
  tree-cut-bounds.cjs confirm-replacement.cjs tree-comparison.cjs map-movie.cjs coordinate-features.cjs pooled-rates.cjs elbow-plot.cjs cluster-mutual-information.cjs; do
  node "tests/integration/$test" "$out"
done
if [[ ${1:-} == --ui || ${1:-} == --ui-occluded ]]; then
  python3 tests/integration/prepare_sql.py "$out"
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
  node tests/integration/chrome.mts "$out/web-selection16.json" --selection16
  batches=$(node -p 'require(process.argv[1]).join(" ")' "$out/planned-lessons.json")
  for n in $batches; do
    if [[ $n == 19 ]]; then
      node tests/integration/chrome.mts "$out/association18.json" --association18
    elif [[ $n == 20 ]]; then
      node tests/integration/chrome.mts "$out/web-rates19.json" --rates19
      node tests/integration/chrome.mts "$out/web-multivariate20.json" --multivariate20
    fi
    run_visit "GEODA_BOOK$n"
    node tests/integration/chrome.mts "$out/web-visit$n.json" "--book$n"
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
