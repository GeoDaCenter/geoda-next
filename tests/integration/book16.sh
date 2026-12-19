#!/bin/bash
# Requires Guerry.arrow and the two chapter UI reports from the same run.
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?integration directory}"
node tests/sql/selection16.cjs "$GEODA_RESULTS"
GEODA_SQL13=1 GEODA_SELECTION16=1 npm run test:link
node tests/integration/chrome.cjs "$GEODA_RESULTS/web-selection16.json" --selection16
python3 -B tools/book16_gate.py "$GEODA_RESULTS" save
