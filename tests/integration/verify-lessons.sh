#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${1:?fresh M5 results}"
test -f "$out/teaching.json"
node tests/integration/plot-gpu.mjs
node tests/integration/chrome.cjs "$out/plot-workspace.json" --plots
node tests/integration/check-plots.cjs "$out"
python3 tests/lessons/check.py "$out"
cmp dist/classroom.html dist/web/classroom.html
node tools/classroom.cjs "$out/classroom.html" "$out/lessons.json"
node tests/integration/chrome.cjs "$out/guide.json" --classroom
