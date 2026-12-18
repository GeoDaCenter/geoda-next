#!/bin/bash
# Compare results actually rendered and exported, keeping reference answers out of each app.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "${1:-}" == --focused ]]; then
    mkdir -p runs
    GEODA_RESULTS=$(mktemp -d "$PWD/runs/advanced-XXXXXXXX")
    echo "Focused reports in $GEODA_RESULTS"
    npm run build:web
else
    GEODA_RESULTS="${1:?need verification directory}"
fi
export GEODA_RESULTS
if [[ "${GEODA_REFRESH_REFERENCE:-0}" == 1 ]]; then
    for method in tsne spectral azp rates highlight; do
        python3 "tests/reference/$method.py" > "$GEODA_RESULTS/$method-legacy.json"
        cmp "tests/reference/$method-legacy.json" "$GEODA_RESULTS/$method-legacy.json"
    done
    python3 tests/reference/tsne.py --controls > "$GEODA_RESULTS/tsne-controls.json"
    cmp tests/reference/tsne-controls.json "$GEODA_RESULTS/tsne-controls.json"
fi
run_ui() {
    GEODA_ADVANCED="$1" GEODA_CHAPTERS=1 npm run test:link
    GEODA_ADVANCED="$1" node tests/integration/chrome.cjs "$GEODA_RESULTS/web-$1.json" --chapter-ui
}
run_ui advanced
run_ui rates
python3 tools/m10_gate.py "$GEODA_RESULTS" verify
if [[ "$1" == --focused ]]; then
    echo 'PASS advanced UI only. No performance result or milestone promotion.'
    exit 0
fi
node tools/classroom.cjs "$GEODA_RESULTS/m10-classroom.html" "$GEODA_RESULTS/ui-lessons.json" "$GEODA_RESULTS"
node tests/integration/chrome.cjs "$GEODA_RESULTS/m10-guide.json" --classroom --advanced-guide
python3 tools/m10_gate.py "$GEODA_RESULTS" finish
python3 tools/m10_gate.py "$GEODA_RESULTS" require
run_ui transfer
python3 tools/m10_gate.py "$GEODA_RESULTS" transfer
