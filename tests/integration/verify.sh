#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
mkdir -p runs
export GEODA_RESULTS=$(mktemp -d "$PWD/runs/parity-XXXXXXXX")
echo "Results in $GEODA_RESULTS"
npm test
npm run test:wasm
python3 tools/test_sustained.py
npm run build:web
npm run test:link
node tests/integration/chrome.cjs "$GEODA_RESULTS/web.json"
node tests/integration/compare.cjs "$GEODA_RESULTS"
node tests/integration/compare.test.cjs "$GEODA_RESULTS"
if [[ "${1:-}" == --advance || "${1:-}" == --m2 ]]; then
    echo 'M2 · verified parity, starting sequential capacity tests'
    node tests/integration/chrome.cjs "$GEODA_RESULTS/capacity.json" --capacity
    python3 tools/sustained.py --pairs 3
    npm run bench -- scatter map long
    bash tests/integration/accept.sh "$GEODA_RESULTS" "$1"
fi
