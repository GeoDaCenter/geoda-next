#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?fresh parity run required}"
if [[ "${GEODA_REFRESH_REFERENCE:-}" == 1 ]]; then
    python3 -B tests/reference/legacy-ui.py > "$GEODA_RESULTS/legacy-ui.json"
    cmp tests/reference/legacy-ui.json "$GEODA_RESULTS/legacy-ui.json"
    python3 -B tests/reference/models.py "$GEODA_RESULTS/chicago-reference"
    cmp tests/reference/chicago-legacy.json "$GEODA_RESULTS/chicago-reference/models.json"
fi
GEODA_M5=1 npm run test:link
node tests/integration/chrome.mts "$GEODA_RESULTS/web-models.json" --models
python3 tests/integration/verify-models.py "$GEODA_RESULTS"
bash tools/cargo.sh run --release --locked -p geoda-plot-core --example study -- \
    assets/demo/Chicago.geojson tests/reference/teaching.json > "$GEODA_RESULTS/classroom.json"
node tests/integration/check-model-parity.cjs "$GEODA_RESULTS"
node tests/integration/check-teaching.cjs "$GEODA_RESULTS"
python3 tests/integration/m6-entry.py "$GEODA_RESULTS"
