#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$1" == --focused ]]; then
    mkdir -p runs
    GEODA_RESULTS=$(mktemp -d "$PWD/runs/data14-XXXXXXXX")
    echo "Results in $GEODA_RESULTS"
    npm run build
    npm run build:web
    python3 tests/integration/prepare13.py "$GEODA_RESULTS"
    bash tools/cargo.sh build -p geoda-plot-core --example arrow_axes --release --locked
    node tests/sql/arrow13.cjs "$GEODA_RESULTS"
else
    GEODA_RESULTS="$1"
fi
export GEODA_RESULTS
if [[ "${GEODA_REFRESH_REFERENCE:-0}" == 1 ]]; then
    python3 -B tests/reference/data14.py > "$GEODA_RESULTS/data14-legacy.json"
    cmp tests/reference/data14-legacy.json "$GEODA_RESULTS/data14-legacy.json"
fi
bash tools/cargo.sh build -p geoda-plot-core --example arrow_batch_export --release --locked
node tests/sql/batch14.cjs "$GEODA_RESULTS"
node tests/sql/tools14.cjs "$GEODA_RESULTS"
GEODA_SQL13=1 GEODA_DATA14=1 npm run test:link
node tests/integration/chrome.cjs "$GEODA_RESULTS/web-data14.json" --data14
python3 -B tools/m14_gate.py "$GEODA_RESULTS" verify
if [[ "$1" == --focused ]]; then exit 0; fi
python3 -B tools/m14_gate.py "$GEODA_RESULTS" finish
python3 -B tools/m14_gate.py "$GEODA_RESULTS" require
node tests/sql/dissolve15.cjs "$GEODA_RESULTS"
python3 -B tools/m14_gate.py "$GEODA_RESULTS" advance
