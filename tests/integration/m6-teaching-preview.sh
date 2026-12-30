#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?fresh M5 run required}"
test -f "$GEODA_RESULTS/teaching.json"
test -f "$GEODA_RESULTS/m6-start.json"
node tests/integration/ward-tree.mjs
node tests/integration/ml-scale.cjs --chrome
node tests/integration/cluster-scale.cjs
node tests/integration/chrome.mts "$GEODA_RESULTS/fallback.json" --fallback
bash tools/lifecycle.sh
node tests/integration/offline.cjs "$GEODA_RESULTS"
python3 tools/candidate.py "$GEODA_RESULTS"
npm run bench -- scatter map long
multi="${2:-$GEODA_RESULTS/multi}"
if [[ -z "${2:-}" ]]; then
    GEODA_MULTI=1 GEODA_RESULTS="$multi" python3 tools/sustained.py --pairs 3
fi
python3 tools/m6_gate.py "$GEODA_RESULTS" "$multi"
