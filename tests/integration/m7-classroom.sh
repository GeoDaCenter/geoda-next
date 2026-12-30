#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
export GEODA_RESULTS="${1:?fresh M5 run required}"
out="$GEODA_RESULTS"
bench="${2:-$out}"
bash tests/integration/verify-lessons.sh "$out"

# Keep timed runs sequential. An existing raw trace set can be rechecked
# without starting another seven minutes of foreground window tests.
if [[ -z "${2:-}" ]]; then
    GEODA_RESULTS="$bench" python3 tests/integration/native-surfaces.py
    GEODA_DISTINCT=0 GEODA_MULTI=1 GEODA_RESULTS="$bench/multi" python3 tools/sustained.py --pairs 3
    GEODA_DISTINCT=1 GEODA_MULTI=1 GEODA_RESULTS="$bench/independent" python3 tools/sustained.py --host desktop
fi
bash tests/integration/m6-teaching-preview.sh "$out" "$bench/multi"
python3 tools/m7_gate.py "$out" "$bench"
node tests/integration/chrome.mts "$out/dense-plots.json" --dense-plots
python3 tools/m7_gate.py "$out" "$bench" --advance
