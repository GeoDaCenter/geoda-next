#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?fresh results directory required}"
python3 tools/gate.py "$GEODA_RESULTS"
python3 tools/report.py "$GEODA_RESULTS"
if [[ "${2:-}" == --advance ]]; then
    echo 'M3 · preparing the real-project CSV import case'
    python3 tests/integration/project.py "$GEODA_RESULTS"
    node tests/integration/chrome.mts "$GEODA_RESULTS/M3/restored.json" --project
fi
