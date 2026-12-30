#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
# Even with cached M8 timings, M6 runs real lifecycle and benchmark windows.
case "${1:-}" in
    --advance|--m2|--m[6-9]|--m1[0-5]) python3 tools/display_policy.py ;;
esac
mkdir -p runs
export GEODA_RESULTS=$(mktemp -d "$PWD/runs/parity-XXXXXXXX")
echo "Results in $GEODA_RESULTS"
stage="${1:-}"
m11=0
m12=0
m13=0
m14=0
m15=0
if [[ "$stage" == --m15 ]]; then
    stage=--m14
    m15=1
fi
if [[ "$stage" == --m14 ]]; then
    stage=--m13
    m14=1
fi
if [[ "$stage" == --m13 ]]; then
    stage=--m12
    m13=1
fi
if [[ "$stage" == --m12 ]]; then
    stage=--m11
    m12=1
fi
if [[ "$stage" == --m11 ]]; then
    stage=--m10
    m11=1
fi
if [[ "$stage" == --m6 || "$stage" == --m7 || "$stage" == --m8 || "$stage" == --m9 || "$stage" == --m10 ]]; then
    set -- --m5
fi
npm test
npm run test:wasm
npm run build:web
if [[ "${1:-}" == --m3 || "${1:-}" == --m4 || "${1:-}" == --m5 || "${1:-}" == --advance ]]; then
    if command -v ogr2ogr >/dev/null; then
        bash tools/cargo.sh test -p geoda-plot-core --test projection_gdal --release --locked -- --ignored --nocapture
    fi
    python3 tests/integration/prepare_layers.py "$GEODA_RESULTS"
    GEODA_M3=start npm run test:link
else
    npm run test:link
fi
node tests/integration/chrome.mts "$GEODA_RESULTS/web.json"
node tests/integration/compare.cjs "$GEODA_RESULTS"
node tests/integration/compare.test.cjs "$GEODA_RESULTS"
if [[ "${1:-}" == --advance || "${1:-}" == --m2 ]]; then
    echo 'M2 · verified parity, starting sequential capacity tests'
    node tests/integration/chrome.mts "$GEODA_RESULTS/capacity.json" --capacity
    python3 tools/sustained.py --pairs 3
    npm run bench -- scatter map long
    bash tests/integration/accept.sh "$GEODA_RESULTS" "$1"
fi
if [[ "${1:-}" == --m3 || "${1:-}" == --m4 || "${1:-}" == --m5 || "${1:-}" == --advance ]]; then
    bash tests/integration/m3-layers.sh "$GEODA_RESULTS"
fi
if [[ "${1:-}" == --m4 || "${1:-}" == --m5 || "${1:-}" == --advance ]]; then
    bash tests/integration/m4-full.sh "$GEODA_RESULTS"
fi
if [[ "${1:-}" == --m5 || "${1:-}" == --advance ]]; then
    bash tests/integration/m5-models.sh "$GEODA_RESULTS"
fi
if [[ "$stage" == --m6 ]]; then
    bash tests/integration/m6-teaching-preview.sh "$GEODA_RESULTS"
fi
if [[ "$stage" == --m7 ]]; then
    bash tests/integration/m7-classroom.sh "$GEODA_RESULTS"
fi
if [[ "$stage" == --m8 ]]; then
    bash tests/integration/m8-rendering.sh "$GEODA_RESULTS"
fi
if [[ "$stage" == --m9 || "$stage" == --m10 ]]; then
    bash tests/integration/m8-rendering.sh "$GEODA_RESULTS"
    bash tests/integration/m9-chapter-walkthroughs.sh "$GEODA_RESULTS"
fi
if [[ "$stage" == --m10 ]]; then
    bash tests/integration/m10-advanced-exercises.sh "$GEODA_RESULTS"
fi
if [[ "$m11" == 1 ]]; then
    bash tests/integration/m11-large-samples.sh "$GEODA_RESULTS"
fi
if [[ "$m12" == 1 ]]; then
    bash tests/integration/m12-brushing-and-clustering.sh "$GEODA_RESULTS"
fi
if [[ "$m13" == 1 ]]; then
    bash tests/integration/m13-spatial-sql.sh "$GEODA_RESULTS"
fi
if [[ "$m14" == 1 ]]; then
    bash tests/integration/m14-data-management.sh "$GEODA_RESULTS"
fi
if [[ "$m15" == 1 ]]; then
    bash tests/integration/m15-spatial-operations.sh "$GEODA_RESULTS"
fi
