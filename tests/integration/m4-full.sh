#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?results folder required}"
if [[ "${GEODA_REFRESH_REFERENCE:-}" == 1 ]]; then
    python3 tests/reference/legacy.py "$GEODA_RESULTS/reference"
    cmp tests/reference/guerry-legacy.json "$GEODA_RESULTS/reference/original.json"
fi
GEODA_M4=1 npm run test:link
node tests/integration/chrome.mts "$GEODA_RESULTS/web-spatial.json" --spatial
node tests/integration/check-reference-parity.cjs "$GEODA_RESULTS"
echo "M5 · Chicago Community Areas OLS"
bash tools/cargo.sh run --release --locked -p geoda-plot-core --example ols -- tests/reference/chicago.csv > "$GEODA_RESULTS/native-ols.json"
node tests/integration/chrome.mts "$GEODA_RESULTS/web-ols.json" --ols
python3 tests/integration/chicago.py "$GEODA_RESULTS"
