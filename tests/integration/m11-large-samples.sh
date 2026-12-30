#!/bin/bash
# Only fresh three-host and scale evidence can promote a run to the next chapter.
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ "${1:-}" == --focused ]]; then
    mkdir -p runs
    GEODA_RESULTS=$(mktemp -d "$PWD/runs/advanced11-XXXXXXXX")
    echo "Focused reports in $GEODA_RESULTS"
    npm run build:web
else
    GEODA_RESULTS="${1:?need M10 verification directory}"
    python3 -B tools/m10_gate.py "$GEODA_RESULTS" require
fi
export GEODA_RESULTS
if [[ "${GEODA_REFRESH_REFERENCE:-0}" == 1 ]]; then
    refresh_reference() {
        python3 -B "tests/reference/$1.py" > "$GEODA_RESULTS/$2-legacy.json"
        cmp "tests/reference/$2-legacy.json" "$GEODA_RESULTS/$2-legacy.json"
    }
    refresh_reference pam_inference lessons11
    refresh_reference azp_initial_labels azp11
    refresh_reference spectral_large_sample spectral11
    refresh_reference tsne_large_sample tsne11
    refresh_reference highlight_observers highlight11
fi
run_ui() {
    GEODA_ADVANCED="$1" GEODA_CHAPTERS=1 npm run test:link
    GEODA_ADVANCED="$1" node tests/integration/chrome.mts "$GEODA_RESULTS/web-$1.json" --chapter-ui
}
for trial in fdr medoids counties places panel; do run_ui "$trial"; done
if [[ "$1" == --focused ]]; then
    python3 -B tools/m11_gate.py "$GEODA_RESULTS" verify
    echo 'PASS M11 focused exercises. No release or milestone promotion.'
    exit 0
fi
node tests/reference/azp-initial-labels-scale.cjs
node tests/reference/spectral-large-sample-scale.cjs
node tools/classroom.mts "$GEODA_RESULTS/m11-classroom.html" "$GEODA_RESULTS/ui-lessons.json" "$GEODA_RESULTS" --m11
node tests/integration/chrome.mts "$GEODA_RESULTS/m11-guide.json" --classroom --m11-guide
python3 -B tools/m11_gate.py "$GEODA_RESULTS" finish
python3 -B tools/m11_gate.py "$GEODA_RESULTS" require
run_ui bounds
python3 -B tools/m11_gate.py "$GEODA_RESULTS" advance
