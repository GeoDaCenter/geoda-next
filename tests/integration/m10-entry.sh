#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${1:?M9 evidence directory required}"
export GEODA_RESULTS="$out"
python3 tools/m9_gate.py "$out" require
GEODA_CHAPTERS=1 GEODA_M10=1 npm run test:link
node tests/integration/chrome.cjs "$out/web-sensitivity.json" --chapter-ui --sensitivity
python3 tools/m9_gate.py "$out" advance
