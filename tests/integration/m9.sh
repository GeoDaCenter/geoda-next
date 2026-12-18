#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${1:?full M8 verification directory required}"
export GEODA_RESULTS="$out"
python3 tools/m8_stage.py "$out" --require-pass
if [[ "${GEODA_REFRESH_REFERENCE:-0}" == 1 ]]; then
    python3 tests/reference/box.py > "$out/box-legacy.json"
    cmp tests/reference/box-legacy.json "$out/box-legacy.json"
fi
GEODA_CHAPTERS=1 npm run test:link
node tests/integration/chrome.cjs "$out/web-chapters.json" --chapter-ui
python3 tools/m9_gate.py "$out" verify
node tools/classroom.cjs "$out/ui-classroom.html" "$out/ui-lessons.json"
node tests/integration/chrome.cjs "$out/ui-guide.json" --classroom --ui-guide
python3 tools/m9_gate.py "$out" finish
bash tests/integration/m10-entry.sh "$out"
