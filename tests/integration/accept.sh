#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?fresh results directory required}"
node tests/integration/chrome.mts "$GEODA_RESULTS/fallback.json" --fallback
bash tools/lifecycle.sh
bash tests/integration/advance.sh "$GEODA_RESULTS" "${2:-}"
