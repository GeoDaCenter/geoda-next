#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?M8 required}"
python3 tools/m8_stage.py "$GEODA_RESULTS" --require-pass
GEODA_M9=1 GEODA_M5=1 npm run test:link
node tests/integration/chrome.mts "$GEODA_RESULTS/web-box.json" --box-lesson
python3 tools/m8_stage.py "$GEODA_RESULTS" --advance
