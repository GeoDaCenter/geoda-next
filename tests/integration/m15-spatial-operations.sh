#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$1" == --focused ]]; then
    mkdir -p runs
    GEODA_RESULTS=$(mktemp -d "$PWD/runs/spatial15-XXXXXXXX")
    echo "Results in $GEODA_RESULTS"
    npm run build
    npm run build:web
    python3 tests/integration/prepare_sql.py "$GEODA_RESULTS"
    bash tools/cargo.sh build -p geoda-plot-core --example arrow_axes --release --locked
    node tests/sql/arrow.cjs "$GEODA_RESULTS"
else
    GEODA_RESULTS="$1"
fi
export GEODA_RESULTS
if [[ "${GEODA_REFRESH_REFERENCE:-0}" == 1 ]]; then
    python3 -B tests/reference/spatial_operations.py > "$GEODA_RESULTS/spatial15-legacy.json"
    cmp tests/reference/spatial15-legacy.json "$GEODA_RESULTS/spatial15-legacy.json"
fi
node tests/sql/spatial-operations.cjs "$GEODA_RESULTS"
GEODA_SQL13=1 GEODA_DATA15=1 npm run test:link
node tests/integration/chrome.mts "$GEODA_RESULTS/web-data15.json" --data15
GEODA_SQL13=1 GEODA_LARGE15=1 npm run test:link
node tests/integration/chrome.mts "$GEODA_RESULTS/web-large15.json" --large15
python3 -B tools/m15_gate.py "$GEODA_RESULTS" verify
if [[ "$1" == --focused ]]; then exit 0; fi
cp "$GEODA_RESULTS/perf/native-damage15.json" "$GEODA_RESULTS/native-damage15.json"
python3 -B tools/m15_gate.py "$GEODA_RESULTS" finish
python3 -B tools/m15_gate.py "$GEODA_RESULTS" require
node tests/sql/geopackage.cjs "$GEODA_RESULTS"
python3 -B tools/m15_gate.py "$GEODA_RESULTS" advance
bash tests/integration/classroom-data.sh "$GEODA_RESULTS"
