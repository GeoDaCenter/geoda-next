#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "$1" == --focused ]]; then
    mkdir -p runs
    GEODA_RESULTS=$(mktemp -d "$PWD/runs/sql-XXXXXXXX")
    echo "Results in $GEODA_RESULTS"
    npm run build
    npm run build:web
else
    GEODA_RESULTS="$1"
fi
export GEODA_RESULTS
python3 tests/integration/prepare13.py "$GEODA_RESULTS"
GEODA_SQL13=1 npm run test:link
node tests/integration/chrome.mts "$GEODA_RESULTS/web-sql13.json" --sql13
bash tools/cargo.sh build -p geoda-plot-core --example arrow_axes --release --locked
node tests/sql/arrow13.cjs "$GEODA_RESULTS"
node tests/sql/pair.cjs "$GEODA_RESULTS/sql-pair.json" "$GEODA_RESULTS"
python3 -B tools/m13_gate.py "$GEODA_RESULTS" verify
if [[ "$1" == --focused ]]; then exit 0; fi
python3 -B tools/m13_gate.py "$GEODA_RESULTS" finish
python3 -B tools/m13_gate.py "$GEODA_RESULTS" require
node tests/sql/transfer14.cjs "$GEODA_RESULTS"
python3 -B tools/m13_gate.py "$GEODA_RESULTS" advance
