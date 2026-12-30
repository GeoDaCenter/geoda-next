#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?fresh parity results required}"
node tests/integration/chrome.mts "$GEODA_RESULTS/layers.json" --layers
node tests/integration/chrome.mts "$GEODA_RESULTS/browser-m3.json" --m3
GEODA_M3=return npm run test:link
node tests/integration/check-layer-parity.cjs "$GEODA_RESULTS"
echo "M4 · testing spatial weights on the restored Guerry layer"
bash tests/integration/m4-reference.sh "$GEODA_RESULTS"
