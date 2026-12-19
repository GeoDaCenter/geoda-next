#!/bin/bash
# Standalone UI checks never promote a partial run.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "${1:-}" == --focused ]]; then
    mkdir -p runs
    GEODA_RESULTS=$(mktemp -d "$PWD/runs/advanced12-XXXXXXXX")
    echo "Focused reports in $GEODA_RESULTS"
    npm run build:web
else
    GEODA_RESULTS="${1:?need M11 verification directory}"
    python3 -B tools/m11_gate.py "$GEODA_RESULTS" require
fi
export GEODA_RESULTS
if [[ "${GEODA_REFRESH_REFERENCE:-0}" == 1 ]]; then
    for method in azp12 maxp12 highlight12 brush12; do
        python3 -B "tests/reference/$method.py" > "$GEODA_RESULTS/$method-legacy.json"
        cmp "tests/reference/$method-legacy.json" "$GEODA_RESULTS/$method-legacy.json"
    done
fi
run_ui() {
    GEODA_ADVANCED="$1" GEODA_CHAPTERS=1 npm run test:link
    GEODA_ADVANCED="$1" node tests/integration/chrome.cjs "$GEODA_RESULTS/web-$1.json" --chapter-ui
}
GEODA_BRUSH12=1 npm run test:link
node tests/integration/chrome.cjs "$GEODA_RESULTS/web-brush12.json" --brush12
run_ui regions
if [[ "$1" == --focused ]]; then
    run_ui advanced
    run_ui panel
    python3 -B tests/reference/tsne12.py "$GEODA_RESULTS"
    python3 -B tools/m12_gate.py "$GEODA_RESULTS" verify
    exit 0
fi
python3 -B tests/reference/tsne12.py "$GEODA_RESULTS"
node tools/classroom.cjs "$GEODA_RESULTS/m12-classroom.html" "$GEODA_RESULTS/ui-lessons.json" "$GEODA_RESULTS" --m12
node tests/integration/chrome.cjs "$GEODA_RESULTS/m12-guide.json" --classroom --m12-guide
python3 -B tools/m12_gate.py "$GEODA_RESULTS" finish
python3 -B tools/m12_gate.py "$GEODA_RESULTS" require
run_ui transfer12
python3 -B tools/m12_gate.py "$GEODA_RESULTS" advance
